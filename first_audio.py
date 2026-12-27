"""First Love (BV1iAyfzHEpy) practice audio.

Outputs (local only, never committed):
  .local-work/first/piano.mp3    original cover track (from the video's audio stream)
  .local-work/first/piano-c.mp3  C-major practice copy: F# major bars 1-72 shifted +6
                                 (up a tritone) and G major bars 73-94 shifted +5
                                 (up a fourth). Both sections land on C major with the
                                 melody in the same octave; +6 (not -6) keeps the two
                                 C#1 notes (MIDI 25) inside the 88-key display.
"""
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / '.local-work' / 'first-viz' / 'first.m4a'
DEST = ROOT / '.local-work' / 'first'
MOD_AT = 195.177      # bar 73 downbeat, same boundary as first-chords.json keys
END = 263.006         # audio length of first.m4a


def ffmpeg(*args):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *map(str, args)], check=True)


def main():
    DEST.mkdir(parents=True, exist_ok=True)
    ffmpeg('-i', SRC, '-vn', '-ar', '44100', '-ac', '2', '-b:a', '192k', DEST / 'piano.mp3')
    segs = [('a', 0.0, MOD_AT, 2 ** (6 / 12)), ('b', MOD_AT, END - MOD_AT, 2 ** (5 / 12))]
    for name, start, dur, ratio in segs:
        raw = DEST / f'_c_{name}.wav'
        ffmpeg('-ss', f'{start:.3f}', '-t', f'{dur:.3f}', '-i', SRC, '-vn',
               '-af', f'rubberband=pitch={ratio:.8f}:transients=crisp:pitchq=quality,'
                      f'afade=t=in:d=0.01,afade=t=out:st={max(0, dur - 0.01):.3f}:d=0.01',
               '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', raw)
    ffmpeg('-i', DEST / '_c_a.wav', '-i', DEST / '_c_b.wav', '-filter_complex',
           '[0:a][1:a]concat=n=2:v=0:a=1', '-ar', '44100', '-b:a', '192k', DEST / 'piano-c.mp3')
    for name in 'ab':
        (DEST / f'_c_{name}.wav').unlink(missing_ok=True)
    print('complete', DEST, (DEST / 'piano.mp3').stat().st_size, (DEST / 'piano-c.mp3').stat().st_size)


if __name__ == '__main__':
    main()
