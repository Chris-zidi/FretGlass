"""Export the reviewed Kaiyu practice grid to editable grand staff and timed MIDI."""
from collections import defaultdict
from pathlib import Path
from xml.etree import ElementTree as ET

import mido
import music21 as m
import numpy as np

from take_reference import normalize

OUT = Path(__file__).resolve().parent / '.local-work/kaiyu/exports'
PITCH = 'C C# D D# E F F# G G# A A# B'.split()


def write_xml(chart, grid, path):
    score = m.stream.Score()
    score.metadata = m.metadata.Metadata(title=chart['title'], composer='大島ミチル')
    score.metadata.addContributor(m.metadata.Contributor(role='arranger', name='FretGlass · 录音转谱练习版'))
    groups = defaultdict(lambda: defaultdict(list))
    for n in chart['notes']:
        groups[n['h'], n['bar']][grid[n['t']] % 16].append(n)
    for hand, clef in [(1, m.clef.TrebleClef), (0, m.clef.BassClef)]:
        staff = m.stream.PartStaff()
        staff.insert(0, m.instrument.Piano())
        for i, row in enumerate(chart['bars'], 1):
            bar = m.stream.Measure(number=i)
            if i == 1:
                bar.insert(0, clef())
                bar.insert(0, m.key.KeySignature(2))
                bar.insert(0, m.meter.TimeSignature('4/4'))
                if hand:
                    bar.insert(0, m.tempo.MetronomeMark(number=64))
            if hand:
                for at, name in zip(row['chordTimes'], row['chords'], strict=True):
                    words = m.expressions.TextExpression(name)
                    words.placement = 'above'
                    bar.insert(row['pulse'].index(at) / 2, words)
            last = 0
            for start, notes in sorted(groups[hand, i].items()):
                if last > start / 4:
                    raise ValueError(f'Overlapping rhythm in bar {i}, hand {hand}')
                pitches = []
                for n in notes:
                    label = n.get('spell') or PITCH[n['m'] % 12]
                    key = label.replace('♭', '-').replace('♯', '#')
                    pitches.append(m.pitch.Pitch(key + str(n['m'] // 12 - 1)))
                item = m.note.Note(pitches[0]) if len(pitches) == 1 else m.chord.Chord(pitches)
                item.quarterLength = notes[0]['beats']
                bar.insert(start / 4, item)
                last = start / 4 + item.quarterLength
            bar.makeRests(inPlace=True, refStreamOrTimeRange=(0, 4), fillGaps=True)
            if bar.highestTime != 4:
                raise ValueError(f'Incomplete bar {i}, hand {hand}')
            staff.append(bar)
        score.insert(0, staff)
    score.write('musicxml', fp=path)
    grand_staff(path)


def grand_staff(path):
    # music21 5 exports two separate pianos. Use one instrument with two staves.
    root = ET.parse(path).getroot()
    upper, lower = root.findall('part')
    instruments = root.find('part-list')
    instruments.remove(instruments.findall('score-part')[1])
    root.remove(lower)
    attrs = upper.find('measure/attributes')
    attrs.insert(3, ET.fromstring('<staves>2</staves>'))
    attrs.find('clef').set('number', '1')
    bass = lower.find('measure/attributes/clef')
    bass.set('number', '2')
    attrs.append(bass)
    duration = 4 * int(attrs.findtext('divisions'))
    for top, bottom in zip(upper, lower, strict=True):
        for staff, bar in enumerate((top, bottom), 1):
            for note in bar.findall('note'):
                xml_type = note.find('type')
                if xml_type is None:  # full-measure rest
                    ET.SubElement(note, 'type').text = 'whole'
                    xml_type = note.find('type')
                note.insert(list(note).index(xml_type), ET.fromstring(f'<voice>{staff}</voice>'))
                pos = next((i for i, e in enumerate(note) if e.tag in ('beam','notations')), len(note))
                note.insert(pos, ET.fromstring(f'<staff>{staff}</staff>'))
        for label in top.findall('direction'):
            label.set('placement', 'above')
            label.insert(len(label) - int(label.find('sound') is not None), ET.fromstring('<staff>1</staff>'))
        ET.SubElement(ET.SubElement(top, 'backup'), 'duration').text = str(duration)
        top.extend(bottom.findall('note'))
    ET.indent(root)
    ET.ElementTree(root).write(path, encoding='utf-8', xml_declaration=True)


def write_midi(chart, grid, path):
    # Each onset retains its notated tick. Tempo between anchors follows the recording.
    step = 240  # MIDI ticks per written sixteenth
    points = {n[k] for n in chart['notes'] for k in ('t', 'e')}
    times = sorted((grid[t], t) for t in points)
    # Leave the notated last release intact. Add silent time after the score.
    end, release = times[-1]
    if release < chart['duration']:
        times.append((end + 16, chart['duration']))
    ticks, seconds = zip(*times)
    if min(np.diff(seconds)) <= 0:
        raise ValueError('Non-monotonic performance clock')
    song = mido.MidiFile(type=1, ticks_per_beat=4*step)
    for channel, name in enumerate(('Right', 'Left')):
        track = song.add_track(name)
        events = [(0, mido.Message('program_change', channel=channel, program=0))]
        if not channel:
            events.append((0, mido.MetaMessage('key_signature', key='D')))
            events.append((0, mido.MetaMessage('time_signature', numerator=4, denominator=4)))
            for (q, t), (next_q, next_t) in zip(times, times[1:]):
                tempo = round(4_000_000 * (next_t-t) / (next_q-q))
                events.append((step*q, mido.MetaMessage('set_tempo', tempo=tempo)))
        for n in sorted(chart['notes'], key=lambda n: n['t']):
            if n['h'] != 1-channel:
                continue
            at = grid[n['t']] * step
            stop = at + round(n['beats'] * 4*step)
            events.append((at, mido.Message('note_on', channel=channel, note=n['m'], velocity=n['vel'])))
            events.append((stop, mido.Message('note_off', channel=channel, note=n['m'], velocity=0)))
        for down, up in chart['pedals']:
            for sec, value in ((down, 127), (up, 0)):
                tick = round(step * np.interp(sec, seconds, ticks))
                events.append((tick, mido.Message('control_change', channel=channel, control=64, value=value)))
        events.append((step*ticks[-1], mido.MetaMessage('end_of_track')))
        previous = 0
        for tick, event in sorted(events, key=lambda row: row[0]):
            track.append(event.copy(time=tick-previous))
            previous = tick
    song.save(path)


def verify(chart, grid, xml, mid):
    expected = sorted((grid[n['t']]/4, n['h'], n['m'], n['beats']) for n in chart['notes'])
    for file in (xml, mid):
        restored = normalize(file)
        actual = sorted((n['q'], n['h'], n['m'], n['beats']) for n in restored['notes'])
        if (actual != expected or len(restored['bars']) != len(chart['bars'])
                or restored['meter'] != '4/4' or restored['fifths'] != 2):
            raise ValueError(f'Round trip mismatch for {file}')
    xml_tree = ET.parse(xml)
    divisions = int(xml_tree.findtext('.//divisions'))
    for bar, row in zip(xml_tree.findall('part/measure'), chart['bars'], strict=True):
        lengths = [0, 0]
        labels = []
        for item in bar:
            if item.tag == 'note' and item.find('chord') is None:
                lengths[int(item.findtext('staff'))-1] += int(item.findtext('duration'))
            if item.tag == 'direction' and item.find('.//words') is not None:
                at = (lengths[0] + int(item.findtext('offset') or 0)) / divisions
                labels.append((at, item.findtext('.//words')))
        cues = [(row['pulse'].index(t)/2, c) for t, c in zip(row['chordTimes'], row['chords'])]
        if lengths != [4*divisions]*2 or labels != cues:
            raise ValueError(f"MusicXML staff length or harmony mismatch in bar {row['bar']}")
    start = chart['bars'][0]['at']
    time = start
    events = defaultdict(list)
    for event in mido.MidiFile(mid):
        time += event.time
        if event.type in ('note_on', 'note_off'):
            events[event.type, 1-event.channel, event.note].append(time)
        elif event.type == 'control_change' and event.control == 64:
            events['pedal', event.channel].append(time)
    for n in chart['notes']:
        for kind, field in (('note_on', 't'), ('note_off', 'e')):
            if abs(events[kind, n['h'], n['m']].pop(0) - n[field]) > .001:
                raise ValueError(f'MIDI drift at {n}')
    for channel in (0, 1):
        if not np.allclose(events['pedal', channel], np.ravel(chart['pedals']), atol=.001, rtol=0):
            raise ValueError(f'Pedal drift on channel {channel}')
    if abs(time - chart['duration']) > .001:
        raise ValueError('Incorrect MIDI tail length')
    print(f"{len(expected)} keys, {len(chart['bars'])} bars, two hands. MIDI {time-start:.3f} s, offset +{start:.3f} s")
    print(xml, mid, sep='\n')


if __name__ == '__main__':
    import kaiyu_score
    chart = kaiyu_score.build()
    OUT.mkdir(exist_ok=True, parents=True)
    xml, mid = OUT/'kaiyu.musicxml', OUT/'kaiyu.mid'
    write_xml(chart, kaiyu_score.GRID, xml)
    write_midi(chart, kaiyu_score.GRID, mid)
    verify(chart, kaiyu_score.GRID, xml, mid)
