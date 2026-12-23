#!/usr/bin/env bash
# Regenerate assets/models/ships.{json,bin}.   usage: build.sh [name globs...]   (no args = everything)
set -euo pipefail
cd "$(dirname "$0")/../.."
BL=${BLENDER:-/snap/bin/blender}; J=${JOBS:-20}
mkdir -p .cache/ships/parts .cache/ships/log
L=$(mktemp -d "$PWD/.cache/ships/lock.XXXXXX"); trap 'rm -rf "$L"' EXIT
[ $# -eq 0 ] && rm -f .cache/ships/parts/*.npz
for i in $(seq "$J"); do
  "$BL" -b --factory-startup --python tools/ships/build.py -- "$L" "$@" >".cache/ships/log/$i.txt" 2>&1 &
done
wait
grep -h -A12 -E '^(FAILED|Traceback|SyntaxError)' .cache/ships/log/*.txt | head -60 || true
[ -n "${V:-}" ] && grep -h ^BUILT .cache/ships/log/*.txt | sort || true
"$BL" -b --factory-startup --python tools/ships/pack.py 2>&1 | grep -E '^PACK|Error|error' 
