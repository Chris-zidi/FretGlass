"""Rebuild FretGlass' Bach Air (BV1GA411i7Uu) from the reviewed performance.

Each row in PARTS has 8 eighth-note cells; left/right MIDI numbers share
an onset and semicolons subdivide a cell. A dash means no new attacks.
An identical passage can recur with independent rubato and dynamics.
TIMING contains the performed attacks (seconds), not a constant BPM.
Run python bach_score.py from the project directory. If local AMT/keyboard
observations are absent, reuse the archived timing details in bach.json.
"""
import json
from pathlib import Path

CACHE = Path('.local-work/bach')
OUT = Path('bach.json')
DURATION = 306.99
PARTS = {
    1: '38,50/69,74,78 50,62/ 49,61/ 37,49/ 35,47/71,74,78 47,59/ 45,57/ 33,45/',
    2: '31,43/ 43,55/83;/79 44,52,56/71,76,78;/74 32,44/73;/74 33,45/64,69,73 45,57/ 43,55/61,64,71;/69 31,43/',
    3: '30,42/81 54,57/60,63;/59 52/60 57/64,69;60/ 51,54,59/;/78 39,51/72;/71 35,47/76;/75 47,59/81;/79',
    4: '40,52/71,76,79 52,55,64/;62/ 50,55,59,64/;/66 38,50/67;/64 49,52,57/;/76 37,49/71;/69 33,45/74;/73 45,57/79;/78',
    5: '38,50/69,74,78 50,62/ 49,61/ 37,49/69,76,80;/81 35,47/66,69,74 47,59/68,74;/76;/69,74,78 44,56/71;/76 40,52/64,68;/74',
    6: '45,57/64,69,73;/71 38,50/66,69,71;/73;/74 40,52/64,69,71 28,40/64,68,73;/71 33,45/61,64,69;35,47/ 37,49/;38,50/ 40,52/;43,55/ 42,54/;40,52/',
    13: '- - - - 33,45/64,69,73 45,57/ 43,55/;/74;/73 31,43/71;/73;/69',
    14: '30,42/81;/71 54,57,60,63/72;64/ 52,57,60/66;/71 40,52/69,72;/67 39,51/66,71;/67 51,59/69,83;/66 54,59,63/;/81 35,47/71,75,79;/78',
    15: '40,52/71,76,79 52,64/ 50,62/;/78;/76;/74 38,50/73;/71 37,49/61,64,70;/62,71 49,61/64,73;/66 47,59/67;/66,74 35,47/67,76;/64',
    16: '34,46/66;/74,78 47,59/64,73,79;/62,71 49,61/70;/71 34,46/66,73,78 35,47/71,76;/74 31,43/64,71,73;/62 28,40/67,73;/74;/76 30,42/66,70,74;/64;/73',
    17: '35,47/62,66,71 47,59/ 45,57/ 33,45/ 32,44/59,64,74 56/71 42,54/66,69;/68,78 30,42/69,76;/74',
    18: '28,40/68,83 52,56,59,64/;/66 50,52,59/68;/69 26,38/71,81;/80 25,37/78;/76;/81 37,49/64,69 38,50/66,71 40,52/64,68;/73;/74',
    19: '33,45/64,69,73 45,57/;/62,71 43,55/61,64,69;/62 55,64/;61/ 42,57/69,74 54,59/62;/60 55/59;/61 31,43/62,71,78;/76',
    20: '32,44/ 56,61/64;59/ 57,61/;/63 33,45/64,73,79;/78 34,46/ 58,63/66;61/ 59,63/;/64 35,47/66,75,81;/79',
    21: '40,52/71;63/ 52,55,64/;59/ 50,52/;/71 38,50/67;/64 37/57,64,69;49/ 52/67;57/ 45/61,66;/73 49,57,64/69,76;/79',
    22: '50,57,62/;/76 38,50/78 48,57/62 60/69;/79;/81 59,62/69,74 35,47/64,67 33,45/66,69;/78 45,57/72,81;/84',
    23: '43,55/71,74,79,83 31,43/ 30,42/ 42,54/74 40,52/64,67,73;59/76 52,55,64/79;/67 50,52,59/71;/69 38,50/67,71;/66',
    24: '37,49/64,69;/62 45,61/76;59/78;/79 50,57/69;/78 43,55/67,71;/76 45,57/66,69,74;/73;/71 43,55/;/73 45,57/64,67,74;/73;/74;/73;/74;/73;/74;/73;/74 33,45/67,73;/74',
    37: '38,50/66,69,74 - - - - - - -',
}
PARTS[12] = ' '.join(PARTS[6].split()[:4]) + ' 33,45/61,64,69 - - -'
PARTS[25] = PARTS[13].replace('-', '38,50/66,69,74', 1)
PARTS[29] = PARTS[17].replace(' 56/71', ' 44,56/71')
PARTS[33] = (PARTS[21].replace('40,52/71', '40,52/').replace('/73 ', '/69 ')
             .replace('/69,76;', '/76;'))
