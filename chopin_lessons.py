"""Practice clips aligned to BV1hF4m1A7Hi (source seconds).

Use python -B chopin_lessons.py [--audio] from FretGlass.
The local teacher performances are separate from the Mutopia practice score.
"""
import argparse
from chopin_score import audio, emit, finish, write

# Each row is (video seconds, left, right). Shared columns represent a
# simultaneous attack. The two hands have independent releases.
def lesson(name, title, start, stop, sections, steps, pedals=(), counted=False):
    rows, starts, pulses = [], [], []
    for bar, beat, beat_times, attacks in sections:
        starts.append(round(attacks[0][0]-start, 3))
        pulses.append((beat, [round(t-start, 3) for t in beat_times]))
        for at, left, right in attacks:
            assert start < at < stop, (name, at)
            for hand, keys in enumerate((left, right)):
                if keys:
                    keys = [keys] if isinstance(keys, int) else keys
                    rows.append((at, bar, hand, keys))
    notes = []
    for i, (at, bar, hand, keys) in enumerate(rows):
        nxt = next((t for t, _, h, _ in rows[i+1:] if h == hand), stop - .055)
        assert nxt > at
        length = min(nxt-at, 1.65 if hand else 1.05)
        q = min((.125, .25, .5, 1, 1.5), key=lambda q: abs(q - length*.74))
        for m in keys:
            n = emit(notes, bar, m, hand, at-start, at-start+length, q)
            if name == 'trill':
                n['suggested'] = {76:1, 77:2, 79:3, 74:1, 75:2, 72:1}[m]
                if at == 1592.667:
                    n['suggested'] = 4
            if name == 'run' and at < 2649.34:
                n['suggested'] = {95:3, 94:2, 96:4, 93:1}[m]
            if length < .21:
                n['ornament'] = True
    spans = [[round(a-start, 3), round(min(a+d, stop)-start, 3)] for a,d in pedals]
    data = finish(notes, starts, stop-start, spans, sections[0][0])
    for b, (beat, pulse) in zip(data['bars'], pulses):
        b.update(pulse=pulse, firstPulse=beat)
    assert len(data['notes']) == len(notes)
    assert [s[0] for s in sections] == [b['bar'] for b in data['bars']]
    data.update(id=name, title=title, offset=start, counted=counted,
                twoHands=any(n['h']==0 for n in notes),
                steps=[dict(at=round(t-start,3), title=label, hint=hint) for t,label,hint in steps])
    times = [s['at'] for s in data['steps']]
    assert times == sorted(set(times)) and times[0] == starts[0]
    assert all(t in {n['t'] for n in notes} for t in times)
    return data


def right(times, pitches):
    return [(t, None, m) for t, m in zip(times, pitches, strict=True)]


def trill():
    # The teacher repeats the figure alone at a different speed. Do not
    # paste the onsets from the two-hand variation onto this performance.
    times = [1590.137,1590.378,1590.537,1590.684,1590.787,1590.849,1590.959,
             1591.046,1591.129,1591.212,1591.284,1591.385,1591.456,1591.563,
             1591.654,1591.746,1591.856,1591.971,1592.117,1592.667,1593.215,
             1593.836,1595.317]
    pitches = [76]+[77,79]*7+[77,76,77,79,79,74,75,72]
    data = lesson('trill','第 7 小节 · 右手颤音',1590.02,1595.495,
        [(7,0,[],right(times,pitches))],[
        (1590.137,'引入与交替','先轻弹引入音。用 2、3 指交替，手腕小幅转动，起步慢，随后逐渐加密。'),
        (1591.856,'收尾与换指','三音上行后，同一个高音要再弹一次。试着把第二次弹得稍突出，再向下走。')])
    # Harmonic guide from the full score, not a backing track in this clip.
    data['bars'][0]['chordTimes'] = [round(t-data['offset'],3) for t in (times[0],times[18],times[21],times[22])]
    return data


