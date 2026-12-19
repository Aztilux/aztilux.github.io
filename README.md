# My personal page!
If you see this, don't be afraid to take inspiration.

## Photo album

Add photos directly to `public/assets/album/`. Astro lists them by filename in natural order (`1.png`, `2.jpg`, `10.webp`) on each build. Thumbnails fill their frames and the viewer shows the complete image.

## Music

Put audio files and cover images in `public/assets/music/`. In [tracks.js](src/scripts/tracks.js), use just the filenames with extensions, such as `src: 'True Love.mp3'` and `cover: 'True Love.jpg'`.

### Synced lyrics

Save a UTF-8 `.lrc` file in `public/assets/music/lyrics/` and set `lyrics: 'True Love.lrc'` on the corresponding track in [tracks.js](src/scripts/tracks.js). Omit `lyrics` for tracks without lyrics.

Each line starts at its `[mm:ss.xx]` timestamp and stays visible until the next one. Use an empty timestamped line to clear the text during an instrumental break.

```lrc
[00:01.00]First line
[00:04.50]Second line
[00:08.00]
```

The [True Love example](public/assets/music/lyrics/True%20Love.lrc) uses [LRCLIB record 9536289](https://lrclib.net/api/get/9536289).