CHORDS = {
    1: 'D D/C# Bm Bm/A', 2: 'G E7/G# A A7/G', 3: 'F#dim7 Am/E B7/D# B7',
    4: 'Em Em/D A/C# A7', 5: 'D Amaj7/C# Bm E7', 6: 'A E7 A A7',
    12: 'A E7 A A', 13: 'A A A A7/G', 14: 'F#dim7 Am/E B7/D# B7',
    15: 'Em Em/D F#7/C# Bm', 16: 'F#7/A# F#7/C# Bm F#7', 17: 'Bm Bm/A E7/G# D/F#',
    18: 'E E7/D A/C# E7', 19: 'A A7/G D/F# G', 20: 'C#m/G# A F#/A# B7',
    21: 'Em Em/D A7/C# A7', 22: 'D D7/C G/B D7/A', 23: 'G G/F# A7/E Em/D',
    24: 'A7/C# D D/A A7', 25: 'D D A A7/G', 37: 'D D D D',
}
TIMING = {
    1: '2.36 3.51 4.60 5.71 6.86 7.94 9.03 10.16',
    2: '11.26 12.37 13.06 13.53 14.12 14.59 15.15 15.58 16.78 17.85 18.45 19',
    3: '20.18 21.26 21.79 22.36 23.37 23.88 24.39 24.95 25.46 26.01 26.54 27.07 27.58 28.09',
    4: '28.63 29.8 30.36 30.87 31.43 31.94 32.47 32.99 33.55 34.07 34.55 35.08 35.58 36.06 36.57',
    5: '37.09 38.2 39.25 40.32 40.87 41.4 42.53 42.77 43.01 43.53 44.05 44.56 45.05',
    6: '45.6 46.14 46.66 46.92 47.17 47.8 48.99 49.62 50.21 51.1 51.69 52.23 52.75 53.25 53.76 54.39',
    7: '55.15 56.28 57.34 58.46 59.55 60.7 61.78 62.86',
    8: '63.98 65.14 65.75 66.22 66.8 67.3 67.83 68.25 69.41 70.38 71.04 71.6',
    9: '72.69 73.86 74.38 74.94 75.93 76.47 77 77.57 78.1 78.61 79.12 79.61 80.1 80.58',
    10: '81.14 82.25 82.77 83.28 83.81 84.31 84.85 85.35 85.91 86.43 86.92 87.45 87.94 88.45 88.98',
    11: '89.52 90.72 91.77 92.79 93.31 93.8 94.89 95.14 95.39 95.93 96.45 96.94 97.43',
    12: '97.94 98.46 98.95 99.2 99.48 100.07 101.22 101.84 102.42 102.99 103.56 104.13',
    13: '104.71 105.27 105.83 106.39 106.96 108.26 109.3 109.8 110.04 110.27 110.48 110.74',
    14: '111.26 112.02 112.53 113.04 113.45 114.04 114.52 115.01 115.46 116.03 116.45 117.07 117.58 118.08 118.61 119.11',
    15: '119.7 120.79 121.8 122.04 122.28 122.48 122.73 123.2 123.64 124.38 124.91 125.41 125.89 126.38 126.87 127.33',
    16: '127.78 128.3 128.73 129.33 129.81 130.31 130.81 131.91 132.5 132.98 133.47 133.99 134.5 134.73 134.97 135.66 135.91',
    17: '136.31 137.44 138.48 139.55 140.51 141.78 142.79 143.29 143.8 144.29',
    18: '144.78 145.82 146.37 146.87 147.38 147.9 148.41 148.92 149.18 149.44 150 151.16 152.15 152.67 152.88',
    19: '153.24 154.35 154.83 155.36 155.88 156.38 156.91 157.34 158.58 159.06 159.59 160.08 160.47 161.15',
    20: '161.67 162.71 163.23 163.71 164.19 164.58 165.25 165.78 166.79 167.28 167.78 168.29 168.7 169.34',
    21: '169.88 170.41 170.92 171.4 171.91 172.4 172.9 173.4 173.82 174.43 174.91 175.37 175.89 176.39 176.77 177.4',
    22: '177.89 178.44 178.96 180.05 181.08 181.57 181.81 182.16 183.2 184.16 184.75 185.25 185.75',
    23: '186.27 187.46 188.5 189.59 190.59 191.21 191.72 192.25 192.78 193.3 193.78 194.27',
    24: '194.77 195.28 195.63 196.26 196.51 196.8 197.3 197.82 198.33 198.87 199.13 199.42 199.97 200.55 201.04 201.60 201.84 201.99 202.14 202.27 202.37 202.47 202.54 202.64 203.85',
    25: '204.54 205.7 206.86 208.01 209.16 210.32 211.33 211.85 212.09 212.33 212.55 212.83',
    26: '213.3 214.09 214.6 215.11 215.54 216.15 216.64 217.14 217.57 218.17 218.62 219.17 219.69 220.22 220.73 221.26',
    27: '221.82 222.89 223.86 224.09 224.32 224.53 224.78 225.28 225.75 226.35 226.86 227.35 227.84 228.32 228.83 229.31',
    28: '229.75 230.28 230.72 231.30 231.81 232.28 232.8 233.8 234.35 234.86 235.35 235.88 236.38 236.59 236.91 237.49 237.74',
    29: '238.15 239.32 240.38 241.48 242.35 243.59 244.55 245.05 245.55 246.04',
    30: '246.49 247.47 248.07 248.57 249.05 249.6 250.08 250.58 250.82 251.11 251.58 252.72 253.7 254.16 254.39',
    31: '254.7 255.71 256.19 256.68 257.19 257.66 258.17 258.57 259.78 260.25 260.74 261.22 261.56 262.33',
    32: '262.88 263.86 264.32 264.8 265.26 265.61 266.26 266.79 267.74 268.23 268.69 269.16 269.56 270.22',
    33: '270.75 271.29 271.75 272.23 272.71 273.18 273.65 274.16 274.55 275.14 275.62 276.1 276.55 277.07 277.43 278.05',
    34: '278.55 279.06 279.57 280.57 281.52 282.23 282.38 282.55 283.56 284.57 285.09 285.56 286.1',
    35: '286.69 287.79 288.81 289.83 290.82 291.38 291.89 292.39 292.92 293.43 293.91 294.4',
    36: '294.91 295.40 295.74 296.38 296.62 296.94 297.59 298.13 298.67 299.17 299.45 299.76 300.32 300.98 301.65 302.20 302.45 302.67 302.83 302.97 303.09 303.22 303.35 303.61 305.32',
    37: '306.22 306.32 306.41 306.51 306.61 306.7 306.8 306.89',
}

