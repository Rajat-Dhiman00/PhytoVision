#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "============================================================"
echo "  PhytoVision Pro - Plant Leaf Disease Detection Server"
echo "  Zero-Config Launcher (http://127.0.0.1:8000)"
echo "============================================================"

if [ ! -x ".venv/bin/python" ]; then
  echo "[Setup] Creating Python virtual environment in .venv ..."
  if command -v python3 >/dev/null 2>&1; then
    PYTHON_BIN="python3"
  elif command -v python >/dev/null 2>&1; then
    PYTHON_BIN="python"
  else
    echo "[Error] Python 3.10+ was not found on PATH. Please install Python 3 and retry."
    exit 1
  fi

  "$PYTHON_BIN" -m venv .venv
  echo "[Setup] Installing dependencies from requirements.txt ..."
  ".venv/bin/python" -m pip install --upgrade pip
  ".venv/bin/python" -m pip install -r requirements.txt
fi

(
  sleep 2
  if command -v open >/dev/null 2>&1; then
    open "http://127.0.0.1:8000" >/dev/null 2>&1 || true
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "http://127.0.0.1:8000" >/dev/null 2>&1 || true
  fi
) &

exec ".venv/bin/python" app.py
