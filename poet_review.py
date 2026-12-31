r"""Independent PianoPoet transcription checks, never write to the practice score.

From the FretGlass directory:
..\hotel-california-chord-trainer\backend\.venv\Scripts\python.exe -B poet_review.py genshin luft
Use --refresh to regenerate estimates, --check-only to read local results,
and --chart to include the current practice score in the attack comparison.
Models stay in .local-work/models/pianopoet. Official Sony code and pinned
aria-utils are unpacked below that directory at the revisions listed below.
Install orjson into that directory's deps/ with pip --no-deps --target.
The loubb/pianopoet checkpoint is CC BY-NC-SA 4.0. Only pianopoet.safetensors
is needed for transcription. DAC weights are for synthesis, outside this job.
"""
import argparse
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path
from statistics import median
from types import ModuleType, SimpleNamespace

import soundfile as sf

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / '.local-work'
POET = CACHE / 'models' / 'pianopoet'
PROJECT = POET / 'pianopoet-open-0c6c4fcf24a7c7dfe08f42794a0bc55cef3ed90f'
ARIA = POET / 'aria-utils-4ed0749d2d70918610f03a5316bf283479ff9d09'


class WavReader:
    """PianoPoet only needs file duration and a sample-accurate PCM interval."""
    def __init__(self, path, sample_rate=None):
        self.path = path
        info = sf.info(path)
        self.rate = info.samplerate
        self.target = sample_rate or self.rate
        self.metadata = SimpleNamespace(duration_seconds_from_header=info.duration)

    def get_samples_played_in_range(self, start_seconds, stop_seconds):
        import torch
        import torchaudio
        data, sr = sf.read(self.path, start=round(start_seconds * self.rate),
                           stop=round(stop_seconds * self.rate), dtype='float32', always_2d=True)
        x = torch.from_numpy(data.T.copy())
        if self.target != sr:
            x = torchaudio.functional.resample(x, sr, self.target)
        return SimpleNamespace(data=x)


def load_runner():
    sys.path[:0] = [str(PROJECT), str(ARIA), str(POET / 'deps')]
    # Restrict this compatibility layer to the inference import in this process.
    # This Windows build has standalone FFmpeg, no shared FFmpeg DLLs.
    dec = ModuleType('torchcodec.decoders')
    enc = ModuleType('torchcodec.encoders')
    dec.AudioDecoder = dec.WavDecoder = WavReader
    enc.AudioEncoder = None  # Synthesis is outside the review task.
    modules = {dec.__name__: dec, enc.__name__: enc}
    old = {k: sys.modules.get(k) for k in modules}
    sys.modules.update(modules)
    try:
        import pianopoet.inference as pp
    finally:
        for k, value in old.items():
            if value is None:
                sys.modules.pop(k, None)
            else:
                sys.modules[k] = value
    return pp


def load_model(pp, device):
    cfg = pp.ModelConfig.from_json(str(PROJECT / 'config' / 'pianopoet-base.json'))
    tok = pp.TranscriptionTokenizer(pp.TOKENIZER_CONFIG_PATH)
    tok.assert_vocab_size(cfg.midi_vocab_size)
    state = pp.remove_compile_prefix(pp.load_file(str(POET / 'pianopoet.safetensors')))
    model = pp.TransformerAudio(cfg)
    model.load_state_dict(state)
    model.to(device).eval()
    pp.setup_model_for_generation(model, max_seq_len=cfg.max_seq_len, device=device)
    return model, tok


MODEL_REV = '340422efb85bae91a600439fea75bcf2b8f93767'
TRACKS = {
    'satie': ('piano.wav', 'amt.json'),
    'satie-clear': ('piano.wav', 'amt.json'),
    'genshin': ('piano.wav', 'amt.json'),
    'luft': ('piano.wav', 'piano-amt.json'),
    'date': ('isolated.wav', 'isolated-amt.json'),
    'bach': ('piano.wav', 'amt.json'),
}


