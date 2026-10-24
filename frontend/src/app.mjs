import { DEMO_FEATURES } from './demo.mjs';
import { PARTIES, availableFeatures, presentation, makeTree, descendants, selectionState, setSelection, matchingFeatures, escapeMarkup } from './model.mjs';
import { symbolSVG } from './symbols.mjs';

const $ = id => document.getElementById(id);
const selected = new Set(DEMO_FEATURES.map(feature => feature.id));
const openFolders = new Map();
const layersById = new Map();
let observer = 'direx';
let activeId = null;
let baseLayer;
let baseGeneration = 0;
const map = L.map('map', { zoomControl: false, attributionControl: true, minZoom: 3, maxZoom: 18, zoomSnap: 0.25 }).setView([-22.65, -43.05], 10);
L.control.zoom({ position: 'topright' }).addTo(map);
L.control.scale({ imperial: false, position: 'bottomright' }).addTo(map);
const geometryGroup = L.featureGroup().addTo(map);

function scopedFeatures() { return availableFeatures(DEMO_FEATURES, observer); }
function searchedFeatures() { return matchingFeatures(scopedFeatures(), $('search').value); }

function changeBase() {
  const generation = ++baseGeneration;
  if (baseLayer) map.removeLayer(baseLayer);
  $('map-warning').hidden = true;
  const value = $('basemap').value;
  if (value === 'none') return;
  const options = value === 'topo' ? {
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: 'Dados © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · SRTM | Mapa © <a href="https://opentopomap.org/">OpenTopoMap</a> (CC-BY-SA)',
    maxNativeZoom: 17,
  } : {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxNativeZoom: 19,
  };
  baseLayer = L.tileLayer(options.url, { attribution: options.attribution, maxNativeZoom: options.maxNativeZoom, maxZoom: 18 }).addTo(map);
  let errors = 0;
  baseLayer.on('tileerror', () => {
    if (generation !== baseGeneration || ++errors < 3) return;
    $('map-warning').textContent = 'Mapa-base indisponível. Tente “Ruas”; os elementos continuam acessíveis.';
    $('map-warning').hidden = false;
  });
}

