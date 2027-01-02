import { copyFile } from 'node:fs/promises';
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { SITE, withoutBase } from './config/site.mjs';

// /sitemap.xml is where crawlers and site owners look first, so serve the same index there.
const sitemapAlias = {
  name: 'bridge:sitemap-alias',
  hooks: {
    'astro:build:done': ({ dir }) => copyFile(new URL('sitemap-index.xml', dir), new URL('sitemap.xml', dir)),
  },
};

export default defineConfig({
  site: SITE.origin,
  base: SITE.base,
  output: 'static',
  trailingSlash: 'always',
  integrations: [
    mdx(),
    sitemap({
      filter: (page) => !['/404/', '/404.html'].includes(withoutBase(new URL(page).pathname)),
    }),
    sitemapAlias,
  ],
  markdown: { shikiConfig: { theme: 'github-light', wrap: true } },
  build: { format: 'directory' },
  devToolbar: { enabled: false },
});
