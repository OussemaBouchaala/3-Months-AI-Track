#!/usr/bin/env bash
# One-time setup: creates .venv here and installs everything Bench and the labs need.
set -e
cd "$(dirname "$0")"
if ! python3 -c "import ensurepip" 2>/dev/null; then
  echo "python3-venv is missing. Run: sudo apt install -y python3-venv python3-pip"
  exit 1
fi
[ -x .venv/bin/python ] || python3 -m venv .venv
.venv/bin/python -m pip install --upgrade pip
.venv/bin/python -m pip install -r requirements.txt
echo
echo "Done. Run: bash start.sh"