def observations():
    if (CACHE/'amt.json').exists() and (CACHE/'keys.json').exists():
        amt, pedal = json.loads((CACHE/'amt.json').read_bytes())
        keys = json.loads((CACHE/'keys.json').read_bytes())
        lamps = [(m, max(2.356, t - .206), end - .33) for t, m, end, *_ in keys]
        pedals = [[a['start'], round(min(DURATION, a['start'] + a['dur']), 3)]
                  for a in pedal if 2.356 <= a['start'] < DURATION and a['dur'] > .12]
        return amt, lamps, pedals
    old = json.loads(OUT.read_bytes())
    return [dict(midi=n['m'], start=n['t'], dur=n['e']-n['t'], vel=n['vel'], touch=n['touch'])
            for n in old['notes']], [], old['pedals']


def note_at(midi, hand, bar, at, amt, lamps):
    # Align each rolled attack individually. Decay from pedal must not
    # keep the key held after the screen lamp has gone out.
    hits = [n for n in amt if n['midi'] == midi and -.045 <= n['start'] - at <= (.51 if at in (140.51, 242.35) else .32)]
    model = min(hits, key=lambda n: abs(n['start'] - at), default=None)
    lights = [(t, e) for m, t, e in lamps if m == midi and abs(t-at) < .31]
    lamp = min(lights, key=lambda pair: abs(pair[0]-at), default=None)
    start = model['start'] if model else at
    stop = start + model['dur'] if model else start + .975
    touch = lamp[1] if lamp else model.get('touch', stop-.045) if model else stop-.045
    if lamp is None and lamps:
        # A repeated note can sit inside one continuous keyboard light.
        merged = [end for m,t,end in lamps if m == midi and t < at < end-.07]
        if merged:
            touch = merged[0]
            stop = touch + .025
    if lamp:
        stop = lamp[1] + .025
    if bar in (24, 36) and midi in (73, 74) and (201 <= at <= 202.56 or 301.6 <= at <= 303.4):
        stop = start + .48
    if bar in (19, 31) and midi == 62 and at in (160.47, 261.56):
        stop = touch = start + .09   # short written appoggiatura
    if bar == 37:
        stop = touch = DURATION
    return dict(m=midi, h=hand, t=round(start, 3), e=round(stop, 3), bar=bar,
                vel=model['vel'] if model else 48, touch=round(touch, 3))


