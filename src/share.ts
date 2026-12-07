import type { Category, Restaurant } from './types';
import { CATEGORIES, isTop } from './categories';
import { dialogShell, openDialog } from './modal';

export type ShareFormat = 'x' | 'instagram';

/** Image sizes in px. X shows a 16:9 image in full. Instagram stories are 9:16. */
export const FORMATS: Record<ShareFormat, { width: number; height: number; label: string; file: string }> = {
  x: { width: 1200, height: 675, label: 'X (Twitter)', file: 'incili-haritam-x.png' },
  instagram: { width: 1080, height: 1920, label: 'Instagram hikâyesi', file: 'incili-haritam-instagram.png' },
};

export interface ShareStats {
  visited: number;
  total: number;
  /** For each category: how many the user went to, and how many there are. */
  byCategory: Record<Category, { visited: number; total: number }>;
  /** How many five-pearl restaurants the user went to. */
  starred: number;
  /** The names of the visited restaurants, most pearls first. */
  names: string[];
}

export function shareStats(data: Restaurant[], visited: Set<string>): ShareStats {
  const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c.key, { visited: 0, total: 0 }])) as ShareStats['byCategory'];
  const went: Restaurant[] = [];
  for (const r of data) {
    byCategory[r.category].total++;
    if (visited.has(r.id)) {
      byCategory[r.category].visited++;
      went.push(r);
    }
  }
  const rank = (c: Category) => CATEGORIES.findIndex((x) => x.key === c);
  went.sort((a, b) => rank(a.category) - rank(b.category) || a.name.localeCompare(b.name, 'tr'));
  return {
    visited: went.length,
    total: data.length,
    byCategory,
    starred: went.filter((r) => isTop(r.category)).length,
    names: went.map((r) => r.name),
  };
}

/** A short line that asks the user to go on and to share. */
export function cheer(s: ShareStats): string {
  if (s.visited === 0) return 'Gittiğin restoranları işaretle, kendi incili haritanı oluştur.';
  const stars = s.starred > 0 ? ` Aralarında ${s.starred} tane 5 incili restoran var.` : '';
  if (s.visited < 5) return `Güzel bir başlangıç.${stars} Haritanı paylaş, arkadaşların da kendi haritasını doldursun.`;
  if (s.visited < 20) return `Haritan renkleniyor.${stars} Paylaş, kim daha çok restoran gezmiş görelim.`;
  return `Gerçek bir gastronomi gezginisin.${stars} Haritanı paylaş, takipçilerin de yola çıksın.`;
}

/** The text for the post. The image goes with it. */
export function shareText(s: ShareStats, url: string): string {
  return `İncili Gastronomi Rehberi 2027'deki ${s.total} restorandan ${s.visited} tanesine gittim. Sen kaç tanesine gittin? Kendi haritanı oluştur: ${url} #İnciliGastronomi`;
}

export const shareUrl = (): string => `${location.origin}${import.meta.env.BASE_URL}`;

/** Turkey outline points as [lng, lat]. A ring longer than maxPoints keeps only every n-th point. */
export function outline(geo: GeoJSON.FeatureCollection | null, maxPoints = 300): [number, number][][] {
  if (!geo) return [];
  const rings: [number, number][][] = [];
  for (const f of geo.features) {
    const g = f.geometry;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const poly of polys) {
      const ring = poly[0] as [number, number][];
      if (ring.length < 8) continue;
      const step = Math.max(1, Math.ceil(ring.length / maxPoints));
      rings.push(ring.filter((_, i) => i % step === 0));
    }
  }
  return rings;
}

const BOX = { west: 25.6, east: 44.9, south: 35.8, north: 42.15 };
/** At 39° north, one degree of longitude is about 0.78 of one degree of latitude. */
const LNG_SCALE = Math.cos((39 * Math.PI) / 180);
export const MAP_RATIO = ((BOX.east - BOX.west) * LNG_SCALE) / (BOX.north - BOX.south);

/** Turns [lng, lat] into a point in a box of the given width. The height comes from MAP_RATIO. */
export function project(lng: number, lat: number, x: number, y: number, width: number): [number, number] {
  const height = width / MAP_RATIO;
  return [x + ((lng - BOX.west) / (BOX.east - BOX.west)) * width, y + ((BOX.north - lat) / (BOX.north - BOX.south)) * height];
}

