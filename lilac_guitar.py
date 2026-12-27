"""Lilac: conservative guitar stem review and an explicitly separate practice arrangement.

Run from the FretGlass root with .local-work/audio/Scripts/python.exe.
Uses local htdemucs_6s / Basic Pitch caches. Repeated separation runs corroborate
frequency content, not instrument identity. No original audio is changed.
"""
import argparse
import json
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent
WORK = ROOT / '.local-work'
BAND = WORK / 'lilac'
OUT = BAND / 'guitar-notes.json'
NAMES = 'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split()
DEGREES = '1 ♭2 2 ♭3 3 4 ♯4 5 ♭6 6 ♭7 7'.split()


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def db(value):
    return 20 * np.log10(np.maximum(1e-6, value))


def caches(source, sr, pack):
    """Only accept caches whose decoded mix matches every sample of the input."""
    matches = []
    reference = [(n['midi'], n['start']) for n in pack['guitar']]
    for lead in sorted((WORK / 'jobs').glob('*/.local-work/lead.wav')):
        folder = lead.parent
        mix = folder / 'mix.wav'
        notes = folder / 'bp.json'
        if not (mix.exists() and notes.exists() and sf.info(mix).frames == len(source)):
            continue
        samples, rate = sf.read(mix, dtype='float32')
        if rate != sr or not np.array_equal(samples, source):
            continue
        events = read(notes)['notes']
        matches.append(([(n['midi'], n['start']) for n in events] == reference, folder, events))
    matches.sort(key=lambda item: not item[0])
    if len(matches) < 2 or not matches[0][0]:
        raise ValueError('Expected the two original Lilac model caches, including the active take')
    return matches


def signal(path, rate, length):
    samples, sr = sf.read(path, dtype='float32', always_2d=True)
    if sr != rate or len(samples) != length:
        raise ValueError(f'Stem timing differs: {path}')
    return samples.mean(axis=1)


