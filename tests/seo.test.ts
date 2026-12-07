import { describe, it, expect, vi } from 'vitest';
import {
  footerHtml,
  homeJsonLd,
  restaurantDescription,
  restaurantJsonLd,
  setRobots,
  sitemapXml,
  restaurantPageHtml,
  restaurantPath,
  restaurantTitle,
  slugMap,
  slugify,
  staticListHtml,
} from '../src/seo';
import { renderList } from '../src/list';
import { restaurant } from './fixtures';

const BASE = '/incili-gastronomi-rehberi-harita/';

describe('slugify', () => {
  it('turns Turkish letters into ASCII letters (URL-03)', () => {
    expect(slugify('İçli Köfte Şişçi Ğ Ü Ö ı')).toBe('icli-kofte-sisci-g-u-o-i');
  });

  it('keeps only lower case letters, digits and "-"', () => {
    expect(slugify("  Kitchen & Bar No:7, Kaş'ta  ")).toBe('kitchen-ve-bar-no-7-kas-ta');
  });
});

describe('slugMap', () => {
  it('gives "name-city" and adds the id only when two restaurants get the same slug', () => {
    const slugs = slugMap([
      restaurant({ id: '1', name: 'Lokanta', city: 'İzmir' }),
      restaurant({ id: '2', name: 'Lokanta', city: 'İzmir' }),
      restaurant({ id: '3', name: 'Ada', city: 'Fethiye' }),
    ]);
    expect(slugs.get('1')).toBe('lokanta-izmir-1');
    expect(slugs.get('2')).toBe('lokanta-izmir-2');
    expect(slugs.get('3')).toBe('ada-fethiye');
  });

  it('does not write the city twice when the name has it', () => {
    const slugs = slugMap([restaurant({ id: '1', name: 'Araf İstanbul', city: 'İstanbul' })]);
    expect(slugs.get('1')).toBe('araf-istanbul');
  });
});

describe('staticListHtml', () => {
  it('writes one link for each restaurant, highest rating first', () => {
    const html = staticListHtml(
      [restaurant({ id: '1', name: 'B', category: 'p1' }), restaurant({ id: '2', name: 'A', category: 'p5' })],
      BASE,
    );
    const el = document.createElement('div');
    el.innerHTML = html;
    const links = [...el.querySelectorAll('a.card__hit')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual([`${BASE}restoran/a-fethiye/`, `${BASE}restoran/b-fethiye/`]);
    expect(links[0].textContent).toContain('A');
  });
});

describe('restaurant page', () => {
  const r = restaurant();
  const html = restaurantPageHtml(r, 'ada-restaurant-fethiye', BASE);
  const doc = new DOMParser().parseFromString(html, 'text/html');

  it('has its own title, description, canonical and one H1', () => {
    expect(doc.title).toBe(restaurantTitle(r));
    expect(doc.querySelector('meta[name="description"]')!.getAttribute('content')).toBe(restaurantDescription(r));
    expect(doc.querySelector('link[rel="canonical"]')!.getAttribute('href')).toBe(
      'https://ahmetkorkmaz3.github.io/incili-gastronomi-rehberi-harita/restoran/ada-restaurant-fethiye/',
    );
    expect(doc.querySelectorAll('h1')).toHaveLength(1);
    expect(doc.querySelector('h1')!.textContent).toBe('Ada Restaurant');
  });

  it('links back to the map and to the restaurant on the map', () => {
    const hrefs = [...doc.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toContain(BASE);
    expect(hrefs).toContain(`${BASE}?restoran=1`);
  });

  it('keeps the title at 60 characters and the description at 160 characters at most', () => {
    const long = restaurant({ name: 'Çok Uzun Adı Olan Bir Restoran ve Meyhane ve Bahçe', city: 'Kırklareli' });
    expect(restaurantTitle(long).length).toBeLessThanOrEqual(60);
    expect(restaurantDescription(long).length).toBeLessThanOrEqual(160);
    // With the pearl label the title has 61 characters, so the label goes.
    expect(restaurantTitle(r)).toBe('Ada Restaurant, Fethiye | İncili Gastronomi Haritası');
    expect(restaurantTitle(restaurant({ name: 'Ada' }))).toBe('Ada, Fethiye · 4 İnci | İncili Gastronomi Haritası');
  });
});

describe('renderList with pages', () => {
  const ev = () => ({ onSelect: vi.fn(), onOpen: vi.fn(), onHover: vi.fn(), onToggleVisited: vi.fn() });

  it('makes each card a link to the restaurant page', () => {
    const el = document.createElement('div');
    renderList(el, [restaurant()], ev(), { href: (x) => restaurantPath(BASE, x.id) });
    const a = el.querySelector('a.card__hit')!;
    expect(a.getAttribute('href')).toBe(`${BASE}restoran/1/`);
    expect(a.getAttribute('title')).toBe('Ada Restaurant, Fethiye');
  });

  it('keeps a plain click in the app, and lets a Cmd click open a new tab', () => {
    const el = document.createElement('div');
    const events = ev();
    renderList(el, [restaurant()], events, { href: () => '/x/' });
    const a = el.querySelector('a.card__hit')!;
    const plain = new MouseEvent('click', { bubbles: true, cancelable: true });
    a.dispatchEvent(plain);
    expect(plain.defaultPrevented).toBe(true);
    expect(events.onSelect).toHaveBeenCalledTimes(1);
    const cmd = new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true });
    a.dispatchEvent(cmd);
    expect(cmd.defaultPrevented).toBe(false);
    expect(events.onSelect).toHaveBeenCalledTimes(1);
  });
});

