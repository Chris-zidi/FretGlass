"""Lilac: verify hand-reviewed sustained tones against the mix and cached stems.

Run .local-work/audio/Scripts/python.exe -X utf8 lilac_strings.py from FretGlass.
The reference windows belong only to the user's 119.953 s recording. Timings
do not snap to bars. "Other" may include synths, piano tails or other players.
Evidence scores describe spectral support, not instrument identification.
"""
from bisect import bisect_right
from pathlib import Path
import json

import numpy as np
import soundfile as sf
from scipy import signal
from scipy.ndimage import median_filter

ROOT = Path(__file__).resolve().parent / '.local-work'
DATA = ROOT / 'lilac'
SEP = ROOT / 'lilac-sep'
# t, e, MIDI, role. Keep sustained tones, not every harmonic of a low note.
# 'doubled' means there is a lower note with a coincident partial. Include
# only where the upper line has separate timing or independently swells.
WINDOWS = [
    (.33,4.04,45,'bass'), (.34,7.86,73,'colour'), (.36,2.05,76,'colour'),
    (4.36,7.89,43,'bass'), (8.24,11.70,41,'bass'), (9.87,11.72,69,'colour'),
    (11.82,15.41,40,'bass'), (14.51,15.42,68,'colour'),
    (15.58,19.43,45,'bass'), (16.47,23.10,73,'colour'),
    (19.57,23.12,43,'bass'), (23.29,26.92,41,'bass'), (24.61,25.79,69,'colour'),
    (27.16,30.74,40,'bass'), (28.93,30.84,68,'colour'),
    (31.98,34.14,45,'bass'), (31.97,34.15,52,'colour'),
    (35.12,38.58,43,'bass'), (35.14,37.79,50,'colour'), (35.14,38.29,67,'doubled'),
    (38.72,42.43,41,'bass'), (38.75,42.36,48,'colour'), (40.14,42.43,69,'colour'),
    (42.68,46.07,40,'bass'), (43.03,45.87,56,'colour'), (43.84,46.12,47,'colour'),
    (46.42,49.01,52,'colour'), (47.33,49.03,45,'bass'),
    (50.89,54.01,43,'bass'), (52.24,53.90,62,'colour'),
    (54.18,57.87,41,'bass'), (54.28,57.68,57,'colour'), (54.56,57.86,60,'colour'),
    (58.32,62.06,40,'bass'), (59.05,62.11,52,'doubled'), (59.44,62.08,59,'colour'),
    (60.08,62.01,68,'colour'),
    (62.21,66.34,45,'bass'), (62.19,64.78,52,'colour'), (62.24,66.52,57,'doubled'),
    (65.77,68.79,64,'colour'), (66.36,69.75,43,'bass'), (66.51,69.65,55,'doubled'),
    (69.39,73.54,57,'colour'), (69.98,73.75,41,'bass'), (70.03,73.66,72,'colour'),
    (73.86,77.49,59,'colour'), (74.03,77.51,68,'colour'), (74.18,77.36,40,'bass'),
    (77.60,81.40,45,'bass'), (77.64,81.43,52,'colour'), (77.74,81.34,57,'doubled'),
    (81.29,85.02,43,'bass'), (81.48,85.06,50,'colour'),
    (84.96,88.69,41,'bass'), (85.01,88.62,48,'colour'), (84.65,88.82,57,'colour'),
    (88.71,93.14,40,'bass'), (88.81,93.18,47,'colour'), (88.84,93.43,52,'doubled'),
    (89.21,92.83,68,'colour'),
    (93.59,96.65,69,'colour'), (96.41,100.03,67,'colour'), (100.10,103.85,65,'colour'),
    (104.03,113.64,83,'doubled'), (104.33,113.62,64,'colour'), (105.42,113.48,80,'colour')
]
HIGHLIGHTS = [
    (.32,7.91,'一个音，两个低音','先听 3（C♯5）的长音，再听低音从 A2 走到 G2。上方音色会起伏。'),
    (62.12,73.72,'弦乐渐强','先找 A3，再听 G3。约 69.4 秒 A3 提前回来，下一组低音才换到 F2。'),
    (77.56,88.68,'下行五度叠置','先弹 A2、G2、F2，再分别加上方的 E3、D3、C3。两条线平行下行。'),
    (88.68,93.48,'钢琴退后，铺底浮现','先听长音 B2 和 E3，约 91 秒钢琴很弱，这里最容易辨认持续声部。'),
    (93.52,113.83,'高声部接过下行线','改在高两组的琴键上找 A4、G4、F4、E4。尾声 G♯5 渐入，留意音色逐渐淡出。')
]
NAMES = 'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split()
DEGREES = '1 ♭2 2 ♭3 3 4 ♯4 5 ♭6 6 ♭7 7'.split()
RATE, HOP, LENGTH, NFFT = 7350, 294, 2304, 8192


