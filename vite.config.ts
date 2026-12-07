import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import type { Restaurant } from './src/types';
import { restaurantPageHtml, slugMap, staticListHtml } from './src/seo';

const BASE = '/incili-gastronomi-rehberi-harita/';

const loadData = (): Restaurant[] => JSON.parse(readFileSync(new URL('./public/data/restaurants.json', import.meta.url), 'utf8'));

/** Writes the HTML that bots read without JavaScript (SEO rules REN-01, REN-02, REN-06):
    the restaurant list in index.html, and one page for each restaurant at restoran/<slug>/. */
function staticHtml(): Plugin {
  return {
    name: 'static-html',
    transformIndexHtml(html) {
      const data = loadData();
      return html
        .replace('<!--seo:count-->', `${data.length} restoran`)
        .replace('<!--seo:list-->', staticListHtml(data, BASE));
    },
    generateBundle() {
      const data = loadData();
      const slugs = slugMap(data);
      for (const r of data) {
        const slug = slugs.get(r.id)!;
        this.emitFile({ type: 'asset', fileName: `restoran/${slug}/index.html`, source: restaurantPageHtml(r, slug, BASE) });
      }
    },
  };
}

export default defineConfig({
  base: BASE,
  plugins: [staticHtml()],
  test: {
    environment: 'jsdom',
  },
} as any);
