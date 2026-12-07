/* The HTML that bots read without JavaScript: the restaurant list in index.html and one page for each restaurant.
   The build (vite.config.ts) and the app use the same functions, so the links are the same in both. */
import type { Restaurant } from './types';
import { CATEGORIES, categoryInfo } from './categories';
import { describe, placeName, priceText } from './describe';
import { escapeHtml } from './escape';
import { cardHtml } from './list';

/** The full address of the site. Canonical and og:url need a full URL. */
export const SITE_URL = 'https://ahmetkorkmaz3.github.io/incili-gastronomi-rehberi-harita/';

/** The site name at the end of a restaurant page title. */
export const SITE_NAME = 'İncili Gastronomi Haritası';

const TR: Record<string, string> = { ı: 'i', İ: 'i', ş: 's', Ş: 's', ğ: 'g', Ğ: 'g', ö: 'o', Ö: 'o', ü: 'u', Ü: 'u', ç: 'c', Ç: 'c' };

/** A URL part: lower case ASCII letters, digits and "-". Turkish letters become ASCII letters. */
export function slugify(s: string): string {
  return s
    .replace(/[ıİşŞğĞöÖüÜçÇ]/g, (c) => TR[c])
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, '-ve-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** "name-city", or only "name" when the name has the city in it already ("Araf İstanbul").
    The same function runs in the app and in the build, so the slugs are the same in both. */
function baseSlug(r: Restaurant): string {
  const name = slugify(r.name);
  const city = slugify(r.city);
  const slug = `-${name}-`.includes(`-${city}-`) ? name : [name, city].filter(Boolean).join('-');
  return slug || r.id;
}

/** The slug of each restaurant. When two restaurants get the same slug, both get their id at the end. */
export function slugMap(data: Restaurant[]): Map<string, string> {
  const base = data.map((r) => [r.id, baseSlug(r)] as const);
  const seen = new Map<string, number>();
  base.forEach(([, s]) => seen.set(s, (seen.get(s) ?? 0) + 1));
  return new Map(base.map(([id, s]) => [id, seen.get(s)! > 1 ? `${s}-${id}` : s]));
}

/** The path of a restaurant page, under the base path of the site. */
export const restaurantPath = (base: string, slug: string): string => `${base}restoran/${slug}/`;

/** The order of the list without JavaScript: highest rating first, then by region and name. */
export function staticOrder(data: Restaurant[]): Restaurant[] {
  const rank = (r: Restaurant) => CATEGORIES.findIndex((c) => c.key === r.category);
  return [...data].sort(
    (a, b) => rank(a) - rank(b) || a.city.localeCompare(b.city, 'tr') || a.name.localeCompare(b.name, 'tr'),
  );
}

/** The cards of the list as plain links. The app draws the list again when it starts. */
export function staticListHtml(data: Restaurant[], base: string): string {
  const slugs = slugMap(data);
  return staticOrder(data)
    .map(
      (r) =>
        `<div class="card card--${r.category}"><a class="card__hit" href="${restaurantPath(base, slugs.get(r.id)!)}" title="${escapeHtml(`${r.name}, ${r.city}`)}">${cardHtml(r, false).replace(/\s*\n\s*/g, '')}</a></div>`,
    )
    .join('');
}

/** The longest title that fits in 60 characters. */
export function restaurantTitle(r: Restaurant): string {
  const cat = categoryInfo(r.category);
  const options = [
    `${r.name}, ${r.city} · ${cat.label} | ${SITE_NAME}`,
    `${r.name}, ${r.city} | ${SITE_NAME}`,
    `${r.name}, ${r.city} · ${cat.label}`,
    `${r.name}, ${r.city}`,
  ];
  return options.find((t) => t.length <= 60) ?? r.name;
}

/** The meta description: the short text about the restaurant, cut at a full sentence, 160 characters at most. */
export function restaurantDescription(r: Restaurant): string {
  let out = `${r.name}, ${placeName(r)}.`;
  for (const s of describe(r).split(/(?<=\.)\s+/)) {
    if (`${out} ${s}`.length > 160) break;
    out = `${out} ${s}`;
  }
  return out;
}

/** A Google Maps link for the restaurant. With a place id it opens that exact place. */
export function mapsUrl(r: Restaurant): string {
  const q = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.name}, ${r.address}, ${r.city}`)}`;
  return r.placeId ? `${q}&query_place_id=${encodeURIComponent(r.placeId)}` : q;
}

/** A tel: link. Only the digits and a leading plus stay. */
export const telUrl = (phone: string): string => `tel:${phone.replace(/[^\d+]/g, '')}`;

