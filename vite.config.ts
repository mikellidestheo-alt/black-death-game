import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    rollupOptions: { input: { main: 'index.html', models: 'models.html' } },
  },
  test: { include: ['tests/**/*.test.ts'] },
});
