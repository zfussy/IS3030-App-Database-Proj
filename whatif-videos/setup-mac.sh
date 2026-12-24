#!/bin/bash
# The What Ifs: set up the whole video project on a Mac. Safe to run again (it updates what is there).
#   bash -c "$(curl -fsSL https://raw.githubusercontent.com/zfussy/is3030-app-database-proj/claude/fervent-mccarthy-5ec7dt/whatif-videos/setup-mac.sh)"
set -euo pipefail
REPO=https://github.com/zfussy/is3030-app-database-proj.git BRANCH=claude/fervent-mccarthy-5ec7dt DIR="${WHATIF_DIR:-$HOME/WhatIfs}"
VOICE=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
say() { printf '\n\033[1;33m== %s\033[0m\n' "$1"; }
trap 'printf "\n\033[1;31mSetup stopped on line %s. Copy the last lines above and send them to Claude.\033[0m\n" $LINENO' ERR

say "1/6 Homebrew (the Mac app installer; it asks for your Mac password if it is new)"
if ! command -v brew >/dev/null; then for b in /opt/homebrew/bin/brew /usr/local/bin/brew; do [ -x $b ] && eval "$($b shellenv)"; done; fi
if ! command -v brew >/dev/null; then
  /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
  for b in /opt/homebrew/bin/brew /usr/local/bin/brew; do [ -x $b ] && eval "$($b shellenv)"; done
fi
say "2/6 Tools: git, node, ffmpeg, python"
for p in git node ffmpeg python@3.12; do brew list "$p" >/dev/null 2>&1 || brew install "$p"; done
say "3/6 Blender and Claude Code"
[ -d /Applications/Blender.app ] || brew install --cask blender
command -v claude >/dev/null || brew install --cask claude-code

say "4/6 The project, in $DIR"
if [ -d "$DIR/.git" ]; then git -C "$DIR" pull --ff-only; else git clone --branch "$BRANCH" "$REPO" "$DIR"; fi
cd "$DIR/whatif-videos"
mkdir -p models out specs
say "5/6 The narrator's voice (350 MB) and the renderer"
for f in kokoro-v1.0.onnx voices-v1.0.bin; do [ -s "models/$f" ] || { curl -fL --retry 3 -o "models/$f.part" "$VOICE/$f"; mv "models/$f.part" "models/$f"; }; done
PY="$(brew --prefix python@3.12)/bin/python3.12"
[ -d .venv ] || "$PY" -m venv .venv
.venv/bin/pip install -q --upgrade pip
.venv/bin/pip install -q numpy soundfile kokoro-onnx faster-whisper
npm install --silent --no-save --no-package-lock playwright
npx playwright install chromium
say "6/6 Check"
PATH="$PWD/.venv/bin:$PATH" node whatif.js check
printf '\n\033[1;32mDone. Everything is in %s\033[0m\n' "$DIR"
printf 'Now connect it to Claude: type these two lines, sign in if it asks, and leave the window open:\n\n  cd "%s"\n  claude remote-control\n\n' "$DIR"
printf 'To make a video on this Mac:  cd "%s/whatif-videos" && ./wi doommcu flash\n' "$DIR"
