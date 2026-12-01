import { defineConfig } from 'vite';

export default defineConfig({
  base: process.env.PUBLISH_BASE_PATH ?? '/',
});
