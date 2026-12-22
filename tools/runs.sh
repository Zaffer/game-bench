#!/bin/bash
# Several headless stories at once, one summary block each.
i=0; for a in "$@"; do ( timeout 100 bun tools/play.ts $a > shots/run$i.txt 2>&1 ) & i=$((i+1)); done; wait
i=0; for a in "$@"; do echo "=== $a"; grep -E "boss|wipe |STUCK|NaN|rror" shots/run$i.txt | cut -c1-170 | tail -${T:-14}; grep -E "^ended|^HURT" shots/run$i.txt; i=$((i+1)); done
