import { defineConfig } from 'astro/config';

// Everything is inlined or linked with relative paths, so dist/index.html also
// opens straight from a folder, without a server.
export default defineConfig({
  build: { inlineStylesheets: 'always' },
  vite: { build: { assetsInlineLimit: 200000 } },
  devToolbar: { enabled: false },
});
