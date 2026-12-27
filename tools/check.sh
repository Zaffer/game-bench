#!/bin/bash
# Parse every module; fails fast on syntax errors before any browser starts.
cd "$(dirname "$0")/.."; bad=0; for f in $(find src -name '*.js'); do bun build --no-bundle "$f" > /dev/null 2> "${TMPDIR:-/tmp}/dc-check" || { echo "$f"; head -8 "${TMPDIR:-/tmp}/dc-check"; bad=1; }; done; exit $bad
