"""森の小さなレストラン, BV1rm421W7jp · two-hand 6/8 singing accompaniment.

Run forest_grid.py, then this script from the project. Requires the local dual
transcription of the Demucs piano stem. This is a playable reduction, not a
claim about a live pianist's hands. The original clock is in seconds.
"""
import argparse
import json
from collections import Counter, defaultdict
from itertools import groupby
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WORK = ROOT / '.local-work'

# Six eighth-note slots, '-' rests. Left/right MIDI voicings, bare groups
# at 51 or below go to the left. Reduce very wide chords and high partials.
# In the thin passages (esp. 13–19, 21–28, 45–52 and 55) some bass notes
# and chord tones are adapted from the backing, not isolated piano attacks.
VOICINGS = """
1  49 56.61.65 56.61.65 49 56.61.65 56.61.65
2  49 56.61.65 56.61.65 49 56.61.65 44/56.61.65
3  49 56.61.65 56.61.65 49 56.61.65 56.61.65
4  49 56.61.65 44/56.61.65 37.49/56.61.65 - -
5  49/61 56.61.65 56.61.65 49/56.61.65 56.61.65 56.61.65
6  51/58.63 58.63.66 58.63.66 51/58 54.58.63 54.58.61
7  44 54.56.60 56.60 32.44/56.60 56.60 56.60
8  49/56.61 53.56.61 53.56.61 37.49/61 53.56.61 44/56.61.63
9  49 56.61.65 56.61.65 49/61 56.61.65 56.61.65
10 51 58.63.66 58.63.66 51/58.63 54.58.63 54.58.61
11 44/51.60.63 51.56.60 51.56.60 44/56.60 51.56.60 56.60
12 49/53.56.61 56.61.68 53.56.61 49/53.56.61 - -
13 49/61 56.61 - 49/56.61.65 - -
14 42 58.61.70 58.61 42 54.58.61 58.61
15 44 56.60 56.60 32.44 56.60 56.60.63
16 49/53.56.61 - - 49/61 - -
17 37.49/56.61 - - 37.49 - -
18 39 70.75.78 66.70.78 39.51 54.58.63 54.58.61
19 44 56.60 56.60 44/63 - 51.56.60.63
20 49/53.56.61 - 41.49/53.56.61 37.49/53.56.61 - -
21 37 80 61.65.68/80 37/77 61.65/77 56/73
22 39/70.75.78 66.70 58.63/70.82 39/70.75 - -
23 44 60.63.66/75 56.60.63/72.75 44/56.60 56.60.63/72 56.60/68.80
24 49/61.73 56.61/65.68.77 72.77.80 49/68.77 56/78 56.61/65.73
25 46/62.74 56.62/77 56.62.65.68/77 46.58/74 56.62 56.58.62/70.82
26 51/70.75 58/66.70 58.63/70.77.82 51/78 58.63/75.78 58.63/73
27 44/72.75 68.78.80 - 44/72.78 56.60/70.82 56.60/68.72.78
28 49.61/73.77.85 44.56/68.73.77 41.53/65.72.77 49.56.61/73.85 - -
29 37.49 56.61.65 56.61.65 37.49/56.61.65 56.61.65 56.61.65
30 39.51/58.63 58.63.66 58.63.66 39.51/58.63.70 58.63 58.61
31 32.44 51.56.60 51.56.60 32.44/51.56.60 51.54.56.60 51.54.56.60
32 37.49/56.61 53.56.61 56.61 37.49/56.61 53.56.61 32.44/56.61
33 37.49/61 - 56.61 37.49/56.61.65 56.65 56.61.65
34 39.51/58.63 58.63.66 58.63.66 39.51/58 58.63 54.58.61
35 32.44/51.56.60 - - 32.44/56.60.63.68 - -
36 37.49/56.61.65.68 - - - - -
37 37.49/56.61 - 56.61.65.68 37.49 56.61.65.68 56.61.65
38 30.42/70 58.66 58.61.66 30.42/66 54.58.61.66 -
39 32.44/60 - 56.60.63 32.44/60.68 60.68 56.63
40 37.49/56.61.65 - 56.61 49/56.61.68 53.56.61 44/56.61.68
41 37.49/61 61 56.61.65.68 37.49/56.61.65 56.61.65 56.61.65
42 39.51/58 58 58.63.66 39.51/58.63.66 54.58.63 54.58.61
43 32/56.63 56.60.68 61.64.67 32.44 51/56.60.66 54.60.63.66
44 37.49/56.61.65.68 56.60 41.53/56.61 37.49/53.56.61 - 77
45 37/80 56.61.65 80 49/68.77.80 68.77.80 78
46 39/70.78 66.70 58/66.70.75 39/70.75.78 58/66.70 58/75
47 44/78 60/75 75.78 60.63.66/68.72.78 66.72 60
48 49/77 56/68.77.80 56/65.68.72 49/65.68 53.56.65 56.61/65.73
49 46/77 56.58.62/68.70.77 56.62/65.77 46/56.62.65 65.77 78
50 39/66.70.75 58/75 58.63/70.77 39/66.78 58/75 63/73
51 44/68.72.75 68.72.75 75 44/72.75 70.72.75 72
52 49/73 56.65/68.73.77 77 49.61/68.73.77 - -
53 25.37 32.44 53.56 56.65.68 53/56.61.68 49
54 30/61 30/58.61 49/58 30.42/54.58.61 49/54.58 49/54.58
55 44 - 56.60.66 44 - 56.61
56 37.49/56.61 61 53.56 37.49/56.61 53.56.61 44/54.56.61
57 37.49/61 56 - - 56.61.65 56.61.65
58 39.51/58.63 58.63 58.63 39.51/63 54.58.63 54.58.61
59 32.44 51.56.60 51.54.56.60 32.44/56.60.65 51 51.54.56
60 37.49/56.61 44.49 53/56.61.68 37/56.61.65.68 - -
"""

