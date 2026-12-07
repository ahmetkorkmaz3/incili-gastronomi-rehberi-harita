// leaflet.markercluster 1.x reads the global `L`. Import this file before it.
import L from 'leaflet';

(window as unknown as { L: typeof L }).L = L;
