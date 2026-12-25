import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // works from any folder: a domain, a sub-folder, or a preview link
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
});
