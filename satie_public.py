"""Check the 78-bar public-domain MusicXML against the Mutopia MIDI.

Use .local-work/audio/Scripts/python.exe -B satie_public.py in FretGlass.
Only score data is downloaded. Recording locations and seconds are separate.
The public XML provides staff, voice, spelling and ties. Each note starts at
q = (bar - 1) * 3 + beat; both q and beat are zero-based quarter-note counts.
beats preserves the tie chain, playBeats caps it at the next same-key strike.
Hand h (0 left, 1 right) is a staff-based practice suggestion, not video data.
"""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
from urllib.request import urlopen
from xml.etree import ElementTree as ET
from zipfile import ZipFile

CACHE = Path(__file__).resolve().parent / '.local-work/satie-public'
LIBRARY = 'https://github.com/musetrainer/library'
URL = ('https://raw.githubusercontent.com/musetrainer/library/'
       '9128876f6164d96997c877a2be843349a32bdabb/scores/Gymnopdie_No._1__Satie.mxl')
REFERENCE = 'https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=37'
MIDI_URL = 'https://www.mutopiaproject.org/ftp/SatieE/gymnopedie_1/gymnopedie_1.mid'
PITCH = {'C':0, 'D':2, 'E':4, 'F':5, 'G':7, 'A':9, 'B':11}


def source(url, digest):
    f = CACHE / url.rsplit('/', 1)[1]
    blob = f.read_bytes() if f.exists() else urlopen(url, timeout=25).read()
    if sha256(blob).hexdigest() != digest:
        raise ValueError(f'Check source before replacing the reference: {f}')
    if not f.exists():
        f.write_bytes(blob)
    return f


def written_notes(mxl):
    with ZipFile(mxl) as z:
        ref = ET.fromstring(z.read('META-INF/container.xml')).find('.//rootfile')
        doc = ET.fromstring(z.read(ref.get('full-path')))
    measures = doc.findall('part/measure')
    assert len(measures) == 78 and not doc.findall('.//repeat')
    assert doc.findtext('.//time/beats') == '3' and doc.findtext('.//time/beat-type') == '4'
    assert doc.findtext('.//key/fifths') == '2'
    assert [e.text for e in doc.findall('.//divisions')] == ['1']
    ties, notes = {}, []
    for bar, measure in enumerate(measures, 1):
        cursor = onset = 0
        for el in measure:
            if el.tag in ('backup', 'forward'):
                cursor += int(el.findtext('duration')) * (1 if el.tag == 'forward' else -1)
            if el.tag != 'note':
                continue
            length = int(el.findtext('duration'))
            if el.find('chord') is None:
                onset = cursor
                cursor += length
            pitch = el.find('pitch')
            if pitch is None:
                continue
            assert 0 <= onset < 3 and onset+length <= 3
            q = (bar-1)*3 + onset
            step, alter = pitch.findtext('step'), int(pitch.findtext('alter','0'))
            m = 12*(int(pitch.findtext('octave'))+1) + PITCH[step] + alter
            h = 2-int(el.findtext('staff'))
            voice = el.findtext('voice')
            types = {tie.get('type') for tie in el.findall('tie')}
            key = (voice, m)
            if 'stop' in types:
                row = ties.pop(key)
                assert row['q']+row['beats'] == q
                row['beats'] += length
                row['tieBars'].append(bar)
            else:
                role = 'bass' if h==0 and not onset else 'melody' if h and voice=='1' else 'inner'
                vel = {'bass':50, 'melody':66, 'inner':44}[role]
                spell = step + {-1:'♭', 0:'', 1:'♯'}[alter]
                row = dict(m=m,h=h,bar=bar,beat=onset,q=q,beats=length,spell=spell,
                           vel=vel,tieBars=[],voice=voice,role=role)
                notes.append(row)
            if 'start' in types:
                ties[key] = row
    assert not ties
    return sorted(notes, key=lambda n:(n['q'],n['m']))


def mutopia_attacks(path):
    import mido
    midi = mido.MidiFile(path)
    printed = Counter()
    for track in midi.tracks:
        ticks = 0
        for event in track:
            ticks += event.time
            if event.type == 'note_on' and event.velocity:
                assert ticks%midi.ticks_per_beat == 0
                q = ticks//midi.ticks_per_beat
                printed[(q,event.note)] += 1
    assert max(q for q,m in printed)//3 + 1 == 47
    events = Counter()
    # The MIDI prints common bars 1–31, first ending 32–39, then
    # second ending 40–47. Replay 1–31 before the second ending.
    for (q,m),count in printed.items():
        for start in ([q,q+117] if q<93 else [q] if q<117 else [q+93]):
            events[(start,m)] += count
    return events


def build():
    CACHE.mkdir(parents=True, exist_ok=True)
    mxl = source(URL,'caa620432bb90503e62f5978e60935bc881e633e594f2d83eb655152968e424b')
    mid = source(MIDI_URL,'09ce7337b4bf42ba12e1aa64b4c7dc7fcfa6455f1070cb12f8880a755df97384')
    notes = written_notes(mxl)
    attacks = Counter((n['q'],n['m']) for n in notes)
    reference = mutopia_attacks(mid)
    if attacks != reference:
        raise ValueError(f'MXL only {attacks-reference}, Mutopia only {reference-attacks}')
    assert len(attacks) == len(notes) == 455
    assert len({n['q'] for n in notes}) == 188
    assert sum(len(n['tieBars']) for n in notes) == 14
    # Do not let a finger sustain into the next strike on the same key.
    later = {}
    for n in reversed(notes):
        m,q = n['m'],n['q']
        n['playBeats'] = min(n['beats'],later.get(m,234)-q)
        assert 0 < n['playBeats'] <= n['beats']
        later[m] = q
    credit = dict(source=URL,library=LIBRARY,reference=REFERENCE,
                  engraving='MuseTrainer MusicXML 4766391, checked with Evin Robertson (Mutopia 37)',
                  license='Public Domain')
    return dict(title='Gymnopédie No. 1 · 萨蒂',credit=credit,tonic=2,fifths=2,meter='3/4',
                notes=notes,bars=[dict(bar=i+1,q=3*i) for i in range(78)],durationQ=234)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    score = build()
    dest = CACHE / 'score.json'
    if args.check:
        assert score == json.loads(dest.read_bytes())
    else:
        dest.write_bytes((json.dumps(score,ensure_ascii=False,separators=(',',':'))+'\n').encode())
    print(len(score['bars']),'bars',len(score['notes']),'notes',
          len({n['q'] for n in score['notes']}),'attacks',
          sum(bool(n['tieBars']) for n in score['notes']),'tie chains; Mutopia MIDI attacks match')