def features(path, frames):
    x, rate = sf.read(path, dtype='float32', always_2d=True)
    if rate != 44100 or len(x) != frames:
        raise ValueError(f'Wrong source/time base: {path}')
    # Stereo magnitudes prevent cancellation of a wide pad in mono.
    y = signal.resample_poly(x, 1, 6, axis=0)
    hops = np.lib.stride_tricks.sliding_window_view(
        np.pad(y, ((LENGTH // 2, LENGTH // 2), (0, 0))), LENGTH, axis=0)[::HOP]
    window = np.hanning(LENGTH).astype('float32')
    freq = np.fft.rfftfreq(NFFT, 1/RATE)[:1250]
    mids = sorted({m for _, _, m, _ in WINDOWS})
    masks = {}
    for m in mids:
        hz = 440 * 2 ** ((m-69)/12)
        tol = max(2.0, .021*hz)
        masks[m] = (np.flatnonzero(abs(freq-hz) < tol),
                    np.flatnonzero((abs(freq-hz) > tol+5) & (abs(freq-hz) < tol+16)))
    output = {m: [] for m in mids}
    for i in range(0, len(hops), 64):
        ft = np.fft.rfft(hops[i:i+64]*window, NFFT, axis=-1)[:, :, :len(freq)]
        mag = np.sqrt(np.mean(abs(ft)**2, axis=1))*4/LENGTH
        for m, (bins, side) in masks.items():
            peak = bins[mag[:,bins].argmax(1)]
            output[m].append(np.column_stack((mag[np.arange(len(mag)),peak],
                                             np.median(mag[:,side],axis=1),freq[peak])))
    return {m: np.concatenate(parts) for m,parts in output.items()}


def read_notes(features_by_source, rows, old):
    notes = []
    for start, end, m, role in WINDOWS:
        i, k = round(start*RATE/HOP), round(end*RATE/HOP)
        pad, check, raw, piano = [f[m][i:k] for f in features_by_source]
        mag = np.minimum(pad[:,0], check[:,0]*1.15)
        # Require a clear local peak on BOTH separator runs and a corresponding
        # peak in the supplied stereo recording. Quiet piano decays are suspect.
        salience = mag/(np.maximum(pad[:,1],check[:,1])+.00003)
        shape = (salience > 2.1) & (raw[:,0] > raw[:,1]*1.22) & (mag>.00024)
        independent = (mag > piano[:,0]*.58)
        voiced = median_filter((shape & independent).astype(float),size=5)
        coverage = float(np.mean(shape))
        audible = float(np.mean(voiced))
        corroborated = any(q==m and min(t1,end)-max(t0,start)>.4 for q,t0,t1 in old)
        if coverage < .22 or (audible < .15 and not corroborated):
            continue
        support = .3+.34*coverage+.24*audible+.06*corroborated
        if role=='doubled':
            support = min(support,.68)
        if audible < .24:
            support = min(support,.50)
        rms = float(20*np.log10(np.median(mag)+1e-8))
        peak = float(np.median(pad[shape,2]))
        evidence = '独立持续峰' if audible >= .45 else '钢琴重叠'
        if role=='doubled':
            evidence = '与低声部泛音重合'
        notes.append(dict(t=start,e=end,m=m,bar=max(1,bisect_right(rows,start)),
                          name=NAMES[m%12]+str(m//12-1),deg=DEGREES[(m-9)%12],
                          vel=int(np.clip(110+rms*1.22,35,100)),confidence=round(support,2),
                          evidence=evidence,role=role,hz=round(peak,1),
                          peakCoverage=round(coverage,2),independent=round(audible,2)))
    return sorted(notes,key=lambda n:(n['t'],n['m']))


def main():
    src = next(Path('D:/Desktop').glob('*edd9a791.wav'))
    grid = json.loads((DATA/'analysis.json').read_text(encoding='utf8'))
    baseline = json.loads((DATA/'strings.json').read_text(encoding='utf8'))
    rows = [b['at'] for b in grid['rows']]
    old = [(n['m'], b['at']+n['t'], b['at']+n['t']+n['dur']) for b in baseline['bars'] for n in b['notes']]
    frames = sf.info(src).frames
    if abs(frames/44100-grid['duration']) > .002:
        raise ValueError('Recording duration differs from the Lilac chart')
    # other.orig retains the independently generated second separation, whereas
    # other.mp3 is the user's level-adjusted player audio of the same stem.
    paths = [SEP/'other.wav',DATA/'other.orig.mp3',src,SEP/'piano.wav']
    measured = []
    for i,path in enumerate(paths,1):
        print(f'{i}/{len(paths)} {path.name}',flush=True)
        measured.append(features(path,frames))
    notes = read_notes(measured,rows,old)
    pack = dict(part='strings',duration=grid['duration'],tonic=9,notes=notes,
                source='两次分离的 other 声部、原录音与钢琴频谱复核',
                caveat='按持续声部听辨，含弦乐或合成铺底。重合的泛音可能并非单独按键。',
                highlights=[dict(t=t,e=e,title=label,hint=hint) for t,e,label,hint in HIGHLIGHTS])
    (DATA/'string-notes.json').write_text(json.dumps(pack,ensure_ascii=False),encoding='utf8')
    print(len(notes),'retained of',len(WINDOWS),'reviewed candidates')


if __name__=='__main__':
    main()
