"""Extract the recorded lead of BV1Bw4m1k7N5 with the checked video TAB.

Run in FretGlass with .local-work/audio/Scripts/python.exe -B hotel_video_audio.py.
No oscillators or rendered MIDI. The score only controls a smooth attenuation
mask on the guitar stem. Keep the original silent lead-in and the chord decay.
"""
from pathlib import Path
import argparse
import json
import subprocess

import numpy as np
import soundfile as sf
from scipy import signal
from scipy.ndimage import gaussian_filter1d

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / '.local-work' / 'hotel'
RATE, WINDOW, HOP = 44100, 3072, 256
FFT = dict(fs=RATE, nperseg=WINDOW, noverlap=WINDOW-HOP)


def guitar_stem(video, refresh):
    """Use the existing separation, or rebuild from the matching local video."""
    wav, stem = CACHE / 'bv.wav', CACHE / 'bvguitar.wav'
    if refresh or not wav.exists():
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(video),
                        '-map', '0:a:0', '-ac', '2', '-ar', str(RATE), str(wav)], check=True)
        refresh = True
    if refresh or not stem.exists():
        from red_audio import separate
        print('  htdemucs_6s ...', flush=True)
        wave, sr = sf.read(wav, dtype='float32')
        if sr != RATE or wave.shape[1] != 2:
            raise ValueError('Expected stereo 44.1 kHz input')
        sf.write(stem, separate(wave), RATE)
    ref = sf.info(wav)
    x, sr = sf.read(stem, dtype='float32', always_2d=True)
    if ref.samplerate != sr or sr != RATE or len(x) != ref.frames:
        raise ValueError('Stale guitar stem. Re-run with --refresh.')
    # The two channels of this recording are effectively identical (r > .9999).
    return x.mean(axis=1)


def follow_pitch(spectrum, pitch):
    """Fine-tune each score pitch using nearby recorded harmonic peaks."""
    offsets = np.arange(-1.2, 1.21, .08, dtype='float32')
    harmonics = np.arange(1, 8, dtype='float32')
    candidates = 440 * np.exp2((pitch[:, None] - 69 + offsets) / 12)
    bins = np.rint(candidates[:, :, None] * harmonics * WINDOW / RATE).astype(int)
    bins = np.minimum(bins, len(spectrum)-1)
    support = np.abs(spectrum[bins, np.arange(len(pitch))[:, None, None]])
    score = (support / np.sqrt(harmonics)).sum(axis=-1)
    score *= np.exp(-.5*(offsets/.68)**2)
    shift = offsets[gaussian_filter1d(score, 1.1, axis=0).argmax(axis=1)]
    return 440 * np.exp2((pitch - 69 + gaussian_filter1d(shift, 1.35)) / 12)


def protect_overtones(spectrum, freq, harmonic):
    """Preserve strong unscored partials during releases and string changes."""
    power = np.abs(spectrum)**2
    lo, hi = np.searchsorted(freq[:, 0], [320, 1530])
    peak = lo + power[lo:hi].argmax(axis=0)
    frames = np.arange(len(peak))
    local = power[peak-1, frames] + power[peak, frames] + power[peak+1, frames]
    fraction = local / (power.sum(axis=0) + 1e-10)
    keep = (fraction > .18) & (harmonic[peak, frames] < .8)
    if np.any(keep):
        center = freq[peak[keep], 0]
        # A concentrated spectral peak can outlive a written note by a few
        # frames. Preserve that band without opening the entire accompaniment.
        delta = freq - np.maximum(1, np.rint(freq / center)) * center
        strength = np.interp(fraction[keep], [.18, .37], [0, .93])
        partials = strength * np.exp(-.5 * (delta / (18 + .014*freq))**2)
        harmonic[:, keep] = np.maximum(harmonic[:, keep], partials)


def isolate(stem, notes):
    f, times, z = signal.stft(stem, **FFT)
    freq = f.astype('float32')[:, None]
    mask = np.zeros(z.shape, dtype='float32', order='F')
    last = max(n['e'] for n in notes)
    for n in notes:
        a, b = n['t'], n['e']
        # The last palm-muted chord rings into the fade. Do not gate its decay.
        ending = b == last
        i, j = np.searchsorted(times, [a-.070, times[-1]+1 if ending else b+.55])
        t = times[i:j]
        u = (t-a)/(b-a)
        gate = np.interp(t, [a-.070, a-.018], [0, 1])
        if not ending:
            gate *= np.exp(-np.maximum(0, t-b)/.135)
        if n.get('dead'):
            gain = .84 * gate
        else:
            pitch = np.full(len(t), n['m'], dtype='float32')
            for key in ('bend', 'slide'):
                if n.get(key):
                    pitch += np.interp(u, *zip(*n[key]))
            hz = follow_pitch(z[:, i:j], pitch)
            # A fast slide sweeps a wider band within one analysis window.
            motion = np.minimum(.075, 2.5 * np.abs(np.gradient(hz))/hz)
            width = 16 + freq * (.017 + motion)
            distance = freq - np.maximum(1, np.rint(freq / hz)) * hz
            harmonic = np.exp(-.5 * (distance / width)**2)
            protect_overtones(z[:, i:j], freq, harmonic)
            # Let the noisy pick transient and uncertain notes through gently.
            floor = (.16 if n.get('review') else .045) + .28*np.exp(-.5*((t-a)/.023)**2)
            gain = (floor + (1-floor)*harmonic) * gate
        # Max keeps overlapping tails and simultaneous frets without adding gain.
        np.maximum(mask[:, i:j], gain, out=mask[:, i:j])
    gaussian_filter1d(mask, 1.55, axis=1, output=mask)
    mask *= np.interp(freq, [0, 70, 110], [0, .04, 1])
    z *= mask
    del mask
    _, solo = signal.istft(z, **FFT)
    return solo[:len(stem)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    default = CACHE/'BV1Bw4m1k7N5.mp4'
    parser.add_argument('video', nargs='?', type=Path, default=default,
                        help='local BV1Bw4m1k7N5.mp4, a new path rebuilds the cache')
    parser.add_argument('--refresh', action='store_true', help='decode and separate again')
    args = parser.parse_args()
    CACHE.mkdir(exist_ok=True, parents=True)
    chart = json.loads((ROOT/'hotel-video.json').read_text(encoding='utf-8-sig'))
    print('1/3 Read or separate guitar', flush=True)
    stem = guitar_stem(args.video, args.refresh or args.video.resolve() != default)
    if abs(len(stem)/RATE-chart['duration']) > .002:
        raise ValueError('Video and score durations do not match')
    print('2/3 Follow lead harmonics', flush=True)
    solo = isolate(stem, chart['notes'])
    print('3/3 Encode and check MP3', flush=True)
    out = CACHE/'bv-solo.mp3'
    temp = CACHE/'bv-solo.next.mp3'
    solo *= .83 / np.max(np.abs(solo))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE),
                    '-ac', '1', '-i', 'pipe:0', '-c:a', 'libmp3lame', '-b:a', '192k',
                    str(temp)], input=solo.astype('<f4').tobytes(), check=True)
    decoded, sr = sf.read(temp, dtype='float32')
    if sr != RATE or decoded.shape != solo.shape or not 0 < np.max(abs(decoded)) < 1:
        raise ValueError('Encoded length, sample rate or peak mismatch')
    temp.replace(out)
    print(f'{out} | {len(decoded)} frames | {len(decoded)/sr:.6f}s | peak {np.max(abs(decoded)):.3f}')


if __name__ == '__main__':
    main()