# A lamp usually only stays lit until the next eighth. Engraved note
# values below come from the score in the video and are display-only.
# Indexed by one-based source measure and zero-based eighth-note cell.
LONG_RIGHT = {
    1: {0: 2, 4: 2}, 2: {4: 1}, 3: {0: 2}, 4: {0: 1},
    5: {0: 1.5}, 6: {4: 2}, 12: {4: 2}, 13: {4: 1},
    14: {0: 1.5}, 15: {0: 1}, 17: {0: 2}, 18: {0: 1.5},
    19: {0: .75}, 20: {0: .75}, 21: {0: 1}, 22: {2: 1},
    23: {0: 1.5}, 25: {0: 2, 4: 1}, 37: {0: 2},
}


def printed_beats(passage, cell, sub, groups, note):
    m = note['m']
    if passage in (25, 37) and cell == 0 or passage == 12 and cell == 4:
        return 2
    if not note['h']:
        # An eighth-note bass often continues below sixteenths in the other hand.
        return .25 if sum(bool(g.split('/')[0]) for g in groups) > 1 else .5
    if sub == 0:
        if (passage, cell, m) in ((4, 0, 79), (21, 0, 71)):
            return 2
        if passage == 14 and cell == 0 and m == 71:
            return .25
        if passage == 18 and cell == 0 and m == 68:
            return 1
        if passage == 19 and cell == 4:
            return .75 if m == 74 else .5
        if passage == 20 and cell in (3, 7) and m not in (79, 81):
            return 1
        if cell in LONG_RIGHT.get(passage, {}):
            return LONG_RIGHT[passage][cell]
        if passage == 24 and cell == 6 and m not in (73, 74):
            return .5
    if len(groups) == 3:
        # Distinguish two short pickups from a long note followed by two short ones.
        long_at = 2 if (passage, cell) in ((5, 5), (13, 7), (18, 4), (24, 4), (25, 7)) else 0
        return .25 if sub == long_at else .125
    return .5 if len(groups) == 1 else .25 if len(groups) == 2 else .125


def build():
    amt, lamps, pedals = observations()
    bars, notes = [], []
    for bar, grid in TIMING.items():
        passage = bar-6 if 7 <= bar <= 11 else bar-12 if 26 <= bar <= 36 else bar
        cells = PARTS.get(bar, PARTS[passage]).split()
        times = list(map(float, grid.split()))
        assert len(cells) == 8 and len(times) == sum(len(c.split(';')) for c in cells), bar
        pulses = []
        for index, cell in enumerate(cells):
            groups = cell.split(';')
            for sub, group in enumerate(groups):
                at = times.pop(0)
                new = []
                if group != '-':
                    for hand, pitches in enumerate(group.split('/')):
                        new.extend(note_at(int(p), hand, bar, at, amt, lamps)
                                   for p in pitches.split(',') if p)
                for n in new:
                    n['beats'] = printed_beats(passage, index, sub, groups, n)
                if sub == 0:
                    pulses.append(min([n['t'] for n in new] or [at]))
                notes.extend(new)
        bars.append(dict(bar=bar, at=pulses[0], pulse=pulses, chordTimes=pulses[::2],
                         chords=CHORDS[passage].split()))
    notes.sort(key=lambda n: (n['t'], n['h'], n['m']))
    # A rearticulation always releases a repeated key. Short ornaments
    # are split at the next attack in the same voice, not at pedal-up.
    next_pitch = {}
    next_trill = DURATION
    for n in reversed(notes):
        m, start, bar = n['m'], n['t'], n['bar']
        stop = min(max(n['e'], start+.06), next_pitch.get(m, DURATION))
        if bar in (24, 36) and m in (73, 74):
            if 201 <= start <= 202.56 or 301.6 <= start <= 303.4:
                stop = min(stop, next_trill)
                n['ornament'] = True
            next_trill = start
        if bar in (19, 31) and m == 62 and 0 < stop-start < .12:
            n['ornament'] = True
        n['e'] = round(stop, 3)
        n['touch'] = round(max(start+.025, min(n['touch'], stop-.012)), 3)
        next_pitch[m] = start
        if n.get('ornament'):
            n['beats'] = .125
        assert start < n['touch'] <= n['e'] <= DURATION, n
    return dict(credit=dict(engraving='BV1GA411i7Uu · 钢琴演奏与视频谱',
                            source='https://www.bilibili.com/video/BV1GA411i7Uu/',
                            license='原视频权利归原作者',
                            changes='FretGlass · 逐段核对键灯与原声，和弦、手别、松键及踏板为估算'),
                title='巴赫 · G 弦上的咏叹调', recording='bach', fifths=2, tonic=2, first=1, notes=notes,
                starts=[b['at'] for b in bars], bars=bars, duration=DURATION, pedals=pedals)


if __name__ == '__main__':
    score = build()
    OUT.write_text(json.dumps(score, ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf-8')
    print(len(score['bars']), 'bars,', len(score['notes']), 'notes,', len(score['pedals']), 'pedal intervals')
