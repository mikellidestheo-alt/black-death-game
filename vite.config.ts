import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Writes the list of built files into sw.js, so the game can be played again with no internet. */
function offline(): Plugin {
  return {
    name: 'offline', apply: 'build', closeBundle() {
      const out = 'dist', files: string[] = [], hash = createHash('sha1');
      const walk = (d: string): void => { for (const n of readdirSync(d).sort()) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else files.push(relative(out, p).replaceAll('\\', '/')); } };
      walk(out);
      const keep = files.filter((f) => !/^(sw\.js|models\.html|robots\.txt|share\.jpg|index\.html)$/.test(f) && !f.endsWith('.map'));
      for (const f of files) if (f !== 'sw.js') hash.update(f).update(readFileSync(join(out, f)));
      const sw = join(out, 'sw.js');
      writeFileSync(sw, readFileSync(sw, 'utf8').replace("VERSION = 'dev'", `VERSION = '${hash.digest('hex').slice(0, 10)}'`).replace('FILES = []', `FILES = ${JSON.stringify(['./', ...keep])}`));
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [offline()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    rollupOptions: { input: { main: 'index.html', models: 'models.html' } },
  },
  test: { include: ['tests/**/*.test.ts'] },
});
