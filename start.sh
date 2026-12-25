#!/usr/bin/env bash
# Starts Bench. The first time, and whenever requirements.txt changes, it installs what Bench and the labs need into .venv.
cd "$(dirname "$0")" || exit 1
PYTHON=.venv/bin/python

if [ ! -x $PYTHON ]; then
  if ! python3 -c "import ensurepip" 2>/dev/null; then
    echo "Python's venv module is missing. Run: sudo apt install -y python3-venv python3-pip"
    exit 1
  fi
  python3 -m venv .venv || exit 1
fi

if ! cmp -s requirements.txt .venv/installed.txt; then
  echo "Installing the packages in requirements.txt (a few minutes the first time)..."
  if $PYTHON -m pip install --quiet --disable-pip-version-check -r requirements.txt; then
    cp requirements.txt .venv/installed.txt
  else
    echo "Some packages could not be installed. Starting anyway; the next start tries again."
  fi
fi

exec $PYTHON platform/server.py