const PAGE_CSS = `
*{box-sizing:border-box}
body{margin:0;background:#6a2c44;color:#1d1d1b;font:16px/1.55 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}
.page{max-width:640px;margin:0 auto;padding:24px 16px 40px}
.top{color:#fff;font-size:14px;margin:0 0 16px}
.top a{color:#fff}
.card{background:#fff;border-radius:18px;padding:24px}
.tag{display:inline-block;padding:2px 10px;border-radius:99px;background:var(--c);color:#fff;font-size:13px;font-weight:600}
h1{margin:12px 0 4px;font:600 30px/1.2 'Iowan Old Style',Georgia,serif}
.place{margin:0 0 16px;color:#6b6b66}
dl{margin:16px 0;display:grid;grid-template-columns:max-content 1fr;gap:6px 16px}
dt{color:#6b6b66}dd{margin:0}
.actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:20px}
.button{display:inline-block;padding:10px 16px;border-radius:99px;background:#8a3459;color:#fff;text-decoration:none;font-weight:600}
.button--soft{background:#f3f3f1;color:#1d1d1b}
.source{margin-top:20px;font-size:13px;color:#6b6b66}
.site-footer{margin-top:24px;color:#f1e4ea;font-size:13px}
.site-footer a{color:#fff}
.site-footer__title{margin:16px 0 4px;font-weight:600;color:#fff}
.site-footer ul{margin:0;padding-left:18px}
.site-footer__note{margin-top:16px}
`.trim().replace(/\n/g, '');

/** One static page for one restaurant. It has its own title, description, canonical and H1.
    The footer is the same on every page, so the build makes it once (footerHtml). */
export function restaurantPageHtml(r: Restaurant, slug: string, base: string, footer = ''): string {
  const cat = categoryInfo(r.category);
  const url = `${SITE_URL}restoran/${slug}/`;
  const title = restaurantTitle(r);
  const desc = restaurantDescription(r);
  const e = escapeHtml;
  const rows = [
    r.address ? `<dt>Adres</dt><dd>${e(r.address)}</dd>` : '',
    r.phone ? `<dt>Rezervasyon</dt><dd><a href="${e(telUrl(r.phone))}" title="${e(r.name)} telefon">${e(r.phone)}</a></dd>` : '',
    r.hours.length ? `<dt>Saatler</dt><dd>${r.hours.map(e).join('<br>')}</dd>` : '',
    r.price ? `<dt>Fiyat</dt><dd>${e(r.price)} ${e(priceText(r.price))}</dd>` : '',
  ].join('');
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="UTF-8">
<title>${e(title)}</title>
<meta name="description" content="${e(desc)}">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5.0, user-scalable=yes">
<meta name="theme-color" content="#6A2C44">
<link rel="icon" href="${base}favicon.svg" type="image/svg+xml">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:locale" content="tr_TR">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${e(title)}">
<meta property="og:description" content="${e(desc)}">
<meta property="og:image" content="${SITE_URL}og-image.png">
<meta name="twitter:card" content="summary_large_image">
<style>${PAGE_CSS}</style>
</head>
<body>
<div class="page">
<p class="top"><a href="${base}" title="İncili Gastronomi Rehberi 2027 haritası">← Tüm restoranlar haritada</a></p>
<main class="card">
<span class="tag" style="--c:${cat.color}">${cat.label}</span>${r.isNew ? ' <span class="tag" style="--c:#1f7a4d">Yeni açıldı</span>' : ''}
<h1>${e(r.name)}</h1>
<p class="place">${e(placeName(r))}${r.cuisine ? ` · ${e(r.cuisine)}` : ''}</p>
<p>${e(describe(r))}</p>
<dl>${rows}</dl>
<div class="actions">
<a class="button" href="${base}?restoran=${encodeURIComponent(r.id)}" title="${e(r.name)} haritada">Haritada gör</a>
<a class="button button--soft" href="${e(mapsUrl(r))}" title="${e(r.name)} Google Haritalar'da" target="_blank" rel="nofollow noopener">Google Haritalar'da aç</a>
</div>
<p class="source">Kaynak: İncili Gastronomi Rehberi 2027, sayfa ${r.page}. ${e(cat.label)}: ${e(cat.meaning)}</p>
</main>
${footer}
</div>
${restaurantJsonLd(r, slug)}
</body>
</html>
`;
}

/* ---- P2: sitemap, footer, structured data and robots (SEO rules IDX-09, LINK-05, SD-05, SD-07, SD-10, PAG-12) ---- */

/** The GitHub repository of the project. */
export const REPO_URL = 'https://github.com/ahmetkorkmaz3/incili-gastronomi-rehberi-harita';

/** The XML sitemap: the home page and every restaurant page. Only clean URLs, no query. */
export function sitemapXml(data: Restaurant[]): string {
  const slugs = slugMap(data);
  const urls = [SITE_URL, ...staticOrder(data).map((r) => `${SITE_URL}restoran/${slugs.get(r.id)}/`)];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${escapeHtml(u)}</loc></url>`).join('\n')}
