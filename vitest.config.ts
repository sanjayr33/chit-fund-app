import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Run server-side tests in a Node environment, one file at a time so the
    // single shared SQLite connection isn't contended across files.
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/globalSetup.ts'],
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 20000,
  },
});
