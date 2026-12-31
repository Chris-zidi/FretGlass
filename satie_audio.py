r"""Prepare Olga Scheps's Gymnopédie No. 1 (BV1m4411k793, cid 116078758).

Run in FretGlass with the existing piano_amt environment. Only the audio under
.local-work/satie is local. The first video is the notation reference only.

yt-dlp --ignore-config --no-playlist -f "ba[ext=m4a]" -o ".local-work/satie/source.%(ext)s" "https://www.bilibili.com/video/BV1m4411k793/"
..\hotel-california-chord-trainer\backend\.venv\Scripts\python.exe -B satie_audio.py
..\hotel-california-chord-trainer\backend\.venv\Scripts\python.exe -B satie_audio.py --check-only --browser
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
import soundfile as sf
from scipy.signal import correlate

ROOT = Path(__file__).resolve().parent
WORK = ROOT / '.local-work' / 'satie'
SOURCE = WORK / 'source.m4a'
WAV = WORK / 'piano.wav'
DIRECT = WORK / 'performance.m4a'
FALLBACK = WORK / 'piano.mp3'
TRANSPOSED = WORK / 'piano-c.mp3'
AMT = WORK / 'amt.json'
RATE = 44100
DIGEST = '9939fb618984565aa0c69a39f637be1202b31963c16ea8f8862d05445637b6a5'
# The first attack is at 0.694 s, the last at 180.945 s. Preserve the
# complete decay through 190.009 s. Only digital silence follows this cut.
STOP = '190.100'
PROBES = (1.5, 50, 94, 147, 181)


def ffmpeg(src):
    return ['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', str(src)]


def pcm(path, rate=RATE):
    raw = subprocess.check_output(ffmpeg(path) + ['-ac', '1', '-ar', str(rate), '-f', 'f32le', '-'])
    return np.frombuffer(raw, '<f4').copy()


def prepare(force):
    def encode(src, dst, *args):
        if not force and dst.exists() and dst.stat().st_mtime >= src.stat().st_mtime:
            return
        temp = dst.with_suffix('.tmp' + dst.suffix)
        subprocess.run(ffmpeg(src) + [*args, str(temp)], check=True)
        temp.replace(dst)

    # Keep the original compressed packets on the primary route. Analysis
    # and compatibility audio use a decoded PCM copy with the same t=0.
    encode(SOURCE, DIRECT, '-map', '0:a:0', '-t', STOP, '-c:a', 'copy', '-movflags', '+faststart')
    encode(SOURCE, WAV, '-t', STOP, '-ac', '2', '-ar', str(RATE), '-c:a', 'pcm_s24le')
    encode(WAV, FALLBACK, '-b:a', '192k')
    count = sf.info(WAV).frames
    shift = f'rubberband=pitch={2**(-2/12):.16f}:transients=crisp:pitchq=quality'
    encode(WAV, TRANSPOSED, '-af', f'{shift},apad=whole_len={count},atrim=end_sample={count}', '-b:a', '192k')
    if force or not AMT.exists() or AMT.stat().st_mtime < WAV.stat().st_mtime:
        sys.path.insert(0, str(ROOT.parent / 'hotel-california-chord-trainer' / 'backend'))
        import piano_amt
        notes, pedals = piano_amt.transcribe_audio(pcm(WAV, 16000))
        if not notes or not pedals:
            raise ValueError('No piano notes or pedals detected')
        tmp = AMT.with_suffix('.tmp.json')
        tmp.write_text(json.dumps([notes, pedals]), encoding='utf-8')
        tmp.replace(AMT)


def validate():
    if sf.info(WAV).samplerate != RATE or sf.info(WAV).channels != 2:
        raise ValueError('Expected stereo, 44.1 kHz')
    src = pcm(SOURCE)
    wav = pcm(WAV)
    if abs(len(wav)/RATE-float(STOP)) > .001 or np.max(np.abs(src[len(wav):])) > 1e-7:
        raise ValueError('Unexpected trim or non-silent tail')
    durations = {}
    for file in (DIRECT, FALLBACK, TRANSPOSED):
        data = pcm(file)
        durations[file.name] = len(data)/RATE
        if abs(len(data)-len(wav)) > .005*RATE or np.max(np.abs(data)) > 1:
            raise ValueError(f'Invalid length or level in {file.name}')
        if file == TRANSPOSED:
            # G2 in the first bar transposes to F2.
            strike = data[round(.75*RATE):round(1.3*RATE)]
            band = np.abs(np.fft.rfft(strike*np.hanning(len(strike)), n=RATE))
            if abs(np.argmax(band[60:130])+60-87.31)>2:
                raise ValueError('Check the D to C shift')
            continue
        for when in PROBES:
            start = int(when*RATE)
            ref = wav[start:start+RATE]
            test = data[start-2304:start+RATE+2304]
            cross = correlate(test, ref, 'valid')
            corr = cross / np.sqrt((ref@ref)*correlate(test**2, np.ones_like(ref), 'valid'))
            delay = int(np.argmax(corr)) - 2304
            if abs(delay) > .005*RATE or corr.max() < .995:
                raise ValueError(f'{file.name} at {when}s, lag {delay} samples, r={corr.max()}')
    notes, pedals = json.loads(AMT.read_bytes())
    if notes[0]['midi'] != 43 or abs(notes[0]['start'] - .694) > .05:
        raise ValueError('Expected G2 at the opening')
    print('Decoding OK', durations, flush=True)
    print(len(notes), 'piano candidates,', len(pedals), 'pedal candidates, attacks',
          notes[0]['start'], 'to', notes[-1]['start'], flush=True)
    return dict(bvid='BV1m4411k793', cid=116078758, artist='Olga Scheps', sha256=DIGEST,
                sourceSeconds=len(src)/RATE, start=0, duration=round(len(wav)/RATE, 3),
                durationByFile=durations, rate=RATE, transpose=-2, key='D', original='performance.m4a')


def chrome_check():
    # Decode both paths in a fresh headless Chrome page. No server restart,
    # credentials or file uploads are required for a local file input.
    js = r"""
