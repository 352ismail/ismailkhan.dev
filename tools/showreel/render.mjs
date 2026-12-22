import puppeteer from 'puppeteer-core';
import ffmpeg from 'ffmpeg-static';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const [,, mode='stills', out='out'] = process.argv;
const portrait = process.env.PORTRAIT;
const html = fs.readFileSync('reel.html','utf8').replaceAll('PORTRAIT', 'file://' + portrait);
fs.writeFileSync('reel.built.html', html);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--allow-file-access-from-files','--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080 });
await page.goto('file://' + path.resolve('reel.built.html'), { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
const DUR = await page.evaluate(() => window.DURATION);
if (mode === 'stills') {
  fs.mkdirSync(out, { recursive: true });
  for (const t of (process.env.TIMES || '2,7,11.5,16,22,28,33,38').split(',').map(Number)) {
    await page.evaluate(t => seek(t), t);
    await page.screenshot({ path: `${out}/t${t}.jpg`, type: 'jpeg', quality: 80 });
  }
} else {
  const FPS = 30, frames = Math.round(DUR * FPS);
  const ff = spawn(ffmpeg, ['-y','-f','image2pipe','-framerate',String(FPS),'-c:v','mjpeg','-i','-',
    '-c:v','libx264','-pix_fmt','yuv420p','-preset','slow','-crf','20','-movflags','+faststart', out], { stdio: ['pipe','inherit','inherit'] });
  for (let f = 0; f < frames; f++) {
    await page.evaluate(t => seek(t), f / FPS);
    const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (f % 150 === 0) console.log('frame', f, '/', frames);
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
}
await browser.close();
