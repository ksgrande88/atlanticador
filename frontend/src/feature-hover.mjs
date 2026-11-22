const superiorLabels = new WeakMap();

function superiorFromSymbol(image) {
  if (!image || image.type !== 'svg') return '';
  if (superiorLabels.has(image)) return superiorLabels.get(image);
  const document = new DOMParser().parseFromString(image.data, 'image/svg+xml');
  const value = [...document.querySelectorAll('text[text-anchor="start"]')]
    .map(node => node.textContent.trim()).find(text => /^\d{1,6}$/.test(text)) || '';
  superiorLabels.set(image, value);
  return value;
}

export function featureHover(feature, layer) {
  let name = feature.name || layer.name || '';
  const subordination = feature.subordinationName || feature.calunga?.subordination ||
    (layer.style?.calunga ? superiorFromSymbol(layer.style.image) : '');
  if (subordination && !name.includes(' / ')) name += ' / ' + subordination;
  const history = (layer.publicHistory || layer.officialState?.publicHistory || [])
    .slice(-6)
    .map(entry => String(entry).replace(/Recuperacao quantitativa|Recuperação quantitativa/gi, 'Recompletado'));
  return [name, ...history].join('\n');
}
