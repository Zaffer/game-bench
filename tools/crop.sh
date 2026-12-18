#!/bin/bash
# usage: crop.sh in.png out.png x y w h [scale]
ffmpeg -loglevel error -y -i "$1" -vf "crop=$5:$6:$3:$4,scale=iw*${7:-1}:ih*${7:-1}:flags=neighbor" "$2"
