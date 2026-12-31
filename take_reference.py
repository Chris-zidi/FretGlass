"""Normalize a two-hand MusicXML or a two-track piano MIDI to written quarter positions."""
from pathlib import Path
import math

PITCHES='C Db D Eb E F Gb G Ab A Bb B'.split()
SIGNATURES=('Cb Gb Db Ab Eb Bb F C G D A E B F# C#').split()

def xml(path):
    import music21 as music
    source=music.converter.parse(path,forceSource=True)
    if len(source.parts)!=2:
        raise ValueError('Expected two piano staves. Extract the pianist parts before aligning.')
    if source.recurse().getElementsByClass(music.bar.Repeat):
        source=source.expandRepeats()
    meters={m.ratioString for m in source.recurse().getElementsByClass(music.meter.TimeSignature)}
    keys={k.sharps for k in source.recurse().getElementsByClass(music.key.KeySignature)}
    if len(meters)!=1 or len(keys)>1:
        raise ValueError('Changing or absent meter / changing key signature. Use an explicit bar map.')
    meter=meters.pop()
    if meter not in ('2/4','3/4','4/4'):raise ValueError('Only simple quarter-note meters supported')
    notes=[]
    for j,part in enumerate(source.parts):
        measures=list(part.getElementsByClass(music.stream.Measure))
        if any(abs(float(m.offset)-i*int(meter[0]))>.001 for i,m in enumerate(measures)):
            raise ValueError('Pickup or irregular measure. Do not infer its clock.')
        for item in part.recurse().notes:
            for n in getattr(item,'notes',[item]):
                if not isinstance(n,music.note.Note) or not item.quarterLength:
                    raise ValueError('Grace notes or non-piano staff require a per-phrase transcription.')
                q=float(item.getOffsetInHierarchy(part))
                if n.tie and n.tie.type in ('continue','stop'):
                    prev=next((p for p in reversed(notes) if p['h']==1-j and p['m']==n.pitch.midi
                               and abs(p['q']+p['beats']-q)<.001),None)
                    if not prev:raise ValueError('Missing tie origin')
                    prev['beats']+=float(item.quarterLength)
                    continue
                name=n.pitch.name.replace('-','♭').replace('#','♯')
                notes.append(dict(q=q,m=n.pitch.midi,beats=float(item.quarterLength),h=1-j,spell=name,vel=58))
    return notes,meter,next(iter(keys),None)

def midi(path):
    import mido
    src=mido.MidiFile(path)
    staves=[];meters=set();keys=set()
    for track in src.tracks:
        q=0;notes=[];held={}
        for e in track:
            q+=e.time
            if e.type=='time_signature':meters.add(f'{e.numerator}/{e.denominator}')
            if e.type=='key_signature':keys.add(e.key)
            if e.type not in ('note_on','note_off'):continue
            if e.channel==9:raise ValueError('Percussion track detected. Extract piano first.')
            if e.type=='note_on' and e.velocity>0:
                if e.note in held:raise ValueError('Overlapping same-key notes in one hand')
                held[e.note]=(q,e.velocity)
            elif e.note in held:
                start,v=held.pop(e.note)
                notes.append(dict(q=start/src.ticks_per_beat,m=e.note,beats=(q-start)/src.ticks_per_beat,vel=v))
        if held:raise ValueError('Unclosed MIDI notes')
        if notes:staves.append(notes)
    if len(staves)!=2 or len(meters)!=1 or len(keys)>1:
        raise ValueError('Provide two note tracks in one key and meter. Do not assume a split at middle C.')
    print('MIDI: lower average pitch assigned to left hand. Verify crossing parts.')
    staves.sort(key=lambda ns:sum(n['m'] for n in ns)/len(ns))
    key=next(iter(keys),None)
    return ([dict(n,h=h) for h,ns in enumerate(staves) for n in ns],
            next(iter(meters)),SIGNATURES.index(key)-7 if key in SIGNATURES else None)

def normalize(path,tonic=None):
    path=Path(path)
    if path.suffix.lower() not in ('.mid','.midi','.mxl','.xml','.musicxml'):
        raise ValueError('Use a notated piano score or MIDI')
    notes,meter,fifths=(midi if path.suffix.lower() in ('.mid','.midi') else xml)(path)
    if meter not in ('2/4','3/4','4/4'):raise ValueError('Provide a simple meter or use a custom clock')
    if tonic:
        if tonic not in SIGNATURES:raise ValueError('Use a major key name, e.g. D or Bb')
        fifths=SIGNATURES.index(tonic)-7
    if fifths is None:raise ValueError('No major key signature. Confirm the correct movable-do base via --key D, etc.')
    if not -6<=fifths<=6:raise ValueError('Unusual signature. Review enharmonic spelling before importing.')
    if not notes or any(n['beats']<=0 or not 21<=n['m']<=108 for n in notes):
        raise ValueError('Expected piano pitches 21 to 108 with a positive note length')
    length=int(meter[0])
    notes.sort(key=lambda n:(n['q'],n['m']))
    if len({(n['q'],n['m']) for n in notes})!=len(notes):
        raise ValueError('Resolve unison duplicates on both staves first.')
    end=length*math.ceil(max(n['q']+n['beats'] for n in notes)/length)
    for n in notes:
        n.update(bar=int(n['q']//length)+1,beat=n['q']%length)
    return dict(notes=notes,bars=[dict(bar=i+1,q=i*length) for i in range(end//length)],
                durationQ=end,tonic=fifths*7%12,meter=meter,fifths=fifths)

def suggestions(score):
    # First-pass teaching cues. A pedal point or passing tone can change the reading.
    patterns=[('',[0,4,7]),('m',[0,3,7]),('7',[0,4,7,10]),('maj7',[0,4,7,11]),
              ('m7',[0,3,7,10]),('dim',[0,3,6]),('sus4',[0,5,7]),('sus2',[0,2,7])]
    names=[]
    for bar in score['bars']:
        ns=[n for n in score['notes'] if n['bar']==bar['bar']]
        if not ns:
            if not names:raise ValueError('Check the first downbeat')
            names.append(names[-1]);continue
        bass=min(n['m'] for n in ns)%12
        pcs={n['m']%12 for n in ns}
        def score_for(root,steps):
            tones={(root+s)%12 for s in steps}
            return len(tones&pcs)-1.4*len(tones-pcs)+.5*(root==bass)
        _,r,suffix=max((score_for(r,steps),r,s) for r in pcs for s,steps in patterns)
        names.append(PITCHES[r]+suffix)
    return names
