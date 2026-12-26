"""Red Swan 156–188 s, manual revision from the supplied recording.

Use absolute clip milliseconds for envelope knots. A single attack can include
a bend/release and a slide. Never insert a new attack at a pitch maximum.
"""
import json
from pathlib import Path

p = Path(__file__).with_name('lead.json')
data = json.loads(p.read_text(encoding='utf8'))
data.setdefault('v3', data['rows'])
data.setdefault('v4', data['rows'])
duration_ms = 32000
tuning = [None, 64, 59, 55, 50, 45, 40]
rows = []

def note(ms, midi, string=1, *, off=None, bend=(), slide=(), kind='', review=False, harmonic=0):
    # MIDI is the sounding pitch. An octave harmonic still uses the stopped fret.
    f = midi - tuning[string] - harmonic
    assert 0 <= f <= 24 and (not rows or ms > rows[-1]['ms'])
    n = dict(ms=ms, m=midi, s=string, f=f, bar=bar)
    if harmonic: n['harmonic'] = harmonic
    if off: n['off'] = off
    if bend: n['bend'] = bend
    if slide: n['slide'] = slide
    if kind: n['kind'] = kind
    if review: n['review'] = True
    rows.append(n)

bar = 1
# Repeated vibrato extrema are one held note. End slides are kept separate
# from string displacement, so they travel horizontally on the fretboard.
note(987,80,off=1820,kind='揉弦',bend=[(1120,.3),(1180,-.4),(1300,.45),(1380,-.5),(1470,.4),(1550,-.65),(1630,.4),(1720,-.65),(1780,.45)])
note(1852,77,kind='上滑',slide=[(1915,0),(1955,2)])
note(2604,80)
note(2690,79)
note(2752,80,kind='全音推放',bend=[(2765,0),(2820,1.1),(2864,2),(2915,2.3),(3010,1.35),(3100,2.45),(3170,1.29),(3276,2.23),(3338,0)])
note(3460,80,off=4062,kind='揉弦下滑',bend=[(3570,0),(3650,.8),(3750,.04),(3850,.8),(3930,0)],slide=[(3934,0),(4000,-2),(4059,-5)])
note(4165,78,off=4485,kind='上滑',slide=[(4225,0),(4320,3),(4410,7),(4470,10)],review=True)
bar = 2
note(4590,78,off=5315,kind='上滑',slide=[(4620,.25),(4690,2)])
note(5345,77,kind='上滑',slide=[(5480,0),(5555,2)])
note(6227,80)
note(6395,80,kind='全音推放',bend=[(6420,.18),(6488,2),(6510,2.45),(6627,1.1),(6720,2.48),(6815,.94),(6915,2.43),(7042,0),(7170,0),(7260,.65),(7360,0),(7460,1),(7560,.05)])
note(7700,82,off=8105)
note(8232,82,off=9620,kind='全音推弦',bend=[(8295,0),(8324,1.14),(8360,2),(9070,2),(9150,1.56),(9260,2.47),(9350,1.19),(9460,2.6),(9560,1.17),(9610,1.8)])
bar = 3
note(9804,77,2,off=11116,kind='揉弦下滑',bend=[(10100,0),(10230,.95),(10350,-.05),(10480,1.35),(10595,0),(10720,1.42),(10830,0),(10930,.7),(11002,0)],slide=[(11002,0),(11032,-2),(11075,-6),(11116,-9)])
# Fast descent. Left channel foreground, independently checked against the
# supplied mix. Delayed repetitions around +338.5 ms are not new attacks.
note(11383,77)
note(11469,79)
note(11537,80,kind='全音推放',bend=[(11608,0),(11621,.85),(11640,2),(11674,2),(11690,1.25),(11700,1.09),(11710,0)])
note(11760,79)
note(11882,77)
note(11976,79,kind='下滑',slide=[(12025,0),(12040,-1),(12058,-1),(12074,-2)])
note(12116,75,2)
note(12221,77)
note(12286,75,2)
note(12392,73,2)
note(12478,72,2)
note(12565,73,2)
note(12644,72,2)
# The 524 Hz partial re-attacks at 12.736 while 1048 Hz drops away.
note(12736,72,2)
note(12812,72,2)
note(12900,70,3)
note(12995,68,3)
note(13069,70,3)
note(13133,67,3)
note(13197,68,3)
note(13264,67,3,kind='下滑',slide=[(13301,0),(13314,-.84),(13327,-1.46),(13344,-2)])
note(13439,67,3)
note(13536,65,4)
note(13620,63,4)
note(13695,65,4)
note(13774,63,4)
note(13875,61,4)
note(13959,60,5)
note(14050,61,4)
note(14099,60,5)
note(14205,58,5)
note(14309,60,5,review=True)
note(14384,58,5)
note(14486,56,6,kind='下滑',slide=[(14504,0),(14536,-.55),(14568,-1)],review=True)
note(14574,55,6)
note(14695,56,6,kind='下滑',slide=[(14749,0),(14769,-.5),(14786,-1)])
note(14788,55,6,off=14867)
# Low-register rise under the accompaniment is ambiguous. Do not sustain
# G3 through the intervening rest, or reproduce its stereo delay as attacks.
note(15301,57,5,off=15404,kind='上滑',slide=[(15324,.65),(15346,1.35),(15379,1.9),(15397,1.2)],review=True)
bar = 4
note(15471,78,off=15944,kind='上滑',slide=[(15476,.17),(15494,1),(15513,2)])
note(16338,73,off=16812,kind='上滑',slide=[(16374,2),(16432,6),(16765,6),(16809,3)])
note(17258,77,off=17724,kind='上滑',slide=[(17287,3),(17312,5)])
note(17945,77,off=18418,kind='上滑',slide=[(17981,2.6),(18004,3)])
note(18655,79,off=19104,kind='滑入微推',slide=[(18708,3)],bend=[(18854,0),(18985,1.47),(19067,0)])
note(19145,82,off=20556,kind='全音推弦',bend=[(19190,.3),(19255,2),(19932,2),(20010,1.25),(20102,2.43),(20210,1.47),(20304,2.74),(20420,1.2),(20503,2.2),(20552,.8)])
bar = 5
note(20651,75,2,kind='全音推放',bend=[(20747,0),(20778,2),(20844,2),(20872,0),(21475,0),(21585,.94),(21715,-.46),(21875,.9),(21966,-.58)],off=22052,review=True)
note(22234,77,2,off=22484,kind='上滑',slide=[(22318,0),(22384,2),(22480,5)],review=True)
note(22750,85,kind='全音推放',bend=[(22777,0),(22840,2),(23220,2),(23296,2.5),(23388,1.04),(23485,2.9),(23619,1),(23714,2.93),(23825,.88),(23923,2.66),(24002,0)])
note(24327,84)
note(24479,82)
note(24652,82)
note(24792,84,off=25755,kind='揉弦下滑',bend=[(24950,0),(25065,1.13),(25158,0),(25272,1.64),(25347,0),(25474,.94),(25550,0)],slide=[(25550,0),(25612,-2.4),(25685,-7),(25750,-11)])
note(25904,69,2,off=26312,kind='上滑',slide=[(25992,3),(26072,5),(26142,7.6),(26210,10.4),(26300,13)],review=True)
note(26418,85,kind='全音推放',bend=[(26505,0),(26565,1.8),(26980,2.36),(27050,1.12),(27149,2.5),(27240,.99),(27359,2.78),(27445,.85),(27555,2.26),(27640,1.62),(27721,0)])
note(27882,84)
note(28044,82)
# A quick rise before the sustained high note. Its exact technique is uncertain.
note(28194,82,kind='推后上滑',bend=[(28332,0),(28344,2)],slide=[(28356,0),(28372,2),(28404,4)],review=True)
# Stable 1567/4700/6265 Hz components. One practical voicing is an octave
# harmonic of G5, not a 27th fret. Fade the last note under the returning vocal.
note(28416,91,off=30880,harmonic=12,kind='八度泛音建议',bend=[
    (28421,.24),(28443,.06),(28580,0),(28798,-.09),(29072,-.06),
    (29215,.39),(29308,-.08),(29370,-.11),(29480,.54),(29604,-.10),
    (29665,-.04),(29749,.56),(29845,0),(29905,.10),(29964,-.06),
    (30083,.16),(30155,-.05),(30240,0),(30324,.28),(30393,-.03),
    (30502,.08),(30680,0),(30810,.04)])

