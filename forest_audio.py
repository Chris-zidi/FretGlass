"""BV1rm421W7jp. Build practice audio using the cached 44.1 kHz stereo WAVs.

Run with no flags to build everything, --main for the four song files, or
--hands for all 16 parts. Use --reassign if only hand allocation changed.
No online requests.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import subprocess

import numpy as np
import soundfile as sf

from split_hands import separate

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / '.local-work' / 'forest'
PARTS = ROOT / '.local-work' / 'hands' / 'forest'
SCORE = ROOT / 'forest.json'
RATE = 44100
FRAMES = 6754944
SHIFT = -1  # Db major to C major


def verify(path):
    samples, rate = sf.read(path, dtype='float32', always_2d=True)
    if rate != RATE or samples.shape != (FRAMES, 2):
        raise ValueError(f'{path.name}: unexpected audio cut {samples.shape} @ {rate}')
    peak = np.abs(samples).max()
    if not .005 < peak < 1 or not np.isfinite(samples).all():
        raise ValueError(f'{path.name}: silent or clipped, peak {peak}')
    onset = np.argmax(np.max(np.abs(samples), axis=1) > peak * .01) / RATE
    if onset < .63 or (path.parent == SOURCE and onset > .75):
        raise ValueError(f'{path.name}: first attack at {onset:.4f}s, check the source')
    print(f'{path.name}: onset {onset:.4f}s, duration {len(samples)/RATE:.4f}s, peak {peak:.3f}', flush=True)


def build_main():
    # The player calls the original vocal mix "piano" for compatibility.
    for src, name in [('mix', 'piano'), ('backing', 'backing')]:
        wav = SOURCE / f'{src}.wav'
        verify(wav)
        for suffix in ['', '-c']:
            mp3 = SOURCE / f'{name}{suffix}.mp3'
            tmp = mp3.with_suffix('.tmp.mp3')
            filters = []
            if suffix:
                filters = ['-af', f'rubberband=pitch={2**(SHIFT/12):.10f}:transients=crisp:pitchq=quality,'
                                   f'apad=whole_len={FRAMES},atrim=end_sample={FRAMES}']
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), *filters,
                            '-ar', str(RATE), '-ac', '2', '-b:a', '192k', str(tmp)], check=True)
            verify(tmp)
            tmp.replace(mp3)


def build_hands(*, reassign=False):
    # The isolated piano stem loses much of the bass. Start from the vocal-free
    # backing and use the score to keep harmonics belonging to each hand.
    wav = SOURCE / 'backing.wav'
    verify(wav)
    score = json.loads(SCORE.read_text(encoding='utf-8'))
    notes = score if isinstance(score, list) else score['notes']
    if not notes or abs(min(n['t'] for n in notes) - .690) > .1 or max(n['bar'] for n in notes) != 68:
        raise ValueError('Expected the complete BV1rm421W7jp score (68 bars)')

    def render(by_pitch):
        for strict in [True, False]:
            separate(wav, SCORE, PARTS, SHIFT, by_pitch=by_pitch, strict=strict)
            for hand in (['low', 'high'] if by_pitch else ['left', 'right']):
                for transposed in ['', '-c']:
                    name = hand + ('-clean' if strict else '') + transposed
                    verify(PARTS / f'{name}.mp3')

    if reassign:
        render(False)  # pitch clusters depend on pitch and time only
    else:
        with ThreadPoolExecutor(max_workers=2) as pool:
            list(pool.map(render, [False, True]))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--main', action='store_true')
    mode.add_argument('--hands', action='store_true')
    mode.add_argument('--reassign', action='store_true')
    args = parser.parse_args()
    if not args.hands and not args.reassign:
        build_main()
    if not args.main:
        build_hands(reassign=args.reassign)
