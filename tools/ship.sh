#!/bin/bash
# Production build + commit + push. Usage: tools/ship.sh "message"
set -e
cd "$(dirname "$0")/.."
bun run tools/build.ts | tail -1
git add -A
git commit -q -m "$1

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>" || echo "nothing to commit"
git push -q && echo pushed
