"""Builds public/audio from the sources listed in tools/audio/sources.json.

    python3 -I tools/audio/master.py --src SOURCES        build every file
    python3 -I tools/audio/master.py --src SOURCES --only ui/click.mp3,spell/*
    python3 -I tools/audio/master.py --docs               rewrite the two docs only

SOURCES is the folder that holds one folder per pack, as `dir` in sources.json
says: the CC0 packs as unzipped, and `elevenlabs/`, the raw files
`tools/audio/elevenlabs.mjs` bought (its ledger names the folder; on the dev
machine both live in /root/.local/share/riftward/audio-src). The CC0 downloads
are not kept: rebuild only the files whose sources are present, with --only
(names, or prefixes ending in `*`). Downloads are untrusted data: run this
with python3 -I, keep them outside the repo, and never run anything from them.

Each sound is one or more layers (a pack file, a gain, a delay, an optional
ffmpeg filter), mixed in mono at 44.1 kHz, trimmed to its first sound, cut
under -55 dB from its peak (or at `max` seconds with a fade), normalised so its
loudest 100 ms sits at `target` dBFS with true peak at or under -1.5 dBTP, and
encoded to MP3. Music is stereo, normalised to `lufs`, limited and encoded at
96 kbps. A track with `loop` is folded into a seamless loop first: it runs from
`from` to a cut found in `range` (the point whose next four seconds best match
the four after `from`, in harmony and in beats, then aligned to the waveform
within a few milliseconds), and the music just after the cut
is crossfaded over the loop's first `xfade` seconds, so the end runs straight
into the start. The file holds the loop with 0.1 s of its end before it and
0.1 s of its start after it, so the seam is not at the file's edge, where an
MP3 decoder rebuilds poorly; the loop start and length it prints go into MUSIC
in src/audio/assets.ts.
A track without `loop` gets 3 ms fades at the seam.

Writes docs/AUDIO_CREDITS.md (who made each file, under which licence) and
docs/AUDIO_LEVELS.md (peak and loudness of every shipped file, measured on the
MP3 itself).
"""
import json
import os
import subprocess
import sys
import tempfile
import wave

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools", "audio"))
import meter  # noqa: E402  (tools/audio/meter.py, never a downloaded file)

RATE = 44100
CEILING = -1.5
# Seconds of music around a loop, inside the file: see build_music.
LOOP_PAD = 0.1
OUT = os.path.join(ROOT, "public", "audio")
SPEC = os.path.join(ROOT, "tools", "audio", "sources.json")


