"""Build the 69-bar practice edition of Beethoven Op. 27 No. 2, I.

Input: Mutopia #276, transcribed by Stewart Holmes, via Orchestrion's
MusicXML conversion. Adapted practice data is licensed CC BY-SA 2.5.
Run python moonlight_score.py in FretGlass. No recorded performance is used.
"""
from collections import defaultdict
from fractions import Fraction
import json
from pathlib import Path
import xml.etree.ElementTree as ET
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / ".local-work/moonlight/mutopia.mxl"
URL = "https://rolls.orchestrion.app/scores/beethoven-moonlight-sonata-1.mxl"
LICENSE = "https://creativecommons.org/licenses/by-sa/2.5/"
PC = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
ALTER = {-2: "♭♭", -1: "♭", 0: "", 1: "♯", 2: "𝄪"}


def read_notes(measures, div):
    """Read independent voices in integer divisions, not cumulative float seconds."""
    raw, pending = [], {}
    for bar, measure in enumerate(measures, 1):
        assert int(measure.get("number")) == bar
        base = cursor = (bar - 1) * 4 * div
        for item in measure:
            length = int(item.findtext("duration", "0"))
            if item.tag in ("backup", "forward"):
                cursor += length if item.tag == "forward" else -length
            if item.tag != "note":
                continue
            if item.find("chord") is None:
                at = cursor
                cursor += length
            pitch = item.find("pitch")
            if pitch is None:
                continue
            step = pitch.findtext("step")
            alt = int(pitch.findtext("alter", "0"))
            octv = int(pitch.findtext("octave"))
            midi = 12 * (octv + 1) + PC[step] + alt
            voice = int(item.findtext("voice"))
            key = (voice, midi)
            ties = {tie.get("type") for tie in item.findall("tie")}
            if "stop" in ties:
                row = pending.pop(key)
                assert row["off"] == at
                row["off"] += length
            else:
                row = dict(m=midi, at=at, off=at + length, bar=bar, voice=voice,
                           spell=step + ALTER[alt], staff=int(item.findtext("staff")))
                finger = item.findtext(".//fingering") or ""
                if finger in ("1", "2", "3", "4", "5"):
                    row["suggested"] = int(finger)
                raw.append(row)
            if "start" in ties:
                pending[key] = row
        assert cursor == base + div * 4
    assert not pending
    return raw


def layer_for(row):
    # At the coda the dotted gesture moves into the left hand (voice 6).
    v, b = row["voice"], row["bar"]
    if v == 5:
        return "bass"
    if v == 2 or (v == 6 and b == 67 and row["at"] % 48 >= 24):
        return "arp"
    return "melody"


def unique_keys(rows):
    """The score sometimes doubles a melody onset within the triplets."""
    by_key = defaultdict(list)
    for row in rows:
        by_key[row["at"], row["m"]].append(row)
    for key in sorted(by_key):
        parts = by_key[key]
        chosen = min(parts, key=lambda r: r["voice"])
        yield dict(chosen, off=max(r["off"] for r in parts),
                   layers=sorted({layer_for(r) for r in parts}),
                   arp=next((r for r in parts if layer_for(r) == 'arp'), None))


def hand_for(row):
    # A stem written on the lower staff is not necessarily the left hand.
    # In particular the first three notes of m.5 must clear the LH bass chord.
    if row["voice"] >= 5:
        return 0
    bar, pos = row["bar"], row["at"] % 48
    if row["voice"] == 2:
        if bar in (8, 45) and pos == 36:
            return 0
        if bar in (16, 18, 52, 54) and pos == 0:
            return 0
        if bar == 59 and pos == 36:
            return 0
    return 1


