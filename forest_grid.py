"""Practice downbeats for BV1rm421W7jp. Times are original video seconds, not uniform MIDI bars."""
from pathlib import Path
import json

# Strong piano attacks nearest the nominal 0.69 + n*15/7. Keep rests on the grid.
starts = [
  .690,2.833,4.968,7.125,9.264,11.415,13.535,15.703,
  17.843,19.995,22.135,24.261,26.424,28.555,30.700,32.845,
  34.999,37.130,39.265,41.397,43.540,45.677,47.826,49.959,
  52.091,54.231,56.367,58.506,60.695,62.858,64.986,67.111,
  69.257,71.416,73.536,75.688,77.856,79.979,82.122,84.272,
  86.394,88.535,90.715,92.834,94.963,97.107,99.227,101.385,
  103.525,105.687,107.823,109.977,112.138,114.236,116.400,118.561,
  120.692,122.859,124.971,127.134,
  129.178,131.668,133.406,135.630,138.545,141.325,144.153,146.974,
]
harmony = """
 Db Db Db Db    Db Ebm Ab7 Db
 Db Ebm Ab7 Db  Db Gb Ab7 Db
 Db Ebm Ab7 Db  Db Ebm Ab7 Db
 Bb7 Ebm Ab7 Db Db Ebm Ab7 Db
 Db Ebm Ab Db   Db Gb Ab7 Db
 Db Ebm Ab7 Db  Db Ebm Ab7 Db
 Bb7 Ebm Ab7 Db Db Gb Ab7 Db
 Db Ebm Ab7 Db  Db Gb Eb7 Eb7
 Ab7 Db Ab7 Db
""".split()
sections = [
 (1,'前奏','数两组 1 2 3、4 5 6，低音对准 1 和 4，和弦轻答。'),
 (5,'主歌','先唱旋律，左手保留每组的第一拍。听 Db 经过 Ebm、Ab7 回到 Db。'),
 (13,'主歌变化','第 14 小节换 Gb。第 15 小节前半弱，后半才弹重低音。'),
 (21,'对比段','先听右手高音。第 25 小节 Bb7 里的还原 D 引向 Ebm 的降 E。'),
 (29,'主题再现','左手加入八度低音。先弹单音，稳定后再加八度。'),
 (37,'再现变化','保持每小节两次重心，右手把 Gb 到 Ab7 的和声听清楚。'),
 (45,'对比再现','高音换位时唱声别跟着加重。第 49 小节再听 Bb7 到 Ebm。'),
 (53,'推进','左手八度拉开，右手缩小力度。第 55 小节放轻，让出人声位置。'),
 (61,'自由收束','从这里跟随录音伸缩节拍。低音从降 G 到还原 G，再到降 A，听 Eb7 推向 Ab7。'),
 (65,'尾奏','跟随 Ab7 回 Db。最后一小节 148.737 秒落下同名音八度，听尾音自然散开。'),
]
assert len(starts)==len(harmony)==68 and all(a<b for a,b in zip(starts,starts[1:]))
out = dict(bars=[dict(at=t,name=name) for t,name in zip(starts,harmony)],
           sections=[dict(bar=i,title=k,hint=h) for i,k,h in sections])
root = Path(__file__).resolve().parent
folder = root/'.local-work/forest'
folder.mkdir(parents=True,exist_ok=True)
# Reject a different audio cut instead of transferring absolute video anchors.
for take in ['mix-btc.json', 'backing-btc.json']:
    path = folder/take
    if not path.exists():
        continue
    evidence = json.loads(path.read_text(encoding='utf-8'))
    roots = {'Db':'C#', 'Gb':'F#', 'Ebm':'D#', 'Eb7':'D#', 'Ab7':'G#', 'Ab':'G#', 'Bb7':'A#'}
    matches = []
    for i,(a,b) in enumerate(zip(starts,starts[1:]+[149.9])):
        target = roots[harmony[i]]
        seconds = sum(max(0,min(b,y)-max(a,x)) for x,y,k in evidence if k.split(':')[0]==target)
        matches.append(seconds/(b-a))
    print(take, 'root overlaps >50%:', sum(v>.5 for v in matches), 'of', len(matches))
    assert sum(v>.5 for v in matches)>=64, 'Confirm source cut and musical form before applying the grid'
(folder/'grid.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf-8')
(root/'forest-map.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(len(starts),starts[0],starts[-1])
