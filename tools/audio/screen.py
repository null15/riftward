"""Screens generated takes by measurement, before anyone listens. Picks nothing by ear.

    python3 -I tools/audio/screen.py RAW_DIR [PREFIX...]
    python3 -I tools/audio/screen.py --best RAW_DIR [PREFIX...]   JSON: the best take of each sound

RAW_DIR is the folder of raw takes (the ledger's `raw`, then `sfx`). Takes of one
sound are `name.wav`, `name@2.wav`, `name@3.wav`. For each sound it prints every
take's numbers (tools/audio/meter.py) and a score, best first. The score only
rejects what a meter can see:

- clipped: samples at full scale (the generator delivers some takes clipped);
- late: an impact or hit whose loudest 100 ms comes long after its start, so
  the sound would land after the picture; a cast may swell, but should peak
  by the release (0.34 s after the cast starts);
- harsh: too much energy at 2-6 kHz (pres) or above 8 kHz (air);
- thin: almost nothing under 150 Hz for a sound meant to have weight;
- cut: the last 100 ms is still within 15 dB of the loudest, so the generator
  stopped the sound at the requested length instead of letting it ring out.

Every take is measured after a 40 Hz high-pass, as master.py will ship it: the
generator puts much of some takes' energy under 20 Hz, which nobody hears and
which would otherwise set the level.

A person decides whether the best take is any good.
"""
import os
import subprocess
import sys
import tempfile

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import meter  # noqa: E402  (tools/audio/meter.py)


def end_drop(path):
    """dB from the loudest 100 ms down to the last 100 ms."""
    x = meter.decode(path)
    win = int(meter.RATE * 0.1)
    sq = np.concatenate([[0.0], np.cumsum(x * x)])
    rms = np.sqrt((sq[win:] - sq[:-win]) / win)
    return meter.db(float(rms.max())) - meter.db(float(rms[-1]))


def score(name, m):
    cast = name.endswith("-cast")
    hit = name.startswith("hit__") or name.startswith("eco__gold")
    s = 0.0
    notes = []
    if m["clip"] > 0:
        s -= min(6.0, m["clip"] / 20)
        notes.append(f"clip {m['clip']}")
    # A cast swells into the release, 0.34 s after it starts (0.52 s for an ultimate): its peak
    # should come by then, or it lands after the spell has left her hands.
    late = m["at"] - (0.45 if cast else 0.04 if hit else 0.12)
    if late > 0:
        s -= late * (5 if cast else 30 if hit else 10)
        notes.append(f"late {m['at']:.2f}s")
    if m["pres"] > -6:
        s -= (m["pres"] + 6) * 0.8
        notes.append("bright")
    if m["air"] > -12:
        s -= (m["air"] + 12) * 0.5
        notes.append("airy")
    if m["low"] < -30 and not cast:
        s -= (-30 - m["low"]) * 0.1
        notes.append("thin")
    if m["end"] < 15:
        s -= (15 - m["end"]) * 0.3
        notes.append(f"cut ({m['end']:.0f} dB)")
    return s, ", ".join(notes)


def main(args):
    best_only = "--best" in args
    args = [a for a in args if a != "--best"]
    raw = args[0]
    prefixes = args[1:]
    best = {}
    groups = {}
    for f in sorted(os.listdir(raw)):
        stem = f.rsplit(".", 1)[0]
        # Takes of one sound: name.wav, name@2.wav, and other prompts for it, name~b.wav, name~b@2.wav.
        base = stem.split("@")[0].split("~")[0]
        if prefixes and not any(base.startswith(p.replace("/", "__")) for p in prefixes):
            continue
        groups.setdefault(base, []).append(os.path.join(raw, f))
    for base, files in groups.items():
        rows = []
        for path in files:
            with tempfile.TemporaryDirectory() as tmp:
                hp = os.path.join(tmp, "hp.wav")
                subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-af", "highpass=f=40:poles=2", hp], check=True)
                m = meter.measure(hp)
                m["end"] = end_drop(hp)
            s, notes = score(base, m)
            rows.append((s, path, m, notes))
        rows.sort(key=lambda r: -r[0])
        s0, path0, m0, notes0 = rows[0]
        best[base] = {"file": os.path.basename(path0), "score": round(s0, 2), "notes": notes0, "at": round(m0["at"], 2), "dur": round(m0["dur"], 2)}
        if best_only:
            continue
        print(base)
        for s, path, m, notes in rows:
            stem = os.path.basename(path).rsplit(".", 1)[0]
            label = stem[len(base):] or "1"
            print(
                f"  take {label}: score {s:6.2f}  {m['dur']:.2f}s at {m['at']:.2f} clip {m['clip']:4d} "
                f"l100 {m['loud100']:6.1f} end {m['end']:4.0f} pres {m['pres']:6.1f} air {m['air']:6.1f} low {m['low']:6.1f} lead {m['lead'] or 0:4.0f}ms"
                f"{'  [' + notes + ']' if notes else ''}"
            )


    if best_only:
        import json

        print(json.dumps(best, indent=1))


if __name__ == "__main__":
    main(sys.argv[1:])
