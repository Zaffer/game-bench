#!/bin/bash
# soak.sh "1 2 3": one browser per mission, in parallel
for m in ${1:-1 2 3 4 5 6 7 8}; do (M=$m timeout ${T:-110} bun tools/drive.ts .cache/t/soak.ts 640 360 > /tmp/claude-1000/s/816617195776/scratchpad/soak$m.txt 2>&1) & done; wait
for m in ${1:-1 2 3 4 5 6 7 8}; do grep -v "^\[error\] Failed" /tmp/claude-1000/s/816617195776/scratchpad/soak$m.txt; done
