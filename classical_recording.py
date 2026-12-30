"""Prepare local performances. Reuse calibrated source audio and piano_amt results."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
import soundfile as sf
from scipy.signal import correlate

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / '.local-work'
# Leading silence only. Keep the entire decay after the last note.
TAKES = {
    'chopin-full': ('chopin/BV1EQUUzkEVd.m4a', 0, -3),
    'moonlight': ('moonlight/full-source.ogg', 4.20, -1),
}
CHOPIN_BV1EQUUzkEVd = '73a305ace5a16a5a5fd279789e0e906235ede8d330e78c51bf9fa7ea116240d7'


def transcribe(track):
    name, skip, shift = TAKES[track]
    dest = CACHE / track
    dest.mkdir(exist_ok=True)
    src = CACHE / name
    digest = hashlib.sha256(src.read_bytes()).hexdigest()
    wav = dest / 'full.wav'
    amt = dest / 'full-amt.json'
    if amt.exists() and wav.exists():
        prev = json.loads(amt.read_bytes())
        if prev['sha256'] == digest and prev['skip'] == skip:
            return prev
    sys.path.insert(0, str(ROOT.parent / 'hotel-california-chord-trainer' / 'backend'))
    import piano_amt
    subprocess.run(['ffmpeg','-v','error','-y','-ss',str(skip),'-i',src,'-ac','2','-ar','44100',
                    '-c:a','pcm_s24le',wav],check=True)
    data = np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',wav,
              '-ar','16000','-ac','1','-f','f32le','-']),'<f4').copy()
    notes, pedals = piano_amt.transcribe_audio(data)
    cache = dict(notes=notes,pedals=pedals,duration=round(len(data)/16000,3),sha256=digest,skip=skip)
    amt.write_text(json.dumps(cache),encoding='utf8')
    return cache



def playback_clock(folder):
    """Match decoder origins without changing the measured tempo or recording."""
    # Input-side ffmpeg seeking and atrim need not start on the same sample.
    # Check several positions to distinguish a fixed latency from clock drift.
    offsets = []
    with sf.SoundFile(folder/'full.wav') as model, sf.SoundFile(folder/'piano.wav') as player:
        assert model.samplerate == player.samplerate == 44100
        for fraction in (.05, .5, .95):
            i = round(len(model)*fraction)
            model.seek(i)
            player.seek(i-2205)
            x = model.read(8192).mean(axis=1)
            y = player.read(len(x)+4410).mean(axis=1)
            energy = np.cumsum(np.r_[0,y*y])
            norm = np.sqrt(energy[len(x):]-energy[:-len(x)])
            j = (correlate(y,x,mode='valid',method='fft')/np.maximum(1e-10,norm)).argmax()
            if not np.corrcoef(x,y[j:j+len(x)])[0,1] >= .995:
                raise ValueError(f'{folder.name}: recording mismatch at {fraction:.0%}')
            offsets.append(int(j)-2205)
        if max(offsets)-min(offsets)>1:
            raise ValueError(f'{folder.name}: nonconstant playback offsets {offsets}')
        return int(np.median(offsets))/player.samplerate, round(len(player)/player.samplerate,3)


def chopin_in_this_take(score):
    """Performance variants in BV1EQUUzkEVd, applied to a fresh in-memory score.

    Times below are *written* positions. The matcher finds their performed
    seconds. Keep the left-hand pulse fixed when a turn anticipates the beat.
    """
    # (bar, hand) -> replacement anchors. Move each phrase's releases as well
    # as its attacks, otherwise the preceding fingers overlap the new notes.
    anchors = {
        # The last E-flat of each turn lands with the left hand at 87.75/142.72 s.
        (13,1): {70.805:70.653,70.880:70.729,70.956:70.805},
        (21,1): {114.441:114.289,114.517:114.365,114.592:114.441},
        # Bb1/Bb5 coincide at 160.35 s, then F3-D4 with Ab5 at 161.21 s.
        (24,1): {127.509:127.623,127.964:128.077,128.077:128.134},
        # Eb5 joins the first chord; F5 follows, rather than leads, the second.
        (29,1): {155.236:155.350,155.748:155.850},
        # No high-register attack in the pause before 220.926 s. This
        # recording plays one fewer four-note cycle than the exercise.
        (32,0): {176.259:176.679},
        (32,1): {176.259:176.679},
    }
    notes = score['notes']
    unused = [n for n in notes if n['bar']==32 and 176.259<=n['t']<176.679]
    assert [n['m'] for n in unused]==[95,94,96,93]
    for old in unused:
        target = next(n for n in notes if n['bar']==32 and n['t']==round(old['t']+.420,3))
        assert target['m']==old['m']
        target['suggested'] = old['suggested']
        notes.remove(old)
    for n in notes:
        if n['bar']==32:
            # 224.35 s is weak: the 1.88 kHz component rises again, with no
            # comparable attack at A6. At 227.26 s C6 is clear near 1.05 kHz.
            if n['t']==180.774:
                assert n['m']==93
                n.update(m=94,spell='B♭',suggested=2)
            if n['t']==182.454:
                assert n['m']==83
                n.update(m=84,spell='C')
        mapping = anchors.get((n['bar'],n['h']))
        if mapping and (n['t'] in mapping or n['e'] in mapping):
            ratio = (n['touch']-n['t'])/(n['e']-n['t'])
            n['t'] = mapping.get(n['t'],n['t'])
            n['e'] = mapping.get(n['e'],n['e'])
            assert n['t'] < n['e']
            n['touch'] = round(n['t']+ratio*(n['e']-n['t']),5)
    notes.sort(key=lambda n:(n['t'],n['h'],n['m']))


def match(score, take):
    """Match the written attacks to nearby performed chords with insertions and deletions."""
    attacks = {}
    for n in score['notes']:
        attacks.setdefault(n['t'],set()).add(n['m'])
    pitches = list(attacks.values())
    written = np.array(list(attacks))
    observed = take['notes']
    times = np.array(sorted(set(n['start'] for n in observed)))
    keys = np.zeros((len(times),109),np.float32)
    for n in observed:
        pos = times.searchsorted(n['start'])
        a,b = times.searchsorted([n['start']-.11,n['start']+.11])
        level = np.clip(n['vel']/32,.55,1)
        weights = level * np.exp(-.5*((times[a:b]-times[pos])/.062)**2)
        block = keys[a:b,n['midi']]
        np.maximum(block,weights,out=block)
    hits = np.array([keys[:,list(p)].sum(axis=1) for p in pitches])
    reward = hits*1.2 - np.array([len(p) for p in pitches])[:,None]*.23 - .12
    rate = (times[-1]-times[0])/(written[-1]-written[0])
    # Find a monotone sequence of attacks. Skip weak/extra model notes for
    # free, but avoid fitting different melody notes to one rolled chord.
    best = np.full_like(reward,-1e6)
    links = {}
    for i,row in enumerate(reward):
        js = np.flatnonzero(row>.05)
        if not js.size:
            continue
        best[i,js] = row[js]-.6*i-.35*(times[js]-times[0])
        for k in range(max(0,i-14),i):
            prev = np.flatnonzero(best[k]>-1e5)
            if not prev.size:
                continue
            dt = times[js,None]-times[prev]
            ratio = dt/((written[i]-written[k])*rate)
            # Rubato can be quite strong at a phrase ending.
            cost = .39*np.abs(np.log(np.maximum(.001,ratio)))**1.6
            cost[dt<.034]=1e6
            values = best[k,prev] - cost - .36*(i-k-1)
            idx = np.argmax(values,axis=1)
            candidates = values[np.arange(len(js)),idx]+row[js]
            good = candidates > best[i,js]
            best[i,js[good]] = candidates[good]
            for j,v in zip(js[good],prev[idx[good]]):
                links[i,j] = k,v
    i,j = np.unravel_index(np.argmax(best + .4*np.arange(len(written))[:,None]),best.shape)
    route = []
    while True:
        route.append((i,j))
        if (i,j) not in links:
            break
        i,j = links[i,j]
    route.reverse()
    assert route[0][0]==0 and route[-1][0]==len(written)-1, (route[0],route[-1])
    xy = [(written[i],times[j]) for i,j in route]
    x,y = zip(*xy)
    path = np.interp(written,x,y)
    audit = []
    for idx,at in enumerate(written):
        group = [n for n in score['notes'] if n['t']==at]
        score_pitches = sorted(pitches[idx])
        # Compare against the actual mapped time. searchsorted(path) used to
        # count the next onset even if it was hundreds of milliseconds away.
        nearby = {n['midi'] for n in observed if abs(n['start']-path[idx])<=.050}
        found = sorted(pitches[idx] & nearby)
        audit.append(dict(bar=group[0]['bar'],t=float(at),sec=round(float(path[idx]),4),
                          chord=score_pitches,found=found))
    return audit


def align(track):
    source = 'moonlight' if track=='moonlight' else 'chopin-score'
    score = json.loads((ROOT/(source+'.json')).read_bytes())
    record = transcribe(track)
    if track=='chopin-full' and record['sha256']==CHOPIN_BV1EQUUzkEVd:
        chopin_in_this_take(score)
    offset,duration = playback_clock(CACHE/track)
    print(track,'playback offset (samples)',round(offset*44100),flush=True)
    report = match(score,record)
    for row in report:
        row['sec'] = round(row['sec']+offset,4)
    (CACHE/track/'synchronization.json').write_text(json.dumps(report),encoding='utf8')
    print(track,'matched groups',sum(bool(a['found']) for a in report),'of',len(report),flush=True)
    times = {a['t']:a['sec'] for a in report}
    # Preserve the last sustained chord and decay. Never shrink all bars by
    # the fraction of silence at either end of the track.
    last = max(record['notes'],key=lambda n:n['start'])
    times[score['duration']] = min(duration,last['start']+offset+max(1,last['dur']))
    x,y = zip(*sorted(times.items()))
    def clock(t):
        return round(float(np.interp(t,x,y)),3)
    moon = track=='moonlight'
    for row in score['bars']:
        t = row['at']
        if moon:
            row['pulse'] = [clock(t+i*20/score['bpm']) for i in range(12)]
            for ch in row['changes']:
                ch['at'] = clock(ch['at'])
        else:
            row['pulse'] = [clock(p) for p in row['pulse']]
        row['at'] = clock(t)
    score['starts'] = [clock(t) for t in score['starts']]
    score['pedals'] = [[round(max(0,p['start']+offset),3),round(min(duration,p['start']+p['dur']+offset),3)]
                       for p in record['pedals'] if p['dur']>.14]
    for n in score['notes']:
        n['t'] = clock(n['t'])
        for voice in ([n,n['arp']] if 'arp' in n else [n]):
            voice['e'] = max(clock(voice['e']),round(n['t']+.025,3))
            voice['touch'] = min(voice['e'],max(clock(voice['touch']),round(n['t']+.016,3)))
        assert 0<=n['t']<n['touch']<=n['e']<=duration
    score['duration']=duration
    score['recording']=track
    dest=ROOT/(track+'-live.json')
    dest.write_bytes((json.dumps(score,ensure_ascii=False,separators=(',',':'))+'\n').encode())
    print('wrote',dest.name,duration,flush=True)


def review(track):
    """Read-only local cross-check against AMT onsets and the actual player waveform."""
    folder = CACHE/track
    score = json.loads((ROOT/(track+'-live.json')).read_bytes())
    take = json.loads((folder/'full-amt.json').read_bytes())
    offset,duration = playback_clock(folder)
    assert score['duration']==duration
    observed = {}
    for n in take['notes']:
        observed.setdefault(n['midi'],[]).append(n['start']+offset)
    groups = set()
    supported = set()
    weak = []
    for n in score['notes']:
        t,m = n['t'],n['m']
        groups.add(t)
        if any(abs(at-t)<=.050 for at in observed.get(m,())):
            supported.add(t)
        else:
            weak.append((t,m))
    print(track,'offset samples',round(offset*44100),'model gap within +/-50ms',
          f'{len(weak)}/{len(score["notes"])} notes, {len(groups-supported)}/{len(groups)} groups')
    probes = [(t,m) for t,m in weak if t not in supported]
    if take['sha256']==CHOPIN_BV1EQUUzkEVd:
        probes.extend([(220.663,95),(220.926,95),(224.354,94),(224.354,93),(227.259,84),(227.259,83)])
    # A local energy rise can also be a partial or a ringing string. Never
    # count it as independent onset proof, or auto-delete a quiet inner voice.
    with sf.SoundFile(folder/'piano.wav') as wav:
        size = round((.120 if track=='moonlight' else .044)*wav.samplerate)
        hz = np.fft.rfftfreq(32768,1/wav.samplerate)
        for t,m in probes:
            if not size <= round(t*wav.samplerate) <= len(wav)-size:
                continue
            f = 440*2**((m-69)/12)
            wav.seek(round(t*wav.samplerate)-size)
            x = wav.read(2*size).mean(axis=1).reshape(2,size)
            spectral = np.abs(np.fft.rfft(x*np.hanning(size),n=32768))/size
            band = abs(hz-f)<.017*f
            before,after = 20*np.log10(np.max(spectral[:,band],axis=1)+1e-12)
            peak = hz[band][np.argmax(spectral[1,band])]
            print(f'  {t:.3f}s MIDI {m}  {peak:.0f} Hz  {before:.1f} -> {after:.1f} dB  ({after-before:+.1f})')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--review',action='store_true',help='Inspect cached alignment and waveform without regenerating')
    parser.add_argument('songs',nargs='*',default=list(TAKES))
    args=parser.parse_args()
    for song in args.songs:
        if args.review:
            review(song)
        else:
            align(song)
