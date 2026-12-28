import { expect, test } from 'vitest';
// @ts-expect-error plain JavaScript, run by Cloudflare
import worker from '../worker/film.js';

const env = { ASSETS: { fetch: async (r: Request) => (r.url.endsWith('intro.mp4') ? new Response('0123456789', { headers: { 'content-type': 'video/mp4', etag: '"a"' } }) : new Response('no', { status: 404 })) } };
const ask = (headers: Record<string, string> = {}, file = 'intro.mp4'): Promise<Response> => worker.fetch(new Request(`https://game.test/film/${file}`, { headers }), env);

test.each([['bytes=0-1', '01', '0-1'], ['bytes=4-', '456789', '4-9'], ['bytes=-3', '789', '7-9'], ['bytes=8-99', '89', '8-9']])('the film can be asked for in pieces: %s', async (range, text, says) => {
  const r = await ask({ range });
  expect([r.status, r.headers.get('content-range'), r.headers.get('content-length'), r.headers.get('content-type')]).toEqual([206, `bytes ${says}/10`, String(text.length), 'video/mp4']);
  expect(await r.text()).toBe(text);
});
test('the whole film, a changed film, a piece past the end and a missing file', async () => {
  const all = await ask(); expect([all.status, all.headers.get('accept-ranges'), await all.text()]).toEqual([200, 'bytes', '0123456789']);
  expect((await ask({ range: 'bytes=0-1', 'if-range': '"old"' })).status).toBe(200);
  expect((await ask({ range: 'bytes=10-' })).status).toBe(416);
  expect((await ask({ range: 'bytes=0-1' }, 'gone.mp4')).status).toBe(404);
});