# Reduction for teaching, not chord symbols from the engraving. Keys are
# written measures. Changes count quarter notes from zero within a 2/2 bar.
CHANGES = {
    1: "C#m", 2: "C#m7/B", 3: "A 2:D/F#", 4: "G#7 1:C#m/G# 2:G#sus4 3:G#7",
    5: "C#m", 6: "G#7/B#", 7: "C#m 2:F#m", 8: "E/B 2:B7", 9: "E",
    10: "Em", 11: "G7/D", 12: "C 1:Em/B 2:A#dim7", 13: "Bm 2:C#m7b5/E 3:C#m7b5/G",
    14: "Bm/F# 2:F#", 15: "Bm 2:B", 16: "Cmaj7/B 1:Cmaj7/E 2:Cmaj7/G 3:Em",
    17: "B", 18: "Cmaj7/B 1:Cmaj7/E 2:Cmaj7/G 3:Em", 19: "B 2:E#dim7/G#",
    20: "C#7/E# 2:F#m", 21: "G/B 2:B#dim7", 22: "F#m/C# 2:C#sus4 3:C#",
    23: "F#m", 24: "C#7/E#", 25: "F#m 2:D#dim7 3:F#m/C#",
    26: "G#7/B#", 27: "C#m 2:D#dim/F# 3:A#dim7/G",
    28: "G#7", 29: "G#7", 30: "C#m/G#", 31: "C#m/G#", 32: "G#7b9",
    33: "C#m/G#", 34: "A#dim7/G#", 35: "G#7b9", 36: "G#7b9", 37: "G#7b9",
    38: "G#7b9", 39: "G#7b9", 40: "G#7b9 2:A", 41: "D#m7b5/F# 2:G#7",
    42: "C#m", 43: "G#7/B#", 44: "C#m 2:F#m", 45: "E/B 2:B7",
    46: "E", 47: "B7/D#", 48: "E 2:G#7/D# 3:C#m",
    49: "G#7/B# 2:C#m", 50: "D/F# 2:G#7", 51: "C#m 2:C#",
    52: "Dmaj7/C# 1:Dmaj7/F# 2:Dmaj7/A 3:F#m",
    53: "C#", 54: "Dmaj7/C# 1:Dmaj7/F# 2:Dmaj7/A 3:F#m",
    55: "C# 2:F#m", 56: "B7/D# 3:E", 57: "Amaj7/C# 1:D#dim 2:G#7/B# 3:C#m",
    58: "D#m7b5/A 2:G#sus4 3:D#m7b5/F#", 59: "C#m/G# 2:G#7",
    60: "C#m", 61: "G#7/B#", 62: "C#m", 63: "G#7b9", 64: "C#m",
    65: "G#7b9", 66: "C#m", 67: "C#m", 68: "C#m", 69: "C#m",
}


def harmony(starts, beat):
    bars = []
    for bar, at in enumerate(starts, 1):
        changes = []
        for token in CHANGES[bar].split():
            offset, _, name = token.rpartition(":")
            pos = int(offset or 0)
            t = round(float((4 * (bar - 1) + pos) * beat), 6)
            changes.append(dict(beat=pos, at=t, name=name))
        bars.append(dict(bar=bar, at=at, name=changes[0]["name"], changes=changes))
    return bars


def velocity(row, layer):
    # Practice dynamics. Keep the melody clear while triplets stay gentle.
    level = {"melody": 60, "bass": 43, "arp": 35}[layer]
    if layer == "arp" and row["at"] % 12 == 0:
        level += 2
    pos = 1 + row["at"] / 48
    curve = [(1, 0), (25, 0), (27.5, 12), (28, 6), (40, 6), (42, 0),
             (48, 0), (50, 7), (57, 3), (59, 8), (66, 5), (68, 0), (70, 0)]
    for (a, x), (b, y) in zip(curve, curve[1:]):
        if a <= pos <= b:
            return round(level + x + (y-x) * (pos-a) / (b-a))
    raise ValueError(row)