def harmony():
    a = [1940.259,1941.026,1941.687,1942.383,1943.037,1943.768,
         1944.496,1945.153,1945.799,1946.445,1947.069,1947.746]
    b = [1948.434,1949.098,1949.749,1950.371,1950.998,1951.605,
         1952.230,1952.889,1953.613,1954.326,1955.156]
    # Clip ends before the teacher starts talking over the final eighth.
    left = [40,[52,61],[58,61,67],40,[52,60],[58,60,67],41,[53,63],[60,63,65],43,[55,62],[58,62,67],
            36,[55,63],[60,63,67],41,[53,63],[60,63,65],[58,62],[57,63],56,55,[53,60,63]]
    top = [82,None,None,81,None,79,[69,77],None,None,[70,74],None,None,
           [67,75],None,None,[69,74],[69,72],[69,74],[65,70],[66,71],[64,71],[64,70,72],[65,69,72]]
    events = list(zip(a+b,left,top,strict=True))
    return lesson('harmony','第 11–12 小节 · 双音与低音',1940.10,1955.46,
        [(11,0,a,events[:12]),(12,0,b,events[12:])],[
        (a[0],'左手支点','先只听左手，每组三音的低音落稳。右手从单音转成双音时，保持上声部连贯。'),
        (b[0],'双音移动','先听上声部，再加入下面一个音。左手从低音跳到和弦，换位置时及时松开。'),
        (b[6],'低音下行','低音连续下行，双手同时换和弦。示范在老师开口前结束，第 12 小节最后一个八分音请看全谱。')],
        [(1940.47,.517),(1941.08,.594),(1941.86,.467),(1942.51,.447),(1942.99,.732),
         (1944,.456),(1944.69,.414),(1945.17,.577),(1946.61,.426),(1947.31,.405),
         (1948.01,.392),(1949.36,.319),(1949.84,.467),(1950.5,.434),(1951.13,.413),
         (1951.74,.445),(1952.6,.257),(1953.26,.286),(1953.78,.484)])


def leap():
    a = [2251.305,2251.638,2251.897,2252.216,2252.635,2253.213,2254.036,2254.815]
    return lesson('leap','第 26–27 小节 · 右手回音',2251.16,2256.99,[
        (26,8,[a[0],*a[5:]],right(a,[75,77,75,74,75,87,86,84])),
        (27,0,[2255.765],right([2255.765],[82]))],[
        (a[0],'五音回音','从主音出发，上邻音、主音、下邻音，最后回到主音。先做到五个音都听得清。'),
        (a[5],'八度跳进','回音结束后，整只手移到高八度，再顺着音阶下行到下一小节。')])


def join():
    a = [2283.588,2284.688,2286.99,2288.474,2289.494,2290.527]
    b = [2291.486,2292.285,2293.034,2293.886,2294.737,2295.686,
         2296.822,2297.646,2298.316,2298.955,2299.515]
    first = [(a[0],51,75),(a[1],[55,63],77),(2285.436,None,75),(2286.300,None,77),
             (2286.586,None,75),(a[2],[58,67],74),(2287.486,None,75),(2287.966,None,75),
             (a[3],45,91),(a[4],[53,63],89),(2290.052,None,87),
             (a[5],[60,63,65],86),(2290.977,None,84)]
    last = [(b[0],46,83),(b[1],[53,63],82),(b[2],[58,63,68],81),
            (b[3],34,81),(2294.318,None,80),(b[4],[53,62],80),(2295.205,None,79),
            (b[5],[58,62,68],79),(2296.389,None,77),(b[6],39,75),
            (b[7],[55,63],None),(b[8],[58,63,67],None),(b[9],51,None),(b[10],[55,63],None)]
    return lesson('join','第 27–28 小节 · 合手落点',2283.39,2299.79,
        [(27,6,a,first),(28,0,b,last)],[
        (a[0],'先找合拍','从第 27 小节后半开始。左手和弦之间穿插右手小音，先慢弹两手一起落下的音。'),
        (a[3],'高音下行','先看高音落点，再弹低音和上方的高音。右手下行时，左手每隔一个音才落键。'),
        (b[0],'重复与错开','重复音要重新落键。先连上声部，左手只在共同落点加入。示范在第 28 小节末拍内结束。')],
        [(2283.8,.772),(2284.64,1.504),(2286.49,.525),(2287.03,1.01),(2288.43,.92),
         (2289.45,1.907),(2291.45,.671),(2292.19,1.02),(2293.32,.46),(2293.83,2.875),
         (2296.78,.99),(2297.88,2.517)])


