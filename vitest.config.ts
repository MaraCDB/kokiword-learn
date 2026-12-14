import { defineConfig } from 'vitest/config';
import { readBuildVersion } from './tools/build/build-version.ts';

export default defineConfig({
  define: { __KW_VERSION__: JSON.stringify(readBuildVersion()) },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'tools/**/*.test.ts', 'recorder/**/*.test.ts'],
    execArgv: ['--experimental-require-module', '--disable-warning=ExperimentalWarning'],
  },
});
