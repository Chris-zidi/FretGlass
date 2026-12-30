r"""Estimate the piano stem in RADWIMPS Date (BV1JW411D7rX) and transcribe it.

Run ..\hotel-california-chord-trainer\backend\.venv\Scripts\python.exe -B date_isolate.py
after classical_audio.py date. The untouched mix is always the listening reference.
"""
import argparse
import json
import os
from pathlib import Path
import random
import subprocess
import sys

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / '.local-work'
BACKEND = ROOT.parent / 'hotel-california-chord-trainer' / 'backend'
SOURCE = CACHE / 'date' / 'piano.wav'
WAV = SOURCE.with_name('isolated.wav')
MP3 = SOURCE.with_name('isolated.mp3')
AMT = SOURCE.with_name('isolated-amt.json')


def separate():
    # Use the trainer’s CUDA PyTorch, plus the audio environment’s Demucs package.
    os.environ["HF_HUB_OFFLINE"] = "1"
    sys.path.append(str(CACHE / "audio" / "Lib" / "site-packages"))
    import torch
    from demucs.pretrained import get_model
    from demucs.apply import apply_model

    torch.hub.set_dir(str(CACHE / 'torch' / 'hub'))
    if not (Path(torch.hub.get_dir()) / 'checkpoints' / '5c90dfd2-34c22ccb.th').is_file():
        raise FileNotFoundError('Missing local htdemucs_6s weights')
    random.seed(18)
    torch.manual_seed(18)
    net = get_model('htdemucs_6s').eval()
    mix, sr = sf.read(SOURCE, dtype='float32', always_2d=True)
    if sr != net.samplerate or mix.shape[1] != net.audio_channels:
        raise ValueError('Expected 44.1 kHz stereo mix')
    x = torch.from_numpy(mix.T.copy())
    ref = x.mean(0)
    dc, scale = ref.mean(), ref.std()
    if not (scale > 1e-7):
        raise ValueError('Empty mix')
    device = 'cuda' if torch.cuda.is_available() else 'cpu'
    print('1/3 separating:', device, flush=True)
    with torch.no_grad():
        stems = apply_model(net, ((x - dc) / scale)[None], device=device,
                            shifts=2, overlap=.45, split=True)
    # Reverse only the model's scaling. Never boost the stem to a target peak.
    piano = (stems[0, net.sources.index('piano')] * scale + dc).cpu().numpy().T
    peak = np.max(np.abs(piano))
    print('piano peak before headroom:', peak, flush=True)
    if piano.shape != mix.shape or not np.isfinite(peak) or peak < 1e-4:
        raise ValueError('Invalid piano estimate')
    if peak > .9:
        piano *= .9 / peak
    temp = WAV.with_suffix('.tmp.wav')
    sf.write(temp, piano, sr, subtype='PCM_24')
    temp.replace(WAV)


def check_audio(path):
    mix = sf.info(SOURCE)
    with sf.SoundFile(path) as audio:
        if (audio.samplerate, audio.channels, audio.frames) != (44100, 2, mix.frames):
            raise ValueError(f'Unexpected stem length or format: {path}')
        peak = max(float(np.max(np.abs(b))) for b in audio.blocks(44100, dtype='float32'))
        if not 1e-4 < peak < 1:
            raise ValueError(f'Silent or clipped stem: {path}')
        print(f'{path.name} {len(audio)} frames, {20*np.log10(peak):.2f} dBFS', flush=True)


def encode():
    temp = MP3.with_suffix('.tmp.mp3')
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', str(WAV),
                    '-b:a', '192k', str(temp)], check=True)
    check_audio(temp)
    temp.replace(MP3)
    print('2/3 encoded piano stem', flush=True)


def transcribe(source=WAV,target=AMT):
    sys.path.insert(0, str(BACKEND))
    import piano_amt

    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(source),
                                   '-f', 'f32le', '-ar', '16000', '-ac', '1', '-'])
    notes, pedals = piano_amt.transcribe_audio(np.frombuffer(raw, '<f4').copy())
    if not notes:
        raise ValueError('No piano attacks found')
    tmp = target.with_suffix('.tmp.json')
    tmp.write_text(json.dumps([notes, pedals]), encoding='utf-8')
    tmp.replace(target)
    print('3/3 candidates:', len(notes), 'notes,', len(pedals), 'pedals', flush=True)


def stale(target, source):
    return not target.exists() or target.stat().st_mtime_ns < source.stat().st_mtime_ns


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--refresh', action='store_true', help='rebuild the estimate and its derivatives')
    parser.add_argument('--check-only', action='store_true', help='verify without writing files')
    args = parser.parse_args()
    if not args.check_only and (args.refresh or stale(WAV, SOURCE)):
        separate()
    check_audio(WAV)
    if not args.check_only and (args.refresh or stale(MP3, WAV)):
        encode()
    check_audio(MP3)
    if not args.check_only and (args.refresh or stale(AMT, WAV)):
        transcribe()
    mix_amt = SOURCE.with_name('amt.json')
    if not args.check_only and (args.refresh or not mix_amt.exists()):
        transcribe(SOURCE,mix_amt)
    notes, pedals = json.loads(AMT.read_text(encoding='utf-8'))
    duration = sf.info(WAV).duration
    if not notes or any(event['start'] < 0 or event['start'] >= duration
                        for event in notes + pedals):
        raise ValueError('Missing or out-of-range AMT events')
    print('verified:', len(notes), 'notes,', len(pedals), 'pedal candidates')
