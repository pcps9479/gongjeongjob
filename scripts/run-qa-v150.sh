#!/bin/bash
set -e
export PATH=/workspace/.tools/node22/bin:$PATH
export PLAYWRIGHT_BROWSERS_PATH=/workspace/.tools/pw-browsers
export LD_LIBRARY_PATH=/workspace/.tools/pwlibs/root/usr/lib/x86_64-linux-gnu
cd /workspace/scratch/v150-site
python3 -m http.server 8099 --bind 127.0.0.1 >/workspace/scratch/v150-server.log 2>&1 &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null || true' EXIT
sleep 1.2
cd /workspace/tile-job-app
python3 "$@"
