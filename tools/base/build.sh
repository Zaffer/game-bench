#!/usr/bin/env bash
# Regenerates assets/models/base.{json,bin}. Usage: tools/base/build.sh [--verify [outdir]]
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; BL="${BLENDER:-/snap/bin/blender}"; command -v "$BL" >/dev/null || BL=blender
"$BL" -b --factory-startup --python-exit-code 1 -P "$here/build.py"
if [ "${1:-}" = "--verify" ]; then "$BL" -b --factory-startup --python-exit-code 1 -P "$here/verify.py" -- "${2:-$here/../../.cache/baseart}" all; fi
