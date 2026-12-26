"""Build the Lilac strings/pad part from the 'other' stem of htdemucs_6s.

Run with a Python that has basic-pitch (the project's trainer env):
  "D:/项目库/1. Tool/hotel-california-chord-trainer/backend/.venv/Scripts/python.exe" -X utf8 strings_lilac.py

Inputs (all inside .local-work, never committed):
  --other     .local-work/lilac-sep/other.wav      other stem (htdemucs_6s, GPU, shifts=2)
  --analysis  .local-work/lilac/analysis.json      bar grid (rows[].at) + piano notes for bleed removal
  --out       .local-work/lilac/strings.json       data consumed by the strings panel (band.js)

Method: Basic Pitch (polyphonic, pad-tuned thresholds) -> drop short notes and notes that coincide
with a transcribed piano note (cross-talk) -> attach each note to the bar grid -> keep notes as
estimates. Nothing here claims a real score; UI labels the panel as model estimate.
"""
import argparse, json, os, shutil, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ap = argparse.ArgumentParser()
ap.add_argument('--other', default=str(HERE / '.local-work/lilac-sep/other.wav'))
ap.add_argument('--analysis', default=str(HERE / '.local-work/lilac/analysis.json'))
ap.add_argument('--out', default=str(HERE / '.local-work/lilac/strings.json'))
ap.add_argument('--min-dur', type=float, default=0.32)
ap.add_argument('--bleed-window', type=float, default=0.14)
ap.add_argument('--tonic', type=int, default=9, help='movable-do tonic pitch class (Lilac uses A = 9)')
args = ap.parse_args()

from basic_pitch.inference import predict
try:
    from basic_pitch import ICASSP_2022_MODEL_PATH as MODEL
except Exception:
    MODEL = None

tmpd = tempfile.mkdtemp(prefix='bp_str_')
tmp = os.path.join(tmpd, 'in.wav')
shutil.copyfile(args.other, tmp)
# Same pads-friendly thresholds as trainer's melody.py "piano" preset (no melodia trick,
# wide range, short minimum) so sustained string notes survive and vibrato stays one note.
kw = dict(onset_threshold=0.5, frame_threshold=0.3, minimum_note_length=58,
          minimum_frequency=28, maximum_frequency=4200, melodia_trick=False)
try:
    _, _, events = predict(tmp, MODEL, **kw)
except TypeError:
    _, _, events = predict(tmp, MODEL)
finally:
    shutil.rmtree(tmpd, ignore_errors=True)

raw = []
for e in events:
    midi = int(e[2]); start = round(float(e[0]), 3); dur = round(float(e[1] - e[0]), 3)
    raw.append(dict(m=midi, t=start, e=round(start + dur, 3), dur=dur,
                    vel=int(round(float(e[3]) * 127))))

# Clean: merge same-pitch fragments separated by <= 0.10 s, drop < 0.08 s noise.
raw.sort(key=lambda n: (n['t'], n['m']))
merged = []
for n in raw:
    hit = next((m for m in reversed(merged[-12:]) if m['m'] == n['m'] and n['t'] - m['e'] <= 0.10), None)
    if hit:
        hit['e'] = round(max(hit['e'], n['e']), 3); hit['dur'] = round(hit['e'] - hit['t'], 3); hit['vel'] = max(hit['vel'], n['vel'])
    else:
        merged.append(dict(n))
raw = [n for n in merged if n['dur'] >= 0.08]

analysis = json.loads(Path(args.analysis).read_text(encoding='utf8'))
rows = analysis['rows']
duration = float(analysis['duration'])
starts = [r['at'] for r in rows] + [duration]
piano = [(n['m'], n['t']) for n in analysis.get('notes', [])]

def piano_bleed(n):
    return any(pm == n['m'] and abs(pt - n['t']) < args.bleed_window for pm, pt in piano)

kept, dropped = [], []
for n in raw:
    bleed = piano_bleed(n)
    # Short coincident notes are piano bleed; long coincident notes can still be real strings.
    if n['dur'] < args.min_dur or (bleed and n['dur'] < 0.75):
        dropped.append(dict(n, bleed=bleed)); continue
    kept.append(dict(n, bleed=bleed))

