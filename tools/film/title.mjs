// Draws the closing title of the film as a see-through picture, in the game's own type: node tools/film/title.mjs
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const words = JSON.parse(readFileSync('src/i18n/en.json', 'utf8')), [a, b] = words.title.split(': ');
const face = (n, f) => `@font-face{font-family:'${n}';src:url(data:font/woff2;base64,${readFileSync(`node_modules/@fontsource/${f}`).toString('base64')})}`;
const css = `${face('G', 'grenze-gotisch/files/grenze-gotisch-latin-400-normal.woff2')}${face('E', 'eb-garamond/files/eb-garamond-latin-400-normal.woff2')}
body{margin:0;width:1280px;height:720px;display:grid;place-content:center;text-align:center;color:#f0e2c4;text-shadow:0 3px 14px #06100fcc,0 0 40px #06100fcc;background:radial-gradient(ellipse at center,#081413b8 0,#08141366 55%,#08141300 80%)}
h1{font:400 132px/1 G;margin:0}h1 span{display:block;font-size:78px;color:#f3b153;margin-top:6px}p{position:fixed;left:0;right:0;bottom:26px;font:22px E;margin:0;opacity:.9}`;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), p = await br.newPage({ viewport: { width: 1280, height: 720 } });
await p.setContent(`<style>${css}</style><h1>${a}:<span>${b}</span></h1><p>${words.film.voice}</p>`); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: 'art/film/title.png', omitBackground: true }); await br.close();