def validate(chart):
    notes = chart["notes"]
    assert len(notes) == 1144
    assert len({(n["m"], n["t"]) for n in notes}) == len(notes)
    assert {n["bar"] for n in notes} == set(range(1, 70))
    held = []
    for n in notes:
        assert 0 <= n["t"] < n["touch"] <= n["e"] <= chart["duration"]
        held = [q for q in held if q["touch"] > n["t"]]
        held.append(n)
        left, right = ([q["m"] for q in held if q["h"] == h] for h in (0, 1))
        assert not left or not right or max(left) < min(right)
        for group in (left, right):
            assert len(group) <= 5
            if group and max(group) - min(group) > 12:
                # The written ninth is simultaneous. Do not invent a new beat.
                assert n["bar"] == 59 and sorted(group) == [54, 68]
    assert all(b["changes"][0]["at"] == b["at"] for b in chart["bars"])


def make_chart():
    with ZipFile(SOURCE) as archive:
        name = next(n for n in archive.namelist() if n.endswith(".musicxml"))
        root = ET.fromstring(archive.read(name))
    measures = root.findall("part/measure")
    div = int(root.findtext(".//divisions"))
    tempo = int(root.find(".//sound").get("tempo"))
    assert len(measures) == 69 and div == 12 and tempo == 54
    beat = Fraction(60, tempo)

    def sec(tick):
        return round(float(tick * beat / div), 6)

    raw = read_notes(measures, div)
    starts = [sec(i * div * 4) for i in range(len(measures))]
    notes = []
    for row in unique_keys(raw):
        layer = layer_for(row)
        start, end = sec(row["at"]), sec(row["off"])
        hand = hand_for(row)
        vel = velocity(row, layer)
        note = dict(m=row["m"], t=start, e=end, bar=row["bar"], h=hand,
                    beats=round((row["off"] - row["at"]) / div, 6),
                    spell=row["spell"], layer=layer, vel=vel,
                    touch=round(end - min(.055, .09 * (end-start)), 6))
        if "suggested" in row and hand == 2 - row["staff"]:
            note["suggested"] = row["suggested"]
        if len(row["layers"]) > 1:
            note["layers"] = row["layers"]
            # An overlapping triplet can have a much shorter duration than the melody.
            arp = row["arp"]
            stop = sec(arp["off"])
            note["arp"] = dict(e=stop, touch=round(stop - min(.055, .09 * (stop-start)), 6),
                               beats=round((arp["off"] - arp["at"])/div, 6),
                               h=hand_for(arp), vel=velocity(arp, 'arp'))
        notes.append(note)
    # Keep printed durations (e) separate from the physical key release.
    for i, n in enumerate(notes):
        for k in notes[i+1:]:
            if k["t"] >= n["touch"]:
                break
            if n["t"] == k["t"]:
                continue
            if n["m"] == k["m"] or (n["h"] == k["h"] and abs(n["m"] - k["m"]) > 12):
                n["touch"] = round(k["t"] - min(.16, (k["t"] - n["t"])*.28), 6)
    return dict(title="Beethoven · Moonlight Sonata, Op. 27 No. 2 · I. Adagio sostenuto",
                source=root.findtext("identification/source"), musicxml=URL,
                credit="Stewart Holmes · The Mutopia Project · Berners 1908, ed. A. Winterberger",
                license="CC BY-SA 2.5", licenseURL=LICENSE,
                adaptation="FretGlass · tied-note merge, practice hands, layers, timing, dynamics and harmonic analysis",
                bpm=tempo, meter="2/2", fifths=4, key="C#m",
                starts=starts, duration=sec(len(measures)*div*4),
                pedals=[], bars=harmony(starts, beat), notes=notes,
                practiceNote="第 59 小节后半右手跨度为大九度。以谱面同时起音为准，够不到时可先弹低音，再用踏板接住高音。")


if __name__ == "__main__":
    chart = make_chart()
    validate(chart)
    print("Measures", len(chart["starts"]), "notes", len(chart["notes"]),
          "seconds", chart["duration"])
    (ROOT / "moonlight.json").write_bytes(
        (json.dumps(chart, ensure_ascii=False, separators=(",", ":")) + "\n").encode())
