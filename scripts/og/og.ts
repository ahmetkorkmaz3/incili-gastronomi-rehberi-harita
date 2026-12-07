/* Draws the link preview image (og:image) for the site: 1200 × 630 px.
   It uses the same look as the share image: a dark background and a light grey map.
   1. Start the dev server: npm run dev
   2. Run: npm run og
   The command opens this page in headless Chrome and saves public/og-image.png. */
import type { Restaurant } from '../../src/types';
import { CATEGORIES } from '../../src/categories';
import { countByCategory } from '../../src/filters';
import { MAP_RATIO, PIN, SANS, SERIF, brandLine, drawGreyMap, nightBackground, outline, project, shareStats, text } from '../../src/share';

const W = 1200;
const H = 630;

async function start(): Promise<void> {
  const base = import.meta.env.BASE_URL;
  const [data, geo]: [Restaurant[], GeoJSON.FeatureCollection] = await Promise.all([
    fetch(`${base}data/restaurants.json`).then((r) => r.json()),
    fetch(`${base}data/turkey.json`).then((r) => r.json()),
  ]);
  await Promise.all(
    [`600 58px ${SERIF}`, `500 20px ${SANS}`, `700 20px ${SANS}`].map((f) => document.fonts.load(f)),
  );

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // The map on the right: a light grey Turkey and every restaurant as a dot in its category colour.
  const mapW = 680;
  const mapX = W - 40 - mapW;
  const mapY = (H - mapW / MAP_RATIO) / 2 + 10;
  nightBackground(ctx, W, H, mapX + mapW / 2, mapY + mapW / MAP_RATIO / 2, mapW * 0.6);
  const none = new Set<string>();
  drawGreyMap(ctx, mapX, mapY, mapW, { data: [], visited: none, rings: outline(geo, 4000), stats: shareStats(data, none), url: '' });
  const r = mapW / 170;
  // The fewest pearls first, so five pearls stay on top.
  for (const c of [...CATEGORIES].reverse()) {
    for (const x of data.filter((d) => d.category === c.key)) {
      const [px, py] = project(x.lng, x.lat, mapX, mapY, mapW);
      ctx.beginPath();
      ctx.arc(px, py, c.key === 'p1' || c.key === 'p2' ? r * 0.85 : r * 1.2, 0, Math.PI * 2);
      ctx.fillStyle = PIN[c.key];
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    }
  }

  // The text on the left.
  const pad = 64;
  brandLine(ctx, null, pad, 92, 40, 'left');
  text(ctx, 'Türkiye 2027', pad, 196, `600 58px ${SERIF}`, '#fff');
  text(ctx, 'haritası', pad, 258, `600 58px ${SERIF}`, '#fff');
  text(ctx, `${data.length} restoran tek bir haritada`, pad, 306, `500 22px ${SANS}`, 'rgba(255,255,255,0.9)');

  const counts = countByCategory(data);
  CATEGORIES.forEach((c, i) => {
    const y = 360 + i * 36;
    // The same dot as on the map: the category colour with a white ring.
    ctx.beginPath();
    ctx.arc(pad + 7, y - 6, 7, 0, Math.PI * 2);
    ctx.fillStyle = PIN[c.key];
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    text(ctx, c.label, pad + 26, y, `500 20px ${SANS}`, '#fff');
    text(ctx, String(counts[c.key]), pad + 360, y, `700 20px ${SANS}`, '#fff', 'right');
  });

  text(ctx, 'Gittiğin restoranları işaretle, haritanı paylaş.', pad, H - 56, `500 19px ${SANS}`, 'rgba(255,255,255,0.65)');

  // Headless Chrome takes a screenshot of the page: the canvas fills it.
  document.body.append(canvas);
  document.body.dataset.ready = 'true';
}

start();
