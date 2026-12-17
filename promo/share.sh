#!/bin/sh
set -eu
cd "$(dirname "$0")"
ffmpeg -hide_banner -loglevel error -y -i Brinewake-Trailer.mp4 -vf 'fps=30,scale=1280:720:flags=lanczos' -c:v libx264 -crf 21 -preset slow -maxrate 2600k -bufsize 5200k -pix_fmt yuv420p -g 60 -c:a aac -b:a 160k -movflags +faststart Brinewake-720p.mp4
ffmpeg -hide_banner -loglevel error -y -ss 41 -i Brinewake-Trailer.mp4 -frames:v 1 -q:v 2 Brinewake-Poster.jpg
