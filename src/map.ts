import './leaflet-global';
import L from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet/dist/leaflet.css';
import type { Category, Restaurant } from './types';
import { isTop } from './categories';
import { pinHtml, pinSize } from './pins';
import { nearest } from './nearest';

export interface MapApi {
  setVisible(cats: Set<Category>): void;
  /** Draws Turkey in white over a dimmed map, so the country stands out. Only when zoomed out. */
  addLand(geo: GeoJSON.FeatureCollection): void;
  /** Shows the user on the map and moves the map to the restaurants near them.
      Gives false, and changes nothing, when the point is outside Turkey. */
  focusUser(lat: number, lng: number): boolean;
  /** Asks the browser for the user's location, then calls focusUser. */
  locate(): void;
  /** Calls `cb` now and after each pan or zoom, with the visible area and its centre. */
  onViewChange(cb: (box: L.LatLngBounds, center: [number, number]) => void): void;
  /** Marks the pin of one restaurant (or the group it is in). Null removes the mark. */
  highlight(id: string | null): void;
  /** Zooms to one restaurant so its own pin shows, and marks the pin. Gives false for an unknown id. */
  focusRestaurant(id: string): boolean;
  /** Puts a check on the pins of the restaurants the user went to. */
  setVisited(ids: Set<string>): void;
}

/** The zoom for one restaurant from the list: close enough to see the streets around it. */
const FOCUS_ZOOM = 16;

/** How many of the nearest restaurants the map shows around the user. */
const NEAR_COUNT = 6;

const LOCATE_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5" class="locate-button__dot"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>';

/** From this zoom the map shows city and street names. */
export const LABEL_ZOOM = 8;
/** From this zoom the white Turkey shape fades out and the street map shows in full. */
export const CLOSE_ZOOM = 10;

/** Turkey with some sea around it. The map does not go outside this box. */
const TURKEY_BOX = L.latLngBounds([33.4, 23.0], [44.2, 47.5]);

const OSM = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>';

/** The base map. CARTO Positron is a calm grey map, sharp on Retina screens ({r}).
    It needs a key (VITE_CARTO_KEY). Without a key, the map uses the Esri light grey map. */
function baseLayers(key: string | undefined): L.TileLayer[] {
  const common = { updateWhenIdle: false, keepBuffer: 4, maxZoom: 18 };
  if (key) {
    const carto = (style: string) =>
      `https://basemaps.cartocdn.com/rastertiles/${style}/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(key)}`;
    return [
      L.tileLayer(carto('light_nolabels'), {
        ...common,
        attribution: `${OSM}, &copy; <a href="https://carto.com/attribution/" target="_blank" rel="noopener noreferrer">CARTO</a>`,
        className: 'tiles-base',
      }),
      // Names only when zoomed in. Zoomed out, they cover the pins.
      L.tileLayer(carto('light_only_labels'), { ...common, minZoom: LABEL_ZOOM, className: 'tiles-labels', pane: 'labels' }),
    ];
  }
  const esri = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas';
  return [
    L.tileLayer(`${esri}/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`, {
      ...common,
      attribution: '&copy; Esri, HERE, Garmin, OpenStreetMap',
      className: 'tiles-base',
      maxNativeZoom: 16,
    }),
    L.tileLayer(`${esri}/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}`, {
      ...common,
      minZoom: LABEL_ZOOM,
      className: 'tiles-labels',
      maxNativeZoom: 16,
      pane: 'labels',
    }),
  ];
}

interface PinMarker extends L.Marker {
  restaurant: Restaurant;
}

const isActivateKey = (e: KeyboardEvent): boolean => e.key === 'Enter' || e.key === ' ';

function pinIcon(r: Restaurant, visited = false): L.DivIcon {
  const size = pinSize(r.category);
  return L.divIcon({ html: pinHtml(r, visited), className: 'pin-icon', iconSize: [size.width, size.height], iconAnchor: size.anchor });
}

function makeMarker(r: Restaurant, onSelect: (r: Restaurant) => void): PinMarker {
  const marker = L.marker([r.lat, r.lng], {
    icon: pinIcon(r),
    keyboard: true,
    title: r.name,
    riseOnHover: true,
    zIndexOffset: isTop(r.category) ? 1000 : 0,
  }) as PinMarker;
  marker.restaurant = r;
  marker.on('click', () => onSelect(r));
  marker.on('keypress', (e: L.LeafletKeyboardEvent) => {
    if (isActivateKey(e.originalEvent)) onSelect(r);
  });
  return marker;
}

