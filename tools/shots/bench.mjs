// Measures download, start-up and frame time. node tools/shots/bench.mjs <base-url> [WxH] [pixel ratio] [chapters, e.g. 1,2,3] [folder for pictures]
import { chromium } from 'playwright-core';
const [base, size = '1180x820', dpr = '2', list = '1,2,3,4,5,6', shots = ''] = process.argv.slice(2), [width, height] = size.split('x').map(Number);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=gl', '--no-sandbox'] });
const fresh = async () => (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: Number(dpr), serviceWorkers: 'block' })).newPage();
{ // First visit on a 20 Mbit/s school connection. "Blocked" is time the page could not answer a tap before the title appeared.
  const page = await fresh(), cdp = await page.context().newCDPSession(page); let bytes = 0;
  await cdp.send('Network.enable'); cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 20e6 / 8, uploadThroughput: 5e6 / 8 });
  await page.addInitScript(() => { window.__long = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long += e.duration - 50; }).observe({ type: 'longtask', buffered: true }); });
  const t = Date.now(); await page.goto(`${base}/?debug`, { waitUntil: 'commit' });
  await page.waitForSelector('.title .big', { timeout: 30000 });
  console.log(`first visit, 20 Mbit/s: title after ${((Date.now() - t) / 1000).toFixed(1)} s, ${(bytes / 1048576).toFixed(1)} MB, blocked for ${Math.round(await page.evaluate(() => window.__long))} ms`);
  await page.context().close();
}
for (const n of ['title', ...list.split(',')]) {
  const page = await fresh(), name = n === 'title' ? n : `chapter ${n}`;
  await page.addInitScript(() => { if (!localStorage.getItem('blackdeath.settings')) localStorage.setItem('blackdeath.settings', JSON.stringify({ graphics: 'high' })); });
  try {
    await page.goto(`${base}/?debug&shot${n === 'title' ? '' : `&chapter=${n}`}`);
    await page.waitForSelector(n === 'title' ? '.title .big' : n === '1' ? '.spot' : '.say', { timeout: 15000 });
    await page.waitForFunction(() => !document.querySelector('.veil.on')); await page.waitForTimeout(1300);
    if (shots) await page.screenshot({ path: `${shots}/${name.replace(' ', '')}.png` });
    // Draws frames back to back and makes the graphics chip finish each one, so nothing is hidden by the screen's own 60 a second.
    const r = await page.evaluate(() => {
      const { engine } = window.__game, gl = engine.renderer.getContext(), px = new Uint8Array(4), f = [], end = performance.now() + 2200;
      while (performance.now() < end) { const t = performance.now(); engine.renderer.shadowMap.needsUpdate = f.length % 2 === 0; engine.renderer.info.reset(); engine.gfx.render(0.016); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); f.push(performance.now() - t); }
      const i = engine.renderer.info.render; f.sort((a, b) => a - b); return { mid: f[f.length >> 1], slow: f[Math.floor(f.length * 0.95)], tri: engine.last.triangles, calls: engine.last.calls, level: engine.level };
    });
    console.log(`${name.padEnd(10)} ${r.mid.toFixed(1).padStart(6)} ms a frame (${Math.round(1000 / r.mid)} fps), slowest 5% ${r.slow.toFixed(1)} ms, ${Math.round(r.tri / 1000)}k triangles, ${r.calls} calls`);
  } catch (e) { console.log(`${name}: ${e.message.split('\n')[0]}`); }
  await page.context().close();
}
await browser.close();
