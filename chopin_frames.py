"""Read the blue virtual keys in the 1080p BV1hF4m1A7Hi clips, without uploading media.

The key display is a timing reference only. Verify fingers on the lower camera
separately. No pedal position is visible. Clip names are the requested -ss in
whole seconds, decoded with edit lists (do not count negative keyframe preroll).
"""
import argparse
import json
import subprocess
from pathlib import Path
from statistics import median

import numpy as np

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / '.local-work' / 'chopin'
# 1080p upper key centres (white notes below black keys, flats in the upper row).
X = {34:102,45:389,46:424,47:440,48:486,53:625,54:639,55:669,56:694,58:745,
     60:811,62:855,63:882,65:945,66:963,67:992,68:1017,72:1132, 74:1178, 75:1210, 76:1224, 77:1270, 79:1316, 80:1344, 82:1398,
     83:1409, 84:1455, 86:1501, 87:1530, 89:1593, 91:1639, 92:1666, 93:1685,
     94:1717, 95:1731, 96:1777, 98:1823}


def read_keys(clip, start, stop):
    # Read all frames, not one image per expected note. Keep the scan local.
    src = CACHE / f'video-{clip:05d}.mp4'
    cmd = ['ffmpeg', '-v', 'error', '-ss', str(start - clip), '-i', str(src),
           '-t', str(stop - start), '-vf', 'crop=1920:240:0:350',
           '-pix_fmt', 'rgb24', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-']
    pixels = np.frombuffer(subprocess.check_output(cmd), np.uint8).reshape(-1, 240, 1920, 3)
    out = []
    for pitch, center in X.items():
        x = center
        y = 80 if pitch % 12 in (1, 3, 6, 8, 10) else 210
        rgb = pixels[:, y-5:y+5, x-5:x+5].mean(axis=(1, 2))
        blue = (rgb[:, 2] - rgb[:, 0]) > 35
        edges = np.flatnonzero(np.diff(np.r_[False, blue, False]))
        for on, off in edges.reshape(-1, 2):
            out.append((start + on/30, pitch, start + off/30))
    return sorted(out)


def preview(name, source, start, stop):
    # Short contact sheets stay in the local media folder. Browsers can
    # step backwards without waiting for a video decoder to seek a GOP.
    crop = {'variation':'1260:552:240:500', 'trill':'700:420:850:608',
            'octaves':'1920:552:0:510'}.get(name,'1008:552:912:510')
    cmd = ['ffmpeg','-v','error','-y','-ss',str(start-source),'-i',str(CACHE/f'video-{source:05d}.mp4'),
           '-t',str(stop-start),'-vf', f'trim=end_frame={(stop-start)*30},crop={crop},'
           'scale=336:184:force_original_aspect_ratio=decrease,pad=336:184:(ow-iw)/2:(oh-ih)/2,'
           'setsar=1,tile=12x10','-fps_mode','passthrough','-q:v','2','-start_number','0',
           str(CACHE/f'frames-{name}-%d.jpg')]
    subprocess.run(cmd,check=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--preview',action='store_true',help='build local-only comparison sheets')
    args = parser.parse_args()
    compact = {}
    variation = json.loads((ROOT / 'chopin-var.json').read_bytes())
    clips = json.loads((ROOT / 'chopin-lessons.json').read_bytes())
    cases = {'variation':(1087,1089,1098,1073.54), 'trill':(1586,1589,1596,1590.02),
             'octaves':(2494,2503,2509,2495.083), 'fall':(2547,2551,2558,2551.34),
             'run':(2639,2641,2654,2641.855)}
    results = {}
    for name, (clip, start, stop, offset) in cases.items():
        chart = variation if name == 'variation' else next(c for c in clips if c['id']==name)
        notes = [n for n in chart['notes'] if n['bar'] in (7,32)]
        keys = read_keys(clip, start, stop)
        pairs = []
        for n in notes:
            at = n['t'] + offset
            candidates = [(abs(at-on-.22), on, m, off) for on,m,off in keys
                          if m==n['m'] and .08<at-on<.34]
            if not candidates:
                print(name, 'unresolved', n['m'], round(at,3))
                continue
            _, on, m, off = min(candidates)
            keys.remove((on,m,off))
            pairs.append(dict(m=m, hand=n['h'], audio=round(at,3), light=round(on,3),
                              release=round(off,3), leadMs=round(1000*(at-on))))
        results[name] = pairs
        if len(notes) != len(pairs):
            raise ValueError(f'Unresolved keys in {name}. Review original before updating.')
        # Tuple format: MIDI, hand, frame at light-on, first unlit frame.
        compact[name] = dict(start=start, count=(stop-start)*30,
            keys=[[p['m'],p['hand'],round((p['light']-start)*30),round((p['release']-start)*30)]
                  for p in pairs])
        if args.preview:
            preview(name,clip,start,stop)
        leads = [p['leadMs'] for p in pairs]
        print(name, f'{len(leads)}/{len(notes)}', 'median lead ms', median(leads) if leads else '-',
              'other light events', [(round(t,3),m) for t,m,_ in keys][:12])
    (ROOT / 'chopin-frames.json').write_bytes((json.dumps(compact,separators=(',',':'))+'\n').encode())
    (CACHE / 'frame-audit.json').write_text(json.dumps(results,indent=2), encoding='utf8')


if __name__ == '__main__':
    main()