def generate(pp, model, tok, device, src):
    import torch
    with torch.autocast(device_type=device, dtype=pp._inference_dtype(device), enabled=device == 'cuda'):
        midi = pp.transcribe_file(model=model, tokenizer=tok, audio_path=str(src), temp=0, device=device)
    if midi.ticks_per_beat != 500 or midi.tempo_msgs != [{'type': 'tempo', 'data': 500000, 'tick': 0}]:
        raise ValueError('PianoPoet output timebase changed; cannot assume milliseconds')
    limit = sf.info(src).duration
    notes = []
    for msg in midi.note_msgs:
        n = msg['data']
        start, end = n['start'] / 1000, min(n['end'] / 1000, limit)
        if 0 <= start < end:
            notes.append(dict(midi=n['pitch'], start=start, dur=round(end-start, 3), vel=n['velocity']))
    pedals = [dict(start=p['tick'] / 1000, value=p['value']) for p in midi.pedal_msgs
              if 0 <= p['tick'] / 1000 < limit]
    if not notes:
        raise ValueError(f'No attacks in {src}')
    return dict(source=src.name, duration=round(limit, 6), model=MODEL_REV,
                code=PROJECT.name, offsets='default, may include pedal sustain',
                notes=notes, pedalEvents=pedals)


def compare(base, candidate, tolerance_ms=80):
    """One-to-one closest attacks at the same pitch. No reference truth implied."""
    by_pitch = defaultdict(list)
    for j, note in enumerate(candidate):
        by_pitch[note['midi']].append((j, note['start']))
    pairs = []
    for i, note in enumerate(base):
        for j, when in by_pitch[note['midi']]:
            delta = round(abs(when - note['start']) * 1000)
            if delta <= tolerance_ms:
                pairs.append((delta, i, j))
    used_a, used_b, deltas = set(), set(), []
    for delta, i, j in sorted(pairs):
        if i not in used_a and j not in used_b:
            used_a.add(i)
            used_b.add(j)
            deltas.append(delta)
    # Five-second windows are navigation aids for listening back.
    bins = Counter(int(n['start'] // 5) * 5 for notes, used in
                   ((base, used_a), (candidate, used_b))
                   for i, n in enumerate(notes) if i not in used)
    def sample(notes, used):
        return [(n['midi'], n['start']) for i, n in enumerate(notes) if i not in used][:6]
    return dict(baseline=len(base), poet=len(candidate), paired=len(deltas),
                median_ms=median(deltas) if deltas else None,
                examples_base_only=sample(base, used_a), examples_poet_only=sample(candidate, used_b),
                review_window_seconds=5, largest_disagreements=bins.most_common(5))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('songs', nargs='*', help=' '.join(TRACKS))
    parser.add_argument('--chart', action='store_true', help='also compare an available practice score')
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--refresh', action='store_true')
    mode.add_argument('--check-only', action='store_true')
    args = parser.parse_args()
    runner = None
    for song in args.songs or TRACKS:
        if song not in TRACKS:
            import re
            if not re.fullmatch('[a-z][a-z0-9-]+',song) or not (CACHE/song/'amt.json').is_file():
                parser.error(f'Unknown song: {song}')
        folder = CACHE / song
        audio, base = TRACKS.get(song, ('piano.wav','amt.json'))
        src = folder / audio
        out = folder / 'poet-review.json'
        stale = not out.exists() or out.stat().st_mtime_ns < src.stat().st_mtime_ns
        if not stale:
            result = json.loads(out.read_text(encoding='utf-8'))
            stale = (result['model'] != MODEL_REV or result['code'] != PROJECT.name
                     or result['source'] != src.name
                     or abs(result['duration'] - sf.info(src).duration) > .001)
        if args.check_only and stale:
            raise ValueError(f'Stale or missing review: {song}')
        if args.refresh or stale:
            if runner is None:
                import torch
                device = 'cuda' if torch.cuda.is_available() else 'cpu'
                runner = load_runner()
                model, tok = load_model(runner, device)
            print('Reviewing', song, flush=True)
            result = generate(runner, model, tok, device, src)
            tmp = out.with_suffix('.tmp.json')
            tmp.write_text(json.dumps(result), encoding='utf-8')
            tmp.replace(out)
        base_notes = json.loads((folder / base).read_text(encoding='utf-8'))[0]
        print(song, base, json.dumps(compare(base_notes, result['notes'])), flush=True)
        score = ROOT / f'{song}.json'
        if not score.exists():
            score = ROOT / 'takes' / f'{song}.json'
        if args.chart and score.exists():
            chart = json.loads(score.read_text(encoding='utf-8'))
            attacks = [dict(midi=n['m'], start=n['t']) for n in chart['notes']]
            print(song, score.name, json.dumps(compare(attacks, result['notes'])), flush=True)


if __name__ == '__main__':
    main()
