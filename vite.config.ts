import { defineConfig } from 'vitest/config';

// Relative base keeps the build working both locally and under a sub-path
// such as GitHub Pages (/kitsune-express/).
export default defineConfig({
  base: './',
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