def climb():
    a = [2481.228,2482.110,2483.059,2483.945,2484.812,2485.737,
         2486.850,2487.872,2488.835,2489.799,2490.641,2491.616]
    events = [(a[0],32,75),(a[1],[51,56,59],68),(2482.556,None,70),
              (2482.878,None,68),(2482.967,None,70),(a[2],[56,59,63],68),
              (2483.509,None,67),(a[3],[51,56,59],68),(2484.387,None,71),
              (a[4],[56,59,63],75),(2485.262,None,80),(a[5],[51,56,59],87),
              (2486.636,None,89),(a[6],39,91),(a[7],[55,63],87),(a[8],[58,63,67],[87,99]),
              (a[9],45,None),(a[10],[53,63],[86,98]),(a[11],[60,63,65],[84,96])]
    return lesson('climb','第 30 小节 · 慢速合手',2481.035,2492.135,[(30,0,a,events)],[
        (a[0],'装饰音穿插','左手稳定走三音一组，右手在第二个和弦前加上短促的回转，别催快低音。'),
        (a[3],'逐级上行','先摸到每个高音，手腕跟着移动。到顶后换方向，左手落点不变。'),
        (a[8],'上方八度','先练右手高音，再加下面的八度。中间左手有一次单独落低音。')],
        [(2481.21,1.723),(2482.97,.224),(2483.31,1.043),(2484.65,.486),
         (2485.26,1.263),(2486.55,.175),(2486.77,.974),(2487.8,.865),
         (2488.76,.884),(2490.54,.925),(2491.59,.76)])


def octaves():
    a = [2495.318,2496.268,2497.178,2498.135,2499.119,2500.015,2500.86,2501.804,2502.76]
    b = [2503.756,2504.338,2504.816,2505.273,2505.690,2506.115,2506.538,2506.954,2507.587]
    left = [47,[55,65],[62,65,67],48,[55,63],[60,67],45,[53,60,63],[60,63,65],
            34,46,53,56,62,58,65,68,74]
    top = [80,79,74,75,87,None,None,77,84,83,None,None,None,None,None,None,None,82]
    events = [(t,l,[r,r+12] if r else None) for t,l,r in zip(a+b,left,top,strict=True)]
    return lesson('octaves','第 31–32 小节 · 八度与琶音',2495.083,2508.88,
        [(31,3,a,events[:9]),(32,0,b,events[9:])],[
        (a[0],'八度下行','从第 31 小节第二大拍进入。先把右手上面的旋律连起来，手腕整体挪动。'),
        (a[5],'让出低音','右手暂时停下，左手先换和声，下一次八度落在左手和弦上。'),
        (b[0],'琶音交接','左手把属七和弦从低向高铺开。最后一个音和右手八度一起落下。')],
        [(2495.25,.888),(2496.2,.837),(2497.11,.849),(2498.07,.901),(2499.03,.874),
         (2499.93,.927),(2501.76,.877),(2502.68,.942),(2503.67,.531),(2504.24,.44),
         (2504.7,.438),(2505.22,2.226),(2507.5,1.195)])


# Both demonstrations play C6 at the turn towards B-flat, not the B5 of
# the reference edition. The full-score edition keeps the printed pitch.
DESCENT = [95,94,98,96,94,93,92,91,89,86,87,84,82,80,72,74]


