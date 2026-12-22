# Showreel source

`reel.html` is the animated showreel (1920×1080, 41 s). `render.mjs` seeks every frame
in headless Chrome and pipes it to ffmpeg to produce `assets/video/showreel.mp4`.

```bash
cd tools/showreel
npm i puppeteer-core ffmpeg-static
PORTRAIT=$PWD/ismail-portrait.png node render.mjs video ../../assets/video/showreel.mp4
```

Edit text/timings in `reel.html`; `node render.mjs stills stills` renders preview frames.

The site ships a 720p web encode (~1.7 MB instead of ~8 MB). After rendering, shrink it:

```bash
npx ffmpeg-static -y -i ../../assets/video/showreel.mp4 -vf scale=1280:-2 -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p -movflags +faststart -an showreel-720.mp4
mv showreel-720.mp4 ../../assets/video/showreel.mp4
```

Then bump the `?v=` number on the video `src` in `index.html` so visitors get the new file.