# Clearly articulated subdivisions and free-time tail, timed on piano attacks.
ORNAMENTS = {
    22:{46.562:'70.77'},24:{50.815:'66.70/77.78',51.494:'77'},
    25:{53.318:'80',53.745:'71.74'},28:{59.042:'68.73.77',59.402:'80'},
    44:{94.788:'78'},45:{96.927:'77'},46:{99.082:'77'},
    47:{99.793:'75.78',100.849:'75.78',101.217:'75'},
    48:{102.26:'70.82',103.015:'77',103.356:'75'},
    49:{105.497:'77'},50:{107.642:'73'},51:{109.762:'75'},
    52:{110.505:'68.73',110.867:'80'},
    53:{112.629:'56.61',112.995:'44/56',113.355:'61',113.695:'44/56.68',114.069:'32.44'},
    61:{129.178:'25.37',129.275:'53.56.61',129.353:'65.68',129.639:'61.65',
        130.532:'37/56.61.65',130.655:'68',130.908:'53/61.65',131.308:'61.68'},
    62:{131.668:'30',131.766:'42.49/58',131.868:'61.66.70',
        132.036:'70.73',132.156:'70',132.274:'66',132.519:'70.73',132.745:'66.70.73',
        132.865:'73',132.976:'70',133.125:'70.73'},
    63:{133.406:'43.51/63.70.73',133.55:'58.63/70.72',133.822:'73',133.897:'58.63/70',
        134.158:'58/70.73',134.311:'58.61.63.67',134.605:'70',134.723:'58.61.63.67',135.141:'70'},
    64:{135.63:'67.70.73.75',136.067:'70.82',136.585:'70',137.469:'63'},
    65:{138.545:'44/72.80.84',139.006:'68',139.089:'72',139.521:'79',139.613:'80',
        139.937:'68.72.78',140.443:'63.68.72',140.862:'75'},
    66:{141.325:'56.61/65.68.73',141.754:'56/68.73',142.219:'53/77',
        142.38:'61/73',142.552:'75',142.745:'49/61'},
    67:{144.153:'68/80.84',144.606:'84',145.082:'85',145.557:'78.87',146.026:'89',146.494:'87'},
    68:{146.974:'73.77.85',147.48:'68',147.711:'73',148.021:'65.77',148.338:'80',148.737:'61/73.85'}
}


def keys(voicing):
    if '/' in voicing:
        left, right = voicing.split('/')
    elif max(map(int,voicing.split('.'))) <= 51:
        left, right = voicing, ''
    else:
        left, right = '', voicing
    for hand, side in enumerate([left,right]):
        if side:
            yield from ((m,hand) for m in map(int,side.split('.')))