def event(m, t, e, bar, velocity, **fields):
    return dict(m=m, t=round(t, 3), e=round(e, 3), vel=velocity, h=int(m >= 55), bar=bar,
                name=NAMES[m % 12]+str(m//12-1), deg=DEGREES[(m-9) % 12], **fields)


def candidates(source, sr, pack, grid):
    runs = caches(source, sr, pack)
    stem_files = [folder / 'lead.wav' for _, folder, _ in runs]
    # A third render, when present, is used only as a veto on unstable peaks.
    third = WORK / 'lilac-sep' / 'guitar.wav'
    if third.exists():
        stem_files.append(third)
    stems = [signal(path, sr, len(source)) for path in stem_files]
    piano = signal(next(runs[0][1].glob('*Piano*.wav')), sr, len(source))
    raw = source.mean(axis=1)
    streams = np.array([raw, piano, *stems])
    per_second = np.array([db(np.mean(stems[0][k:k+sr]**2)**.5)
                           for k in range(0, len(raw), sr)])
    primary = runs[0][2]
    others = [n for _, _, notes in runs[1:] for n in notes]
    evidence = []
    # Evaluate candidate fundamentals over 120 ms windows every 20 ms. A shared
    # octave alone cannot prove that the upper pitch was played independently.
    half = round(sr * .060)
    window = np.hanning(2*half)
    window /= window.sum() / 2
    for note in primary:
        m, a, b = note['midi'], note['start'], note['start']+note['dur']
        if m < 40 or m > 88 or max(per_second[int(a):int(b)+1]) < -66:
            continue
        related = [n for n in others if n['midi'] == m and
                   (abs(n['start']-a) < .21 or n['start'] <= a < n['start']+n['dur'])]
        if not related:
            continue
        peer = min(related, key=lambda n: abs(n['start']-a))
        start = max(.061, min(peer['start'], a)-.045)
        end = min(len(raw)/sr-.061, max(peer['start']+peer['dur'], b)+.045)
        freq = 440 * 2**((m-69)/12)
        kernel = (window * np.exp(-2j*np.pi*freq*np.arange(-half, half)/sr)).astype('complex64')
        times = np.arange(start, end, .02)
        levels = []
        for at in times:
            i = round(at * sr)
            levels.append(db(np.abs(streams[:, i-half:i+half] @ kernel)))
        levels = np.array(levels)
        mix, piano_level = levels[:, 0], levels[:, 1]
        consensus = np.median(levels[:, 2:], axis=1)
        valid = (mix > -55) & (consensus > -64) & (consensus-mix > -34)
        # At least two stem renders must also be audible in this precise band.
        valid &= np.sum(levels[:, 2:] > -65, axis=1) >= 2
        active = np.flatnonzero(valid)
        if not active.size:
            continue
        segments = np.split(active, np.flatnonzero(np.diff(active) > 7)+1)
        for segment in segments:
            if len(segment) < 6:
                continue
            first, last = segment[0], segment[-1]
            t = max(a, float(times[first])-.04)
            e = min(b, float(times[last])+.05)
            if e-t < .10:
                continue
            bar = int(np.clip(np.searchsorted(grid, t, side='right'), 1, len(grid)-1))
            collision = any(n['m'] == m and n['t'] < e and n['e'] > t-.15 for n in pack['notes'])
            stem_db = round(float(np.median(consensus[segment])), 1)
            relative = round(float(np.median((consensus-mix)[segment])), 1)
            # The score indicates a review priority, never a probability.
            item = event(m, t, e, bar, int(np.clip(note['vel'], 35, 76)), confidence=.15 if collision else .25,
                         source='stem-candidate', bleed=collision, db=stem_db, relativeDB=relative,
                         pianoDB=round(float(np.median(piano_level[segment])), 1))
            evidence.append(item)
    # Deduplicate overlapping same pitches, reject upper octaves that track
    # a sustained lower peak where a new picked attack is unsubstantiated.
    notes = []
    for item in sorted(evidence, key=lambda n: (n['m'], n['t'])):
        overlapping = [n for n in notes if n['t'] < item['e'] and item['t'] < n['e']]
        if any(item['m']-n['m'] in (12, 24) for n in overlapping):
            continue
        same = next((n for n in overlapping if n['m'] == item['m']), None)
        if same:
            same['e'] = max(same['e'], item['e'])
        else:
            notes.append(item)
    notes.sort(key=lambda n: n['t'])
    stats = dict(raw_count=len(primary), runs=len(stems), medianDB=round(float(np.median(per_second)), 1),
                 candidate_count=len(notes), piano_overlap=sum(n['bleed'] for n in notes))
    return notes, stats


# Standard tuning, low to high. Voicings follow FretGlass bandHarmony.
TUNING = [40, 45, 50, 55, 59, 64]
SHAPES = {'A': 'x02220', 'A7/G': '302020', 'F': '133211', 'E': '022100'}


def arrangement(grid):
    """Choose one feasible guitar part. These attacks are not recording evidence."""
    notes = []
    for bar in range(8, 48):
        chord = list(SHAPES)[((bar-8)//2) % 4]
        shape = SHAPES[chord]
        pitches = [(6-i, int(f), TUNING[i]+int(f)) for i, f in enumerate(shape) if f != 'x']
        start, stop = grid[bar-1], grid[bar]
        eighth = (stop-start) / 8
        bass, high = pitches[:1], pitches[-3:]
        # Each tuple contains start, length in eighths, strings in picking order, velocity, stroke.
        if bar < 16:
            strokes = [(0, 6, bass, 57, '低音'), (4, 3.6, high, 43, '轻拨')]
        elif bar < 32:
            strokes = [(0, 6.5, bass, 62, '低音'), (2, 1.7, high, 49, '下扫'),
                       (5, 2.5, high[::-1], 44, '上扫')]
        elif bar < 40:
            strokes = [(0, 3.7, bass, 62, '低音'), (2, 1.5, high, 52, '下扫'),
                       (4, 3.6, pitches[-4:-3], 55, '内声'), (6, 1.6, high, 52, '下扫')]
        elif bar < 47:
            strokes = [(0, 6, bass, 69, '低音'), (2, .85, high, 55, '下扫'),
                       (3, 1.7, high[::-1], 44, '上扫'), (5, .85, high[::-1], 48, '上扫'),
                       (6, 1.6, high, 57, '下扫')]
        else:
            strokes = [(0, 6, bass, 50, '低音'), (2, 4, high, 42, '轻拨')]
        for step, length, strings, velocity, stroke in strokes:
            for i, (string, fret, m) in enumerate(strings):
                at = start+step*eighth+.012*i
                until = min(stop-.025, start+(step+length)*eighth)
                notes.append(event(m, at, until, bar, velocity-i*3, confidence=None, source='arrangement',
                                   chord=chord, s=string, f=fret, stroke=stroke, beat=step/2+1))
    return sorted(notes, key=lambda n: (n['t'], n['m']))


def segment(t, e, title, hint):
    return dict(t=round(t, 3), e=round(e, 3), title=title, hint=hint)


def build(src):
    pack = read(BAND / 'analysis.json')
    raw, sr = sf.read(src, dtype='float32')
    assert abs(len(raw)/sr-pack['duration']) < .003
    grid = [r['at'] for r in pack['rows']]+[pack['duration']]
    assert len(grid) == 56 and all(a < b for a,b in zip(grid,grid[1:]))
    notes, stats = candidates(raw, sr, pack, grid)
    backing = arrangement(grid)
    for sequence in [notes, backing]:
        ends = {}
        for n in sequence:
            assert 0 <= n['t'] < n['e'] <= grid[-1] and n['t'] >= ends.get(n['m'], 0)
            ends[n['m']] = n['e']
    highlights = [
        segment(grid[11], grid[13], '低音 F', '对照钢琴左手的 F2。低频持续较久，缺少新的拨弦起音。'),
        segment(grid[14], grid[15], '低音 E', '钢琴已弹过 E2 和 E3。这里还听得到共振，可能是前一拍的余音。'),
        segment(grid[43], grid[45], '高潮低频', '钢琴与弦乐都很强，切换音轨辨认低音。不能据此确认有独立扫弦。'),
    ]
    practice = [
        segment(grid[7], grid[15], '低音与和弦', '第 1 拍拨低音，第 3 拍轻拨高音弦。低音依次下行 1、♭7、♭6、5。'),
        segment(grid[15], grid[31], '轻扫与切分', '第 1 拍拨低音，第 2 拍下扫，第 3 拍后半轻轻上扫。'),
        segment(grid[31], grid[39], '低音交替', '第 1 拍拨最低音，第 3 拍拨第 4 弦，第 2、4 拍轻扫高音弦。'),
        segment(grid[39], grid[47], '加密再收尾', '第 2 拍下上连扫，第 3 拍后半上扫，第 4 拍下扫。第 47 小节收住，留给钢琴。'),
    ]
    result = dict(part='guitar', tonic=9, duration=round(grid[-1],3), confirmed=False,
                  source='htdemucs_6s + Basic Pitch', stats=stats, notes=notes, arrangement=backing,
                  highlights=highlights, practice=practice,
                  warning='吉他分轨很弱。候选音可能来自钢琴或弦乐，无法确认独立节奏吉他或琴种。',
                  arrangementLabel='节奏吉他练习编配 · 非原曲转录')
    OUT.write_text(json.dumps(result, ensure_ascii=False, separators=(',',':')), encoding='utf8')
    print(OUT, stats, 'arrangement', len(backing))
    for note in notes:
        print(note['t'], note['e'], note['name'], note['relativeDB'], note['bleed'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', nargs='?', type=Path, default=Path('D:/Desktop/Lilac - YouTube-edd9a791.wav'))
    build(parser.parse_args().source)
