r"""Build full-speed piano recordings from the cached performances.

Run .\.local-work\audio\Scripts\python.exe -B classical_audio.py [song ...]
from FretGlass. No score conversion, hand separation or source downloading.
"""
import argparse
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf

from split_hands import shift_c

CACHE = Path(__file__).resolve().parent / '.local-work'
# Tuple fields are source, start, end (seconds), gain (dB), C shift (semitones).
# Remove the measured silent lead-in from the Musopen recording.
# The Chopin AAC peaks above 0 dBFS after resampling. Reserve headroom
# for encoding without limiting, changing dynamics or trimming the take.
TAKES = {
    'moonlight': ('moonlight/full-source.ogg', 4.2, None, 10, -1),
    'chopin-full': ('chopin/BV1EQUUzkEVd.m4a', 0, None, -1.5, -3),
    'bach': ('bach/source.m4a', 0, None, 0, -2),
    # BV1Mh411t7nY: both hands at normal speed. Keep the final decay,
    # then cut during the fade to black before the separate-hand lessons.
    'genshin': ('genshin/source.m4a', 7.7, 138.5, 10, -2),
    # BV1JW411D7rX: keep the whole ensemble recording, already in C.
    # A static 2 dB reduction leaves headroom for AAC to MP3 conversion.
    'date': ('date/source.m4a', 0, None, -2, 0),
}


def render(song):
    path, start, end, gain, shift = TAKES[song]
    source = CACHE / path
    if not source.is_file():
        raise FileNotFoundError(source)
    folder = CACHE / song
    folder.mkdir(parents=True, exist_ok=True)
    raw = folder / 'piano.wav'
    temp = raw.with_suffix('.tmp.wav')
    trim = f'atrim=start={start}' + (f':end={end}' if end is not None else '')
    subprocess.run([
        'ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', str(source),
        '-map', '0:a:0', '-af', f'{trim},asetpts=PTS-STARTPTS,volume={gain}dB',
        '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s24le', str(temp)
    ], check=True)
    temp.replace(raw)
    print(f'{song} 1/3  {raw.name}', flush=True)
    shift_c(raw, folder / 'piano.mp3', 0)
    print(f'{song} 2/3  piano.mp3', flush=True)
    shift_c(raw, folder / 'piano-c.mp3', shift)
    print(f'{song} 3/3  piano-c.mp3 ({shift})', flush=True)


def verify(song):
    path, start, end, _, _ = TAKES[song]
    if end is None:
        end = float(subprocess.check_output([
            'ffprobe', '-v', 'error', '-select_streams', 'a:0',
            '-show_entries', 'stream=duration', '-of', 'csv=p=0', str(CACHE / path)
        ]))
    duration = end - start
    frames = None
    for name in ('piano.wav', 'piano.mp3', 'piano-c.mp3'):
        dest = CACHE / song / name
        # Count decoded samples. The MP3 container includes encoder padding.
        peak = np.zeros(2)
        count = 0
        with sf.SoundFile(dest) as audio:
            if (audio.samplerate, audio.channels) != (44100, 2):
                raise ValueError(f'Unexpected audio format: {dest}')
            for block in audio.blocks(blocksize=44100, dtype='float32'):
                count += len(block)
                peak = np.maximum(peak, np.abs(block).max(axis=0))
        if abs(count / 44100 - duration) > .05 or (frames is not None and count != frames):
            raise ValueError(f'Duration mismatch: {dest}')
        if not np.all((peak > .001) & (peak < 1)):
            raise ValueError(f'Silent or clipped channel: {dest}, {peak}')
        frames = count
        print(f'{song} {name}: {count / 44100:.4f}s, peak {20*np.log10(peak.max()):.2f} dBFS')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('songs', nargs='*', metavar='SONG',
                        help='default: ' + ', '.join(TAKES))
    parser.add_argument('--check-only', action='store_true', help='verify existing renders without rewriting them')
    args = parser.parse_args()
    for name in args.songs or TAKES:
        if name not in TAKES:
            parser.error(f'Unknown song: {name}')
        if not args.check_only:
            render(name)
        verify(name)