def fall():
    times = [2551.513,2551.805,2552.085,2552.344,2552.663,2552.965,2553.266,
             2553.595,2553.965,2554.385,2554.675,2554.997,2555.277,2555.626,
             2556.176,2556.659]
    return lesson('fall','第 32 小节 · 华彩收尾',2551.34,2557.68,[
        (32,0,[],right(times,DESCENT)+[(2557.149,None,75)])],[
        (times[0],'转向下行','先看最高音，练准转向的前三个音，再按半音和全音的位置向下移动。'),
        (times[8],'放宽节奏','最后几音逐渐拉开。先把落点弹准，最后一个音带到下一句。')])


def run():
    # Original spoken counting is retained. Group 12 turns into the
    # descending figure after two notes. It is not a twelfth literal copy.
    groups = [
        [2642.242,2642.512,2642.788,2642.983], [2643.238,2643.430,2643.658,2643.835],
        [2644.045,2644.192,2644.408,2644.543], [2644.714,2644.891,2645.068,2645.191],
        [2645.353,2645.473,2645.644,2645.767], [2645.929,2646.100,2646.226,2646.343],
        [2646.481,2646.592,2646.766,2646.865], [2647.012,2647.204,2647.297,2647.408],
        [2647.552,2647.651,2647.795,2647.897], [2648.011,2648.119,2648.326,2648.377],
        [2648.485,2648.620,2648.734,2648.854]]
    tail = [2649.001,2649.157,2649.346,2649.571,2649.783,2649.936,2650.075,
            2650.251,2650.453,2650.655,2650.867,2651.125,2651.473,2652.23,2653.017]
    events = [n for group in groups for n in right(group,[95,94,96,93])]
    # The teacher speaks over the next D. Leave the very end to the clean fall clip.
    data = lesson('run','第 32 小节 · 老师报数加速',2641.855,2653.88,
        [(32,0,[],events+right(tail,DESCENT[:-1]))],[
        (groups[0][0],'第 1–4 组','四个音数一次，先听老师的报数。手腕轻轻转动，别把每个音都弹重。'),
        (groups[4][0],'第 5–8 组','每组只轻点第一个音，其余三个音贴键弹。加速时缩小动作。'),
        (groups[8][0],'第 9–11 组','准备换方向。心里数到第十一组，最后一次完整弹完四个音。'),
        (tail[0],'第 12 组转向','第十二组弹两个音后就上行转弯，收尾逐渐放慢。完整末句另见「华彩收尾」。')],
        counted=True)
    data['groups'] = [round(at-data['offset'],3) for at in [g[0] for g in groups]+[tail[0]]]
    return data


def home():
    a = [2655.524,2656.264,2656.813,2657.356,2657.844,2658.322,
         2658.805,2659.254,2659.697,2660.187,2660.605,2661.045]
    events = list(zip(a,[39,58,46,51,58,46]*2,[[67,75],70,79]*4,strict=True))
    return lesson('home','第 33–34 小节 · 回到主和弦',2655.27,2662.49,
        [(33,0,a,events),(34,0,[2661.585],[(2661.585,51,[67,75])])],[
        (a[0],'主和弦分解','先练低音与右手双音同时落下，再把剩下两个位置放进每一组。'),
        (a[6],'收束到下一拍','用更轻的触键重复。最后落到第 34 小节第一拍，听主音停稳。')],
        [(2655.45,1.187),(2656.72,1.415),(2658.22,.466),(2658.73,2.941),(2661.72,.526)])


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--audio', action='store_true')
    args = parser.parse_args()
    lessons = [factory() for factory in (trill,harmony,leap,join,climb,octaves,fall,run,home)]
    write('chopin-lessons', lessons)
    if args.audio:
        for data in lessons:
            song = 'chopin-' + data['id']
            audio(song, data, data['offset'], data['duration'])
