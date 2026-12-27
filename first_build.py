"""Build the First Love (First Love / 宇多田ヒカル, BV1iAyfzHEpy) piano-visualisation data.

Inputs (all under .local-work/first-viz, produced by first_keys.py / first_video.py / OCR):
  keys_raw.npz   per-frame brightness of the 45 white + 31 black keys of the video keyboard
  piano.wav      Demucs piano stem, used only for per-note velocity estimates

Outputs (project root, tracked):
  first.json          notes [{m,t,e,h,bar,beats,vel,touch}]  same schema as small.json
  first-chords.json   chord timeline read from the video's bottom-centre label
  first-lyrics.json   bilingual subtitle lines with start/end times

Keyboard mapping (A0..C7, 76 keys): white 0..44 = A0,B0,C1..C7; the 31 black keys sit
between white neighbours that are a whole tone apart. Keys <= B3 are drawn teal, >= C4 gold,
The colours are registers. For impractical spans we suggest a two-hand split
without retiming, changing keys or claiming a live performer's fingering.
"""
import json, hashlib
from itertools import groupby
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent
WORK = ROOT / '.local-work' / 'first-viz'

FPS = 30.0
BEAT = 0.6665          # 90.0 bpm, fitted from the onset grid (librosa agrees on ~90.6, chords on 0.667)
STEP = BEAT / 4        # sixteenth note
BAR = BEAT * 4
BAR1 = 3.2246          # start of bar 1, fitted so onsets and chord changes share one 16th grid
DURATION = 263.018
MOD_BAR = 73           # key change F# major -> G major at bar 73 (video label turns at ~194.3 s)
MOD_AT = round(BAR1 + (MOD_BAR - 1) * BAR, 3)   # 195.177 s