def decode(path, filters=None, channels=1):
    cmd = ["ffmpeg", "-v", "error", "-i", path]
    if filters:
        cmd += ["-af", filters]
    cmd += ["-ac", str(channels), "-ar", str(RATE), "-f", "f32le", "-"]
    raw = subprocess.run(cmd, check=True, capture_output=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    return x.reshape(-1, channels) if channels > 1 else x


def db(x):
    return 20 * np.log10(max(float(x), 1e-12))


def loud100(x):
    win = int(RATE * 0.1)
    sq = np.concatenate([[0.0], np.cumsum(x * x)])
    if len(x) <= win:
        return db(np.sqrt(sq[-1] / max(len(x), 1)))
    return db(np.max(np.sqrt((sq[win:] - sq[:-win]) / win)))


def true_peak(x):
    n = len(x)
    up = np.fft.irfft(np.fft.rfft(x), n * 4) * 4
    return db(np.max(np.abs(up)))


def fade(n, kind):
    t = np.linspace(0, 1, n)
    return 0.5 - 0.5 * np.cos(np.pi * t) if kind == "in" else 0.5 + 0.5 * np.cos(np.pi * t)


def mix(layers, src, packs):
    parts = []
    for layer in layers:
        pack = packs[layer["pack"]]
        path = os.path.join(src, pack["dir"], layer["file"])
        x = decode(path, layer.get("filter"))
        if "start" in layer:
            x = x[int(layer["start"] * RATE):]
        if "length" in layer:
            n = int(layer["length"] * RATE)
            x = x[:n].copy()
            f = min(len(x), int(0.08 * RATE))
            x[-f:] *= fade(f, "out")
        x = x * 10 ** (layer.get("gain", 0) / 20)
        parts.append((int(layer.get("delay", 0) * RATE / 1000), x))
    n = max(offset + len(x) for offset, x in parts)
    out = np.zeros(n)
    for offset, x in parts:
        out[offset:offset + len(x)] += x
    return out


def trim(x, max_seconds=None, fade_seconds=0.25):
    peak = np.max(np.abs(x))
    start_level = max(peak * 10 ** (-50 / 20), 10 ** (-60 / 20))
    loud = np.nonzero(np.abs(x) > start_level)[0]
    start = max(0, loud[0] - int(0.002 * RATE))
    end_level = peak * 10 ** (-55 / 20)
    end = np.nonzero(np.abs(x) > end_level)[0][-1] + int(0.02 * RATE)
    x = x[start:min(end, len(x))].copy()
    if max_seconds and len(x) > max_seconds * RATE:
        x = x[: int(max_seconds * RATE)]
        f = min(len(x) // 2, int(fade_seconds * RATE))
        x[-f:] *= fade(f, "out")
    f = min(len(x), int(0.03 * RATE))
    x[-f:] *= fade(f, "out")
    f = min(len(x), int(0.001 * RATE))
    x[:f] *= fade(f, "in")
    return x


def write_wav(path, x):
    data = np.clip(x, -1, 1)
    frames = (data * 32767).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(1 if data.ndim == 1 else data.shape[1])
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(frames.tobytes())


def encode(wav, out, bitrate, channels):
    os.makedirs(os.path.dirname(out), exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", wav, "-ac", str(channels), "-ar", str(RATE),
         "-codec:a", "libmp3lame", "-b:a", bitrate, "-map_metadata", "-1", out],
        check=True,
    )


def build_sound(sound, src, packs, tmp):
    x = mix(sound["layers"], src, packs)
    x = trim(x, sound.get("max"), sound.get("fade", 0.25))
    gain = sound["target"] - loud100(x)
    gain = min(gain, CEILING - true_peak(x))
    out = os.path.join(OUT, sound["out"])
    wav = os.path.join(tmp, "s.wav")
    for _ in range(3):
        write_wav(wav, x * 10 ** (gain / 20))
        encode(wav, out, sound.get("bitrate", "80k"), 1)
        tp = meter.true_peak(meter.decode(out))
        if tp <= CEILING + 0.5:
            break
        gain -= tp - CEILING
    return out


def onsets(mono, hop):
    """Onset strength per hop: the rise in log level, so beats stand out whatever the loudness."""
    n = len(mono) // hop
    frames = mono[: n * hop].reshape(n, hop)
    level = np.log(np.sqrt((frames ** 2).mean(axis=1)) + 1e-6)
    rise = np.maximum(0.0, np.diff(level, prepend=level[0]))
    # Smoothed over about 50 ms, so a beat a few milliseconds off still counts as the same beat.
    k = np.hanning(max(3, int(0.05 * RATE / hop)))
    return np.convolve(rise, k / k.sum(), mode="same")


def chroma(mono, hop):
    """Energy per pitch class (12 a frame), normalised: what chord is sounding."""
    n_fft = 4096
    n = (len(mono) - n_fft) // hop
    window = np.hanning(n_fft)
    freqs = np.fft.rfftfreq(n_fft, 1 / RATE)
    keep = (freqs > 60) & (freqs < 4000)
    pitch = (np.round(12 * np.log2(freqs[keep] / 440.0)).astype(int)) % 12
    out = np.zeros((n, 12))
    for i in range(n):
        spec = np.abs(np.fft.rfft(mono[i * hop:i * hop + n_fft] * window))[keep]
        out[i] = np.bincount(pitch, weights=spec, minlength=12)
    out /= np.linalg.norm(out, axis=1, keepdims=True) + 1e-9
    return out


def fold_loop(x, loop):
    """A seamless loop from a track with an intro and an ending: see the module docstring."""
    a = int(loop["from"] * RATE)
    lo_s, hi_s = loop["range"]
    xfade = int(loop.get("xfade", 1.5) * RATE)
    mono = x.mean(axis=1)
    # Coarse: every 46 ms in the range, how alike the next 4 s are to the 4 s after `from`,
    # in harmony (chroma) and in rhythm (onsets).
    hop = 2048
    win = int(4 * RATE / hop)
    chro = chroma(mono, hop)
    env = onsets(mono, hop // 8)
    fa = a // hop

    def rhythm(b, step):
        ref = env[a // step:a // step + win * hop // step]
        seg = env[b // step:b // step + len(ref)]
        if len(seg) < len(ref):
            return -1.0
        ref = (ref - ref.mean()) / (ref.std() + 1e-9)
        seg = (seg - seg.mean()) / (seg.std() + 1e-9)
        return float(np.dot(ref, seg) / len(ref))

    def alike(fb):
        harmony = float(np.mean(np.sum(chro[fa:fa + win] * chro[fb:fb + win], axis=1)))
        return harmony + rhythm(fb * hop, hop // 8)

    last = min(len(chro) - win - 1, (len(x) - xfade) // hop - 1)
    candidates = range(max(fa + win, int(lo_s * RATE / hop)), min(last, int(hi_s * RATE / hop)))
    fb = max(candidates, key=alike)
    # Fine: the onsets within one coarse step, then the waveform within one onset step.
    step = hop // 8
    b = max(range(fb * hop - hop, fb * hop + hop, step), key=lambda c: rhythm(c, step))
    wwin = int(0.5 * RATE)
    wref = mono[a:a + wwin]
    b = max(range(b - step, b + step), key=lambda c: float(np.dot(wref, mono[c:c + wwin])))
    out = x[a:b].copy()
    n = min(xfade, len(out))
    t = np.linspace(0, 1, n)[:, None]
    # Equal power: the loop's own start fades in under the music that follows the cut.
    out[:n] = x[a:a + n] * np.sin(t * np.pi / 2) + x[b:b + n] * np.cos(t * np.pi / 2)
    harmony = float(np.mean(np.sum(chro[fa:fa + win] * chro[b // hop:b // hop + win], axis=1)))
    return out, b / RATE, (harmony, rhythm(b, step))


def build_music(track, src, packs, tmp):
    pack = packs[track["pack"]]
    path = os.path.join(src, pack["dir"], track["file"])
    looped = "loop" in track
    if looped:
        loop, cut, match = fold_loop(decode(path, channels=2), track["loop"])
        # Three copies, so the limiter runs straight across the seam; the middle one ships.
        source = os.path.join(tmp, "loop3.wav")
        write_wav(source, np.concatenate([loop, loop, loop]))
        print(
            f"  loop {track['out']}: {track['loop']['from']:.3f}-{cut:.3f} s, harmony {match[0]:.2f} rhythm {match[1]:.2f},"
            f" loopStart {LOOP_PAD}, loopSeconds {len(loop) / RATE:.6f} ({len(loop)} samples)"
        )
    else:
        source = path
    gain = track["lufs"] - meter.lufs(source)
    limit_db = CEILING - 1.0
    out = os.path.join(OUT, track["out"])
    wav = os.path.join(tmp, "m.wav")
    # The encoder adds overs to a limited signal, so measure the MP3 and limit lower until it holds.
    for _ in range(4):
        limit = 10 ** (limit_db / 20)
        filters = f"volume={gain:.2f}dB,alimiter=limit={limit:.4f}:attack=5:release=80:level=disabled"
        x = decode(source, filters, channels=2)
        if looped:
            # The loop with a little of its end before it and of its start after it: an MP3 decoder
            # rebuilds a file's first and last frames poorly, so the loop's seam sits inside the file,
            # where the engine loops it (MUSIC loopStart in src/audio/assets.ts).
            n = len(x) // 3
            pad = int(LOOP_PAD * RATE)
            x = x[n - pad:2 * n + pad]
        else:
            f = int(0.003 * RATE)
            x[:f] *= fade(f, "in")[:, None]
            x[-f:] *= fade(f, "out")[:, None]
        write_wav(wav, x)
        encode(wav, out, "96k", 2)
        peak = meter.db(float(np.max(np.abs(meter.decode(out)))))
        if peak <= CEILING:
            break
        limit_db -= peak - CEILING + 0.2
    return out


def credits(spec):
    packs = spec["packs"]
    rows = []
    for sound in spec["sounds"]:
        for layer in sound["layers"]:
            rows.append((sound["out"], packs[layer["pack"]], layer["file"]))
    for track in spec["music"]:
        rows.append((track["out"], packs[track["pack"]], track["file"]))
    lines = [
        "# Audio credits",
        "",
        "Every shipped sound and track, and where it came from. Two kinds of source:",
        "",
        "- CC0 packs (public domain dedication): no attribution is required, and these",
        "  credits are given anyway. Each pack's licence was checked on its page and,",
        "  where the download has one, in its licence file.",
        "- Generated with ElevenLabs on the owner's paid Starter plan (bought",
        "  2026-12-12), whose terms allow commercial use of the output. The owner",
        "  approved ElevenLabs for the game. Every prompt, setting, request id and",
        "  credit cost is in `tools/audio/elevenlabs-log.json`; the source file named",
        "  below is the raw download that ledger records.",
        "",
        "Files are mixed, trimmed, levelled and encoded by `tools/audio/master.py`",
        "from the list in `tools/audio/sources.json`. Generated: do not edit by hand.",
        "",
        "| File | Source file | Pack | Author | Licence | Downloaded |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for out, pack, file in rows:
        origin = f" (originally {pack['origin']})" if pack.get("origin") else ""
        lines.append(
            f"| `{out}` | `{file}` | [{pack['name']}]({pack['url']}){origin} | {pack['author']} | {pack['licence']} | {pack['date']} |"
        )
    lines += ["", "## Packs", ""]
    used = {layer["pack"] for sound in spec["sounds"] for layer in sound["layers"]} | {t["pack"] for t in spec["music"]}
    for key in sorted(used):
        pack = packs[key]
        note = f" {pack['note']}" if pack.get("note") else ""
        lines.append(f"- **{pack['name']}** by {pack['author']}, {pack['licence']}: <{pack['url']}>.{note}")
    return "\n".join(lines) + "\n"


def levels(spec):
    files = [s["out"] for s in spec["sounds"]] + [t["out"] for t in spec["music"]]
    lines = [
        "# Audio levels",
        "",
        "Measured on the shipped MP3 files by `tools/audio/meter.py` (decoded by",
        "ffmpeg at 48 kHz). Nobody has listened to these files in the game yet: the",
        "numbers say how loud and how bright each file is, not whether it sounds right.",
        "",
        "`loud100` is the loudest 100 ms (RMS, dBFS), the level of a one-shot.",
        "`LUFS` is integrated loudness, given for files of a second or more.",
        "`pres` and `air` are the share of energy in 2-6 kHz and above 8 kHz (dB);",
        "harsh sounds read high on both. Generated: do not edit by hand.",
        "",
        "| File | Seconds | Peak dBFS | True peak dBTP | loud100 | LUFS | pres | air | KB |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    total = 0
    worst = -99.0
    for out in files:
        path = os.path.join(OUT, out)
        m = meter.measure(path)
        size = os.path.getsize(path)
        total += size
        worst = max(worst, m["tp"])
        lu = "" if m["lufs"] is None else f"{m['lufs']:.1f}"
        lines.append(
            f"| `{out}` | {m['dur']:.2f} | {m['peak']:.1f} | {m['tp']:.1f} | {m['loud100']:.1f} | {lu} | {m['pres']:.1f} | {m['air']:.1f} | {size / 1024:.0f} |"
        )
    lines += [
        "",
        f"{len(files)} files, {total / 1024 / 1024:.2f} MB in all. Highest true peak: {worst:.1f} dBTP.",
    ]
    return "\n".join(lines) + "\n"


def main(args):
    with open(SPEC, encoding="utf-8") as f:
        spec = json.load(f)
    if "--docs" not in args:
        src = args[args.index("--src") + 1]
        only = args[args.index("--only") + 1].split(",") if "--only" in args else None

        def wanted(out):
            return only is None or any(out.startswith(o[:-1]) if o.endswith("*") else out == o for o in only)

        with tempfile.TemporaryDirectory() as tmp:
            for sound in spec["sounds"]:
                if wanted(sound["out"]):
                    print("sound", build_sound(sound, src, spec["packs"], tmp))
            for track in spec["music"]:
                if wanted(track["out"]):
                    print("music", build_music(track, src, spec["packs"], tmp))
    with open(os.path.join(ROOT, "docs", "AUDIO_CREDITS.md"), "w", encoding="utf-8") as f:
        f.write(credits(spec))
    with open(os.path.join(ROOT, "docs", "AUDIO_LEVELS.md"), "w", encoding="utf-8") as f:
        f.write(levels(spec))


if __name__ == "__main__":
    main(sys.argv[1:])
