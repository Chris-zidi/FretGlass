"""Audio-led piano take builder for FretGlass.

Turns a cached dual-model transcription (``run.py dual``) plus a beat grid into
``takes/<id>.json``.  One recording = one take; nothing here reads another
song's timeline.  The per-song script (``huohua_score.py``,
``hanamizuki_score.py``) only holds constants and calls ``cli(CFG)``.

Pipeline (each step is explained in skills/fretglass/references/audio-led-piano.md):

1. ``beats.npy``  - librosa beat tracker on the recording (``beats`` step).
2. ``phase``      - pick ticks-per-beat K and the within-beat phase, verify
                    residuals; chooses the pulse grid written into every bar.
3. ``build``      - quantise onsets to ticks, split sustain between hands,
                    estimate harmony per beat, read pedal from the primary model.
4. ``media``      - copy the recording, render the C-key copy and the
                    hand-separated practice tracks with classical_stems.

Only ``media`` and ``beats`` touch audio.  ``build`` is deterministic from the
cached JSON/NPY files, so ``--check`` can recompute and compare byte for byte.
"""
import argparse
import json
import subprocess
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent
BEATS_PER_BAR = 4  # 4/4 only; other meters need their own pulse layout

PC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
QUAL = {'': (0, 4, 7), 'm': (0, 3, 7), 'maj7': (0, 4, 7, 11), 'm7': (0, 3, 7, 10),
        '7': (0, 4, 7, 10), 'm7b5': (0, 3, 6, 10), 'sus4': (0, 5, 7), 'add9': (0, 2, 4, 7)}
TEMPL = {q: np.array([1.0 if i in t else 0.0 for i in range(12)]) for q, t in QUAL.items()}


# --------------------------------------------------------------------------- beats
def beat_positions(beats, times):
    """Beat index (float) of each time; extrapolates before/after the track."""
    seg = np.clip(np.searchsorted(beats, times) - 1, 0, len(beats) - 2)
    return seg + (times - beats[seg]) / (beats[seg + 1] - beats[seg])


def detect_beats(wav, out, start_bpm=80, target_sr=22050, hop=256):
    """Librosa beat tracker; saves beat times (seconds) to ``out``."""
    import librosa
    import soundfile as sf
    x, sr = sf.read(str(wav))
    y = librosa.to_mono(x.T.astype(np.float32))
    if sr != target_sr:
        y = librosa.resample(y, orig_sr=sr, target_sr=target_sr)
    env = librosa.onset.onset_strength(y=y, sr=target_sr, hop_length=hop)
    tempo, beat = librosa.beat.beat_track(onset_envelope=env, sr=target_sr, hop_length=hop,
                                          start_bpm=start_bpm, units='time')
    np.save(str(out), beat)
    return float(np.atleast_1d(tempo)[0]), beat


def onsets_of(job):
    raw = json.loads((Path(job) / 'practice.json').read_bytes())
    return raw, np.array(sorted({n['t'] for n in raw}))


def probe_phase(beats, onsets, k):
    """Best phase (in ticks, 0..1) for ``k`` ticks per beat and residual stats.

    tick = round(k * beatpos - phase + 1) puts ticks at beatpos == phase + n.
    """
    p = beat_positions(beats, onsets)
    ang = np.exp(2j * np.pi * ((k * p) % 1))
    phase = float((np.angle(ang.mean()) / (2 * np.pi)) % 1)
    res = k * p - phase + 1
    dev = np.abs(res - np.round(res))
    return dict(k=k, phase=round(phase, 3), median=round(float(np.median(dev)), 3),
                share25=round(float((dev < 0.25).mean()), 3), share40=round(float((dev < 0.40).mean()), 3))


