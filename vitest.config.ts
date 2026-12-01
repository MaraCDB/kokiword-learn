import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'tools/**/*.test.ts'],
    execArgv: ['--experimental-require-module', '--disable-warning=ExperimentalWarning'],
  },
});