def white_midi():
    out = [21, 23]
    for k in range(2, 45):
        n = k - 2
        out.append(24 + 12 * (n // 7) + [0, 2, 4, 5, 7, 9, 11][n % 7])
    return out


WMIDI = white_midi()
BNDS = [b for b in range(1, 45) if WMIDI[b] - WMIDI[b - 1] == 2]
BMIDI = [WMIDI[b - 1] + 1 for b in BNDS]


def clean(mask):
    m = mask.copy()
    for _ in range(3):
        runs, s = [], None
        for i, v in enumerate(m):
            if v and s is None:
                s = i
            elif not v and s is not None:
                runs.append((s, i - 1)); s = None
        if s is not None:
            runs.append((s, len(m) - 1))
        for (a1, b1), (a2, b2) in zip(runs, runs[1:]):
            if a2 - b1 - 1 <= 2:
                m[b1 + 1:a2] = True
    runs, s = [], None
    for i, v in enumerate(m):
        if v and s is None:
            s = i
        elif not v and s is not None:
            runs.append((s, i - 1)); s = None
    if s is not None:
        runs.append((s, len(m) - 1))
    for a, b in runs:
        if b - a + 1 <= 1:
            m[a:b + 1] = False
    return m


def read_runs(mask):
    runs, s = [], None
    for i, v in enumerate(mask):
        if v and s is None:
            s = i
        elif not v and s is not None:
            runs.append((s, i - 1)); s = None
    if s is not None:
        runs.append((s, len(mask) - 1))
    return runs


def velocities(notes):
    """Relative loudness of the piano stem around each onset, spread over 30..95."""
    import soundfile as sf
    y, sr = sf.read(str(WORK / 'piano.wav'))
    if y.ndim > 1:
        y = y.mean(1)
    rms = []
    for n in notes:
        a = int(n['t'] * sr); b = min(len(y), a + int(0.18 * sr))
        seg = y[max(0, a - int(0.02 * sr)):b]
        rms.append(float(np.sqrt((seg ** 2).mean() + 1e-12)))
    db = 20 * np.log10(np.array(rms))
    lo, hi = np.percentile(db, [5, 95])
    vel = np.clip((db - lo) / max(1e-6, hi - lo), 0, 1)
    return np.round(30 + 65 * vel).astype(int)


def practice_hands(notes):
    """Split outsize attacks and avoid crossing the held bass in bar 72. Keep all notes, even a doubled bass octave."""
    def span(part):
        return part[-1]['m'] - part[0]['m'] if part else 0

    for t, hit in groupby(notes, key=lambda n: n['t']):
        keys = list(hit)  # sorted low to high
        # Bar 72: keep the upper A#3 -> B3 line on the right over sustained
        # C#2 (left) and C#3 (right). The video colours B3 by register.
        if t == 193.510 and len(keys) == 1 and keys[0]['m'] == 59:
            keys[0]['h'] = 1
            continue
        split = sum(n['m'] < 60 for n in keys)
        if max(split, len(keys)-split) <= 5 and max(span(keys[:split]), span(keys[split:])) <= 14:
            continue

        def rank(i):
            left, right = span(keys[:i]), span(keys[i:])
            # Prefer an octave per hand, then keep the split near the source colours.
            return max(left, right, 12), left**2 + right**2 + 40 * abs(i - split)

        choices = range(max(1, len(keys)-5), min(5, len(keys)-1)+1)
        cut = min(choices, key=rank, default=split)
        for i, n in enumerate(keys):
            n['h'] = int(i >= cut)


def notes():
    z = np.load(WORK / 'keys_raw.npz')
    W, B = z['white'], z['black']
    R, Bl = W[:, :, 0], W[:, :, 2]
    d = R - Bl
    on_w = np.zeros((R.shape[0], 45), bool)
    on_w[:, 0:23] = (d[:, 0:23] < 4) & (R[:, 0:23] < 178)   # teal keys (below C4)
    on_w[:, 23:39] = d[:, 23:39] > 24                       # gold keys (C4..A6)
    on_b = B > 60
    raw = []
    for k in range(45):
        for a, b in read_runs(clean(on_w[:, k])):
            raw.append((a / FPS, b / FPS, WMIDI[k]))
    for k in range(31):
        for a, b in read_runs(clean(on_b[:, k])):
            raw.append((a / FPS, b / FPS, BMIDI[k]))
    raw.sort()
    # Merge onsets fired within 1.5 frames (video strobe) into one onset cluster.
    clusters = []
    for t, e, m in raw:
        if clusters and t - clusters[-1][0] < 0.05:
            c = clusters[-1]
            c[1] = min(c[1], t)
            c[2].append((t, e, m))
        else:
            clusters.append([t, t, [(t, e, m)]])
    out = []
    for c0, c1, members in clusters:
        centre = (c0 + c1) / 2
        n = int(round((centre - BAR1) / STEP))
        tq = BAR1 + n * STEP
        for t, e, m in members:
            bar = n // 16 + 1
            e = max(e, tq + 0.1)
            beats = max(0.25, round((e - tq) / BEAT * 4) / 4)
            out.append({'m': m, 't': round(tq, 3), 'e': round(e, 3),
                        'h': 0 if m < 60 else 1, 'bar': bar,
                        'beats': beats, 'vel': 0})
    out.sort(key=lambda n: (n['t'], n['m']))
    practice_hands(out)
    for n, v in zip(out, velocities(out)):
        n['vel'] = int(v)
        n['touch'] = n['e']
    return out


# Chord labels read from the video's bottom-centre text (tesseract + Windows OCR, both
# checked by eye against the frames). Times are the 10 fps text-change boundaries.
CHORDS = [
    (3.2, 3.6, 'F#sus4'), (3.6, 5.9, 'F#'), (5.9, 8.6, 'C#add9/E#'), (8.6, 11.1, 'D#m7'),
    (11.1, 13.9, 'F#/C#'), (13.9, 16.6, 'Bmaj7'), (16.6, 19.2, 'B/C#'), (19.2, 21.2, 'F#'),
    (21.2, 21.9, 'F#sus4'), (21.9, 27.2, 'F#add9'), (27.2, 29.9, 'C#/E#'), (29.9, 32.5, 'D#m7'),
    (32.5, 35.2, 'F#/C#'), (35.2, 37.9, 'Bmaj7'), (37.9, 40.5, 'B/C#'), (40.5, 42.5, 'F#'),
    (42.5, 43.3, 'F#sus4'), (43.3, 45.9, 'F#'), (45.9, 48.5, 'D#m7'), (48.5, 51.2, 'F#maj7/C#'),
    (51.2, 53.9, 'Badd9'), (53.9, 54.9, 'C#'), (54.9, 55.5, 'C#sus4(add9)'), (55.5, 56.5, 'C#'),
    (56.5, 59.2, 'D#m7'), (59.2, 61.9, 'A#m7'), (61.9, 67.1, 'Bmaj9(#11)'), (67.1, 69.9, 'F#'),
    (69.9, 72.5, 'C#add9/E#'), (72.5, 75.2, 'D#m7'), (75.2, 75.9, 'C#'), (75.9, 76.5, 'C#sus4(add9)'),
    (76.5, 77.9, 'C#'), (77.9, 80.6, 'Bmaj7'), (80.6, 81.2, 'B/C#'), (81.2, 81.9, 'C#7'),
    (81.9, 83.1, 'B/C#'), (83.1, 85.9, 'F#'), (85.9, 88.6, 'C#add9/E#'), (88.6, 91.2, 'D#m11'),
    (91.2, 93.9, 'F#/C#'), (93.9, 96.5, 'Bmaj7'), (96.5, 99.2, 'B/C#'), (99.2, 100.5, 'F#'),
    (100.5, 101.2, 'F#sus4'), (101.2, 101.9, 'Bmaj7/F#'), (101.9, 103.2, 'F#'), (103.2, 103.9, 'F#sus4(add9)'),
    (103.9, 104.5, 'F#'), (104.5, 105.9, 'C#sus2'), (105.9, 107.2, 'G#m/B'), (107.2, 108.2, 'F#/A#'),
    (108.2, 109.9, 'Bmaj7'), (109.9, 112.5, 'G#m7'), (112.5, 115.2, 'C#13sus4'), (115.2, 117.9, 'F#'),
    (117.9, 120.6, 'C#/E#'), (120.6, 123.2, 'D#m7'), (123.2, 125.9, 'F#/C#'), (125.9, 128.6, 'Bmaj7'),
    (128.6, 131.2, 'B/C#'), (131.2, 133.2, 'F#'), (133.2, 133.8, 'F#sus4'), (133.8, 135.9, 'F#'),
    (135.9, 136.6, 'F#sus4(add9)'), (136.6, 139.2, 'D#m7'), (139.2, 139.9, 'C#sus4'), (139.9, 141.9, 'C#'),
    (141.9, 144.5, 'Bmaj9'), (144.5, 147.2, 'C#'), (147.2, 149.9, 'D#m11'), (149.9, 152.5, 'A#m7'),
    (152.5, 157.9, 'Bmaj9(#11)'), (157.9, 158.9, 'F#sus2'), (158.9, 160.5, 'F#'), (160.5, 163.2, 'C#13/E#'),
    (163.2, 165.9, 'D#m7'), (165.9, 166.5, 'C#'), (166.5, 167.2, 'C#sus4(add9)'), (167.2, 168.5, 'C#'),
    (168.5, 171.2, 'Badd9'), (171.2, 171.9, 'B/C#'), (171.9, 173.6, 'C#9'), (173.6, 175.2, 'F#'),
    (175.2, 175.9, 'F#sus4(add9)'), (175.9, 176.5, 'F#'), (176.5, 179.2, 'C#/E#'), (179.2, 181.9, 'D#m7'),
    (181.9, 184.5, 'F#/C#'), (184.5, 187.2, 'Bmaj7'), (187.2, 189.9, 'B/C#'), (189.9, 192.5, 'Bmaj13'),
    (192.5, 193.9, 'C#13sus4'), (193.9, 194.2, 'C/D'), (194.2, 194.5, 'D9'), (194.5, 195.2, 'D13sus4'),
    (195.2, 197.9, 'Gadd9'), (197.9, 200.5, 'D/F#'), (200.5, 203.2, 'Em9'), (203.2, 205.9, 'Gmaj7/D'),
    (205.9, 208.5, 'Cmaj7'), (208.5, 210.2, 'C/D'), (210.2, 210.5, 'D'), (210.5, 210.9, 'Dsus4(add9)'),
    (210.9, 211.2, 'D'), (211.2, 213.2, 'Gadd9'), (213.2, 213.5, 'Gsus4'), (213.5, 213.9, 'G'),
    (213.9, 216.5, 'D/F#'), (216.5, 219.1, 'Em11'), (219.1, 220.5, 'Dm9'), (220.5, 220.8, 'G9sus4'),
    (220.8, 221.9, 'G7'), (221.9, 224.5, 'Cmaj7'), (224.5, 225.2, 'C/D'), (225.2, 225.9, 'D'),
    (225.9, 226.5, 'Dsus4(add9)'), (226.5, 227.2, 'D'), (227.2, 229.2, 'Gadd9'), (229.2, 229.9, 'Gsus4'),
    (229.9, 232.6, 'G'), (232.6, 232.9, 'Gsus4'), (232.9, 235.1, 'G'), (235.1, 238.0, 'Dadd9/F#'),
    (238.0, 240.5, 'Em7'), (240.5, 243.3, 'G/D'), (243.3, 246.1, 'Cadd9'), (246.1, 249.0, 'C/D'),
    (249.0, 251.3, 'G'), (251.3, 252.4, 'Gsus2'), (252.4, DURATION, 'G'),
]

# Subtitles checked frame by frame (jp/en main line + zh translation) from the 10 fps OCR pass.
LYRICS = [
    (26.1, 29.4, '最後のキスは', '最后那一吻'),
    (29.4, 33.9, 'タバコのフレイヴァーがした', '留着烟草的余味'),
    (33.9, 44.1, '苦くて切ない香り', '苦涩的余香，惹人心酸'),
    (44.1, 49.5, '明日の今頃には', '明日此时'),
    (49.5, 56.1, 'あなたはどこにいるんだろう', '你会身在何方'),
    (56.1, 62.4, '誰を想ってるんだろう', '心里念着的，又会是谁'),
    (66.9, 71.1, 'You are always gonna be my love', '你永远是我心底的爱'),
    (71.1, 78.0, 'いつか誰かとまた恋に落ちても', '纵使来日，再为谁倾心'),
    (78.0, 80.8, "I'll remember to love", '我会记得，如何去爱'),
    (80.8, 82.9, 'You taught me how', '是你教会了我'),
    (83.1, 87.0, 'You are always gonna be the one', '你始终是我心中唯一'),
    (87.2, 93.6, '今はまだ悲しい love song', '如今仍是一曲伤心情歌'),
    (93.8, 100.3, '新しい歌 歌えるまで', '直到我能唱起新的歌'),
    (114.0, 120.4, '立ち止まる時間が', '那停驻的时光'),
    (120.6, 124.9, '動き出そうとしてる', '仿佛又将流转'),
    (125.1, 133.0, '忘れたくないことばかり', '尽是不愿忘却的往事'),
    (135.3, 139.9, '明日の今頃には', '明日此时'),
    (140.1, 146.5, '私はきっと泣いてる', '我一定还会落泪'),
    (146.7, 153.0, 'あなたを想ってるんだろう', '想念的，大概还是你'),
    (157.2, 161.9, 'You will always be inside my heart', '你永远都在我心底'),
    (162.0, 168.2, 'いつもあなただけの場所があるから', '总有一隅，只为你留着'),
    (168.3, 173.5, 'I hope that I have a place in your heart too', '也盼你心里，有一隅属于我'),
    (173.7, 177.8, 'Now and forever, you are still the one', '从此刻直到永远，你仍是唯一'),
    (177.9, 184.5, '今はまだ悲しい love song', '如今仍是一曲伤心情歌'),
    (184.8, 193.8, '新しい歌 歌えるまで', '直到我能唱起新的歌'),
    (194.1, 199.1, 'You are always gonna be my love', '你永远是我心底的爱'),
    (199.2, 205.8, 'いつか誰かとまた恋に落ちても', '纵使来日，再为谁倾心'),
    (206.1, 208.6, "I'll remember to love", '我会记得，如何去爱'),
    (208.8, 211.3, 'Cause you taught me how', '因为，是你教会了我'),
    (211.5, 216.8, 'You are always gonna be the one', '你始终是我心中唯一'),
    (217.5, 221.3, '今はまだ悲しい love song', '仍是一曲伤心情歌'),
    (221.4, 227.5, 'Now and forever', '此刻，直到永远'),
]


def main():
    ns = notes()
    (ROOT / 'first.json').write_text(json.dumps(ns, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
    chords = {'source': 'video 和弦标注 (BV1iAyfzHEpy)，OCR + 逐帧核对',
              'keys': [{'at': 0, 'name': 'F# major'}, {'at': MOD_AT, 'name': 'G major'}],
              'segments': [[a, b, c] for a, b, c in CHORDS]}
    (ROOT / 'first-chords.json').write_text(json.dumps(chords, ensure_ascii=False, indent=1), encoding='utf8')
    lyrics = [{'start': a, 'end': b, 'jp': jp, 'cn': cn} for a, b, jp, cn in LYRICS]
    (ROOT / 'first-lyrics.json').write_text(json.dumps(lyrics, ensure_ascii=False, indent=1), encoding='utf8')
    bars = sorted({n['bar'] for n in ns})
    print('notes', len(ns), 'bars', bars[0], bars[-1], 'with notes', len(bars), 'chords', len(CHORDS), 'lyrics', len(LYRICS))
    print('midi', min(n['m'] for n in ns), max(n['m'] for n in ns),
          'left', sum(n['h'] == 0 for n in ns), 'right', sum(n['h'] == 1 for n in ns))
    print('t range', ns[0]['t'], ns[-1]['e'], 'sha', hashlib.sha256(json.dumps(ns).encode()).hexdigest()[:12])


if __name__ == '__main__':
    main()
