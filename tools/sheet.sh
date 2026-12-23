#!/bin/bash
# sheet.sh out.png a.png b.png c.png d.png : 2-column contact sheet
o=$1; shift; n=$#; a=""; f=""; i=0; for x in "$@"; do a="$a -i $x"; f="$f[$i]scale=960:-2,pad=964:ih+4[s$i];"; i=$((i+1)); done
l=""; for ((k=0;k<n;k++)); do c=$((k%2)); r=$((k/2)); X=$([ $c = 1 ] && echo w0 || echo 0); Y=$([ $r = 0 ] && echo 0 || (s=h0; for((q=1;q<r;q++)); do s="$s+h0"; done; echo $s)); l="$l${l:+|}${X}_${Y}"; done
s=""; for ((k=0;k<n;k++)); do s="$s[s$k]"; done
if [ $n = 1 ]; then ffmpeg -v error -y $a -vf scale=1600:-2 $o; else ffmpeg -v error -y $a -filter_complex "$f${s}xstack=inputs=$n:layout=$l:fill=black" -frames:v 1 $o; fi