const graphOf = (html: string) => {
  const el = document.createElement('div');
  el.innerHTML = html;
  const blocks = el.querySelectorAll('script[type="application/ld+json"]');
  expect(blocks).toHaveLength(1);
  const json = JSON.parse(blocks[0].textContent!);
  expect(json['@context']).toBe('https://schema.org');
  return json['@graph'] as Record<string, any>[];
};

describe('sitemapXml', () => {
  it('lists the home page and each restaurant page, with no query', () => {
    const xml = sitemapXml([restaurant({ id: '1', name: 'Ada' }), restaurant({ id: '2', name: 'Bal' })]);
    const locs = [...new DOMParser().parseFromString(xml, 'application/xml').querySelectorAll('loc')].map((l) => l.textContent);
    expect(locs).toEqual([
      'https://ahmetkorkmaz3.github.io/incili-gastronomi-rehberi-harita/',
      'https://ahmetkorkmaz3.github.io/incili-gastronomi-rehberi-harita/restoran/ada-fethiye/',
      'https://ahmetkorkmaz3.github.io/incili-gastronomi-rehberi-harita/restoran/bal-fethiye/',
    ]);
    expect(locs.some((l) => l!.includes('?'))).toBe(false);
  });
});

describe('footerHtml', () => {
  const el = document.createElement('div');
  el.innerHTML = footerHtml([restaurant({ id: '1', name: 'Top', category: 'p5' }), restaurant({ id: '2', name: 'Low', category: 'p1' })], BASE);

  it('links the five-pearl restaurants and the map in <ul><li><a> groups', () => {
    const hrefs = [...el.querySelectorAll('footer ul li a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toContain(`${BASE}restoran/top-fethiye/`);
    expect(hrefs).not.toContain(`${BASE}restoran/low-fethiye/`);
    expect(hrefs).toContain(BASE);
  });

  it('has no heading and no filter link', () => {
    expect(el.querySelectorAll('h1,h2,h3,h4,h5,h6')).toHaveLength(0);
    expect(el.innerHTML).not.toMatch(/kategori=|harita=/);
  });
});

describe('JSON-LD', () => {
  it('gives the home page one @graph with Organization, WebSite and WebPage', () => {
    const graph = graphOf(homeJsonLd('Başlık', 'Açıklama'));
    const site = 'https://ahmetkorkmaz3.github.io/incili-gastronomi-rehberi-harita/';
    expect(graph.map((n) => n['@id'])).toEqual([`${site}#organization`, `${site}#website`, `${site}#webpage`]);
    expect(graph[2]).toMatchObject({ name: 'Başlık', description: 'Açıklama', isPartOf: { '@id': `${site}#website` }, about: { '@id': `${site}#organization` } });
  });

  it('gives a restaurant page a Restaurant node with no rating', () => {
    const r = restaurant();
    const graph = graphOf(restaurantJsonLd(r, 'ada-restaurant-fethiye'));
    const place = graph.find((n) => n['@type'] === 'Restaurant')!;
    expect(place).toMatchObject({ name: 'Ada Restaurant', telephone: r.phone, servesCuisine: r.cuisine, priceRange: r.price });
    expect(JSON.stringify(graph)).not.toMatch(/aggregateRating|review/);
    expect(graph.find((n) => n['@type'] === 'WebPage')!.name).toBe(restaurantTitle(r));
  });

  it('escapes "<" so no name can close the script tag', () => {
    const html = restaurantJsonLd(restaurant({ name: '</script><b>x' }), 'x');
    expect(html.match(/<\/script>/g)).toHaveLength(1);
  });
});

describe('setRobots', () => {
  it('adds "noindex, follow" for a filter and takes it away for the plain page', () => {
    setRobots(document, true);
    expect(document.head.querySelector('meta[name="robots"]')!.getAttribute('content')).toBe('noindex, follow');
    setRobots(document, true);
    expect(document.head.querySelectorAll('meta[name="robots"]')).toHaveLength(1);
    setRobots(document, false);
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });
});