function textElement(tag, text, className) {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

function checkboxFor(features, label) {
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.setAttribute('aria-label', `Exibir ${label}`);
  Object.assign(checkbox, selectionState(features, selected));
  // A checkbox inside a details summary must not toggle the disclosure too.
  checkbox.addEventListener('click', event => event.stopPropagation());
  checkbox.addEventListener('change', () => {
    setSelection(features, selected, checkbox.checked);
    renderTree();
    renderMap();
  });
  return checkbox;
}

function renderNode(node, parentPath = '') {
  const path = `${parentPath}/${node.label}`;
  const details = document.createElement('details');
  details.className = parentPath ? 'tree-folder nested' : 'tree-folder root-folder';
  details.open = openFolders.get(path) ?? !parentPath;
  details.addEventListener('toggle', () => openFolders.set(path, details.open));
  const summary = document.createElement('summary');
  summary.append(textElement('span', '›', 'disclosure'), checkboxFor(descendants(node), node.label), textElement('span', node.label, 'folder-name'), textElement('span', String(descendants(node).length), 'folder-count'));
  details.append(summary);
  const content = document.createElement('div');
  content.className = 'tree-children';
  for (const child of node.children.values()) content.append(renderNode(child, path));
  for (const feature of node.features) {
    const row = document.createElement('div');
    row.className = 'tree-item';
    row.dataset.featureId = feature.id;
    const button = textElement('button', feature.name, 'item-focus');
    button.title = `Localizar ${feature.name}`;
    button.addEventListener('click', () => {
      if (!selected.has(feature.id)) { selected.add(feature.id); renderTree(); renderMap(); }
      focusFeature(feature.id);
    });
    const swatch = textElement('span', '', 'item-swatch');
    swatch.style.setProperty('--item-color', presentation(feature, observer).color);
    if (feature.kind === 'estimate') swatch.classList.add('estimated');
    swatch.setAttribute('aria-hidden', 'true');
    row.append(checkboxFor([feature], feature.name), swatch, button);
    content.append(row);
  }
  details.append(content);
  return details;
}

function renderTree() {
  const features = searchedFeatures();
  const tree = makeTree(features);
  const fragment = document.createDocumentFragment();
  for (const node of tree.children.values()) fragment.append(renderNode(node));
  if (!features.length) fragment.append(textElement('p', 'Nenhum elemento encontrado nesta perspectiva.', 'empty-state'));
  $('layer-tree').replaceChildren(fragment);
  $('tree-count').textContent = `${features.length} elementos`;
}

function injectPolygonPattern(layer, style, id) {
  const path = layer.getElement();
  if (!path) return;
  const svg = path.ownerSVGElement;
  const ns = 'http://www.w3.org/2000/svg';
  let defs = svg.querySelector('defs');
  if (!defs) { defs = document.createElementNS(ns, 'defs'); svg.prepend(defs); }
  const pattern = document.createElementNS(ns, 'pattern');
  pattern.id = `area-estimate-${id}`;
  pattern.setAttribute('width', '9'); pattern.setAttribute('height', '9'); pattern.setAttribute('patternUnits', 'userSpaceOnUse');
  const rect = document.createElementNS(ns, 'rect');
  rect.setAttribute('width', '9'); rect.setAttribute('height', '9'); rect.setAttribute('fill', '#f4f4f1');
  const stripe = document.createElementNS(ns, 'path');
  stripe.setAttribute('d', 'M-2 2L7 11M7-2L11 2'); stripe.setAttribute('stroke', style.color); stripe.setAttribute('stroke-width', '2');
  pattern.append(rect, stripe); defs.append(pattern);
  path.style.fill = `url(#${pattern.id})`;
}

function renderMap() {
  geometryGroup.clearLayers();
  layersById.clear();
  document.querySelectorAll('pattern[id^="area-estimate-"]').forEach(pattern => pattern.remove());
  const features = searchedFeatures().filter(feature => selected.has(feature.id));
  // Areas are drawn first, keeping symbols readable on top.
  const ordered = [...features].sort((a, b) => Number(a.geometry.type === 'Point') - Number(b.geometry.type === 'Point'));
  for (const feature of ordered) {
    const style = presentation(feature, observer);
    const tooltip = `${escapeMarkup(feature.name)}${style.estimated ? '<br><strong>Estimado pelo adversário</strong>' : ''}`;
    let layer;
    if (feature.geometry.type === 'Point') {
      const [lon, lat] = feature.geometry.coordinates;
      const compact = matchMedia('(max-width: 720px)').matches;
      const icon = L.divIcon({ className: 'military-marker', iconSize: compact ? [60, 60] : [72, 70], iconAnchor: compact ? [30, 30] : [36, 35], html: `${symbolSVG(feature, observer)}<span class="unit-label">${escapeMarkup(feature.name)}</span>` });
      layer = L.marker([lat, lon], { icon, title: feature.name, alt: feature.name, riseOnHover: true, keyboard: true });
    } else {
      layer = L.geoJSON({ type: 'Feature', properties: {}, geometry: feature.geometry }, { style: {
        color: style.color, weight: feature.geometry.type === 'LineString' ? 4 : 2,
        fillColor: style.fill, fillOpacity: style.estimated ? 0.45 : 0.15,
      } });
    }
    layer.addTo(geometryGroup);
    if (style.estimated && feature.geometry.type === 'Polygon') layer.eachLayer(child => injectPolygonPattern(child, style, feature.id));
    layer.bindTooltip(tooltip, { direction: 'top', className: 'map-tooltip', sticky: feature.geometry.type !== 'Point' });
    layer.on('click', () => inspectFeature(feature));
    if (feature.geometry.type !== 'Point') {
      layer.on('mouseover', () => layer.setStyle({ weight: 5, fillOpacity: style.estimated ? 0.7 : 0.3 }));
      layer.on('mouseout', () => layer.setStyle({ weight: feature.geometry.type === 'LineString' ? 4 : 2, fillOpacity: style.estimated ? 0.45 : 0.15 }));
    }
    layersById.set(feature.id, layer);
  }
  $('visible-count').textContent = `${features.length} / ${scopedFeatures().length} elementos visíveis`;
  if (activeId && !layersById.has(activeId)) closeInspector();
}

function inspectFeature(feature) {
  activeId = feature.id;
  $('legend').hidden = true;
  $('toggle-legend').setAttribute('aria-expanded', 'false');
  if (matchMedia('(max-width: 720px)').matches) togglePanel(false);
  $('inspector').hidden = false;
  $('inspector-kind').textContent = feature.kind === 'estimate' ? 'ESTIMADO PELO ADVERSÁRIO' : feature.kind === 'intervention' ? 'CAMADA PROTEGIDA · DIREx' : 'POSIÇÃO PRÓPRIA · DEMONSTRAÇÃO';
  $('inspector-title').textContent = feature.name;
  $('inspector-description').textContent = feature.description;
  const fields = [
    ['Partido representado', PARTIES[feature.party]],
    ['Origem', feature.kind === 'estimate' ? `Estimativa do ${PARTIES[feature.author]}` : feature.kind === 'intervention' ? 'DIREx' : `Próprio ${PARTIES[feature.party]}`],
    ['Natureza', feature.nature],
    ['Camada', feature.folders.join(' / ')],
  ];
  if (feature.geometry.type === 'Point') {
    const [lon, lat] = feature.geometry.coordinates;
    fields.push(['Posição fictícia', formatCoordinates(lat, lon)]);
  }
  const fragment = document.createDocumentFragment();
  for (const [label, value] of fields) fragment.append(textElement('dt', label), textElement('dd', value));
  $('inspector-fields').replaceChildren(fragment);
}

function closeInspector() { activeId = null; $('inspector').hidden = true; }

function focusFeature(id) {
  const layer = layersById.get(id);
  if (!layer) return;
  if (layer.getLatLng) map.setView(layer.getLatLng(), Math.max(map.getZoom(), 11));
  else map.fitBounds(layer.getBounds(), { padding: [45, 45], maxZoom: 12 });
  layer.openTooltip();
  inspectFeature(DEMO_FEATURES.find(feature => feature.id === id));
  if (matchMedia('(max-width: 720px)').matches) togglePanel(false);
}

function fitVisible() {
  if (!geometryGroup.getLayers().length) {
    $('map-warning').textContent = 'Ative algum elemento da árvore para enquadrar o mapa.';
    $('map-warning').hidden = false;
    return;
  }
  const desktop = matchMedia('(min-width: 721px)').matches;
  const left = desktop && !$('layers-panel').hidden ? 370 : 45;
  const bottom = !desktop && !$('layers-panel').hidden ? $('layers-panel').getBoundingClientRect().height + 90 : 100;
  map.fitBounds(geometryGroup.getBounds(), { paddingTopLeft: [left, 125], paddingBottomRight: [desktop ? 300 : 35, bottom], maxZoom: 12 });
}

function renderLegend() {
  $('legend-perspective').textContent = observer === 'direx' ? 'Perspectiva DIREx' : `Perspectiva do ${PARTIES[observer]}`;
  const examples = [
    { ...DEMO_FEATURES[0], name: observer === 'direx' ? 'Azul · posição própria' : 'Força própria' },
    { ...DEMO_FEATURES[5], name: observer === 'direx' ? 'Vermelho · posição própria' : 'Inimigo estimado' },
    { ...DEMO_FEATURES[9], name: observer === 'direx' ? 'Estimativa adversária' : 'Estimativa · preenchimento claro' },
  ];
  if (observer !== 'direx') {
    examples[0].party = observer;
    examples[1].party = observer === 'azul' ? 'vermelho' : 'azul';
    examples[1].kind = 'estimate';
    examples[2].party = examples[1].party;
  }
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < examples.length; i++) {
    const row = document.createElement('div'); row.className = 'legend-item';
    const graphic = document.createElement('span');
    graphic.innerHTML = symbolSVG({ ...examples[i], id: `legend-${i}`, echelon: '' }, observer);
    row.append(graphic, textElement('span', examples[i].name)); fragment.append(row);
  }
  $('legend-items').replaceChildren(fragment);
}

