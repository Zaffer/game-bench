#!/bin/bash
# r.sh [scale=1 spp=48] id_mood ...   -> .cache/portraits/raw/*.png
cd "$(dirname "$0")/../.."; mkdir -p .cache/portraits/raw
/snap/bin/blender -b --factory-startup -P $PWD/tools/portraits/render.py -- "$@" 2>&1 | grep -vE '^(Fra|Saved|Time|Blender|$)|Remaining|Info:' 
