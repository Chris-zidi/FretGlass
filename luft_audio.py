r"""Build the old Luft Hafen BGM stems and compare mix vs estimated piano AMT.

Run ..\hotel-california-chord-trainer\backend\.venv\Scripts\python.exe -B luft_audio.py
from FretGlass. Prepare the local source if missing with
yt-dlp --ignore-config --no-playlist -f "ba[ext=m4a]" -o ".local-work/luft/source.%(ext)s" "https://www.bilibili.com/video/BV1cA4y1o7TW/?p=1"
P1 (cid 737577677) is 102.864 s. P2 is a different arrangement.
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
FOLDER = CACHE / 'luft'
SOURCE = FOLDER / 'source.m4a'
NAMES = ('piano', 'guitar', 'drums', 'bass', 'other')
MIX = FOLDER / 'mix.wav'
RATE = 44100


def mixdown():
    # Source peaks near 0 dBFS. Leave headroom without loudness normalization.
    temp = MIX.with_suffix('.tmp.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-y', '-i', str(SOURCE),
                    '-map', '0:a:0', '-af', 'volume=-3dB', '-ar', str(RATE), '-ac', '2',
                    '-c:a', 'pcm_s24le', str(temp)], check=True)
    temp.replace(MIX)


def separate():
    os.environ['HF_HUB_OFFLINE'] = '1'
    sys.path.append(str(CACHE / 'audio' / 'Lib' / 'site-packages'))
    import torch
    from demucs.pretrained import get_model
    from demucs.apply import apply_model

    torch.hub.set_dir(str(CACHE / 'torch' / 'hub'))
    if not (Path(torch.hub.get_dir()) / 'checkpoints' / '5c90dfd2-34c22ccb.th').is_file():
        raise FileNotFoundError('Missing local htdemucs_6s weights')
    random.seed(18)
    torch.manual_seed(18)
    net = get_model('htdemucs_6s').eval()
    mix, sr = sf.read(MIX, dtype='float32', always_2d=True)
    if sr != net.samplerate or mix.shape[1] != net.audio_channels:
        raise ValueError('Expected 44.1 kHz stereo mix')
    x = torch.from_numpy(mix.T.copy())
    ref = x.mean(0)
    dc, scale = ref.mean(), ref.std()
    if not (scale > 1e-7):
        raise ValueError('Empty mix')
    device = 'cuda' if torch.cuda.is_available() else 'cpu'
    print('2/4 separating:', device, flush=True)
    with torch.no_grad():
        stems = apply_model(net, ((x - dc) / scale)[None], device=device,
                            shifts=2, overlap=.45, split=True)
    # Preserve the instrument levels and time base. Keep the sixth (vocals)
    # estimate out of the five instrumental stems; this is an instrumental BGM.
    for name in (*NAMES, 'vocals'):
        y = (stems[0, net.sources.index(name)] * scale + dc).cpu().numpy().T
        peak = np.max(np.abs(y))
        if y.shape != mix.shape or not np.isfinite(peak) or peak >= 1:
            raise ValueError(f'Invalid {name} stem: peak {peak}')
        print(name, 'peak', peak, 'rms', float(np.sqrt(np.mean(y**2))), flush=True)
        if name in NAMES:
            temp = FOLDER / f'{name}.tmp.wav'
            sf.write(temp, y, sr, subtype='PCM_24')
            temp.replace(FOLDER / f'{name}.wav')


def verify(path, frames):
    with sf.SoundFile(path) as f:
        if (f.samplerate, f.channels, len(f)) != (RATE, 2, frames):
            raise ValueError(f'Timebase mismatch: {path}')
        peak = max(float(np.max(np.abs(b))) for b in f.blocks(RATE, dtype='float32'))
        if not 1e-4 < peak < 1:
            raise ValueError(f'Silent or clipped stem: {path}')
        print(f'{path.name}: {len(f)} frames, {20 * np.log10(peak):.2f} dBFS', flush=True)


def encode(name, frames):
    temp = FOLDER / f'{name}.tmp.mp3'
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', str(FOLDER / f'{name}.wav'),
                    '-b:a', '192k', str(temp)], check=True)
    verify(temp, frames)
    temp.replace(FOLDER / f'{name}.mp3')


def transcribe(name):
    sys.path.insert(0, str(BACKEND))
    import piano_amt

    path = FOLDER / f'{name}.wav'
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(path),
                                   '-f', 'f32le', '-ar', '16000', '-ac', '1', '-'])
    notes, pedals = piano_amt.transcribe_audio(np.frombuffer(raw, '<f4').copy())
    if not notes:
        raise ValueError(f'No attacks found for {name}')
    tmp = FOLDER / f'{name}-amt.tmp.json'
    tmp.write_text(json.dumps([notes, pedals]), encoding='utf-8')
    tmp.replace(FOLDER / f'{name}-amt.json')
    print(name, 'candidates:', len(notes), 'notes,', len(pedals), 'pedals', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--refresh', action='store_true', help='recompute all estimates')
    parser.add_argument('--check-only', action='store_true', help='check existing outputs only')
    args = parser.parse_args()

    def needs_build(path, source):
        return not args.check_only and (args.refresh or not path.exists()
                                        or path.stat().st_mtime_ns < source.stat().st_mtime_ns)

    print('1/4 verifying P1 audio', flush=True)
    if not SOURCE.is_file():
        parser.error(f'Missing {SOURCE}; see --help')
    duration = float(subprocess.check_output([
        'ffprobe', '-v', 'error', '-show_entries', 'stream=duration', '-select_streams', 'a:0',
        '-of', 'csv=p=0', str(SOURCE)]))
    if abs(duration - 102.864) > .05:
        raise ValueError('Expected BV1cA4y1o7TW P1. Check the version before separating.')
    if needs_build(MIX, SOURCE):
        mixdown()
    frames = sf.info(MIX).frames
    if abs(frames / RATE - duration) > .03:
        raise ValueError('Decoded audio length does not match the source')
    verify(MIX, frames)
    if any(needs_build(FOLDER / f'{name}.wav', MIX) for name in NAMES):
        separate()
    print('3/4 verifying WAV and MP3 stems', flush=True)
    for name in ('mix', *NAMES):
        wav, mp3 = FOLDER / f'{name}.wav', FOLDER / f'{name}.mp3'
        if wav != MIX:
            verify(wav, frames)
        if needs_build(mp3, wav):
            encode(name, frames)
        else:
            verify(mp3, frames)
    print('4/4 piano and mix AMT', flush=True)
    for name in ('piano', 'mix'):
        output = FOLDER / f'{name}-amt.json'
        if needs_build(output, FOLDER / f'{name}.wav'):
            transcribe(name)
        notes, pedals = json.loads(output.read_text(encoding='utf-8'))
        if not notes or any(not 0 <= n['start'] < duration for n in notes + pedals):
            raise ValueError(f'Missing or out-of-range events: {output}')
        print(name, len(notes), 'notes,', len(pedals), 'pedals')


if __name__ == '__main__':
    main()
