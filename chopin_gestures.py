"""Align visible keys to audio time. Finger and pedal estimates are separate."""
import json
from pathlib import Path

SCANS = json.loads(Path(__file__).with_name('chopin-frames.json').read_bytes())

# Reviewed against both overhead views. After the entry, the thumb moves
# toward F and the index hovers over F#. The G contact is partly hidden.
# The second, accented G uses a new finger after a six-frame lift.
TRILL = [1, 2, 3] + [1, 3] * 6 + [2, 1, 2, 3, 4, 2, 3, 2]
TURN = [3, 2, 4, 3, 2, 1, 4, 3, 2, 1, 3, 1, 4, 3, 1, 2, 3]
RIGHT = dict(variation=TRILL, trill=TRILL, octaves=[1, 5, 1, 5],
             run=[3, 2, 4, 1]*11 + TURN[:-2], fall=TURN)

# Source-specific audio estimates, in clip seconds. The camera has no
# pedal view. Skip the weak 2.31s candidate and two sub-80ms gaps under
# the counting voice. A clipped interval is not evidence of a foot lift.
PEDAL = dict(trill=[[.100,1.904],[2.690,3.720],[3.980,5.260]],
             fall=[[3.120,4.691],[4.830,5.171],[5.220,5.675],[5.880,6.340]],
             run=[[8.395,12.025]])


def apply_gestures(chart, name, offset):
    if name not in SCANS:
        return chart
    scan = SCANS[name]
    notes = [n for n in chart['notes'] if n['bar'] in (7,32)]
    # Never move the source audio to compensate for the earlier blue lights.
    # Record time anchors for the local frame comparison. Prefer RH for the
    # close-up if a rolled chord spans several frames.
    anchors = {}
    for n, (pitch, hand, on, off) in zip(notes, scan['keys'], strict=True):
        assert (n['m'], n['h']) == (pitch, hand)
        assert .08 < n['t'] + offset - scan['start'] - on/30 < .34
        if hand or n['t'] not in anchors:
            anchors[n['t']] = on
        # The key can be released many frames before the sound fades.
        n['touch'] = min(n['e'], round(n['t'] + (off-on)/30, 3))
        if name=='octaves' and off-on>20:
            n['touch'] = min(chart['duration'], round(n['t'] + (off-on)/30, 3))
            n['e'] = max(n['e'], n['touch'])
        assert n['t'] < n['touch'] <= chart['duration']
    right = [n for n in notes if n['h']]
    for i,(n, finger) in enumerate(zip(right, RIGHT[name], strict=True)):
        n['demoFinger'] = finger
        if name in ('variation','trill'):
            if 1 <= i < 16:
                n['roll'] = -1 if i%2 else 1
            if i==19:
                n['vel'] = min(110, right[18]['vel']+9)
        elif name=='run' and i<46:
            n['roll'] = 1 if i%2==0 else -1
    if name=='octaves':
        for n,finger in zip([n for n in notes if not n['h']], [5,1,3,2,1,5,4,2,1],strict=True):
            n['demoFinger'] = finger
    if name in PEDAL:
        chart['pedals'] = PEDAL[name]
    # Two nearly simultaneous attacks can share a single video frame.
    timeline = {frame: time for time, frame in anchors.items()}
    assert list(timeline) == sorted(timeline)
    chart['camera'] = dict(id=name, start=scan['start'], count=scan['count'],
                           offset=offset, anchors=[[s,f] for f,s in timeline.items()], bar=right[0]['bar'])
    return chart