const {chromium}=require('playwright-core')
const path=require('node:path')
;(async()=>{
 const base=path.resolve('.local-work/satie')
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage()
  await page.setContent('<input type=file multiple>')
  const names=['piano.wav','performance.m4a','piano.mp3']
  await page.locator('input').setInputFiles(names.map(f=>path.join(base,f)))
  const result=await page.evaluate(async probes=>{
   const rate=44100,ctx=new AudioContext({sampleRate:rate}),rows=[]
   let ref
   for(const file of document.querySelector('input').files){
    const tag=new Audio(),url=URL.createObjectURL(file)
    await new Promise((resolve,reject)=>{
     tag.onloadedmetadata=resolve
     tag.onerror=()=>reject(new Error('codec unavailable'))
     tag.src=url
    })
    const buf=await ctx.decodeAudioData(await file.arrayBuffer())
    if(buf.numberOfChannels!==2||Math.abs(tag.duration-190.100)>.005)throw Error(file.name)
    const x=buf.getChannelData(0),lags=[]
    if(!ref)ref=x
    else for(const sec of probes){
     const start=Math.floor(sec*rate)
     let max=-1,delay=0
     for(let d=-2304;d<=2304;d++){
      let xx=0,xy=0,yy=0
      for(let n=start;n<start+8192;n+=3){
       const a=ref[n],c=x[n+d]
       xx+=a*a;xy+=a*c;yy+=c*c
      }
      const r=xy/Math.sqrt(xx*yy)
      if(r>max){max=r;delay=d}
     }
     if(max<.995||Math.abs(delay)>.005*rate)throw Error(file.name+' offset at '+sec)
     lags.push(delay)
    }
    URL.revokeObjectURL(url)
    rows.push({name:file.name,duration:tag.duration,lags})
   }
   await ctx.close()
   return rows
  },PROBES)
  console.log('Chrome OK',JSON.stringify(result))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
"""
    subprocess.run(['node', '-'], input=js.replace('PROBES', json.dumps(PROBES)),
                   text=True, cwd=ROOT, check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--check-only', action='store_true')
    group.add_argument('--refresh', action='store_true')
    parser.add_argument('--browser', action='store_true')
    args = parser.parse_args()
    if not SOURCE.exists() or hashlib.sha256(SOURCE.read_bytes()).hexdigest() != DIGEST:
        parser.error('Missing or different BV1m4411k793 source. Check the performance before rebuilding.')
    if not args.check_only:
        prepare(args.refresh)
    info = validate()
    if args.browser:
        chrome_check()
    if not args.check_only:
        (WORK / 'metadata.json').write_text(json.dumps(info, indent=2), encoding='utf-8')


if __name__ == '__main__':
    main()
