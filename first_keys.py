"""Read the keyboard-highlight rows from the Bilibili First Love piano visualisation.

Every frame lights the keys whose notes sound. We sample one brightness value per
key and store it as two arrays (white 45 x T, black 31 x T) next to the video.
"""
import subprocess, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent / '.local-work'
SRC = ROOT / 'first-viz' / 'first.mp4'
OUT = ROOT / 'first-viz' / 'keys_raw.npz'
Y0, H = 462, 160

# White key borders found from the dark separators of row y=605; black centres from column medians.
WEDGES = [16, 43, 71, 98, 126, 154, 182, 209, 237, 265, 293, 320, 348, 376, 403, 431, 459, 487, 514, 542, 570,
          598, 625, 653, 681, 709, 737, 764, 792, 820, 847, 875, 903, 931, 958, 986, 1014, 1041, 1069, 1097,
          1125, 1152, 1180, 1208, 1235, 1263]
BCENTRES = [43, 98, 126, 182, 209, 237, 293, 320, 376, 403, 431, 487, 514, 570, 598, 625, 681, 709, 764, 792, 819,
            875, 903, 958, 986, 1014, 1069, 1097, 1152, 1180, 1208]


def runs():
    args = ['ffmpeg', '-v', 'error', '-i', str(SRC), '-vf', f'crop=1280:{H}:0:{Y0}', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-']
    proc = subprocess.Popen(args, stdout=subprocess.PIPE)
    size = 1280 * H * 3
    white, black = [], []
    while True:
        raw = proc.stdout.read(size)
        if len(raw) < size:
            break
        f = np.frombuffer(raw, np.uint8).reshape(H, 1280, 3).astype(np.float32)
        # Mean over RGB and the steady middle of each key (avoid rounded edges / glow at the top).
        wrow = f[580 - Y0:612 - Y0].mean(0)                  # (1280,3)
        brow = f[478 - Y0:548 - Y0].mean(0).mean(1)          # (1280,)
        white.append([wrow[a + 6:b - 5].mean(0) for a, b in zip(WEDGES[:-1], WEDGES[1:])])
        black.append([brow[c - 5:c + 6].mean() for c in BCENTRES])
    proc.wait()
    return np.array(white, np.float32), np.array(black, np.float32)


if __name__ == '__main__':
    w, b = runs()
    np.savez_compressed(OUT, white=w, black=b, wedges=WEDGES, bc=BCENTRES)
    print(w.shape, b.shape, 'frames', w.shape[0], 'seconds', w.shape[0] / 30)