export const SERIF = "'Fraunces', Georgia, serif";
export const SANS = "'DM Sans', -apple-system, 'Segoe UI', sans-serif";

export interface DrawInput {
  data: Restaurant[];
  visited: Set<string>;
  rings: [number, number][][];
  stats: ShareStats;
  url: string;
  /** An icon for the top line. Without it the image draws a pearl. */
  logo?: CanvasImageSource | null;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left', spacing = 0): void {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${spacing}px`;
  ctx.fillText(s, x, y);
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
}

/** Pin colours for the light grey map in the share image. Each one stands out on grey. */
export const PIN: Record<Category, string> = {
  p5: '#4a1830',
  p4: '#7a2c4e',
  p3: '#a8507a',
  p2: '#c98aa6',
  p1: '#6e6669',
};
/** Colours for the dots and bars on the dark part of the image. */
const BAR: Record<Category, string> = {
  p5: '#f4e6ee',
  p4: '#e7a9c6',
  p3: '#d07aa3',
  p2: '#b8879d',
  p1: '#9c9497',
};
const INK = '#13070d';

/** The dark background of the share image: deep wine with a soft glow behind the map. */
export function nightBackground(ctx: CanvasRenderingContext2D, w: number, h: number, glowX: number, glowY: number, glowR: number): void {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#2c0f1d');
  g.addColorStop(1, INK);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const r = ctx.createRadialGradient(glowX, glowY, 0, glowX, glowY, glowR);
  r.addColorStop(0, 'rgba(150, 60, 100, 0.45)');
  r.addColorStop(1, 'rgba(150, 60, 100, 0)');
  ctx.fillStyle = r;
  ctx.fillRect(0, 0, w, h);
}

