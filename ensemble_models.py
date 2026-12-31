"""Local model evidence for a performance folder. Audio stays on this machine.
Usage: .local-work/audio/Scripts/python.exe -B ensemble_models.py luft
Pinned ONNX conversions. ADTOF is for noncommercial practice (CC BY-NC-SA 4.0).
"""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import subprocess

import numpy as np
import onnxruntime as ort
from scipy.signal import find_peaks

ROOT = Path(__file__).resolve().parent / '.local-work'
BUNDLE = {
    'beat': ('thebluescreen/beat-this-onnx','92842057ebb781a31fcf0d638f04a098fb887313',{
        'beat_this.onnx': 'ab31b5a815e2d90c6cb523e33f0ce45590fdcf80c4181a8115394d94633be14a'}),
    'drums': ('thebluescreen/adtof-drums-onnx','d0e809bb1c1b6fe8a4a00c576852117a0636ab5a',{
        'adtof_frame_rnn.onnx': '189ca3c2bc7339a5f0fdc0bb11069d4bcc4fafabd142e945228c368c379b6227'}),
    'mt3': ('ONLY4DarkKnight/YourMT3-plus-onnx','7f0d7c26a90ce1bcff74d3938f84db570a74abab',{
        'encoder.onnx':'c1bd9de8bb59e6320b6eaec51ae730ac22636024efd17c6329670bb82cddb307',
        'decoder_step.onnx':'cf03a33ffaaa54402b712df8637b2de0d03fb82600628edf958e1ae8ee5cb3f6',
        'ort_infer.py':'7867ca96f2a87a8c58966b452ee2a7d2e811c35fb03c4e732e53946781ef0f03',
        'vocab.json':'b7e3ed53004cf0030e8344ac19d0d4f5ff36bef24694c764203a13ebc40cdfeb'})
}


def bundle(key):
    repo,rev,files = BUNDLE[key]
    folder = ROOT/'models'/repo.split('/')[1]
    folder.mkdir(parents=True,exist_ok=True)
    for name,digest in files.items():
        target = folder/name
        if not target.exists():
            import requests
            print('Downloading',name,flush=True)
            response = requests.get(f'https://huggingface.co/{repo}/resolve/{rev}/{name}',timeout=120)
            response.raise_for_status()
            if hashlib.sha256(response.content).hexdigest()!=digest:
                raise ValueError('Unexpected model download '+name)
            target.write_bytes(response.content)
        if hashlib.sha256(target.read_bytes()).hexdigest()!=digest:
            raise ValueError('Check cached model '+name)
    return folder


def session(key):
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 3
    return ort.InferenceSession(str(bundle(key)/next(iter(BUNDLE[key][2]))),opts,
                                providers=['CPUExecutionProvider'])


def wave(path, rate):
    buf = subprocess.check_output(['ffmpeg','-nostdin','-v','error','-i',str(path),
                                  '-ar',str(rate),'-ac','1','-f','f32le','-'])
    return np.frombuffer(buf,dtype='<f4')


def beats(src,net):
    x = wave(src,22050)
    count = len(x)//441+1
    x = np.pad(x,(512,512),mode='reflect')
    scores = np.zeros((2,count),np.float32)
    pos = 0
    while pos<count:
        end = min(pos+1488,count)
        start = max(0,end-1488)
        left,right = max(0,start-6),min(count,end+6)
        pad = np.array([6-(start-left),6-(right-end)],dtype=np.int64)
        frame = x[left*441:(right-1)*441+1024]
        y = net.run(['beat','downbeat'],{'waveform':frame[None],'pad_frames':pad})
        scores[:,pos:end] = np.vstack(y)[:,6+pos-start:-6]
        pos = end
    return scores


def drums(src,net):
    x = wave(src,44100)
    chunks = []
    # Keep context around joins but never count a hit twice.
    for start in range(0,len(x),44100*18):
        a = max(0,start-44100)
        z = x[a:start+44100*19]
        data = net.run(None,{'waveform':z[None]})[0][0]
        cut = (start-a)//441
        chunks.append(data[cut:cut+1800])
    return np.concatenate(chunks)


def infer_rhythm(folder):
    beat,drum = session('beat'),session('drums')
    predictions = {}
    for stem in ['mix','drums','guitar']:
        src = folder/(stem+'.wav')
        scores = beats(src,beat)
        predictions['b_'+stem] = scores
        print(stem,[(len(idx),idx[:10].tolist()) for row in scores
                    for idx in [find_peaks(row,height=0,distance=6)[0]]],flush=True)
        if stem!='guitar':
            predictions['d_'+stem] = drums(src,drum)
    np.savez(folder/'rhythm.npz',**predictions)


def events(folder, stem):
    """Read new attacks from channel tokens. Segment ties are held notes."""
    vocab = json.loads((bundle('mt3')/'vocab.json').read_bytes())['events']
    obj = json.loads((folder/(stem+'-ymt.json')).read_bytes())
    notes = []
    for i,segment in enumerate(obj):
        for channel,row in enumerate(segment):
            program,velocity,offset = 0,0,None
            for token in row:
                kind,v = vocab[token]
                if kind=='EOS':
                    break
                if kind=='program':
                    program = v
                elif kind=='velocity':
                    velocity = v
                elif kind=='shift':
                    offset = v/100
                elif kind=='tie':
                    offset = 0
                elif offset is not None and (kind=='drum' or (kind=='pitch' and velocity)):
                    notes.append(dict(m=v,t=round(i*32767/16000+offset,4),
                                      program=128 if kind=='drum' else program,channel=channel))
    notes.sort(key=lambda n:n['t'])
    (folder/(stem+'-notes.json')).write_text(json.dumps(notes))
    return notes


def transcribe(folder,stems):
    model = bundle('mt3')
    engine = None
    for stem in stems:
        src = folder/(stem+'.wav')
        output = folder/(stem+'-ymt.json')
        if not output.is_file() or output.stat().st_mtime<src.stat().st_mtime:
            if engine is None:
                spec = importlib.util.spec_from_file_location('mt3',model/'ort_infer.py')
                api = importlib.util.module_from_spec(spec)
                spec.loader.exec_module(api)
                engine = api.make_sessions(model,4)
            x = wave(src,16000)
            parts = np.pad(x,(0,-len(x)%32767)).reshape(-1,32767)
            tokens,_ = api.transcribe_segments(*engine,parts,bsz=4)
            output.write_text(json.dumps(tokens))
        print(stem,len(events(folder,stem)),'model candidates',flush=True)


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',nargs='?',default='luft')
    parser.add_argument('--stems',nargs='+',default=['mix','piano','guitar','drums'])
    parser.add_argument('--notes-only',action='store_true')
    args = parser.parse_args()
    path = ROOT/args.folder
    if not args.notes_only:
        infer_rhythm(path)
    transcribe(path,args.stems)
