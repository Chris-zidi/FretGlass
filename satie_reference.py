"""Read key highlights on the *reference* BV1tG41117Fp, never the playback clock.

.local-work/audio/Scripts/python.exe -B satie_reference.py
Input .local-work/satie-ref/score.mp4 (1280x596 AVC, 30 FPS, stream 30066).
Cache .local-work/satie-ref/fingers.json indexed by bar, beat, m.
Hand and plausible digit were reviewed on the filmed hands. The overlay
identifies active pitches, not fingers. Obscured digits remain suggestions.
"""
import json
from pathlib import Path
import subprocess

import numpy as np

WORK = Path(__file__).resolve().parent / '.local-work/satie-ref'
FPS = 30

# One line per unfolded measure, one grip per active quarter beat.
# Pitches ascend within a grip, LH to the left of '/', RH to the right.
# F#4 in m9 is a held melody re-attacked in the accompaniment.
GRIPS = [
    '5 421', '5 521', '5 421', '5 521',
    '5 421/3 /5', '5/4 521/3 /2', '5/1 421/3 /4', '5/2 521',
    '5/4 /124', '5 /124', '2 /124', '5 /124',
    '5 421/3 /5', '5/4 521/3 /2', '5/1 421/3 /4', '5/2 521',
    '3/2 521', '4/5 421', '5/2 42', '5 /125', '5 421',
    '5/1 421/2 /3', '5/5 531/4 /3', '5/5 521/14 /3',
    '5/5 531/1', '5 521/1 /1', '5/2 531/3 /4',
    '5/5 531/2 /4', '5/5 521/14 /3', '5/5 531/1',
    '5 521/1 /2', '4/5 521', '3/4 521',
    '4/2 421/1 /1', '5/3 421/4 /5', '5/3 521/14 /5',
    '5/2 51/1 31/13', '51/1245', '521/1235',
]
# The second pass uses its own hand positions and minor ending.
REPRISE = {
    40:'3 421', 55:'5/1 521', 59:'2 /125', 60:'3 421',
    61:'3/1 421/2 /3', 65:'4 521/1 /1', 66:'4/2 531/3 /4',
    67:'4/5 531/1 /4', 70:'4 521/1 /2', 71:'4/5 521',
    72:'4/4 521/1', 73:'4/1 531/2 /5', 74:'4/4 531/3 /2',
    75:'5/5 531/14 /3', 76:'5/2 51/1 31/14',
}
# Finger numbers most likely to be ambiguous under the overlay, at a jump
# or on the far side of the hand. All digits are an interpretation of footage.
REVIEW = {1,5,6,7,8,13,14,15,16,17,18,19,21,22,23,27,28,32,33,34,35,37,
          40,44,45,46,47,52,53,54,55,56,57,58,59,60,61,62,65,66,67,
          70,71,72,73,74,76}


def lights(path):
    cmd = ['ffmpeg','-v','error','-i',str(path),'-an','-vf',
           'crop=1280:16:0:128','-pix_fmt','rgb24','-f','rawvideo','-']
    raw = subprocess.check_output(cmd)
    strips = np.frombuffer(raw,np.uint8).reshape(-1,16,1280,3)
    # White keys flash orange, black keys blue. Sample high above the hand.
    rb = strips[:,3:9:2,:,0].astype(np.int16) - strips[:,3:9:2,:,2]
    chroma = rb.mean(axis=1)
    on = (chroma > 81) | (chroma < -67)
    active = np.zeros((len(on),128),dtype=np.bool_)
    for i,row in enumerate(on):
        for a,b in runs(row):
            if b-a > 7:
                midi = round(21+((a+b)/2-12.5)/14.37)
                active[i,midi] = True
    return active


def runs(row):
    edges = np.diff(np.r_[0,row,0])
    return zip(np.flatnonzero(edges==1),np.flatnonzero(edges==-1))


def transcribe(path):
    active = lights(path)
    events = sorted((int(a),m,int(b)) for m in range(21,109)
                    for a,b in runs(active[:,m]) if b-a>=2)
    groups = []
    for a,m,b in events:
        if not groups or a-groups[-1][0]>2:
            groups.append((a,[]))
        groups[-1][1].append((m,a,b))
    assert len(groups)==188 and len(events)==455, 'wrong reference video or layout'
    rows = []
    i = 0
    for bar in range(1,79):
        grips = REPRISE.get(bar, GRIPS[(bar-1)%39])
        for beat,grip in enumerate(grips.split()):
            lh,_,rh = grip.partition('/')
            digits = [(0,int(f)) for f in lh]+[(1,int(f)) for f in rh]
            group = sorted(groups[i][1])
            assert len(digits)==len(group), (bar,beat,grip,group)
            for (m,a,b),(h,f) in zip(group,digits):
                rows.append(dict(bar=bar, beat=beat, m=m, h=h, finger=f,
                                 sourceTime=round(a/FPS,3), sourceOff=round(b/FPS,3),
                                 review=bar in REVIEW))
            i += 1
    assert i==len(groups)
    return rows


if __name__=='__main__':
    notes = transcribe(WORK/'score.mp4')
    (WORK/'fingers.json').write_bytes((json.dumps(notes, separators=(',',':'))+'\n').encode())
    print(len(notes),'keys, 78 bars, 188 attacks. Use the performance for timing.')