def build(cache):
    bars = json.loads((WORK/'forest/grid.json').read_text(encoding='utf8'))['bars']
    evidence = json.loads(cache.read_text(encoding='utf8'))
    assert len(bars)==68 and evidence[0]['t']==.69 and evidence[-1]['t']==148.737
    by_key = defaultdict(list)
    for note in evidence:
        by_key[note['m']].append(note)
    events = {bar:dict(entries) for bar,entries in ORNAMENTS.items()}
    for row in VOICINGS.strip().splitlines():
        bar,*slots = row.split()
        bar = int(bar)
        assert len(slots)==6
        a,b = bars[bar-1]['at'],bars[bar]['at']
        for step, hit in enumerate(slots):
            if hit == '-':
                continue
            t = a+(b-a)*step/6
            matching = {n['t'] for m,h in keys(hit) for n in by_key[m] if abs(n['t']-t)<.084}
            if step and matching:
                t = min(matching,key=lambda x:abs(x-t))
            events.setdefault(bar,{})[round(t,3)] = hit
    notes,counts = [],Counter()
    for bar in range(1,69):
        quarter = ((bars[bar]['at'] if bar < 68 else 149.8)-bars[bar-1]['at'])/3
        for t,hit in sorted(events[bar].items()):
            pairs = sorted(keys(hit))
            assert len(set(m for m,_ in pairs))==len(pairs)
            assert sorted(h for _,h in pairs)==[h for _,h in pairs]
            for h in [0,1]:
                mids = [m for m,hand in pairs if hand==h]
                assert not mids or (len(mids)<=5 and mids[-1]-mids[0]<=12),(bar,t,mids)
            for m,h in pairs:
                ref = min(by_key[m],key=lambda n:abs(t-n['t']),default=None)
                direct = ref and abs(ref['t']-t)<.085
                counts['direct' if direct else 'adapted']+=1
                hold = max(.102,ref['e']-ref['t']) if direct else (.28 if h==0 else .16)
                vel = ref['vel'] if direct else (51 if h==0 else 46)
                length = .5 if hold<.52 else max(.5,round(hold/quarter*2)/2)
                notes.append(dict(m=m,t=t,e=round(t+hold,3),h=h,bar=bar,beats=length,
                                  vel=min(100,max(36,vel))))
                if not direct:
                    notes[-1]['adapted'] = True
    # Notated subdivisions follow the musical voice even when a note is
    # redistributed to the other hand for practice. Preserve sounding times.
    upcoming, reattack = {}, {}
    for n in reversed(notes):
        m,t,h = n['m'],n['t'],n['h']
        n['e'] = min(n['e'],round(reattack.get(m,154)-.012,3))
        if h not in upcoming or t<upcoming[h][0]:
            upcoming[h]=(t,upcoming.get(h,(154,None))[0])
        if upcoming[h][1]-t<.27 and n['beats']==.5:
            n['beats']=.25
        reattack[m]=t

    # Use the free hand for inner voices instead of jumping >12 semitones
    # in <330 ms. Keep the bar 62 roll intact.
    left = {53.515:{56,62},101.045:{60},102.818:{53,56,65},142.745:{61}}
    right = {50.815:{66,70},98.520:{58},133.550:{63}}
    next_hand = [154,154]
    for t, members in groupby(reversed(notes),key=lambda n:n['t']):
        group=sorted(members,key=lambda n:n['m'])
        for n in group:
            m=n['m']
            if m in left.get(t,()): n['h']=0
            if m in right.get(t,()): n['h']=1
            n['touch']=round(min(n['e'],next_hand[n['h']]-.015,t+1.6),3)
            assert t<n['touch']<=n['e']
        assert [n['h'] for n in group]==sorted(n['h'] for n in group)
        for h in [0,1]:
            mids=[n['m'] for n in group if n['h']==h]
            if mids:
                assert len(mids)<=5 and mids[-1]-mids[0]<=12
                next_hand[h]=t
    assert all(a['t']<=b['t'] for a,b in zip(notes,notes[1:]))
    print(len(notes),len(set(n['t'] for n in notes)),dict(counts))
    return notes


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--practice', type=Path, default=WORK/'jobs/50ef82061a2065ff6e94/practice.json',
                        help='dual practice.json for the same piano stem, if the cache path changed')
    (ROOT/'forest.json').write_text(json.dumps(build(parser.parse_args().practice),separators=(',',':'))+'\n',encoding='utf8')
