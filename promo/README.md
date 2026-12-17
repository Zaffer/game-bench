# Brinewake — The Last Crossing

[Watch the 1080p60 trailer](./Brinewake-Trailer.mp4) · [Share the 720p30 copy](./Brinewake-720p.mp4) · [Poster](./Brinewake-Poster.jpg)

Both 44-second MP4s use H.264 video and stereo AAC. The game deployment stays entirely in `dist/`. These files are separate promotional materials.

## Production

The capture scripts stage fifteen scenes in the game simulation with scripted player inputs, custom camera positions and reduced interface clutter. Chrome draws two simulation steps per frame. The game's sound engine renders effects offline. “Two Calls” arranges the game's lantern theme for synthesized strings, horns, whistles and drums. All story text appears on screen.

To rerender on Linux, use Chrome at `/usr/bin/google-chrome`, FFmpeg with libx264, and Python 3.13 with Playwright, Pillow, NumPy and SciPy. Run from the repository root.

```sh
python promo/capture.py
python promo/sound.py
python promo/score.py
python promo/edit.py
sh promo/share.sh
```

Intermediate frames and audio go to `/tmp/wake`. Run one render at a time. Use `python promo/edit.py preview` after capture to inspect the cut in `/tmp/wake/cut.jpg`.