# --------------------------------------------------------------------------- grid
def read_ticks(cfg):
    """Quantise every onset to a tick.  Returns raw notes, tick, tick times, bars."""
    beats = np.load(str(ROOT / cfg['folder'] / 'beats.npy'))
    raw, ons = onsets_of(ROOT / cfg['job'])
    ticks, k = cfg['ticks'], cfg['ticks'] // cfg.get('beats_per_bar', BEATS_PER_BAR)
    tick = np.round(k * beat_positions(beats, ons) - cfg['phase'] + 1).astype(int)
    tick = tick - tick[0]
    assert tick[0] == 0, 'grid must start on the first attack'
    n = int(tick[-1]) + 1
    groups = {}
    for t, i in zip(ons, tick):
        groups.setdefault(int(i), []).append(float(t))
    T = np.full(n, np.nan)
    for i, v in groups.items():
        T[i] = float(np.mean(v))
    known = np.where(~np.isnan(T))[0]
    T = np.interp(np.arange(n), known, T[known])
    bars = (n + ticks - 1) // ticks
    extra = bars * ticks + 1 - n
    if extra:
        step = (T[-1] - T[-2]) if n > 1 else (T[-1] / ticks)
        T = np.concatenate([T, T[-1] + step * np.arange(1, extra + 1)])
    return raw, ons, tick, T, bars


# --------------------------------------------------------------------------- harmony
def chord_of(notes):
    """Duration-weighted pitch-class template match with bass hints."""
    if not notes:
        return None
    v = np.zeros(12)
    bass = None
    for n in notes:
        v[n['m'] % 12] += min(max(n.get('ring', n['e'] - n['t']), 0.05), 0.7) + 0.12
        if bass is None or n['m'] < bass:
            bass = n['m']
    v /= v.sum()
    best = None
    for root in range(12):
        rot = np.roll(v, -root)
        for q, tp in TEMPL.items():
            sc = float(rot @ tp) / np.sqrt(tp.sum())
            bp = bass % 12
            if bp == root:
                sc += 0.03
            elif (bp - root) % 12 in (3, 4, 7):
                sc += 0.012
            if best is None or sc > best[0]:
                best = (sc, PC[root] + q)
    return best[1]


def bar_chords(notes, bars, ticks, per_bar):
    """Harmony per ``per_bar`` equal spans of the bar (2 = half bars, 4 = beats)."""
    step = ticks // per_bar
    out = []
    for b in range(bars):
        row = []
        for i in range(per_bar):
            a, z = b * ticks + i * step, b * ticks + (i + 1) * step
            seg = [n for n in notes if a <= n['tick'] < z]
            row.append(chord_of(seg))
        for i in range(len(row)):
            if row[i] is None:
                row[i] = row[i - 1] if i else None
        nxt = next((c for c in reversed(row) if c), 'C')
        out.append([c or nxt for c in row])
    return out


