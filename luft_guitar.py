r"""Build the acoustic-style rhythm reduction of BV1cA4y1o7TW, P1 only.

After luft_audio.py, use the same backend Python for this script. It reads
the local Demucs stems, Basic Pitch and YourMT3+ note candidates.
python luft_guitar.py --check validates the committed standard-tuning TAB
without audio files. The recording does not establish the actual guitar fingering.
"""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WORK = ROOT / '.local-work' / 'luft'
OUT = ROOT / 'luft-guitar.json'
SR = 44100
STEP = 15 / 93
TUNING = (40, 45, 50, 55, 59, 64)

# Low E to high E, concert pitch. The chord grips narrow the choice of
# strings, never generate all six notes for a strum. Different grips are
# available when a high melody or bass is clearly present.
SHAPES = {
    'Db9': ('446644', 'x46644', 'x46664'),
    'Eb': ('x65343', '6x5343', 'x65346', 'x68886', '365343'),
    'Ebsus': ('x66644', 'x65343','x68866'),
    'Ab': ('466544', 'x36544', '4x5543'),
    'Fm7': ('466544', 'x86898', '131111', '133141'),
    'Bbm': ('x13321', '688666'),
    'Cm': ('x35543', 'x35343', '335543'),
    'AbC': ('x36544','466544'),
    'EbG': ('365343', '3x1343', 'x65343'),
    'Gm': ('355333', '353333','3x3331'),
    'Am7': ('x02010', '5x5553', 'x02013'),
    'Bb': ('x13331', '688766','xx0331'),
    'Dm': ('xx0231','x57765','x00211'),
    'Ebmaj': ('xx1333', 'x65333', 'x68866'),
    'F': ('133211', '133311', 'x33565'),
    'Ebsus2': ('x68866','6x8866','xx1341'),
}
INTRO = ['Db9','Eb','Ab','Fm7']
VERSE = ['Ab','Ebsus/Eb','Fm7','Fm7','Db9','Eb','Ab','Fm7']
GRIPS = (
    INTRO*2 + VERSE + ['Ab','Eb','Ab','Ab','Db9','Ebsus','Ab','Fm7'] +
    INTRO + ['Db9','Eb','Ab','Db9/Eb'] +
    ['Fm7/EbG','Ab/AbC','Bbm/Cm','Db9/Ebsus','Gm/Am7','Bb','Cm/Dm',
     'Ebmaj/F','Gm/F','Dm/Ebmaj','Cm/Dm','Ebsus2','Ebsus2']
)


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def predict_pitch():
    from basic_pitch.inference import predict
    import basic_pitch

    path = Path(basic_pitch.__file__).parent / 'saved_models/icassp_2022/nmp.onnx'
    _, _, notes = predict(str(WORK/'guitar.wav'), path, onset_threshold=.41, frame_threshold=.28,
                          minimum_note_length=65, minimum_frequency=79, maximum_frequency=1000,
                          melodia_trick=False)
    serial = sorted((round(float(s),3), int(m), round(float(e),3), round(float(v),3))
                    for s,e,m,v,*_ in notes)
    (WORK/'guitar-pitch.json').write_text(json.dumps(serial), encoding='utf-8')
    return serial


def strokes(guitar):
    """Local spectral flux. Keep picked accents rather than echo tails."""
    import numpy as np

    hop, size = 220, 1764
    frames = np.lib.stride_tricks.sliding_window_view(guitar, size)[::hop]
    taper = np.hanning(size).astype('float32')
    # Process in chunks to avoid retaining the full stereo STFT.
    spectra = np.vstack([np.abs(np.fft.rfft(chunk*taper))[:,4:580].astype('float32')
                         for chunk in np.array_split(frames, 24)])
    spectra **= .62
    flux = np.maximum(spectra[2:]-spectra[:-2], 0).mean(axis=1)
    times = (np.arange(len(flux))+1)*hop/SR + .018
    for bar, spec in enumerate(GRIPS, 1):
        halves = spec.split('/')
        if bar <= 7:
            slots, floor = (0,2,3,5,6,8,9,10,11), .075
        elif bar == 8:
            slots, floor = (0,), .10
        elif bar <= 31:
            slots = (0,3,5,6,9,11) if bar%2 else (0,3,5,6,8,9,10)
            floor = .046 if bar<25 else .032
        elif bar == 32:
            slots, floor = (0,4,6,10), .028
        elif bar < 44:
            slots = (0,3,4,5,6,8,9,10)
            floor = .046
            if bar == 42:
                slots = (0,3,4,6,8,10)  # earlier than the usual half-measure change
                floor = .030
            elif bar == 43:
                floor = .036
        elif bar == 44:
            slots, floor = (0,3,10), .035
        else:
            slots, floor = (0,), .025
        for slot in slots:
            # Individual peaks drive the playhead rather than a rigid 93 BPM.
            at = .064 + ((bar-1)*12+slot) * STEP
            select = np.flatnonzero(abs(times-at)<.071)
            k = select[np.argmax(flux[select])]
            if flux[k] >= floor or slot == 0:
                pivot = 4 if bar == 42 else 6
                yield float(times[k]), float(flux[k]), halves[0 if slot<pivot else -1], slot


def levels(audio, at):
    """Measured fundamental levels over the following 135 ms."""
    import numpy as np
    left = round(at*SR)
    chunk = audio[left:left+6000]
    envelope = np.hanning(len(chunk))
    spectrum = abs(np.fft.rfft(chunk*envelope[:,None], n=32768, axis=0)) / (envelope.sum()/2)
    bins = np.rint(440*2**((np.arange(90)-69)/12)*32768/SR).astype(int)
    return 20*np.log10(np.maximum(spectrum[bins],1e-7))


