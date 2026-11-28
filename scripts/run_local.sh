#!/usr/bin/env bash
set -euo pipefail

set -a
if [[ -f .env.local ]]; then source .env.local; fi
set +a

python3 scripts/extract_migaku_known_korean.py --serve --port 8766 &
migaku_pid=$!
./bin/learnhanja -port "${1:-8004}" &
app_pid=$!

cleanup() {
	trap - EXIT INT TERM
	kill "$migaku_pid" "$app_pid" 2>/dev/null || true
	wait "$migaku_pid" "$app_pid" 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

wait -n "$migaku_pid" "$app_pid"