# --------------------------------------------------------------------------- chart
def build(cfg):
    raw, ons, tick, T, nbars = read_ticks(cfg)
    ticks = cfg['ticks']
    # The staff measures note lengths in quarter notes even for compound meters.
    numerator, denominator = map(int, cfg.get('meter', '4/4').split('/'))
    quarters_per_tick = 4 * numerator / (denominator * ticks)
    tick_of = {float(t): int(i) for t, i in zip(ons, tick)}
    # Same (tick, pitch, hand) twice: model artefact, keep the louder one.
    dedup = {}
    for n in raw:
        key = (tick_of[float(n['t'])], n['m'], n['h'])
        if key not in dedup or n['vel'] > dedup[key]['vel']:
            dedup[key] = n
    notes = [dict(tick=k[0], m=k[1], h=k[2], vel=n['vel']) for k, n in dedup.items()]

    # Each hand's attack rings to its next attack, the bar line, or one bar on.
    by_hand = {0: {}, 1: {}}
    for n in notes:
        by_hand[n['h']].setdefault(n['tick'], []).append(n)
    out = []
    for h, groups in by_hand.items():
        keys = sorted(groups)
        for i, q in enumerate(keys):
            ns = groups[q]
            nxt = keys[i + 1] if i + 1 < len(keys) else None
            bar_end = (q // ticks + 1) * ticks
            end_tick = min(nxt if nxt is not None else bar_end, q + ticks, bar_end)
            # The grid can extrapolate past the recording; a release cannot outlast it.
            t, e = float(T[q]), min(float(T[end_tick]), float(cfg['end']))
            pitches = [x['m'] for x in ns]
            if nxt is None:
                gap = 0.026
            else:
                nxt_keys = [x['m'] for x in groups[nxt]]
                leap = max(max(nxt_keys) - min(pitches), max(pitches) - min(nxt_keys))
                gap = 0.13 if leap > 12 else 0.055 if leap >= 9 else 0.026
            next_t = float(T[nxt]) if nxt is not None else float(T[end_tick])
            touch = round(min(e, t + 3.65, max(t + 0.08, next_t - gap)), 3)
            for x in ns:
                out.append(dict(t=round(t, 3), e=round(e, 3), touch=touch, h=h, m=x['m'],
                                bar=q // ticks + 1, beats=round((end_tick - q) * quarters_per_tick, 3),
                                vel=max(36, min(100, int(x['vel']))), tick=q))
    out.sort(key=lambda x: (x['t'], x['m'], x['h']))

    # Harmony per span; chordTimes are the recorded span starts.
    per_bar = cfg.get('chords_per_bar', 2)
    chords = bar_chords(out, nbars, ticks, per_bar)
    # Verified accompaniment can survive missing piano attacks. Never add notes here.
    for number, row in cfg.get('chord_overrides', {}).items():
        if (not isinstance(number, int) or not 1 <= number <= nbars
                or not isinstance(row, (list, tuple)) or len(row) != per_bar
                or not all(isinstance(chord, str) and chord.strip() for chord in row)):
            raise ValueError(f'Invalid chord override for bar {number}: {row!r}')
        chords[number - 1] = list(row)
    bars = []
    for b in range(nbars):
        base = b * ticks
        pulse = [round(float(v), 3) for v in T[base:base + ticks]]
        at = pulse[0]
        ch = chords[b]
        step = ticks // per_bar
        times = [round(float(T[base + i * step]), 3) for i in range(len(ch))]
        changes = cfg.get('changes', {}).get(b + 1)
        if changes is not None:
            if (not changes or changes[0][0] != 0 or any(type(i) is not int or not 0 <= i < len(pulse)
                    or not isinstance(name, str) or not name.strip() for i, name in changes)):
                raise ValueError(f'Invalid chord changes in bar {b+1}')
            ch = [name for _, name in changes]
            times = [pulse[i] for i, _ in changes]
        bars.append(dict(bar=b + 1, at=at, meter=cfg.get('meter', '4/4'), pulse=pulse, chords=ch, chordTimes=times))

    # Pedal from the primary (ByteDance) model; the second entry is its pedal list.
    small = json.loads((ROOT / cfg['job'] / '.local-work' / 'small.json').read_bytes())
    pedal = []
    for p in (small[1] if len(small) > 1 else []):
        a, z = float(p['start']), float(p['start'] + p['dur'])
        if z - a < 0.12:
            continue
        pedal.append([round(max(0.0, a), 3), round(min(z, cfg['end']), 3)])

    # --- invariants -------------------------------------------------------------
    last = {}
    for n in out:
        assert 0 < n['t'] < n['touch'] <= n['e'] <= cfg['end'] + 1e-6, n
        assert last.get((n['h'], n['m']), 0) <= n['t'] + 1e-6, n
        last[(n['h'], n['m'])] = n['e']
    for b in bars:
        assert len(b['pulse']) == ticks and all(x < y for x, y in zip(b['pulse'], b['pulse'][1:])), b['bar']
        assert all(x < y for x, y in zip(b['chordTimes'], b['chordTimes'][1:])), b['bar']
        assert len(b['chords']) == len(b['chordTimes'])
    for bar, t, m, choice, _ in cfg['review']:
        hit = any(n['bar'] == bar and n['t'] == t and n['m'] == m for n in out)
        assert hit == (choice == 'keep'), (bar, t, m, choice)

    for n in out:
        del n['tick']
    info = dict(performer=cfg['performer'], original='performance.m4a', url=cfg['url'],
                group=cfg['id'], label=cfg['label'], hasHands=False, review=len(cfg['review']),
                attribution=cfg['attribution'])
    chart = dict(title=cfg['title'], recording=cfg['id'], take=info, first=cfg.get('first', 1),
                fifths=cfg['fifths'], tonic=cfg['tonic'], notes=out,
                starts=[b['at'] for b in bars], bars=bars, duration=cfg['end'],
                pedals=pedal, lessons=cfg['lessons'])
    if cfg.get('shape_velocity'):
        cfg['shape_velocity'](out)
    if cfg.get('practice'):
        # The recorded candidate track remains intact. Pin only the auditioned
        # groups, by recording time, so a stale edit cannot hit another note.
        pins = []
        attacks = {n['t'] for n in out}
        proof = dict(cfg.get('proof', {}))
        corroboration = None
        for t, left, right, reason in cfg['practice']:
            if t not in attacks or not reason.strip():
                raise ValueError(f'Invalid practice group {t}')
            attacks.remove(t)
            originals = {n['m'] for n in out if n['t'] == t}
            pin = dict(t=t, left=left, right=right, reason=reason)
            if not (left or right):
                # Both hands empty = auditioned as no new attack (ghost/residue
                # note). Only the practice layer drops it; candidates remain.
                pin['omit'] = True
            if t in cfg.get('lift_together', ()):
                pin['liftTogether'] = True
            if len(left) + len(right) > len(originals):
                raise ValueError(f'Practice must not thicken an attack at {t}')
            for m in sorted(set(left + right) - originals):
                explanation = proof.pop((t, m), '')
                if not explanation.strip():
                    raise ValueError(f'No observation for replacement at {t}, MIDI {m}')
                if corroboration is None:
                    import mido
                    at, corroboration = 0., []
                    for msg in mido.MidiFile(str(ROOT / cfg['job'] / '.local-work' / 'small.mid')):
                        at += msg.time
                        if msg.type == 'note_on' and msg.velocity:
                            corroboration.append((round(at, 4), msg.note))
                near = [s for s, key in corroboration if key == m and abs(s-t) <= .070]
                if not near:
                    raise ValueError(f'No matching Transkun attack for {m} near {t}. Keep it open.')
                pin.setdefault('proof', []).append(dict(m=m, at=min(near, key=lambda s: abs(s-t)),
                                                         heard=explanation))
            pins.append(pin)
        if proof:
            raise ValueError(f'Unused practice proof: {list(proof)}')
        chart['practice'] = pins
    return chart


# --------------------------------------------------------------------------- media
def media(cfg):
    folder = ROOT / cfg['folder']
    src = folder / 'recording' / (cfg['id'] + '.m4a')
    assert src.exists(), 'place the local recording first'
    dst = folder / 'performance.m4a'
    if not dst.exists() or src.read_bytes() != dst.read_bytes():
        dst.write_bytes(src.read_bytes())
    if not (folder / 'piano.wav').exists():
        subprocess.run(['ffmpeg', '-nostdin', '-y', '-v', 'error', '-i', str(src), '-vn',
                        '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', str(folder / 'piano.wav')], check=True)
    shift = -cfg['tonic'] if cfg['tonic'] <= 6 else 12 - cfg['tonic']
    c_copy = folder / 'piano-c.mp3'
    if not c_copy.exists():
        if shift:
            subprocess.run(['ffmpeg', '-nostdin', '-y', '-v', 'error', '-i', str(src), '-vn',
                            '-ar', '44100', '-ac', '2', '-af',
                            f'rubberband=pitch={2 ** (shift / 12):.9f}:transients=crisp:pitchq=quality',
                            '-b:a', '192k', str(c_copy)], check=True)
        else:
            # C-major take: shift is 0, but the player still expects piano-c.mp3.
            subprocess.run(['ffmpeg', '-nostdin', '-y', '-v', 'error', '-i', str(src), '-vn',
                            '-ar', '44100', '-ac', '2', '-b:a', '192k', str(c_copy)], check=True)
    from classical_stems import render
    render(cfg['id'])


# --------------------------------------------------------------------------- evidence
def evidence(cfg, tol=0.07):
    """List practice notes that the second model (Transkun) did not report."""
    import mido
    job = ROOT / cfg['job']
    raw, ons = onsets_of(job)
    tk, t = [], 0.0
    for msg in mido.MidiFile(str(job / '.local-work' / 'small.mid')):
        t += msg.time
        if msg.type == 'note_on' and msg.velocity:
            tk.append((t, msg.note))
    tks = np.array([x[0] for x in tk])
    tkm = np.array([x[1] for x in tk])

    def has(tt, m):
        # Search the entire time window, including dense simultaneous attacks.
        lo, hi = np.searchsorted(tks, [tt - tol, tt + tol])
        return bool(np.any((np.abs(tks[lo:hi] - tt) < tol) & (tkm[lo:hi] == m)))

    out = []
    for n in raw:
        if not has(n['t'], n['m']):
            out.append((round(n['t'], 3), n['m'], n['h'], round(n['e'] - n['t'], 2), n['vel']))
    return raw, out


# --------------------------------------------------------------------------- cli
def cli(cfg, doc=None):
    parser = argparse.ArgumentParser(description=doc, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--check', action='store_true', help='Compare chart without rewriting it')
    parser.add_argument('--media', action='store_true', help='Render local stems from the pinned recording')
    parser.add_argument('--beats', action='store_true', help='Re-run the beat tracker on the local WAV')
    parser.add_argument('--probe', action='store_true', help='Print grid phase diagnostics and exit')
    parser.add_argument('--evidence', action='store_true', help='List notes without second-model support')
    args = parser.parse_args()
    folder = ROOT / cfg['folder']
    if args.beats:
        tempo, beat = detect_beats(folder / 'piano.wav', folder / 'beats.npy', cfg.get('start_bpm', 80))
        print('tempo', round(tempo, 2), 'beats', len(beat), 'span', round(float(beat[0]), 3), round(float(beat[-1]), 3))
    if args.probe:
        beats = np.load(str(folder / 'beats.npy'))
        raw, ons = onsets_of(ROOT / cfg['job'])
        for k in (2, 3, 4, 6):
            print(probe_phase(beats, ons, k))
        return
    if args.evidence:
        raw, uns = evidence(cfg)
        print('practice notes', len(raw), 'without Transkun support', len(uns))
        for u in sorted(uns, key=lambda x: (-x[3], -x[4]))[:40]:
            print('  t=%7.2f m=%3d h=%d dur=%.2f vel=%3d' % u)
        return
    chart = build(cfg)
    path = ROOT / 'takes' / (cfg['id'] + '.json')
    payload = (json.dumps(chart, ensure_ascii=False, separators=(',', ':')) + '\n').encode()
    if args.check:
        assert path.exists() and path.read_bytes() == payload, 'Run the song script to rebuild the draft'
    elif not path.exists() or path.read_bytes() != payload:
        path.write_bytes(payload)
    ns = chart['notes']
    print(len(chart['bars']), 'bars,', len(ns), 'notes,', len({n['t'] for n in ns}), 'attacks,',
          len(cfg['review']), 'review positions', flush=True)
    if args.media:
        media(cfg)
