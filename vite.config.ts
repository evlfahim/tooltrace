import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: '.',
  build: { outDir: 'dist' },
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
  },
});
