"""Compare time-local pitch candidates and a practice chart. Read-only on scores."""
import argparse
import csv
import json
import re
import subprocess
from pathlib import Path

import mido
import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent
WORK = ROOT / '.local-work'


def aligned(source, other):
    """Reject an unrelated recording even if its duration looks plausible."""
    a, b = sf.info(source), sf.info(other)
    if a.samplerate != b.samplerate or abs(a.duration - b.duration) > .08:
        return False
    matched = 0
    for ratio in (.13, .45, .83):
        start = int(min(a.frames, b.frames) * ratio)
        x, y = (sf.read(f, start=start, frames=a.samplerate, always_2d=True)[0].mean(axis=1)
                for f in (source, other))
        n = min(len(x), len(y))
        if n and np.std(x[:n]) > 1e-6 and np.std(y[:n]) > 1e-6:
            if np.corrcoef(x[:n], y[:n])[0, 1] < .98:
                return False
            matched += 1
    return matched >= 2


def band(wav, start, width):
    """Hann-windowed spectral norm. Relative levels, not note probabilities."""
    rate = sf.info(wav).samplerate
    x = sf.read(wav, start=round(max(0, start)*rate), frames=round(width*rate),
                always_2d=True)[0]
    if len(x) < .06 * rate:
        return lambda hz: None
    size = max(65536, len(x))
    bins = np.fft.rfftfreq(size, 1/rate)
    power = np.linalg.norm(np.fft.rfft(x*np.hanning(len(x))[:, None], size, axis=0), axis=1)/len(x)
    def level(hz):
        peak = power[abs(bins-hz) <= max(3, .009*hz)]
        return round(20*np.log10(max(1e-9, peak.max())), 1) if len(peak) else None
    return level


def label(m):
    return 'C C# D Eb E F F# G Ab A Bb B'.split()[m%12]+str(m//12-1)


def closest(times, m, t):
    match = [s for s, p in times if p == m and abs(s-t) <= .07]
    return min(match, key=lambda s: abs(s-t), default=None)


def run(args):
    song = args.song
    if not re.fullmatch('[a-z][a-z0-9-]+', song):
        raise SystemExit('Invalid song id')
    folder = WORK / song
    src = folder / 'piano.wav'
    score = json.loads((ROOT/'takes'/f'{song}.json').read_bytes())
    rows = [b for b in score['bars'] if b['bar']==args.bar]
    if not rows:
        raise SystemExit('Bar not found')
    start = rows[0]['at']
    end = next((s for s in score['starts'] if s > start), score['duration'])
    job = args.job
    if not job:
        script = ROOT/(song.replace('-', '_')+'_score.py')
        match = re.search(r"job\s*=\s*['\"]\.local-work/jobs/([a-f0-9]+)", script.read_text('utf8')) if script.exists() else None
        if not match:
            raise SystemExit('Pass --job with the matching dual cache ID')
        job = match[1]
    if any(not re.fullmatch('[0-9a-f]{20}', name) for name in (job, args.ensemble) if name):
        raise SystemExit('Invalid cache ID')
    dual = WORK/'jobs'/job/'.local-work'
    if not aligned(src, dual/'small.wav'):
        raise SystemExit('Dual cache does not match piano.wav')
    stem = None
    if args.ensemble:
        directory = WORK/'jobs'/args.ensemble/'.local-work'
        if not aligned(src, directory/'mix.wav'):
            raise SystemExit('Ensemble cache does not match piano.wav')
        stem = directory/'mix_(Piano)_htdemucs_6s.wav'
    primary = [(n['start'], n['midi']) for n in json.loads((dual/'small.json').read_bytes())[0]]
    other, now = [], 0.
    for msg in mido.MidiFile(str(dual/'small.mid')):
        now += msg.time
        if msg.type == 'note_on' and msg.velocity:
            other.append((round(now, 4), msg.note))
    # Use the same layout as the web player, without changing file dates.
    query = "const s=require('./takes/'+process.argv[1]+'.json');console.log(JSON.stringify(require('./piano_layout.cjs').arrange(s).notes))"
    planned = json.loads(subprocess.check_output(['node', '-e', query, song], cwd=ROOT))
    groups = sorted({n['t'] for n in score['notes'] if n['bar']==args.bar})
    dest = folder/'evidence'
    dest.mkdir(exist_ok=True)
    out = dest/f'bar-{args.bar}.csv'
    with out.open('w', encoding='utf-8-sig', newline='') as log:
        w = csv.writer(log)
        w.writerow(['bar','time','note','Hz','raw_hand','practice_hand','ByteDance_s','Transkun_s',
                    'before_dB','mix_dB','Piano_dB','octave_in_group','window_s'])
        for t in groups:
            raw = {n['m']:n['h'] for n in score['notes'] if n['t']==t}
            practice = {n['m']:n['h'] for n in planned if n['t']==t}
            window = min(.24, max(.06, min([s for s in groups if s>t]+[end])-t-.015))
            before = band(src,t-window-.01,window) if t>window+.01 else lambda hz:None
            mix = band(src,t+.01,window)
            piano = band(stem,t+.01,window) if stem else lambda hz:None
            notes = sorted(raw.keys() | practice.keys())
            details = []
            for m in notes:
                hz = 440*2**((m-69)/12)
                one, two = closest(primary,m,t), closest(other,m,t)
                level = mix(hz)
                w.writerow([args.bar,t,label(m),round(hz,2),raw.get(m),practice.get(m),one,two,
                            before(hz),level,piano(hz),m-12 in notes or m+12 in notes,round(window,3)])
                details.append(f"{label(m)}{'A' if one is not None else '-'}{'B' if two is not None else '-'} {level}")
            target = ['+'.join(label(k) for k,h in sorted(practice.items()) if h==side) or '休' for side in [0,1]]
            print(f"{t:.3f}  {' / '.join(target)}   "+'  '.join(details))
    print('左 / 右为练习建议。A、B 为网格 ±70ms 内原始模型候选。相对谱峰 dB 不能证明独立按键。')
    if args.clips:
        for name, f in [('mix',src), ('piano-estimate',stem)]:
            if not f:
                continue
            lo = max(0,start-1.25)
            subprocess.run(['ffmpeg','-v','error','-y','-nostdin','-ss',str(lo),'-i',str(f),
                            '-t',str((end+1.25-lo)/.65),'-af','atempo=0.65',
                            str(dest/f'bar-{args.bar}-{name}-065.wav')],check=True)
    print(out)


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('song')
    p.add_argument('bar', type=int)
    p.add_argument('--job', help='dual cache ID')
    p.add_argument('--ensemble', help='optional matching htdemucs_6s cache ID')
    p.add_argument('--clips', action='store_true')
    run(p.parse_args())