for i,n in enumerate(rows):
    at = n.pop('ms')
    until = rows[i+1]['ms'] if i+1<len(rows) else duration_ms
    off = n.pop('off',until)
    assert at+30 <= off <= until
    n.update(t=at/1000, e=off/1000)
    for key in ('bend','slide'):
        if key not in n: continue
        points = [(at,0),*n[key]]
        if points[-1][0] < off: points.append((off,points[-1][1]))
        assert all(a[0]<b[0]<=off for a,b in zip(points,points[1:]))
        if key=='slide': assert all(0<=n['f']+d<=24 for _,d in points)
        n[key]=[[round((ms-at)/(off-at),6),d] for ms,d in points]
# Same 1=A-flat reference through the F-major entrance for comparison.
changes = [c for c in data['changes'] if c[0]<29] + [[30.0,5,'F']]
data.update(duration=duration_ms/1000,tonic=8,changes=changes,rows=rows,run=[11.37,15.97],drills=[
    ['起手推放',11.37,11.88], ['两品下滑',11.88,12.39],
    ['跨组滑弦',13.13,13.87], ['低音接高音',14.045,15.97],
    ['尾句泛音',27.84,31.22],
])
# Display the actual stem envelope past the old 29 s cut.
stem = p.parent/'.local-work/red-review/lead-full.wav'
if stem.exists():
    import numpy as np
    import soundfile as sf
    wav,sr = sf.read(stem)
    assert len(wav)==round(sr*data['duration'])
    rms=np.sqrt(np.mean(wav.reshape(-1,sr//100,2)**2,axis=(1,2)))
    data['env']=np.rint(100*rms/rms.max()).astype(int).tolist()
p.write_text(json.dumps(data,ensure_ascii=False),encoding='utf8')
print(len(rows),'attacks,',sum(11.37<=n['t']<15.97 for n in rows),'in run')
