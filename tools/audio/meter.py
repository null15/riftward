"""Measures audio files without ears: peak, true peak, loudest 100 ms, LUFS, tone balance.

Usage (always with -I, since the files may come from downloads):

    python3 -I tools/audio/meter.py FILE...            one line per file
    python3 -I tools/audio/meter.py --json FILE...     the same as JSON

Decoding goes through ffmpeg to 48 kHz float. Numbers:

- peak: sample peak, dBFS.
- tp: true peak, dBTP (4x oversampled through an FFT).
- loud100: the loudest 100 ms window, RMS in dBFS. The level of a one-shot.
- at: seconds from the start to that loudest window. An impact should peak at once.
- clip: samples at or over full scale (-0.01 dBFS) in any channel of the file as decoded.
- lufs: integrated loudness (ffmpeg ebur128). Meaningless for sounds under ~1 s.
- crest: peak minus loud100, dB.
- lead: milliseconds before the first sample above -45 dBFS.
- tail: seconds from the loudest window until the level falls 40 dB under it.
- cent: spectral centroid, Hz.
- pres / air / low: energy in 2-6 kHz, above 8 kHz and under 150 Hz, in dB
  relative to the whole file. Harsh sounds read high on pres and air.
"""
import json
import re
import subprocess
import sys

import numpy as np

RATE = 48000


def decode(path):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"],
        check=True,
        capture_output=True,
    ).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def lufs(path):
    out = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-af", "ebur128", "-f", "null", "-"],
        capture_output=True,
        text=True,
    ).stderr
    found = re.findall(r"I:\s+(-?[\d.]+|-inf) LUFS", out)
    return float(found[-1]) if found and found[-1] != "-inf" else float("-inf")


def db(x):
    return 20 * np.log10(max(x, 1e-12))


def true_peak(x):
    if len(x) == 0:
        return float("-inf")
    n = len(x)
    spec = np.fft.rfft(x)
    up = np.fft.irfft(spec, n * 4) * 4
    return db(np.max(np.abs(up)))


def measure(path):
    try:
        x = decode(path)
    except subprocess.CalledProcessError:
        return {"file": path, "dur": 0.0, "error": "unreadable"}
    n = len(x)
    out = {"file": path, "dur": n / RATE}
    if n == 0:
        return out
    peak = float(np.max(np.abs(x)))
    out["peak"] = db(peak)
    out["tp"] = true_peak(x) if n < RATE * 30 else out["peak"]
    win = int(RATE * 0.1)
    sq = np.concatenate([[0.0], np.cumsum(x * x)])
    if n > win:
        rms = np.sqrt((sq[win:] - sq[:-win]) / win)
        best = int(np.argmax(rms))
        out["loud100"] = db(float(rms[best]))
    else:
        best = 0
        rms = np.array([np.sqrt(sq[-1] / n)])
        out["loud100"] = db(float(rms[0]))
    out["at"] = best / RATE
    out["crest"] = out["peak"] - out["loud100"]
    above = np.nonzero(np.abs(x) > 10 ** (-45 / 20))[0]
    out["lead"] = 1000 * above[0] / RATE if len(above) else None
    floor = rms[best] * 10 ** (-40 / 20)
    after = np.nonzero(rms[best:] < floor)[0]
    out["tail"] = (after[0] / RATE) if len(after) else (len(rms) - best) / RATE
    spec = np.abs(np.fft.rfft(x)) ** 2
    freqs = np.fft.rfftfreq(n, 1 / RATE)
    total = spec.sum() + 1e-20
    band = lambda lo, hi: 10 * np.log10(spec[(freqs >= lo) & (freqs < hi)].sum() / total + 1e-12)
    out["cent"] = float((spec * freqs).sum() / total)
    out["pres"] = band(2000, 6000)
    out["air"] = band(8000, RATE / 2)
    out["low"] = band(0, 150)
    out["dc"] = float(np.mean(x))
    out["lufs"] = lufs(path) if out["dur"] >= 1.0 else None
    out["clip"] = clipped(path)
    return out


def clipped(path):
    """Samples at full scale in any channel, decoded without a downmix."""
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-"], check=True, capture_output=True
    ).stdout
    x = np.frombuffer(raw, dtype=np.float32)
    return int(np.count_nonzero(np.abs(x) >= 0.9989))


def fmt(m):
    if "peak" not in m:
        return f"{m['file']}: empty"
    lu = "   -  " if m["lufs"] is None else f"{m['lufs']:6.1f}"
    lead = "  -" if m["lead"] is None else f"{m['lead']:3.0f}"
    return (
        f"{m['dur']:6.2f}s pk{m['peak']:6.1f} tp{m['tp']:6.1f} l100{m['loud100']:6.1f} at{m['at']:5.2f} clip{m['clip']:5d} lufs{lu} "
        f"cr{m['crest']:5.1f} lead{lead} tail{m['tail']:5.2f} cent{m['cent']:6.0f} "
        f"pres{m['pres']:6.1f} air{m['air']:6.1f} low{m['low']:6.1f}  {m['file']}"
    )


if __name__ == "__main__":
    args = sys.argv[1:]
    as_json = "--json" in args
    files = [a for a in args if a != "--json"]
    results = [measure(f) for f in files]
    if as_json:
        print(json.dumps(results, indent=1))
    else:
        for m in results:
            print(fmt(m))
