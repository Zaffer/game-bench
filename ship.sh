#!/bin/sh
# Production build, commit, push. ./ship.sh "message"
set -e; cd "$(dirname "$0")"; bunx tsc --noEmit; bun tools/build.ts | tail -1; git add -A . ':!MEMO.md' ':!GENRE.md'
git commit -qm "$1

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"; git push -q origin coalbearers; du -sm dist
