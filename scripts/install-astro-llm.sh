#!/usr/bin/env bash
set -euo pipefail

cd /home/container

# Keep pip's temporary files inside the Pterodactyl server allocation,
# not the container's potentially small /tmp filesystem.
mkdir -p /home/container/.tmp /home/container/.pip-cache
export TMPDIR=/home/container/.tmp
export TEMP=/home/container/.tmp
export TMP=/home/container/.tmp
export PIP_CACHE_DIR=/home/container/.pip-cache
export PIP_NO_CACHE_DIR=1
export PIP_DISABLE_PIP_VERSION_CHECK=1

if [ ! -x .venv/bin/python ]; then
  python3 -m venv .venv
fi

if [ ! -f .venv/.astro-llm-requirements ] || ! cmp -s requirements-astro-llm.txt .venv/.astro-llm-requirements; then
  .venv/bin/python -m pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu 'torch>=2.3.0'
  .venv/bin/python -m pip install --no-cache-dir 'fastapi>=0.115.0' 'uvicorn[standard]>=0.30.0' 'numpy>=1.26.4'
  cp requirements-astro-llm.txt .venv/.astro-llm-requirements
fi
