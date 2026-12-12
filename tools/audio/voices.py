"""Measures spoken takes without ears: pitch, pitch range, pace, brightness, loudness.

    python3 -I tools/audio/voices.py FILE...

For choosing between voice design previews and screening spoken lines. Numbers:

- f0: median pitch of voiced frames, Hz (autocorrelation, 40 ms frames). An adult
  woman speaks around 165-255 Hz; a low alto sits near the bottom of that.
- range: spread of pitch over voiced frames, semitones (10th to 90th percentile).
  Flat delivery reads low, lively delivery high.
- voiced: share of the file that is voiced speech.
- pres / air: energy at 2-6 kHz and above 8 kHz, dB of the whole (sibilance, hiss).
- loud100: loudest 100 ms, dBFS. lufs: integrated loudness.

It says nothing about whether a voice suits a character; a person decides that.
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import meter  # noqa: E402  (tools/audio/meter.py)


def pitch_track(x, rate):
    frame = int(0.04 * rate)
    hop = int(0.01 * rate)
    lo, hi = int(rate / 500), int(rate / 75)
    level = np.sqrt(np.mean(x ** 2))
    f0 = []
    for i in range(0, len(x) - frame, hop):
        seg = x[i:i + frame]
        if np.sqrt(np.mean(seg ** 2)) < level * 0.3:
            continue
        seg = seg - seg.mean()
        ac = np.correlate(seg, seg, "full")[frame - 1:]
        if ac[0] <= 0:
            continue
        ac = ac / ac[0]
        lag = lo + int(np.argmax(ac[lo:hi]))
        if ac[lag] > 0.5:
            f0.append(rate / lag)
    return np.array(f0), len(range(0, len(x) - frame, hop))


def main(files):
    for path in files:
        x = meter.decode(path)
        f0, frames = pitch_track(x, meter.RATE)
        m = meter.measure(path)
        if len(f0):
            semis = 12 * np.log2(f0 / np.median(f0))
            spread = np.percentile(semis, 90) - np.percentile(semis, 10)
            text = f"f0 {np.median(f0):5.0f} Hz  range {spread:4.1f} st  voiced {len(f0) / max(frames, 1):4.2f}"
        else:
            text = "f0     -        range    -      voiced 0.00"
        lu = "  -  " if m["lufs"] is None else f"{m['lufs']:5.1f}"
        print(f"{text}  pres {m['pres']:5.1f} air {m['air']:5.1f}  loud100 {m['loud100']:5.1f} lufs {lu}  {m['dur']:5.2f}s  {os.path.basename(path)}")


if __name__ == "__main__":
    main(sys.argv[1:])
