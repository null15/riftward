#!/usr/bin/env python3
"""Puts the free CC0 score back in place of the ElevenLabs one, leaving every other sound as it is.

The owner heard and liked the CC0 music on 2026-12-12; the ElevenLabs score that replaced it has not
been heard by a person yet. If the owner prefers the old music, run from the repository root:

  python3 -I tools/audio/restore-cc0-music.py

It takes the four tracks, their loop lengths in `src/audio/assets.ts` and their rows (and packs) in
`tools/audio/sources.json` from CC0_COMMIT, the last commit that shipped the CC0 score, then rewrites
`docs/AUDIO_CREDITS.md` and `docs/AUDIO_LEVELS.md` with `master.py --docs`. Run typecheck, tests and
build after it, then commit. Needs git and the tools `master.py --docs` needs (Python, ffmpeg).
"""
import json
import re
import subprocess
import sys
from pathlib import Path

CC0_COMMIT = '7634eff'
ROOT = Path(__file__).resolve().parent.parent.parent
TRACKS = ['title', 'prep', 'combat', 'boss']
MUSIC_BLOCK = re.compile(r'export const MUSIC = \{\n.*?\n\} satisfies', re.S)


def git(*args: str) -> str:
    return subprocess.run(['git', *args], cwd=ROOT, check=True, capture_output=True, text=True).stdout


def main() -> None:
    git('checkout', CC0_COMMIT, '--', *[f'public/audio/music/{t}.mp3' for t in TRACKS])

    old_assets = git('show', f'{CC0_COMMIT}:src/audio/assets.ts')
    assets_path = ROOT / 'src' / 'audio' / 'assets.ts'
    assets = assets_path.read_text(encoding='utf-8')
    old_block = MUSIC_BLOCK.search(old_assets)
    if not old_block or not MUSIC_BLOCK.search(assets):
        sys.exit('MUSIC block not found in src/audio/assets.ts')
    assets_path.write_text(MUSIC_BLOCK.sub(lambda _: old_block.group(0), assets, count=1), encoding='utf-8')

    # sources.json keeps one entry per line, so it is edited as text: the music rows are swapped for the old
    # ones, and the old music packs are added after the last pack, unless they are still there.
    old_text = git('show', f'{CC0_COMMIT}:tools/audio/sources.json')
    old_spec = json.loads(old_text)
    spec_path = ROOT / 'tools' / 'audio' / 'sources.json'
    text = spec_path.read_text(encoding='utf-8')
    spec = json.loads(text)
    music = re.compile(r'\n  "music": \[\n.*?\n  \]\n', re.S)
    text = music.sub(lambda _: music.search(old_text).group(0), text, count=1)
    missing = [p for p in dict.fromkeys(t['pack'] for t in old_spec['music']) if p not in spec['packs']]
    if missing:
        pack_lines = {m.group(1): m.group(0) for m in re.finditer(r'^    "([^"]+)": \{.*$', old_text, re.M)}
        end = text.index('\n  },\n  "sounds"')
        added = ''.join(',\n' + pack_lines[p].rstrip(',') for p in missing)
        text = text[:end] + added + text[end:]
    spec = json.loads(text)
    if [t['pack'] for t in spec['music']] != [t['pack'] for t in old_spec['music']]:
        sys.exit('music rows were not restored in tools/audio/sources.json')
    spec_path.write_text(text, encoding='utf-8')

    subprocess.run([sys.executable, '-I', str(ROOT / 'tools' / 'audio' / 'master.py'), '--docs'], cwd=ROOT, check=True)
    print('CC0 score restored. Run typecheck, tests and build, then commit.')


if __name__ == '__main__':
    main()
