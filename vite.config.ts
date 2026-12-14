import { defineConfig } from 'vite';
import { readBuildVersion } from './tools/build/build-version.ts';

export default defineConfig({
  base: process.env.PUBLISH_BASE_PATH ?? '/',
  define: { __KW_VERSION__: JSON.stringify(readBuildVersion()) },
});