names = 'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ')
degs = ['1', '♭2', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7']
bars = []
for i, r in enumerate(rows):
    b0, b1 = starts[i], starts[i + 1]
    bars.append(dict(bar=i + 1, at=round(b0, 3), end=round(b1, 3), chord=None, notes=[]))
for n in kept:
    t = n['t']
    i = max(0, min(len(rows) - 1, next((k for k in range(len(rows)) if starts[k] <= t < starts[k + 1]), len(rows) - 1)))
    # Basic Pitch onsets can land a few tens of ms before the bar line; snap them to the coming bar.
    snap = i + 1 < len(rows) and starts[i + 1] - t <= 0.09
    if snap:
        i += 1
    b = bars[i]
    tt = b['at'] if snap else t
    b['notes'].append(dict(
        m=n['m'], name=names[n['m'] % 12] + str(n['m'] // 12 - 1),
        deg=degs[(n['m'] - args.tonic + 12) % 12],
        t=round(tt - b['at'], 3), e=round(min(n['e'], b['end'] + 6) - b['at'], 3), dur=n['dur'],
        frac=round((tt - b['at']) / max(0.001, b['end'] - b['at']), 3),
        vel=n['vel'], bleed=n['bleed'],
    ))

for a, b in zip(bars, bars[1:]):
    if b['notes']:
        a['end_next'] = b['at']

# Notes sounding during each bar (including ones that started earlier and are still held).
for i, b in enumerate(bars):
    b0, b1 = b['at'], b['end']
    act = []
    fresh = {n['m'] for n in kept if b0 - 0.05 <= n['t'] < b1 - 0.05}
    for n in kept:
        if n['t'] < b1 - 0.05 and n['e'] > b0 + 0.15:
            # A re-attack of the same pitch in this bar replaces the carried note.
            if n['t'] < b0 - 0.05 and n['m'] in fresh:
                continue
            act.append(dict(
                m=n['m'], name=names[n['m'] % 12] + str(n['m'] // 12 - 1),
                deg=degs[(n['m'] - args.tonic + 12) % 12],
                x=round(max(0.0, min(0.92, (n['t'] - b0) / max(0.001, b1 - b0))), 3),
                carry=bool(n['t'] < b0 - 0.05),
                hold=round((min(n['e'], b1) - max(n['t'], b0)) / max(0.001, b1 - b0), 3),
                dur=n['dur'], vel=n['vel'],
            ))
    act.sort(key=lambda r: r['m'])
    b['active'] = act

guitar = None
guitar_path = HERE / '.local-work/lilac-sep/guitar.wav'
if guitar_path.exists():
    import soundfile as sf, numpy as np
    g, sr = sf.read(str(guitar_path), dtype='float32')
    gm = g.mean(1) if g.ndim > 1 else g
    m, s = sf.read(args.other, dtype='float32'); mm = m.mean(1) if m.ndim > 1 else m
    def rms(x): return float(20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12))
    seg = 2 * sr
    guitar = dict(
        stem_rms_db=round(rms(gm), 1), other_rms_db=round(rms(mm), 1),
        per2s_db=[round(rms(gm[k:k + seg]), 1) for k in range(0, len(gm), seg)][:60],
        note='htdemucs_6s 的 guitar 分轨整曲接近静音，仅串音/残响；未检出独立节奏吉他声部',
    )

out = dict(
    part='strings', label='弦乐铺底（估计）', tonic=args.tonic,
    source='htdemucs_6s other 分轨 → Basic Pitch', method='pad-tuned, bleed-filtered, bar-snapped',
    duration=round(duration, 3), note_count=len(kept), raw_count=len(raw), dropped_count=len(dropped),
    bars=bars, guitar=guitar,
)
Path(args.out).write_text(json.dumps(out, ensure_ascii=False), encoding='utf8')
print('strings', len(kept), '/', len(raw), 'notes in', sum(1 for b in bars if b['notes']), 'bars ->', args.out)
