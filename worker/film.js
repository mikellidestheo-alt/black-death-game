// Runs on Cloudflare for the film only (`run_worker_first` in wrangler.jsonc). Safari asks for video in pieces and will
// not play it otherwise, but Cloudflare's plain file hosting always sends the whole file. This cuts out the piece asked for.
export default {
  async fetch(request, env) {
    const whole = await env.ASSETS.fetch(new Request(request.url, { method: request.method }));
    if (whole.status !== 200) return whole;
    const headers = new Headers(whole.headers); headers.set('Accept-Ranges', 'bytes');
    const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? ''), was = request.headers.get('if-range');
    if (request.method !== 'GET' || !m || (!m[1] && !m[2]) || (was && was !== headers.get('etag'))) return new Response(whole.body, { status: 200, headers });
    const film = await whole.arrayBuffer(), size = film.byteLength;
    // "bytes=-500" means the last 500 bytes; "bytes=500-" means from 500 to the end.
    const from = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])), to = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (from > to) { headers.set('Content-Range', `bytes */${size}`); headers.delete('content-length'); return new Response(null, { status: 416, headers }); }
    headers.set('Content-Range', `bytes ${from}-${to}/${size}`); headers.set('Content-Length', String(to - from + 1));
    return new Response(new Uint8Array(film, from, to - from + 1), { status: 206, headers });
  },
};