function togglePanel(visible) {
  $('layers-panel').hidden = !visible;
  $('toggle-layers').setAttribute('aria-expanded', String(visible));
}

function formatCoordinates(lat, lon) {
  const n = value => Math.abs(value).toFixed(4).replace('.', ',');
  return `${n(lat)}° ${lat < 0 ? 'S' : 'N'} · ${n(lon)}° ${lon < 0 ? 'O' : 'L'}`;
}

$('toggle-layers').addEventListener('click', () => togglePanel($('layers-panel').hidden));
$('toggle-legend').addEventListener('click', () => {
  closeInspector();
  $('legend').hidden = !$('legend').hidden;
  $('toggle-legend').setAttribute('aria-expanded', String(!$('legend').hidden));
});
$('perspective').addEventListener('change', () => {
  observer = $('perspective').value;
  closeInspector(); renderTree(); renderMap(); renderLegend();
});
$('basemap').addEventListener('change', () => { $('basemap-mobile').value = $('basemap').value; changeBase(); });
$('basemap-mobile').addEventListener('change', () => { $('basemap').value = $('basemap-mobile').value; changeBase(); });
$('fit').addEventListener('click', fitVisible);
$('close-inspector').addEventListener('click', closeInspector);
$('search').addEventListener('input', () => { renderTree(); renderMap(); });
$('show-all').addEventListener('click', () => { setSelection(searchedFeatures(), selected, true); renderTree(); renderMap(); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') { closeInspector(); if (matchMedia('(max-width: 720px)').matches) togglePanel(false); }
});
map.on('mousemove', event => { $('coordinates').textContent = formatCoordinates(event.latlng.lat, event.latlng.lng); });
map.on('moveend', () => { const center = map.getCenter(); $('coordinates').textContent = formatCoordinates(center.lat, center.lng); });

if (matchMedia('(max-width: 720px)').matches) {
  togglePanel(false);
  $('legend').hidden = true;
  $('toggle-legend').setAttribute('aria-expanded', 'false');
}
renderTree(); renderMap(); renderLegend(); changeBase(); fitVisible();
