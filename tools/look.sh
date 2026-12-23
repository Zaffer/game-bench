#!/bin/bash
# look.sh "1 2 4 7" [w h]: combat screenshots per mission in parallel, one contact sheet each. env T="12,30,50,70" TAG
S=/tmp/claude-1000/s/816617195776/scratchpad/shots; G=${TAG:-K}
for m in $1; do rm -f $S/$G${m}_?.png; M=$m TAG=$G timeout 110 bun tools/drive.ts .cache/t/look.ts ${2:-1600} ${3:-900} "manual&net=local" & done; wait
for m in $1; do bash tools/sheet.sh $S/$G$m.png $S/$G${m}_?.png; done
