/** Il percorso di una corsa e l'anello di pista dei "verso i 21". */
import { HALF_KM } from '../config.js';
import { formatKm } from '../utils/format.js';

const W = 340;
const H = 200;
const PAD = 14;

/** Il disegno del percorso, senza mappa sotto: funziona senza rete e non manda la posizione a nessuno. */
export function routeMap(track) {
  const points = [];
  track.lat.forEach((lat, i) => {
    if (lat != null && track.lon[i] != null) points.push([track.lon[i], lat]);
  });
  if (points.length < 10) return '';
  const meanLat = points.reduce((sum, p) => sum + p[1], 0) / points.length;
  const squeeze = Math.cos((meanLat * Math.PI) / 180);
  const xs = points.map((p) => p[0] * squeeze);
  const ys = points.map((p) => p[1]);
  const [minX, maxX] = [Math.min(...xs), Math.max(...xs)];
  const [minY, maxY] = [Math.min(...ys), Math.max(...ys)];
  const scale = Math.min((W - 2 * PAD) / (maxX - minX || 1), (H - 2 * PAD) / (maxY - minY || 1));
  const offsetX = (W - (maxX - minX) * scale) / 2;
  const offsetY = (H - (maxY - minY) * scale) / 2;
  const at = (i) => [
    (offsetX + (xs[i] - minX) * scale).toFixed(1),
    (H - offsetY - (ys[i] - minY) * scale).toFixed(1),
  ];
  const path = points.map((_, i) => `${i ? 'L' : 'M'}${at(i).join(' ')}`).join('');
  const [sx, sy] = at(0);
  const [ex, ey] = at(points.length - 1);
  return `<svg class="route-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="Il percorso della corsa">
    <path d="${path}"/>
    <circle class="route-start" cx="${sx}" cy="${sy}" r="6"/>
    <circle class="route-end" cx="${ex}" cy="${ey}" r="6"/>
  </svg>`;
}

/* Un anello di pista: due rettilinei e due curve, in senso antiorario dal traguardo. */
const lane = (inset) => {
  const x1 = 80;
  const x2 = 260;
  const top = 12 + inset;
  const bottom = 148 - inset;
  const r = (bottom - top) / 2;
  return `M${(x1 + x2) / 2} ${bottom}H${x2}A${r} ${r} 0 0 0 ${x2} ${top}H${x1}A${r} ${r} 0 0 0 ${x1} ${bottom}Z`;
};

/** La distanza più lunga già corsa, disegnata come un giro di pista che vale 21,1 km. */
export function trackProgress(longest, caption) {
  const share = Math.min(1, longest / HALF_KM);
  return `<svg class="track" viewBox="0 0 340 160" role="img" aria-label="Il tuo lungo più lungo: ${formatKm(longest)} chilometri su 21,1">
    <path class="track-surface" d="${lane(14)}"/>
    <path class="track-lane" d="${lane(4)}"/>
    <path class="track-lane" d="${lane(24)}"/>
    <path class="track-run" d="${lane(14)}" pathLength="100" stroke-dasharray="${(share * 100).toFixed(1)} 100"/>
    <line class="track-finish" x1="170" y1="124" x2="170" y2="144"/>
    <text class="track-km" x="170" y="80">${formatKm(longest)}</text>
    <text class="track-of" x="170" y="101">${caption}</text>
  </svg>`;
}
