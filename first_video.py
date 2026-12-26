"""Sample the text overlays of the Bilibili First Love video.

Five regions are read at 10 fps and stored in .local-work/first-viz/video_text.npz:
  jp      Japanese subtitle line      (above the falling-note area)
  cn      Chinese subtitle line
  chord   chord name, bottom centre
  roman   roman numeral, bottom right
  key     key label, top right ("F# major" / "G major")
Each array is uint8 grayscale, shape (samples, height, width).
"""
import subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent / '.local-work'
SRC = ROOT / 'first-viz' / 'first.mp4'
OUT = ROOT / 'first-viz' / 'video_text.npz'
FPS = 10
REGIONS = {
    'jp':    (360, 360, 900, 404),
    'cn':    (360, 398, 900, 446),
    'chord': (520, 640, 760, 706),
    'roman': (1120, 640, 1280, 706),
    'key':   (1120, 112, 1270, 160),
}


def sample(name):
    x0, y0, x1, y1 = REGIONS[name]
    w, h = x1 - x0, y1 - y0
    args = ['ffmpeg', '-v', 'error', '-i', str(SRC), '-vf', f'fps={FPS},crop={w}:{h}:{x0}:{y0},format=gray',
            '-f', 'rawvideo', '-']
    raw = subprocess.check_output(args)
    n = len(raw) // (w * h)
    return np.frombuffer(raw[:n * w * h], np.uint8).reshape(n, h, w)


if __name__ == '__main__':
    arrays = {}
    for name in REGIONS:
        arrays[name] = sample(name)
        print(name, arrays[name].shape, flush=True)
    np.savez_compressed(OUT, **arrays)
    d = ROOT / 'first-viz' / 'ocr'
    d.mkdir(exist_ok=True)
    for i in range(0, len(arrays['chord'])):
        t = i / FPS
        for name in ('jp', 'cn'):
            im = Image.fromarray(arrays[name][i])
            im.resize((im.width * 3, im.height * 3), Image.LANCZOS).save(d / f'{name}_{i:05d}.png')
    print('saved', OUT, 'frames', len(arrays['chord']))
