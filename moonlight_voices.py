r"""Estimate Moonlight I's three written voices from the aligned stereo take.

Run .\.local-work\audio\Scripts\python.exe -B moonlight_voices.py
after classical_audio.py and moonlight-live.json have been built. Original
playback uses piano.mp3, never the sum of these overlapping practice tracks.
"""
import argparse
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
import soundfile as sf
from scipy import ndimage, signal

from split_hands import shift_c

ROOT = Path(__file__).resolve().parent
FOLDER = ROOT / '.local-work' / 'moonlight'
VOICES = ('melody', 'arp', 'bass')
RATE, FFT, HOP = 44100, 8192, 882


def pitches(notes, bins):
    result = {}
    for midi in {n['m'] for n in notes}:
        profile = np.zeros(len(bins), 'f')
        f = 440 * 2 ** ((midi-69)/12)
        # Allow slightly stretched, detuned piano partials.
        for k in range(1, min(32, int(16000/f))+1):
            center = k*f*(1+.00006*(k*k-1))
            width = 6 + center*(.009+.00008*k*k)
            a,b = bins.searchsorted([center-4*width, center+4*width])
            profile[a:b] += np.exp(-.5*((bins[a:b]-center)/width)**2)/k**1.22
        result[midi] = profile
    return result


def masks(notes, profiles, bins, t, duration):
    weights = np.zeros((3,len(bins),len(t)), 'f')
    activity = np.zeros((3,len(t)), 'f')
    for n in notes:
        if n['t'] > t[-1]+.13 or n['e'] < t[0]-5:
            continue
        # A single key can belong to the sustained melody and a short
        # triplet. Give both stems its attack, but let each decay separately.
        for layer in n.get('layers', [n['layer']]):
            voice = VOICES.index(layer)
            variant = n.get(layer, n)
            end = variant['e']
            last = end > duration-5
            if last:
                end = duration
            a,b = t.searchsorted([n['t']-.13, end+1.2])
            dt = t[a:b]-n['t']
            amp = np.clip(1+dt/.10, 0, 1)**2 * (variant['vel']/50)**1.2
            amp *= np.exp(-np.maximum(dt,0)*(.38 if layer=='bass' else .68)
                          -4.2*np.maximum(t[a:b]-end,0))
            if last:
                amp = np.maximum(amp, .05*(dt>0))
            weights[voice,:,a:b] += profiles[n['m']][:,None]*amp.astype('f')
            activity[voice,a:b] += amp
    # Soft harmonic competition preserves the original stereo phase and
    # shares diffuse room sound only among voices actually playing.
    total = activity.sum(axis=0)
    floor = (.0035/(1+bins[:,None]/1500)*(total+.0001)).astype('f')
    denom = weights.sum(axis=0)+floor
    for i in range(3):
        prior = activity[i]/(total+1e-8)
        mask = (weights[i]+floor*prior)/denom
        yield ndimage.gaussian_filter(mask,(.62,.95))


def separate(notes, x):
    chunk = RATE*8
    bins = np.fft.rfftfreq(FFT,1/RATE)
    profiles = pitches(notes, bins)
    out = np.empty((3,len(x),2), 'f')
    for start in range(0,len(x),chunk):
        lo,hi = max(0,start-RATE), min(start+chunk+RATE,len(x))
        _,t,z = signal.stft(x[lo:hi].T,RATE,nperseg=FFT,noverlap=FFT-HOP)
        length = min(chunk,len(x)-start)
        for i,mask in enumerate(masks(notes,profiles,bins,t+lo/RATE,len(x)/RATE)):
            _,y = signal.istft(z*mask,RATE,nperseg=FFT,noverlap=FFT-HOP)
            out[i,start:start+length] = y.T[start-lo:start-lo+length]
        if start%(chunk*6)==0:
            print('separate', round(100*start/len(x)), '%', flush=True)
    return out


def encode(item):
    name, pcm, staging = item
    tmp = staging / (name+'.wav')
    sf.write(tmp, pcm, RATE, subtype='FLOAT')
    for suffix, steps in [('',0),('-c',-1)]:
        dest = staging / (name+suffix+'.mp3')
        shift_c(tmp, dest, steps)
        verify(dest,len(pcm))


def verify(path, expected):
    peak = np.zeros(2)
    count = 0
    with sf.SoundFile(path) as src:
        if src.channels!=2 or src.samplerate!=RATE:
            raise ValueError(path)
        for block in src.blocks(blocksize=RATE,dtype='float32'):
            peak = np.maximum(peak, np.abs(block).max(axis=0))
            count += len(block)
    if count!=expected or not np.all((peak>.001)&(peak<1)):
        raise ValueError((path,count,peak))
    print(path.name, count, 'frames', round(20*np.log10(peak.max()),2), 'dBFS', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check-only', action='store_true')
    args = parser.parse_args()
    src = FOLDER / 'piano.wav'
    if args.check_only:
        for name in VOICES:
            for suffix in ('','-c'):
                verify(FOLDER/(name+suffix+'.mp3'),sf.info(src).frames)
        return
    notes = json.loads((ROOT/'moonlight-live.json').read_bytes())['notes']
    x,sr = sf.read(src,dtype='float32',always_2d=True)
    if sr!=RATE or x.shape[1]!=2:
        raise ValueError('Expected 44100 Hz stereo')
    out = separate(notes,x)
    with TemporaryDirectory(dir=FOLDER) as staging:
        staging = Path(staging)
        with ThreadPoolExecutor(max_workers=3) as pool:
            list(pool.map(encode,[(k,y,staging) for k,y in zip(VOICES,out)]))
        for path in staging.glob('*.mp3'):
            path.replace(FOLDER/path.name)


if __name__=='__main__':
    main()
