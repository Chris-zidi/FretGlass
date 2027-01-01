"""Second-pass evidence for Luft P1 guitar notes outside the practice grip.

Run with the local audio environment. Never retimes or alters the original score.
"""
import json
import subprocess
import argparse
from collections import Counter
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

ROOT = Path(__file__).resolve().parent
WORK = ROOT / '.local-work' / 'luft'
CACHE = WORK / 'evidence'
SLOW = CACHE / 'guitar-065.wav'
OUTPUT = ROOT / 'luft-outside.json'
RATE, FFT, TEMPO = 11025, 8192, .65
HZ = RATE / FFT
FREQ = np.arange(FFT//2+1)*HZ


def source():
    js = """const d=require('./luft_practice.cjs')
      console.log(JSON.stringify(d.tracks.actual.map(g=>({ ...g,bar:d.at(g.t).bar }))))"""
    groups = json.loads(subprocess.check_output(['node','-e',js],cwd=ROOT))
    targets = [g for g in groups if any(n.get('outside') for n in g['notes'])]
    assert len(targets)==97 and sum(bool(n.get('outside')) for g in targets for n in g['notes'])==153
    return groups,targets


def read_audio(path):
    x,sr = sf.read(path,dtype='float32',always_2d=True)
    assert sr==44100 and x.shape[1]==2
    return resample_poly(x,1,4,axis=0)


def load():
    CACHE.mkdir(parents=True,exist_ok=True)
    path = WORK/'guitar.wav'
    if not SLOW.exists() or SLOW.stat().st_mtime_ns<path.stat().st_mtime_ns:
        subprocess.run(['ffmpeg','-loglevel','error','-i',path,'-af',
          f'rubberband=tempo={TEMPO}:pitch=1:transients=crisp','-c:a','pcm_s24le','-y',SLOW],check=True)
    stems = {s:read_audio(WORK/f'{s}.wav') for s in ('guitar','mix','piano','bass','other','drums')}
    assert len({len(x) for x in stems.values()})==1
    stems['slow'] = read_audio(SLOW)
    assert abs(len(stems['slow'])*TEMPO-len(stems['guitar'])) < .2*RATE
    return stems


def db(x):
    return 20*np.log10(np.maximum(x,1e-7))


def hz(m):
    return 440*2**((m-69)/12)


def spectrum(x,center,width):
    size = int(width*RATE)
    left = round(center*RATE)-size//2
    window = np.hanning(size)
    frame = x[left:left+size]
    assert len(frame)==size
    raw = np.abs(np.fft.rfft(window[:,None]*frame,n=FFT,axis=0))*2/window.sum()
    # Preserve stereo energy even if mid/side processing can cancel the mono sum.
    return db(np.sqrt((raw**2).mean(1)))


def envelope(x):
    # 4 ms resolution, high frequency bands localise the pick.
    w = 256
    frames = np.lib.stride_tricks.sliding_window_view(x,w,axis=0)[::44]
    time = (np.arange(len(frames))*44+w/2)/RATE
    bands = np.concatenate([np.mean(abs(np.fft.rfft(p*np.hanning(w),axis=-1)),axis=1)
                            for p in np.array_split(frames,32)])
    rms = np.stack([db(np.mean(bands[:,i:j],axis=1)) for i,j in
                    [(2,6),(6,12),(12,25),(25,46),(46,80),(80,116)]])
    return time,rms


def slow_offset(t,fast,slow):
    # Rubber Band time mapping can wander by tens of milliseconds between attacks.
    q = t + np.arange(-.20,.26,.004)
    offsets = np.arange(-.128,.129,.002)
    a = np.array([np.interp(q,fast[0],band) for band in fast[1]])
    b = np.array([np.interp(q[None,:]/TEMPO+offsets[:,None],slow[0],band) for band in slow[1]])
    a -= a.mean(-1,keepdims=True)
    b -= b.mean(-1,keepdims=True)
    corr = np.sum(a[:,None,:]*b,axis=(0,2))/np.sqrt(np.sum(a*a)*np.sum(b*b,axis=(0,2)))
    best = int(np.argmax(corr))
    return offsets[best],corr[best]


def data():
    _,targets=source()
    x=load()
    fast,slow=envelope(x['guitar']),envelope(x['slow'])
    cache=[]
    for g in targets:
        t=g['t']
        dt,corr=slow_offset(t,fast,slow)
        fields={name:spectrum(x[name],t+.071,.137) for name in x if name!='slow'}
        fields['slow']=spectrum(x['slow'],(t+.071)/TEMPO+dt,.137/TEMPO)
        fields['pre']=spectrum(x['guitar'],t-.073,.126)
        fields['slow_pre']=spectrum(x['slow'],(t-.073)/TEMPO+dt,.126/TEMPO)
        # Use fine windows separately for timing. Do not measure bass tuning on these windows.
        times=np.arange(-.100,.161,.008)
        fields['attack']=np.array([spectrum(x['guitar'],t+v,.072) for v in times])
        assert corr>.6 and abs(dt)<.12, ('slow alignment',t,dt,corr)
        yield g,fields,dt,corr


def at(spec,fr):
    return float(np.interp(fr,FREQ,spec))


def peak(spec,fr):
    """Peak in a little over +/- one semitone. A neighbour can win."""
    left = np.searchsorted(FREQ,fr*2**(-110/1200))
    right = np.searchsorted(FREQ,fr*2**(110/1200))
    i = left + int(np.argmax(spec[left:right]))
    a,b,c = spec[i-1:i+2]
    offset = .5*(a-c)/(a-2*b+c) if b>max(a,c) else 0
    return round(1200*np.log2((i+offset)*HZ/fr))


def partial(spec,f):
    level = at(spec,f)
    shoulders = [at(spec,f+d) for d in (-19,-13,13,19)]
    contrast = level - np.median(shoulders)
    return level,peak(spec,f),contrast


def models():
    bp = json.loads((WORK/'guitar-pitch.json').read_text('utf8'))
    teams = {'BP':[(t,m) for t,m,_,_ in bp]}
    for src,abbrev in [('guitar','YG'),('mix','YM')]:
        rows = json.loads((WORK/f'{src}-notes.json').read_text('utf8'))
        teams[abbrev] = [(n['t'],n['m']) for n in rows if n['program'] in (24,25,26)]
    return teams


def timing(spec,f,peaks):
    # Use 32 ms differences in a 72 ms Hann window. A fresh attack must
    # rearticulate in the fundamental or a close, strong partial.
    times = np.arange(-.100,.161,.008)
    strong = [i for i,(amp,c,sharp) in enumerate(peaks,1) if amp>-62 and abs(c)<=40 and sharp>4]
    chosen = strong[:3] if strong else [1]
    amplitudes = np.stack([spec[:,int(round(i*f/HZ))] for i in chosen])
    diffs = amplitudes[:,4:]-amplitudes[:,:-4]
    # Suppress wide swings near the noise floor.
    diffs = np.minimum(diffs, amplitudes[:,4:]+65)
    flux = np.median(diffs,axis=0)
    times = (times[4:]+times[:-4])/2
    idx = np.argmax(np.where((times>=-.05)&(times<=.093),flux,-np.inf))
    return round(times[idx]*1000),float(flux[idx])


def votes(t,m,teams):
    # BP is Basic Pitch. YG and YM share a model, but use the stem and mix respectively.
    offset = {}
    for team,series in teams.items():
        lo,hi = (-.065,.098) if team=='BP' else (-.075,.106)
        d = [round(1000*(tt-t)) for tt,mm in series if mm==m and lo<=tt-t<=hi]
        if d:
            offset[team] = min(d,key=abs)
    return offset


def examine(group,n,s,dt,teams):
    m,t = n['m'],n['t']
    f = hz(m)
    raw = [partial(s['guitar'],i*f) for i in (1,2,3,4)]
    slow = [partial(s['slow'],i*f) for i in (1,2,3,4)]
    amp,c,contrast = raw[0]
    slow_amp,c_slow,slow_contrast = slow[0]
    attack_ms,flux = timing(s['attack'],f,raw)
    rise = amp-at(s['pre'],f)
    slow_rise = slow_amp-at(s['slow_pre'],f)
    other = {name:at(s[name],f)-amp for name in ['piano','bass','other','drums']}
    rival = max(other,key=other.get)
    offset = votes(t,m,teams)
    assert len(offset)==n['votes'],(n,offset)
    in_group = {note['m'] for note in group['notes']}
    # A partial of a concurrent lower pitch is not independent evidence.
    clashes = []
    for k in (2,3,4):
        below = m-round(12*np.log2(k))
        low,err,sharp = partial(s['guitar'],f/k)
        if below in in_group or (low>amp+3 and abs(err)<=38 and sharp>=5):
            clashes.append(below)
    strong = [i for i in range(1,5) if abs(raw[i-1][1])<=35 and abs(slow[i-1][1])<=40
              and raw[i-1][2]>=4 and slow[i-1][2]>=3 and raw[i-1][0]>-63]
    ambiguous_attack = flux<3.5 and min(rise,slow_rise)<4
    weak_f0 = 1 not in strong or amp<-53
    collision = m+12 in in_group and (weak_f0 or raw[1][0]>amp+9)
    # Clearer adjacent or octave candidates merit a review, never automatic substitution.
    alternatives = []
    for step in (-12,-1,1,12):
        other_m = m+step
        if other_m in in_group or len(votes(t,other_m,teams))<2:
            continue
        level,err,prominence = partial(s['guitar'],hz(other_m))
        if level>max(-50,amp+4) and abs(err)<35 and prominence>4:
            alternatives.append(other_m)
    reasons=[]
    if alternatives:
        reasons.append('邻音或八度更强')
    if other[rival]>=6:
        reasons.append({'piano':'钢琴同频更强','bass':'贝斯同频更强',
                        'other':'铺底同频更强','drums':'鼓声同频更强'}[rival])
    if clashes:
        reasons.append('可能是低音的倍频')
    if collision:
        reasons.append('低音偏弱，上八度重叠')
    elif weak_f0:
        reasons.append('两速基音峰不够清晰')
    elif len(strong)<2:
        reasons.append('泛音支撑偏弱')
    if ambiguous_attack:
        reasons.append('可能是前音延续')
    if 'BP' not in offset:
        reasons.append('仅同模型两路检出')
    if not reasons and abs(attack_ms)>62:
        reasons.append('起音时刻待核')
    if not reasons and abs(at(s['mix'],f)-amp)>28:
        reasons.append('混音与分轨差异大')
    return {'strokeId':n['strokeId'],'bar':group['bar'],'t':t,'m':m,
            'status':'review' if reasons else 'supported',
            'reason':reasons[0] if reasons else '两速音峰与起音吻合',
            'cents':c,'slowCents':c_slow,'attackMs':attack_ms,
            'riseDb':round(rise),'modelMs':offset,'rival':rival,'rivalDb':round(other[rival]),
            'lower':clashes,'peaks':strong,
            'slowOffsetMs':round(dt*1000),'fluxDb':round(flux),'extra':reasons[1:],
            'db':round(amp),'slowDb':round(slow_amp),'alternatives':alternatives}


def build():
    teams = models()
    notes,offsets = [],{}
    for g,s,dt,corr in data():
        offsets[g['notes'][0]['strokeId']] = round(dt,3)
        notes.extend(examine(g,n,s,dt,teams) for n in g['notes'] if n.get('outside'))
    assert len({(n['strokeId'],n['m']) for n in notes})==153
    (CACHE/'offsets.json').write_text(json.dumps(offsets),encoding='utf8')
    counts = dict(Counter(n['status'] for n in notes))
    return {'version':1,'tempo':TEMPO,'groups':len(offsets),'counts':counts,
            'method':'双声道能量与保调慢放复核，含同频、倍频与前音延续筛查。慢放用于交叉核对，不是独立音源。结果不证明实际弦品或指法。',
            'units':{'cents':'目标基频附近最强峰偏差，音分。邻峰占优时不代表偏调',
                     'attackMs':'谱点附近候选泛音能量增幅最大处，毫秒，不能直接改谱',
                     'modelMs':'相对谱点，毫秒。BP 为 Basic Pitch，YG 和 YM 为 YourMT3+ 吉他轨和混音',
                     'rivalDb':'最强其他分轨在目标频率相对吉他轨的分贝差',
                     'peaks':'两速均突出的谐波序号，1 为基音',
                     'lower':'可能重叠的低音 MIDI','slowOffsetMs':'慢放定位秒数为 t / tempo + slowOffsetMs / 1000'},
            'notes':notes}


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true',help='Recompute without rewriting the published evidence')
    args = parser.parse_args()
    result=build()
    print(result['counts'])
    print(Counter(n['reason'] for n in result['notes']))
    print('Replacement candidates:',sum(bool(n['alternatives']) for n in result['notes']))
    if args.check:
        assert result==json.loads(OUTPUT.read_text('utf8')), 'Published evidence differs from this run'
        print('Luft outside OK: 153 notes / 97 attacks')
    else:
        OUTPUT.write_bytes((json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n').encode('utf8'))