function clusterIcon(cluster: L.MarkerCluster): L.DivIcon {
  const count = cluster.getChildCount();
  // A group sits above the five-pearl pins (1000), so its number stays readable at the pin tip.
  cluster.options.zIndexOffset = 2000;
  // Bigger groups get a bigger circle.
  const size = count < 5 ? 30 : count < 15 ? 36 : 42;
  return L.divIcon({
    html: `<div class="cluster"><span>${count}</span></div>`,
    className: 'cluster-icon',
    iconSize: [size, size],
  });
}

export function createMap(el: HTMLElement, data: Restaurant[], onSelect: (r: Restaurant) => void): MapApi {
  const map = L.map(el, {
    zoomControl: false,
    minZoom: 5,
    maxZoom: 18,
    maxBounds: TURKEY_BOX,
    maxBoundsViscosity: 0.9,
    // Whole zoom steps only. At a part zoom the browser scales the tiles: they look soft and show thin gaps.
    zoomSnap: 1,
  });
  L.control.zoom({ position: 'topright' }).addTo(map);
  const locateButton = addLocateControl(map, () => api.locate());
  map.attributionControl.setPrefix(false);
  map.attributionControl.addAttribution(
    'Veri: İncili Gastronomi Rehberi 2027. Konumlar: Google Maps. Resmî bir site değildir',
  );

  // Order, bottom to top: base map, dim layer and white Turkey, names, pins.
  map.createPane('land').style.zIndex = '250';
  map.createPane('labels').style.zIndex = '420';
  map.getPane('labels')!.style.pointerEvents = 'none';
  baseLayers(import.meta.env.VITE_CARTO_KEY).forEach((t) => t.addTo(map));

  const syncZoom = () => {
    el.classList.toggle('map--close', map.getZoom() >= CLOSE_ZOOM);
  };
  map.on('zoomend', syncZoom);
  syncZoom();

  const markers = data.map((r) => makeMarker(r, onSelect));
  const starred = L.layerGroup().addTo(map);
  const clustered = L.markerClusterGroup({
    iconCreateFunction: clusterIcon,
    showCoverageOnHover: false,
    maxClusterRadius: 50,
    spiderfyOnMaxZoom: true,
    // 550 pins are few. Keep them all on the page, so a pan does not remove
    // and add them again (that replays the pop-in and looks like a reload).
    removeOutsideVisibleBounds: false,
  }).addTo(map);
  // Enter on a focused cluster zooms into it, like a click.
  clustered.on('clusterkeypress', (e: L.LeafletEvent) => {
    const ev = e as L.LeafletEvent & { layer: L.MarkerCluster; originalEvent: KeyboardEvent };
    if (isActivateKey(ev.originalEvent)) ev.layer.zoomToBounds({ padding: [24, 24] });
  });

  const bounds = L.latLngBounds(data.map((r) => [r.lat, r.lng] as L.LatLngTuple));
  if (bounds.isValid()) {
    // The title and the filters sit outside the map, so a small margin is enough.
    map.fitBounds(bounds, { padding: [24, 24] });
  } else map.setView([39.0, 35.0], 6);
  // Pins pop in once, on the first load. After that, new pins from a zoom show at once.
  window.setTimeout(() => el.classList.add('map--ready'), 1200);

  let userMarker: L.Marker | null = null;
  const byId = new Map(markers.map((m) => [m.restaurant.id, m]));
  let marked: { el: HTMLElement; pin: PinMarker | null } | null = null;
  const visitedNow = new Set<string>();

  const api: MapApi = {
    focusUser(lat, lng) {
      if (!TURKEY_BOX.contains([lat, lng])) return false;
      if (!userMarker) {
        userMarker = L.marker([lat, lng], {
          icon: L.divIcon({ html: '<span class="user-dot"></span>', className: 'user-icon', iconSize: [20, 20] }),
          interactive: false,
          keyboard: false,
          zIndexOffset: 3000,
        }).addTo(map);
      } else userMarker.setLatLng([lat, lng]);
      const near = nearest(data, lat, lng, NEAR_COUNT).map((r) => [r.lat, r.lng] as L.LatLngTuple);
      map.fitBounds(L.latLngBounds([[lat, lng], ...near]), { padding: [48, 48], maxZoom: 13 });
      return true;
    },
    locate() {
      if (!('geolocation' in navigator)) return;
      locateButton.classList.add('is-busy');
      locateButton.title = 'Konumunuz aranıyor';
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          locateButton.classList.remove('is-busy');
          const inside = api.focusUser(pos.coords.latitude, pos.coords.longitude);
          locateButton.title = inside ? 'Konumuma git' : 'Konumunuz Türkiye dışında';
        },
        () => {
          locateButton.classList.remove('is-busy');
          locateButton.title = 'Konum alınamadı. Tarayıcıda konum iznini açın.';
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 },
      );
    },
    onViewChange(cb) {
      const send = () => {
        const c = map.getCenter();
        cb(map.getBounds(), [c.lat, c.lng]);
      };
      map.on('moveend', send);
      send();
    },
    highlight(id) {
      if (marked) {
        marked.el.classList.remove('is-highlight');
        // Only a single pin moves to the front. Put it back in its place.
        marked.pin?.setZIndexOffset(isTop(marked.pin.restaurant.category) ? 1000 : 0);
        marked = null;
      }
      const m = id ? byId.get(id) : undefined;
      if (!m) return;
      // A pin in a group is not on the map. Then the group gets the mark.
      const shown = (starred.hasLayer(m) ? m : (clustered.getVisibleParent(m) as L.Marker | null)) ?? null;
      const el = shown?.getElement()?.firstElementChild as HTMLElement | null | undefined;
      if (!shown || !el) return;
      el.classList.add('is-highlight');
      if (shown === m) m.setZIndexOffset(5000);
      marked = { el, pin: shown === m ? m : null };
    },
    focusRestaurant(id) {
      const m = byId.get(id);
      if (!m) return false;
      api.highlight(null);
      // After a zoom the group layer adds its pins with a short animation.
      // Try again a few times until the pin is on the page.
      const mark = (tries: number) => {
        api.highlight(id);
        if (!marked?.pin && tries > 0) window.setTimeout(() => mark(tries - 1), 150);
      };
      // A long flight passes through other zoom levels. Leaflet then keeps an old tile level
      // with the wrong position, and the map shows no streets. A reset without animation draws the tiles again.
      const far = !map.getBounds().contains(m.getLatLng());
      const done = () => {
        if (far) map.setView(map.getCenter(), map.getZoom(), { animate: false });
        // A pin can still be in a group (two restaurants in one building). Then open the group.
        if (!starred.hasLayer(m) && clustered.hasLayer(m) && clustered.getVisibleParent(m) !== m) {
          clustered.zoomToShowLayer(m, () => mark(6));
        } else mark(6);
      };
      map.once('moveend', done);
      map.flyTo(m.getLatLng(), Math.max(map.getZoom(), FOCUS_ZOOM), { duration: 0.8 });
      // flyTo to the same view fires no moveend in some cases. Mark the pin at once as well.
      api.highlight(id);
      return true;
    },
    setVisited(ids) {
      for (const m of markers) {
        const id = m.restaurant.id;
        const on = ids.has(id);
        if (on === visitedNow.has(id)) continue;
        if (on) visitedNow.add(id);
        else visitedNow.delete(id);
        const wasMarked = marked?.pin === m;
        m.setIcon(pinIcon(m.restaurant, on));
        // The new icon is a new element. Put the mark on it again.
        if (wasMarked) api.highlight(id);
      }
    },
    addLand(geo) {
      map.attributionControl.addAttribution('geoBoundaries (CC BY-SA)');
      // Draw far past the screen edge, so a pan does not show an edge.
      // Leaflet passes this option to each shape. The types do not list it.
      const renderer = { renderer: L.svg({ pane: 'land', padding: 1.5 }) } as L.PathOptions;
      L.rectangle(L.latLngBounds([-80, -180], [80, 180]), {
        ...renderer,
        pane: 'land',
        className: 'land-dim',
        stroke: false,
        interactive: false,
      }).addTo(map);
      L.geoJSON(geo, {
        ...renderer,
        pane: 'land',
        interactive: false,
        style: () => ({ className: 'province', weight: 0.8, fillOpacity: 1 }),
      }).addTo(map);
    },
    setVisible(cats) {
      const visible = markers.filter((m) => cats.has(m.restaurant.category));
      starred.clearLayers();
      clustered.clearLayers();
      visible.filter((m) => isTop(m.restaurant.category)).forEach((m) => starred.addLayer(m));
      clustered.addLayers(visible.filter((m) => !isTop(m.restaurant.category)));
    },
  };
  return api;
}

/** A button under the zoom buttons. A click moves the map to the user's location. */
function addLocateControl(map: L.Map, onClick: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'locate-button';
  button.title = 'Konumuma git';
  button.setAttribute('aria-label', 'Konumuma git');
  button.innerHTML = LOCATE_ICON;
  L.DomEvent.disableClickPropagation(button);
  button.addEventListener('click', onClick);
  const Control = L.Control.extend({
    onAdd: () => {
      const box = L.DomUtil.create('div', 'leaflet-bar locate-control');
      box.append(button);
      return box;
    },
  });
  new Control({ position: 'topright' }).addTo(map);
  return button;
}
