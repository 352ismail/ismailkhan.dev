# Showreel source

`reel.html` is the animated showreel (1920×1080, 41 s). `render.mjs` seeks every frame
in headless Chrome and pipes it to ffmpeg to produce `assets/video/showreel.mp4`.

```bash
cd tools/showreel
npm i puppeteer-core ffmpeg-static
PORTRAIT=$PWD/ismail-portrait.png node render.mjs video ../../assets/video/showreel.mp4
```

Edit text/timings in `reel.html`; `node render.mjs stills stills` renders preview frames.
