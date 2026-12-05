// Extensão das camadas visíveis do acervo público AZUVER 2026.
const bounds = [[-26.21897, -54.12914], [-20.62054, -45.3799]];
export let legacyPreview;

export function frameLegacyMap(map) {
  const panelWidth = document.querySelector('#layers-panel').offsetWidth;
  map.fitBounds(bounds, {
    paddingTopLeft: [innerWidth > 800 ? panelWidth + 32 : 24, 65],
    paddingBottomRight: [30, 120],
    maxZoom: 12,
    animate: false,
  });
}

export function showLegacyPreview() {
  const map = L.map('map', {
    rotate: true, bearing: 0, rotateControl: false, touchRotate: false,
    shiftKeyRotate: false, compassBearing: false, doubleClickZoom: true,
    zoomControl: false, minZoom: 3, maxZoom: 19, zoomSnap: .5, zoomDelta: .5,
    wheelPxPerZoomLevel: 120,
  });
  frameLegacyMap(map);
  const baseLayer = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
    maxNativeZoom: 17, maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin',
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · SRTM | <a href="https://opentopomap.org/">OpenTopoMap</a> (CC-BY-SA)',
  }).addTo(map);
  legacyPreview = {map, baseLayer};
}
