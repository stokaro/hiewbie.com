import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://hiewbie.com',
  output: 'static',
  trailingSlash: 'always',
  build: {
    format: 'directory',
    inlineStylesheets: 'never',
  },
  compressHTML: false,
  devToolbar: { enabled: false },
});
