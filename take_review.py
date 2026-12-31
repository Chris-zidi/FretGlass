"""Local evidence for piano hand disagreements and unresolved attacks."""
import hashlib
import subprocess
from itertools import groupby
import numpy as np
import soundfile as sf

from take_align import ROOT, WORK, read, write


def key(n):
    return n['bar'], n['beat'], n['m']


def hand_differences(score, fingers):
    staff = {key(n): n['h'] for n in score['notes']}
    if (len(staff) != len(score['notes']) or len(staff) != len(fingers)
            or set(staff) != {key(f) for f in fingers}):
        raise ValueError('Match all pitches and repeats before comparing the hand assignments')
    changes = [dict(n, staff=staff[key(n)]) for n in sorted(fingers, key=key) if staff[key(n)] != n['h']]
    return [list(group) for _, group in groupby(changes, key=lambda n: key(n)[:2])]


def hand_sheets(groups, video, folder, fps, crop):
    """Frame numbers relative to the reference video only. Each row is one attack."""
    folder.mkdir(exist_ok=True, parents=True)
    numbers = []
    rows = []
    for i, group in enumerate(groups):
        first = min(round(n['sourceTime'] * fps) for n in group)
        frames = [max(0,first-3),first+3,first+10]
        numbers.extend(frames)
        rows.append(dict(page=i//5+1,row=i%5+1,frames=frames,changes=group))
    if numbers != sorted(set(numbers)):
        raise ValueError('Frame windows overlap. Use single-event review for this fast passage.')
    if rows:
        selection = '+'.join(f'eq(n\\,{i})' for i in numbers)
        vf = f'select={selection},crop={crop},scale=476:-2,tile=3x5:padding=3'
        subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i',str(video),'-an',
                        '-vf',vf,'-fps_mode','passthrough',str(folder/'page-%02d.png')],check=True)
        if not (folder/f"page-{rows[-1]['page']:02d}.png").exists():
            raise ValueError('Missing video frame. Check the reference length and fps.')
    write(folder/'index.json',rows)
    print('Hands:',sum(map(len,groups)),'keys in',len(rows),'attacks.',folder/'index.json')



def verify_hands(recipe):
    settings = recipe.get('handVideo')
    if not settings or not recipe.get('hands'):
        raise ValueError('Need a calibrated handVideo and keyed hands file in this recipe')
    video = ROOT/settings['path']
    if settings.get('sha256'):
        with video.open('rb') as stream:
            if hashlib.file_digest(stream,'sha256').hexdigest() != settings['sha256']:
                raise ValueError('Hand video changed. Recalibrate before extracting frames.')
    groups = hand_differences(read(ROOT/recipe['score']),read(ROOT/recipe['hands']))
    fps = settings['fps']
    if settings.get('reviewed'):
        expected = read(ROOT/settings['reviewed'])
        actual = [dict(bar=n['bar'],beat=n['beat'],frame=min(round(i['sourceTime']*fps) for i in group),
                       midi=n['m'],hand=n['h']) for group in groups for n in group]
        reference = [dict(row,midi=m) for row in expected for m in row['midi']]
        if actual != reference:
            raise ValueError('Hand changes differ from reviewed frames. Check bar, beat, frame and pitch.')
    hand_sheets(groups,video,WORK/recipe['group']/'hand-review',fps,settings['crop'])


def tone_level(wav, sec, midi, span=.38):
    """Stereo amplitude near the target fundamental. This includes lower-note partials."""
    rate = wav.samplerate
    start = max(0,round(sec * rate))
    wav.seek(start)
    audio = wav.read(round(rate*span),always_2d=True)
    if len(audio)<rate*.09:
        return None
    f = 440*2**((midi-69)/12)
    n = np.arange(len(audio))
    window = np.hanning(len(audio))
    # Avoid phase cancellation between the two stereo channels.
    values = [np.sum(audio*(window*np.exp(-2j*np.pi*(f+delta)*n/rate))[:,None],axis=0)
              for delta in (-1,0,1)]
    return round(float(20*np.log10(max(1e-10,np.linalg.norm(values,axis=1).max()*2/window.sum()))),1)


def spectrum_report(folder, report):
    rows=[]
    with sf.SoundFile(folder/'piano.wav') as wav:
        for bar,t,m in report['missing']:
            samples=[tone_level(wav,t+offset,m) if t+offset>=0 else None for offset in (-.42,.045)]
            previous=[g for g in report['groups'] if 0<=t-g['sec']<1.65 and m-12 in g['chord']]
            rows.append(dict(bar=bar,sec=t,midi=m,hz=round(440*2**((m-69)/12),2),
                             beforeDb=samples[0],afterDb=samples[1],
                             lowerOctaveSec=[g['sec'] for g in previous]))
    write(folder/'review-clips'/'levels.json',rows)
    return rows
