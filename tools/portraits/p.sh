#!/bin/bash
# post-process jobs and build a contact sheet: p.sh sheet.png W H cols ids...
cd "$(dirname "$0")/../.."; o=$1 w=$2 h=$3 c=$4; shift 4
uv run -q --with pillow --with numpy --with scipy python tools/portraits/post.py "$@" && uv run -q --with pillow --with numpy python tools/portraits/sheet.py $o $w $h $c $(for i in "$@"; do echo assets/portraits/$i.webp; done)