/** One visited restaurant: a soft glow, a white ring and a disc in the category colour. */
function pin(ctx: CanvasRenderingContext2D, px: number, py: number, size: number, color: string): void {
  const halo = ctx.createRadialGradient(px, py, size * 0.6, px, py, size * 2.6);
  halo.addColorStop(0, `${color}88`);
  halo.addColorStop(1, `${color}00`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(px, py, size * 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px, py, size, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = size * 0.6;
  ctx.shadowOffsetY = size * 0.15;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = size * 0.28;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
}

/** The map for the share image: a light grey country on the dark background, small dots for all restaurants
    and coloured pins for the visited ones. With a few pins, each pin gets its name. */
export function drawGreyMap(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, input: DrawInput): void {
  ctx.save();
  ctx.beginPath();
  for (const ring of input.rings) {
    ring.forEach(([lng, lat], i) => {
      const [px, py] = project(lng, lat, x, y, width);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
  }
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = width / 25;
  ctx.shadowOffsetY = width / 90;
  ctx.fillStyle = '#e6e4e1';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.lineWidth = width / 1000;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();

  // The restaurants the user did not go to: small dots in the rehber wine colour.
  const small = Math.max(1.5, width / 300);
  ctx.fillStyle = 'rgba(122, 44, 78, 0.6)';
  for (const r of input.data) {
    if (input.visited.has(r.id)) continue;
    const [px, py] = project(r.lng, r.lat, x, y, width);
    ctx.beginPath();
    ctx.arc(px, py, small, 0, Math.PI * 2);
    ctx.fill();
  }

  const went = input.data.filter((r) => input.visited.has(r.id));
  // Fewer pins can be bigger. Many pins stay smaller, so the map does not fill up.
  const size = (width / 90) * (went.length <= 3 ? 1.4 : went.length <= 12 ? 1.1 : 0.85);
  // The most pearls go on top.
  const rankOf = (c: Category) => CATEGORIES.findIndex((k) => k.key === c);
  went.sort((a, b) => rankOf(b.category) - rankOf(a.category));
  for (const r of went) {
    const [px, py] = project(r.lng, r.lat, x, y, width);
    pin(ctx, px, py, size, PIN[r.category]);
  }
  if (went.length > 0 && went.length <= 5) labels(ctx, went.reverse(), x, y, width, size);
}

/** Name tags next to the pins. A tag that hits an earlier tag is left out. */
function labels(ctx: CanvasRenderingContext2D, went: Restaurant[], x: number, y: number, width: number, size: number): void {
  const font = `600 ${Math.round(width / 46)}px ${SANS}`;
  ctx.font = font;
  const placed: { x: number; y: number; w: number; h: number }[] = [];
  const hit = (a: (typeof placed)[0]) => placed.some((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h);
  const h = Math.round(width / 28);
  for (const r of went) {
    const [px, py] = project(r.lng, r.lat, x, y, width);
    const w = ctx.measureText(r.name).width + h * 0.9;
    // Right of the pin first, then left, then above.
    const tries = [
      { x: px + size * 1.8, y: py - h / 2 },
      { x: px - size * 1.8 - w, y: py - h / 2 },
      { x: px - w / 2, y: py - size * 1.8 - h },
    ];
    // A tag must stay inside the image.
    const inside = (t: { x: number }) => t.x >= 16 && t.x + w <= ctx.canvas.width / SCALE - 16;
    const box = tries.find((t) => inside(t) && !hit({ ...t, w, h }));
    if (!box) continue;
    placed.push({ ...box, w, h });
    roundRect(ctx, box.x, box.y, w, h, h / 2);
    ctx.fillStyle = INK;
    ctx.fill();
    text(ctx, r.name, box.x + w / 2, box.y + h * 0.68, font, '#fff', 'center');
  }
}

/** A thin bar with a bright part for the share of visited restaurants. */
function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, part: number, color: string): void {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fill();
  if (part <= 0) return;
  roundRect(ctx, x, y, Math.max(h, w * Math.min(1, part)), h, h / 2);
  ctx.fillStyle = color;
  ctx.fill();
}

/** One line for each category: the name, "2 / 16" and a bar. */
function categoryBars(ctx: CanvasRenderingContext2D, s: ShareStats, x: number, y: number, width: number, row: number, size: number): void {
  CATEGORIES.forEach((c, i) => {
    const cy = y + i * row;
    const { visited, total } = s.byCategory[c.key];
    ctx.beginPath();
    ctx.arc(x + size * 0.35, cy - size * 0.35, size * 0.32, 0, Math.PI * 2);
    ctx.fillStyle = BAR[c.key];
    ctx.fill();
    text(ctx, c.label, x + size * 1.1, cy, `500 ${size}px ${SANS}`, visited ? '#fff' : 'rgba(255,255,255,0.6)');
    text(ctx, `${visited} / ${total}`, x + width, cy, `700 ${size}px ${SANS}`, visited ? '#fff' : 'rgba(255,255,255,0.6)', 'right');
    bar(ctx, x, cy + size * 0.45, width, Math.max(4, size * 0.28), total ? visited / total : 0, BAR[c.key]);
  });
}

const percent = (s: ShareStats): string => {
  const p = s.total ? (s.visited / s.total) * 100 : 0;
  return `%${p < 10 && p > 0 ? p.toFixed(1).replace('.', ',') : Math.round(p)}`;
};

const shortUrl = (url: string): string => url.replace(/^https?:\/\//, '').replace(/\/$/, '');

/** The big count of visited restaurants: a heavy sans font with tight letters, then "/ 286" in a small size. */
function bigCount(ctx: CanvasRenderingContext2D, s: ShareStats, x: number, y: number, size: number, align: 'left' | 'center'): void {
  const font = `700 ${size}px ${SANS}`;
  const rest = `/ ${s.total}`;
  const restFont = `500 ${Math.round(size * 0.26)}px ${SANS}`;
  ctx.font = font;
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${-size * 0.04}px`;
  const nw = ctx.measureText(String(s.visited)).width;
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
  ctx.font = restFont;
  const rw = ctx.measureText(rest).width;
  const gap = size * 0.08;
  const left = align === 'center' ? x - (nw + gap + rw) / 2 : x;
  text(ctx, String(s.visited), left, y, font, '#fff', 'left', -size * 0.04);
  text(ctx, rest, left + nw + gap, y, restFont, 'rgba(255,255,255,0.55)');
}

const BRAND = 'İNCİLİ GASTRONOMİ REHBERİ · 2027';

/** The top line: a pearl and "İNCİLİ GASTRONOMİ REHBERİ · 2027". y is the middle of the line. */
export function brandLine(ctx: CanvasRenderingContext2D, logo: CanvasImageSource | null | undefined, x: number, y: number, size: number, align: 'left' | 'center'): void {
  const font = `700 ${Math.round(size * 0.42)}px ${SANS}`;
  const spacing = size * 0.07;
  ctx.font = font;
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${spacing}px`;
  const tw = ctx.measureText(BRAND).width;
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
  const gap = size * 0.4;
  const left = align === 'center' ? x - (size + gap + tw) / 2 : x;
  if (logo) {
    ctx.save();
    roundRect(ctx, left, y - size / 2, size, size, size * 0.22);
    ctx.clip();
    ctx.drawImage(logo, left, y - size / 2, size, size);
    ctx.restore();
  } else {
    pearl(ctx, left + size / 2, y, size * 0.42);
  }
  text(ctx, BRAND, left + size + gap, y + size * 0.15, font, 'rgba(255,255,255,0.85)', 'left', spacing);
}

/** A pearl: a white sphere with a soft shine. */
export function pearl(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.55, '#ece6ea');
  g.addColorStop(1, '#b9adb4');
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
}

function drawX(ctx: CanvasRenderingContext2D, input: DrawInput): void {
  const { width: w, height: h } = FORMATS.x;
  const s = input.stats;
  const mapW = 700;
  const mapX = w - mapW - 36;
  const mapY = (h - mapW / MAP_RATIO) / 2 - 10;
  nightBackground(ctx, w, h, mapX + mapW / 2, mapY + mapW / MAP_RATIO / 2, mapW * 0.6);
  const pad = 64;
  brandLine(ctx, input.logo, pad, 84, 40, 'left');
  text(ctx, 'Benim incili haritam', pad, 150, `600 44px ${SERIF}`, '#fff');
  drawGreyMap(ctx, mapX, mapY, mapW, input);
  bigCount(ctx, s, pad, 330, 140, 'left');
  text(ctx, `restorana gittim · ${percent(s)}`, pad, 376, `500 22px ${SANS}`, 'rgba(255,255,255,0.9)');
  categoryBars(ctx, s, pad, 440, 380, 40, 17);
  text(ctx, shortUrl(input.url), pad, h - 48, `500 13px ${SANS}`, 'rgba(255,255,255,0.55)');
}

function drawInstagram(ctx: CanvasRenderingContext2D, input: DrawInput): void {
  const { width: w, height: h } = FORMATS.instagram;
  const s = input.stats;
  const cx = w / 2;
  const mapW = 1020;
  const mapX = (w - mapW) / 2;
  const mapY = 470;
  const mapH = mapW / MAP_RATIO;
  nightBackground(ctx, w, h, cx, mapY + mapH / 2, 700);
  // Instagram covers about 250 px at the top and the bottom of a story with its own controls.
  brandLine(ctx, input.logo, cx, 280, 64, 'center');
  text(ctx, 'Benim incili haritam', cx, 385, `600 74px ${SERIF}`, '#fff', 'center');
  drawGreyMap(ctx, mapX, mapY, mapW, input);
  const numY = mapY + mapH + 260;
  bigCount(ctx, s, cx, numY, 250, 'center');
  text(ctx, `restorana gittim · ${percent(s)}`, cx, numY + 70, `500 40px ${SANS}`, 'rgba(255,255,255,0.9)', 'center');
  categoryBars(ctx, s, 150, numY + 170, w - 300, 68, 32);
  text(ctx, shortUrl(input.url), cx, h - 280, `500 24px ${SANS}`, 'rgba(255,255,255,0.55)', 'center');
}

const SCALE = 2;

/** Draws the share image on a new canvas. Gives null when the browser has no canvas. */
export async function drawShareImage(format: ShareFormat, input: DrawInput): Promise<HTMLCanvasElement | null> {
  const { width, height } = FORMATS[format];
  const canvas = document.createElement('canvas');
  // The image is drawn at two times the size, so the coast and the text stay sharp on a phone screen.
  canvas.width = width * SCALE;
  canvas.height = height * SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(SCALE, SCALE);
  // The web fonts must be ready before the canvas uses them.
  await Promise.all(
    [`700 100px ${SERIF}`, `italic 600 40px ${SERIF}`, `500 30px ${SANS}`, `700 30px ${SANS}`].map((f) =>
      document.fonts?.load(f).catch(() => undefined),
    ),
  );
  if (format === 'x') drawX(ctx, input);
  else drawInstagram(ctx, input);
  return canvas;
}

const toBlob = (canvas: HTMLCanvasElement): Promise<Blob | null> => new Promise((res) => canvas.toBlob(res, 'image/png'));

function download(blob: Blob, name: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** True when the browser can put a PNG image on the clipboard. */
const canCopyImage = (): boolean =>
  typeof ClipboardItem !== 'undefined' && typeof navigator.clipboard?.write === 'function' && window.isSecureContext;

export interface ShareInput {
  data: Restaurant[];
  visited: Set<string>;
  geo: GeoJSON.FeatureCollection | null;
  /** The link to the user's own map: it opens the site with these restaurants marked. */
  link: string;
}

/** The share window: a preview of the image for X or Instagram, and the buttons to share or save it. */
export function openShareDialog(input: ShareInput): void {
  const stats = shareStats(input.data, input.visited);
  const url = shareUrl();
  const draw: DrawInput = { data: input.data, visited: input.visited, rings: outline(input.geo, 4000), stats, url };
  const el = dialogShell(
    'modal__card--share',
    'share-title',
    `<div class="modal__body share">
        <p class="share__eyebrow">Haritanı paylaş</p>
        <h2 class="modal__title" id="share-title">${stats.visited} restorana gittin</h2>
        <p class="share__cheer">${cheer(stats)}</p>
        <div class="share__tabs" role="group" aria-label="Görsel biçimi">
          <button type="button" class="share__tab" data-format="x" aria-pressed="true">X (Twitter)</button>
          <button type="button" class="share__tab" data-format="instagram" aria-pressed="false">Instagram hikâyesi</button>
        </div>
        <div class="share__preview" data-format="x"><p class="share__loading">Görsel hazırlanıyor…</p></div>
        <div class="share__actions"></div>
        <p class="share__hint"></p>
        <div class="share__link">
          <p class="share__link-title">Haritanın bağlantısı</p>
          <div class="share__link-row">
            <input class="share__link-input" type="text" readonly aria-label="Haritanın bağlantısı" />
            <button type="button" class="share__link-copy">Kopyala</button>
          </div>
          <p class="share__link-note">Bu bağlantı senin işaretlerini gösterir. Yedek olarak da sakla: başka bir cihazda aç ve “Haritama ekle” düğmesine bas.</p>
        </div>
      </div>`,
  );
  const preview = el.querySelector('.share__preview') as HTMLElement;
  const actions = el.querySelector('.share__actions') as HTMLElement;
  const hint = el.querySelector('.share__hint') as HTMLElement;
  // The post links to the user's own map. The image shows only the short site address.
  const text = shareText(stats, input.link);
  let format: ShareFormat = 'x';
  let blob: Blob | null = null;

  const button = (label: string, cls: string, onClick: () => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `share__button ${cls}`;
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  };

  const file = () => (blob ? new File([blob], FORMATS[format].file, { type: 'image/png' }) : null);
  const canShareFile = () => {
    const f = file();
    return !!f && typeof navigator.canShare === 'function' && navigator.canShare({ files: [f] });
  };
  const nativeShare = async () => {
    const f = file();
    if (!f) return;
    try {
      await navigator.share({ files: [f], text });
    } catch {
      // The user closed the share sheet. Nothing to do.
    }
  };
  const save = () => {
    if (!blob) return;
    download(blob, FORMATS[format].file);
  };
  const xIntent = () => `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;

  /** X cannot take an image from a link. On a phone the share sheet sends the image and the text to the X app.
      On a computer the image goes to the clipboard and X opens with the text: the user pastes the image. */
  const shareOnX = async () => {
    if (!blob) return;
    if (useSheetForX()) {
      nativeShare();
      return;
    }
    let copied = false;
    if (canCopyImage()) {
      copied = await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(
        () => true,
        () => false,
      );
    }
    if (!copied) save();
    const win = window.open(xIntent(), '_blank', 'noopener');
    const paste = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘V' : 'Ctrl+V';
    const how = copied
      ? `<strong>Görsel kopyalandı.</strong> X'te gönderinin içine tıklayın ve <kbd>${paste}</kbd> ile görseli yapıştırın.`
      : "<strong>Görsel indirildi.</strong> X'te gönderideki görsel simgesine basın ve indirilen görseli seçin.";
    // The browser can stop the new tab. Then the user opens X from a link.
    const link = win ? '' : ` <a href="${xIntent()}" target="_blank" rel="noopener">X'i aç</a>`;
    hint.innerHTML = how + link;
    hint.classList.add('is-done');
  };

  /** On a phone the share sheet holds the X app. On a computer it usually does not. */
  const useSheetForX = () => canShareFile() && matchMedia('(pointer: coarse)').matches;

  const drawActions = () => {
    const list: HTMLElement[] = [];
    hint.classList.remove('is-done');
    if (format === 'x') {
      list.push(button("X'te paylaş", 'is-primary', shareOnX));
      list.push(button('Görseli indir', '', save));
      hint.textContent = useSheetForX()
        ? 'Paylaşım menüsünden X uygulamasını seçin. Görsel ve metin gönderiye birlikte gelir.'
        : canCopyImage()
          ? "X'te paylaş düğmesi görseli kopyalar ve X'i açar. Görseli gönderiye yapıştırın."
          : "X'te paylaş düğmesi görseli indirir ve X'i açar. Görseli gönderiye ekleyin.";
    } else {
      if (canShareFile())
        list.push(
          button("Instagram'da paylaş", 'is-primary', () => {
            nativeShare();
          }),
        );
      list.push(button('Görseli indir', canShareFile() ? '' : 'is-primary', save));
      list.push(
        button('Metni kopyala', '', async () => {
          await navigator.clipboard?.writeText(text).catch(() => undefined);
          hint.textContent = 'Metin kopyalandı. Hikâyene ya da gönderine yapıştır.';
        }),
      );
      hint.textContent = canShareFile()
        ? "Paylaşım menüsünden Instagram'ı seçin, sonra Hikâye'ye dokunun."
        : 'Görseli indirin, sonra Instagram uygulamasında hikâyenize ekleyin.';
    }
    actions.replaceChildren(...list);
  };

  const render = async () => {
    const f = format;
    preview.dataset.format = f;
    preview.innerHTML = '<p class="share__loading">Görsel hazırlanıyor…</p>';
    actions.replaceChildren();
    const canvas = await drawShareImage(f, draw);
    if (f !== format) return;
    blob = canvas ? await toBlob(canvas) : null;
    if (!canvas || !blob) {
      preview.innerHTML = '<p class="share__loading">Bu tarayıcı görseli çizemiyor.</p>';
      return;
    }
    const img = document.createElement('img');
    img.src = URL.createObjectURL(blob);
    img.alt = `${FORMATS[f].label} için paylaşım görseli: ${stats.total} restorandan ${stats.visited} tanesine gittim.`;
    preview.replaceChildren(img);
    drawActions();
  };

  const linkInput = el.querySelector('.share__link-input') as HTMLInputElement;
  const linkCopy = el.querySelector('.share__link-copy') as HTMLButtonElement;
  linkInput.value = input.link;
  linkInput.addEventListener('focus', () => linkInput.select());
  linkCopy.addEventListener('click', async () => {
    const ok = await navigator.clipboard?.writeText(input.link).then(
      () => true,
      () => false,
    );
    if (!ok) {
      // No clipboard: select the text, so the user can copy it.
      linkInput.focus();
      linkInput.select();
      return;
    }
    linkCopy.textContent = 'Kopyalandı';
    window.setTimeout(() => (linkCopy.textContent = 'Kopyala'), 2000);
  });

  el.querySelectorAll<HTMLButtonElement>('.share__tab').forEach((tab) =>
    tab.addEventListener('click', () => {
      format = tab.dataset.format as ShareFormat;
      el.querySelectorAll('.share__tab').forEach((t) => t.setAttribute('aria-pressed', String(t === tab)));
      render();
    }),
  );
  openDialog(el);
  render();
}
