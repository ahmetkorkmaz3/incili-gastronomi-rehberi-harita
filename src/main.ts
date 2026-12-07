import './styles.css';
import type { Category, Restaurant } from './types';
import { CATEGORIES } from './categories';
import { createMap } from './map';
import { ALL, countByCategory, renderFilters } from './filters';
import { closeModal, isModalOpen, openModal } from './modal';
import { mountLegendButton } from './legend';
import { renderList, sortForView, visitButton } from './list';
import type { Box } from './list';
import { matches } from './search';
import { loadVisited, saveVisited, toggleVisited } from './visited';
import { openShareDialog, shareUrl } from './share';
import { readUrl, sharedMapUrl, writeUrl } from './url';
import { loadCloudflare } from './analytics';
import { createChecklist } from './checklist';
import { SITE_URL, restaurantPath, setRobots, slugMap } from './seo';

// Only the built site counts visits, so local work does not show in the panel.
if (import.meta.env.PROD) loadCloudflare();

async function start(): Promise<void> {
  const mapEl = document.getElementById('map')!;
  let data: Restaurant[];
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}data/restaurants.json`);
    if (!res.ok) throw new Error(String(res.status));
    data = await res.json();
  } catch {
    mapEl.innerHTML = '<p class="load-error">Veri yüklenemedi.</p>';
    return;
  }
  const byId = new Map(data.map((r) => [r.id, r]));
  // Each restaurant has a static page. The cards link to it, and the canonical shows it while the details are open.
  const slugs = slugMap(data);
  const pageOf = (r: Restaurant) => restaurantPath(import.meta.env.BASE_URL, slugs.get(r.id)!);
  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  const setCanonical = (r: Restaurant | null) =>
    canonical?.setAttribute('href', r ? `${SITE_URL}restoran/${slugs.get(r.id)}/` : SITE_URL);

  // The link can hold a shared map, the chosen categories and an open restaurant.
  const initial = readUrl(location.search);
  const visited = loadVisited();
  /** The marks of a shared map. While it is not null, the map shows these marks, not the user's own. */
  let shared: Set<string> | null = initial.shared ? new Set([...initial.shared].filter((id) => byId.has(id))) : null;
  let chosen = initial.categories;
  const marks = () => shared ?? visited;

  const map = createMap(mapEl, data, open);
  map.setVisited(marks());
  // Our own Turkey shape. If it does not load, the plain map shows. The share image uses it too.
  let geo: GeoJSON.FeatureCollection | null = null;
  fetch(`${import.meta.env.BASE_URL}data/turkey.json`)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((g) => {
      geo = g;
      map.addLand(g);
    })
    .catch(() => {});

  // The list shows all the restaurants in the active categories: first the ones on the map, then the others.
  const listEl = document.getElementById('list-items')!;
  // The footer comes in the HTML at the end of the list. The list draws again often, so the footer goes back after each draw.
  const footerEl = document.getElementById('site-footer');
  const countEl = document.getElementById('count')!;
  const searchEl = document.getElementById('search') as HTMLInputElement;
  const visitedCountEl = document.getElementById('visited-count')!;
  const tabLabel = document.querySelector('.list__tab[data-tab="visited"] .list__tab-label')!;
  const shareBar = document.getElementById('share-bar')!;
  const banner = document.getElementById('shared-banner')!;
  let active = chosen.size ? new Set(chosen) : ALL();
  let view: { box: Box; center: [number, number] } | null = null;
  let items: Restaurant[] = [];
  let inViewCount = 0;
  let selectedId: string | null = null;
  let query = '';
  let onlyVisited = shared !== null;
  // After the map flies to a card, the list sorts again and shows that card.
  let scrollToSelected = false;

  /* ---- The link in the address bar ---- */

  /** The open restaurant, as the link shows it. */
  let openId: string | null = null;
  /** True when the open restaurant added a history step. Closing it then goes one step back. */
  let pushed = false;
  const urlNow = () => `${location.pathname}${writeUrl({ shared, categories: chosen, restaurant: openId })}`;
  // A filter or a shared map in the link: bots follow the links but do not index the page (SEO rule PAG-12).
  const syncRobots = () => setRobots(document, shared !== null || chosen.size > 0);
  const replaceUrl = () => {
    history.replaceState(null, '', urlNow());
    syncRobots();
  };

  const emptyText = () => {
    if (shared && shared.size === 0) return 'Bu paylaşılan haritada işaretli restoran yok.';
    if (onlyVisited && marks().size === 0)
      return 'Henüz işaretli restoran yok. Gittiğin restoranın kartındaki ✓ düğmesine bas.';
    if (query) return `“${query}” için sonuç yok. Başka bir ad, şehir ya da mutfak deneyin.`;
    if (shared) return 'Seçili kategorilerde bu haritada restoran yok.';
    if (onlyVisited) return 'Seçili kategorilerde gittiğin restoran yok.';
    return 'Bu kategoride restoran yok. Aşağıdan Tümü düğmesine basın.';
  };

  const drawList = () => {
    renderList(
      listEl,
      items,
      { onSelect: select, onOpen: open, onHover: (r) => map.highlight(r?.id ?? selectedId), onToggleVisited: toggle },
      // While the user searches or looks at the visited list, the "outside the map" heading stays away.
      { selectedId, outsideFrom: query || onlyVisited ? items.length : inViewCount, visited: marks(), empty: emptyText(), href: pageOf },
    );
    if (footerEl) listEl.append(footerEl);
  };

  const updateList = (keepScroll = false) => {
    if (!view) return;
    const pool = data.filter((r) => (!onlyVisited || marks().has(r.id)) && matches(r, query));
    ({ items, inView: inViewCount } = sortForView(pool, active, view.box, view.center));
    countEl.textContent = query || onlyVisited ? `${items.length} sonuç` : `Haritada ${inViewCount} / ${items.length} restoran`;
    toggleButton.querySelector('.view-toggle__count')!.textContent = String(items.length);
    const top = listEl.scrollTop;
    drawList();
    const card = scrollToSelected ? listEl.querySelector<HTMLElement>('.card.is-selected') : null;
    scrollToSelected = false;
    if (card) listEl.scrollTop = card.offsetTop - listEl.offsetTop - 10;
    else listEl.scrollTop = keepScroll ? top : 0;
  };

  // On a phone the list and the map share the screen: one button switches between them.
  const toggleButton = document.getElementById('view-toggle') as HTMLButtonElement;
  const showList = (on: boolean) => {
    document.body.classList.toggle('show-list', on);
    toggleButton.querySelector('.view-toggle__label')!.textContent = on ? 'Harita' : 'Liste';
    toggleButton.setAttribute('aria-pressed', String(on));
  };
  toggleButton.addEventListener('click', () => showList(!document.body.classList.contains('show-list')));

  const setTab = (visitedTab: boolean) => {
    onlyVisited = visitedTab;
    document
      .querySelectorAll('.list__tab')
      .forEach((t) => t.setAttribute('aria-pressed', String((t as HTMLElement).dataset.tab === (visitedTab ? 'visited' : 'all'))));
  };

  /** A card was clicked: mark it and zoom the map to the restaurant. */
  function select(r: Restaurant): void {
    selectedId = r.id;
    scrollToSelected = true;
    const top = listEl.scrollTop;
    drawList();
    listEl.scrollTop = top;
    showList(false);
    map.focusRestaurant(r.id);
  }

  /** The restaurant details, with the "Gittim" button under the tags.
      The link gets the restaurant, so the user can share it and the back button closes the details. */
  function open(r: Restaurant, fromHistory = false): void {
    const wasOpen = openId !== null && isModalOpen();
    openModal(r, () => {
      openId = null;
      setCanonical(null);
      if (pushed) {
        pushed = false;
        history.back();
      } else replaceUrl();
    });
    if (!shared) document.querySelector('.modal .modal__tags')?.after(visitButton(r, visited.has(r.id), toggle, 'visit visit--modal'));
    openId = r.id;
    setCanonical(r);
    if (fromHistory) return;
    if (wasOpen) replaceUrl();
    else {
      history.pushState(null, '', urlNow());
      syncRobots();
      pushed = true;
    }
  }

  // The back and forward buttons: open or close the details as the link says.
  window.addEventListener('popstate', () => {
    const id = readUrl(location.search).restaurant;
    pushed = false;
    if (!id) {
      // The history step is gone already. pushed is false, so closing takes no second step back.
      if (isModalOpen()) closeModal();
      openId = null;
      setCanonical(null);
      return;
    }
    const r = byId.get(id);
    if (r) open(r, true);
  });

  /** The user marks a restaurant as visited, or takes the mark away. */
  function toggle(r: Restaurant): void {
    if (shared) return;
    const on = toggleVisited(visited, r.id);
    saveVisited(visited);
    map.setVisited(visited);
    updateList(true);
    document.querySelector('.modal .visit--modal')?.replaceWith(visitButton(r, on, toggle, 'visit visit--modal'));
    drawShareBar(on);
    checklist.refresh();
    drawModeButton();
  }

  /* ---- The "Gittiklerim" checklist ---- */

  const modeButton = document.getElementById('mode-button') as HTMLButtonElement;
  const checklistEl = document.getElementById('checklist')!;
  let inChecklist = false;
  const share = () => openShareDialog({ data, visited, geo, link: sharedMapUrl(shareUrl(), visited) });
  const checklist = createChecklist(checklistEl, data, visited, { onToggle: toggle, onShare: share });

  /** The button shows where it goes: to the checklist with the count of marks, or back to the map. */
  function drawModeButton(): void {
    modeButton.setAttribute('aria-pressed', String(inChecklist));
    modeButton.innerHTML = inChecklist
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4L3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5 9 4zM9 4v13M15 6.5v13"/></svg><span class="mode-button__label">Harita</span>'
      : `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><span class="mode-button__label">Gittiklerim</span><span class="mode-button__count">${visited.size}</span>`;
    modeButton.setAttribute('aria-label', inChecklist ? 'Haritaya dön' : `Gittiklerim: ${visited.size} restoran işaretli`);
  }

  /** Shows the checklist in place of the map and the list, or goes back. */
  function setMode(on: boolean): void {
    inChecklist = on;
    checklistEl.hidden = !on;
    document.body.classList.toggle('mode-checklist', on);
    if (on) showList(false);
    drawModeButton();
  }
  modeButton.addEventListener('click', () => setMode(!inChecklist));

  /** The bar under the list: how many restaurants the user went to, and the share button.
      It stays away until the user marks the first restaurant, and on a shared map. */
  function drawShareBar(grew = false): void {
    const n = visited.size;
    visitedCountEl.textContent = String(marks().size);
    const pct = Math.round((n / data.length) * 100);
    shareBar.hidden = n === 0 || shared !== null;
    shareBar.innerHTML =
      n === 0
        ? ''
        : `<div class="share-bar__info">
             <p class="share-bar__text"><strong>${n}</strong> / ${data.length} restorana gittin</p>
             <span class="share-bar__track" aria-hidden="true"><span style="width:${Math.max(2, pct)}%"></span></span>
           </div>
           <button type="button" class="share-bar__button">Haritanı paylaş</button>`;
    shareBar
      .querySelector('.share-bar__button')
      ?.addEventListener('click', () => {
        openShareDialog({ data, visited, geo, link: sharedMapUrl(shareUrl(), visited) });
      });
    if (grew) {
      shareBar.classList.remove('is-pulse');
      void shareBar.offsetWidth;
      shareBar.classList.add('is-pulse');
    }
  }

  /* ---- A shared map ---- */

  /** The banner on a shared map: how many restaurants it has, and the buttons to keep the marks or to leave. */
  function drawBanner(): void {
    banner.hidden = shared === null;
    document.body.classList.toggle('is-shared', shared !== null);
    tabLabel.textContent = shared ? 'Haritadakiler' : 'İşaretliler';
    // A shared map holds someone else's marks: the checklist is only for the user's own marks.
    modeButton.hidden = shared !== null;
    if (shared && inChecklist) setMode(false);
    if (!shared) {
      banner.replaceChildren();
      return;
    }
    const fresh = [...shared].filter((id) => !visited.has(id)).length;
    banner.innerHTML = `
      <p class="shared-banner__text"><strong>Paylaşılan harita</strong>${shared.size} restoran işaretli.${
        fresh === 0 && shared.size > 0 ? ' Hepsi senin haritanda da var.' : ''
      }</p>
      <div class="shared-banner__actions">
        ${fresh > 0 ? `<button type="button" class="shared-banner__button is-primary" data-act="add">Haritama ekle (${fresh})</button>` : ''}
        <button type="button" class="shared-banner__button" data-act="leave">Kendi haritam</button>
      </div>`;
    banner.querySelector('[data-act="add"]')?.addEventListener('click', () => {
      shared!.forEach((id) => visited.add(id));
      saveVisited(visited);
      leaveShared(true);
    });
    banner.querySelector('[data-act="leave"]')?.addEventListener('click', () => leaveShared(false));
  }

  /** Back to the user's own map. The link loses the shared map. */
  function leaveShared(added: boolean): void {
    shared = null;
    setTab(added);
    map.setVisited(visited);
    replaceUrl();
    drawBanner();
    drawShareBar(added);
    updateList();
  }

  // Search: the list shows the restaurants that match, in map order.
  searchEl.addEventListener('input', () => {
    query = searchEl.value.trim();
    updateList();
  });
  document.querySelectorAll<HTMLButtonElement>('.list__tab').forEach((tab) =>
    tab.addEventListener('click', () => {
      setTab(tab.dataset.tab === 'visited');
      updateList();
    }),
  );

  setTab(onlyVisited);
  map.setVisible(active);
  map.onViewChange((box, center) => {
    view = { box, center };
    updateList();
  });
  drawBanner();
  drawShareBar();
  drawModeButton();
  const counts = countByCategory(data);
  const first = initial.restaurant ? byId.get(initial.restaurant) : undefined;
  // Ask for the user's location. If they allow it, the map opens near them.
  // A link to one restaurant opens at that restaurant instead.
  if (first) map.focusRestaurant(first.id);
  else map.locate();
  renderFilters(
    document.getElementById('filters')!,
    counts,
    (next, picked) => {
      active = next;
      chosen = picked;
      map.setVisible(next);
      replaceUrl();
      updateList();
    },
    chosen,
  );
  mountLegendButton(document.querySelector('.hero')!, counts);
  if (first) open(first, true);
  // Clean the link: unknown restaurants and bad parts go away.
  replaceUrl();
}

start();