def voice(shape):
    return [(base+int(fret), 6-i, int(fret))
            for i,(fret,base) in enumerate(zip(shape,TUNING)) if fret != 'x']

def build():
    import numpy as np
    import soundfile as sf

    channels = []
    for name in ('guitar','mix','piano'):
        y,sr = sf.read(WORK/f'{name}.wav',dtype='float32',always_2d=True)
        assert sr == SR
        channels.append(y.mean(1))
    audio = np.column_stack(channels)
    cache = WORK/'guitar-pitch.json'
    bp = read_json(cache) if cache.exists() and cache.stat().st_mtime >= (WORK/'guitar.wav').stat().st_mtime else predict_pitch()
    teams = []
    for name in ('guitar','mix'):
        path = WORK/f'{name}-notes.json'
        if not path.exists():
            raise FileNotFoundError(f'Requires YourMT3+ events in {path}')
        teams.append([(n['t'],n['m']) for n in read_json(path) if n['program'] in (24,25,26)])
    attacks = []
    for hit in strokes(audio[:,0]):
        # Adjacent windows can catch the same downward brush.
        if attacks and hit[0]-attacks[-1][0] < .095:
            if hit[1] > attacks[-1][1]:
                attacks[-1] = hit
        else:
            attacks.append(hit)
    notes, positions = [], []
    for at,accent,label,_ in attacks:
        votes = [{m for t,m in track if -.075 <= t-at <= .106} for track in teams]
        amplitudes = {m:v for t,m,e,v in bp if -.065 <= t-at <= .098}
        measured = levels(audio,at)
        best = None
        for shape in SHAPES[label]:
            candidates = []
            for m,s,f in voice(shape):
                stem,mix,piano = measured[m]
                bp_hit = m in amplitudes
                support = int(bp_hit) + int(m in votes[0]) + int(m in votes[1])
                floor = -61 if support == 3 else -57
                if support < 2 or stem < floor or mix < -60 or stem < mix-35:
                    continue
                if not bp_hit and stem < -47:
                    continue
                # Two MT3 runs are correlated, so they are a weaker signal
                # without Basic Pitch. The scores are not probabilities.
                priority = support + float(amplitudes.get(m,0)) + float(np.clip((stem+46)/22,-.4,.6))
                uncertain = not bp_hit or stem < -49 or piano > stem+7 or support < 3
                candidates.append((priority,m,s,f,uncertain,support,bp_hit))
            candidates.sort(reverse=True)
            candidates = candidates[:4]
            quality = sum(v[0] for v in candidates)
            if positions and candidates:
                # Prefer a nearby grip on ties rather than shifting the
                # same two ringing pitches between distant string pairs.
                previous = positions[-1][1]
                span = abs(min(v[3] for v in candidates) - previous)
                quality -= .13 * span
            if best is None or quality>best[0]:
                best = quality,shape,candidates
        _,shape,candidates = best
        if not candidates:
            continue
        positions.append((at,min(v[3] for v in candidates)))
        for score,m,s,f,uncertain,support,bp_hit in candidates:
            # The TAB groups a single strum into one column. Finger placement
            # is suggested; no direction or playing technique is inferred.
            vel = max(38,min(98,round(40+150*accent+20*amplitudes.get(m,.24))))
            notes.append(dict(m=m,t=round(at,3),e=round(at+.36,3),s=s,f=f,vel=vel,
                              strokeId=len(positions),source='bp+ymt' if bp_hit else 'ymt-mix+stem',
                              votes=support,provisional=bool(uncertain),confidence='review' if uncertain else 'supported'))
    notes.sort(key=lambda n:(n['t'],n['s']))
    for n in notes:
        i = n['strokeId']
        if i < len(positions):
            n['e'] = min(n['e'],round(positions[i][0]-.014,3))
        n['e'] = round(n['e'],3)
    return dict(title='鲁夫特 悬空海港 · 节奏吉他',duration=round(len(audio)/SR,3),
                source='https://www.bilibili.com/video/BV1cA4y1o7TW/?p=1',
                tuning=list(reversed(TUNING)),fingering='suggested',
                description='原声分离后的木吉他式扫弦估计，标准调弦的弦品为建议，未验证实际乐器。',
                notes=notes)


def check(score):
    notes = score['notes']
    assert notes and all(0<=n['t']<n['e']<=score['duration'] for n in notes)
    assert all(TUNING[6-n['s']]+n['f']==n['m'] and n['votes']>=2 for n in notes)
    assert all(a['t']<=b['t'] for a,b in zip(notes,notes[1:]))
    for s in range(1,7):
        line = [n for n in notes if n['s']==s]
        assert all(a['e']<=b['t'] for a,b in zip(line,line[1:]))
    stamps = sorted(set(n['t'] for n in notes))
    assert all(b-a >= .094 for a,b in zip(stamps,stamps[1:]))
    for t in stamps:
        frets = [n['f'] for n in notes if n['t']==t and n['f']]
        assert not frets or max(frets)-min(frets)<=3
    print(len(notes),'notes,',len(stamps),'strokes,',
          sum(not n['provisional'] for n in notes),'supported,',notes[0]['t'],'to',notes[-1]['e'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true')
    args = parser.parse_args()
    result = read_json(OUT) if args.check else build()
    check(result)
    if not args.check:
        OUT.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