</urlset>
`;
}

/** The footer of every page. The group names are not headings (HDG-09). The links go to real pages, never to a filter URL. */
export function footerHtml(data: Restaurant[], base: string): string {
  const slugs = slugMap(data);
  const top = staticOrder(data).filter((r) => r.category === 'p5');
  const e = escapeHtml;
  return `<footer class="site-footer" id="site-footer">
<div class="site-footer__group"><p class="site-footer__title">5 İnci restoranlar</p><ul>${top
    .map((r) => `<li><a href="${restaurantPath(base, slugs.get(r.id)!)}" title="${e(`${r.name}, ${r.city}`)}">${e(r.name)}</a> <span>${e(r.city)}</span></li>`)
    .join('')}</ul></div>
<div class="site-footer__group"><p class="site-footer__title">Proje</p><ul><li><a href="${base}" title="İncili Gastronomi Rehberi 2027 haritası">Harita</a></li><li><a href="${REPO_URL}" title="Projenin kaynak kodu GitHub'da" target="_blank" rel="noopener">Kaynak kod</a></li></ul></div>
<p class="site-footer__note">Bağımsız proje · Resmî site değildir. Veri: İncili Gastronomi Rehberi 2027.</p>
</footer>`;
}

const ORG_ID = `${SITE_URL}#organization`;
const WEBSITE_ID = `${SITE_URL}#website`;

/** The project, not the publisher of the guide: the site is not the official site of the guide. */
const organization = {
  '@type': 'Organization',
  '@id': ORG_ID,
  name: SITE_NAME,
  url: SITE_URL,
  logo: { '@type': 'ImageObject', url: `${SITE_URL}apple-touch-icon.png` },
  description: 'Bağımsız bir proje. İncili Gastronomi Rehberi 2027 restoranlarını bir haritada gösterir. Resmî site değildir.',
};

const website = { '@type': 'WebSite', '@id': WEBSITE_ID, name: SITE_NAME, url: SITE_URL, inLanguage: 'tr-TR', publisher: { '@id': ORG_ID } };

/** One JSON-LD block with one @graph. "<" is escaped, so no text can close the script tag. */
const jsonLdBlock = (graph: object[]): string =>
  `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`;

/** The structured data of the home page: Organization, WebSite and the WebPage. */
export function homeJsonLd(title: string, description: string): string {
  return jsonLdBlock([
    organization,
    website,
    { '@type': 'WebPage', '@id': `${SITE_URL}#webpage`, url: SITE_URL, name: title, description, inLanguage: 'tr-TR', isPartOf: { '@id': WEBSITE_ID }, about: { '@id': ORG_ID } },
  ]);
}

/** The structured data of a restaurant page. Only the data that the page shows: no rating, no review. */
export function restaurantJsonLd(r: Restaurant, slug: string): string {
  const url = `${SITE_URL}restoran/${slug}/`;
  const place: Record<string, unknown> = {
    '@type': 'Restaurant',
    '@id': `${url}#restaurant`,
    name: r.name,
    url,
    address: { '@type': 'PostalAddress', streetAddress: r.address || undefined, addressLocality: r.district || r.city, addressRegion: r.city, addressCountry: 'TR' },
    geo: { '@type': 'GeoCoordinates', latitude: r.lat, longitude: r.lng },
    telephone: r.phone || undefined,
    servesCuisine: r.cuisine || undefined,
    priceRange: r.price || undefined,
  };
  return jsonLdBlock([
    organization,
    website,
    { '@type': 'WebPage', '@id': `${url}#webpage`, url, name: restaurantTitle(r), description: restaurantDescription(r), inLanguage: 'tr-TR', isPartOf: { '@id': WEBSITE_ID }, about: { '@id': `${url}#restaurant` } },
    place,
  ]);
}

/** A filter or a shared map in the link: the page gets "noindex, follow". The plain page has no robots tag (PAG-12). */
export function setRobots(doc: Document, noindex: boolean): void {
  let tag = doc.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
  if (!noindex) {
    tag?.remove();
    return;
  }
  if (!tag) {
    tag = doc.createElement('meta');
    tag.name = 'robots';
    doc.head.append(tag);
  }
  tag.content = 'noindex, follow';
}
