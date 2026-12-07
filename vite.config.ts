import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import type { Restaurant } from './src/types';
import { footerHtml, homeJsonLd, restaurantPageHtml, sitemapXml, slugMap, staticListHtml } from './src/seo';

const BASE = '/incili-gastronomi-rehberi-harita/';

const loadData = (): Restaurant[] => JSON.parse(readFileSync(new URL('./public/data/restaurants.json', import.meta.url), 'utf8'));

/** Writes the HTML that bots read without JavaScript (SEO rules REN-01, REN-02, REN-06):
    the restaurant list in index.html, and one page for each restaurant at restoran/<slug>/.
    It also writes the footer (LINK-05), the JSON-LD (SD-05, SD-07, SD-10) and sitemap.xml (IDX-09). */
function staticHtml(): Plugin {
  return {
    name: 'static-html',
    transformIndexHtml(html) {
      const data = loadData();
      // The JSON-LD repeats the title and the description of the page (SD-14, SD-15).
      const title = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '';
      const description = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? '';
      return html
        .replace('<!--seo:count-->', `${data.length} restoran`)
        .replace('<!--seo:list-->', staticListHtml(data, BASE))
        .replace('<!--seo:footer-->', footerHtml(data, BASE))
        .replace('<!--seo:jsonld-->', homeJsonLd(title, description));
    },
    generateBundle() {
      const data = loadData();
      const slugs = slugMap(data);
      const footer = footerHtml(data, BASE);
      for (const r of data) {
        const slug = slugs.get(r.id)!;
        this.emitFile({ type: 'asset', fileName: `restoran/${slug}/index.html`, source: restaurantPageHtml(r, slug, BASE, footer) });
      }
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml(data) });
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
