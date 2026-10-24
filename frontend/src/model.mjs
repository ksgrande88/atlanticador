// Rules of the visual demonstration. These functions are not access control.
export const PARTIES = { azul: 'Azul', vermelho: 'Vermelho', direx: 'DIREx' };

export function availableFeatures(features, observer) {
  if (!Object.hasOwn(PARTIES, observer)) throw new Error('Perspectiva inválida');
  return features.filter(feature => feature.status === 'published' && (
    observer === 'direx' || (feature.kind === 'position' && feature.party === observer) ||
    (feature.kind === 'estimate' && feature.author === observer) ||
    (feature.kind === 'intervention' && feature.audiences.includes(observer))
  ));
}

export function presentation(feature, observer) {
  if (!Object.hasOwn(PARTIES, observer)) throw new Error('Perspectiva inválida');
  if (feature.kind === 'intervention') {
    return { affiliation: 'direction', color: '#d9b679', fill: '#f5e4ba', estimated: false, shape: 'rectangle' };
  }
  const friendly = observer === 'direx' ? feature.party === 'azul' : feature.party === observer;
  return {
    affiliation: friendly ? 'friendly' : 'hostile',
    color: friendly ? '#2377bd' : '#bf3b46',
    fill: friendly ? '#8bcef3' : '#f3a6ac',
    estimated: feature.kind === 'estimate',
    shape: friendly ? 'rectangle' : 'diamond',
  };
}

export function folderPath(feature) {
  if (feature.kind === 'intervention') return ['DIREx', ...feature.folders];
  if (feature.kind === 'estimate') return [`Estimativas do ${PARTIES[feature.author]}`, ...feature.folders];
  return [`Partido ${PARTIES[feature.party]}`, ...feature.folders];
}

export function matchingFeatures(features, query) {
  const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
  const term = normalize(query.trim());
  return features.filter(feature => normalize([feature.name, ...folderPath(feature)].join(' ')).includes(term));
}

export function makeTree(features) {
  const root = { children: new Map(), features: [] };
  for (const feature of features) {
    let node = root;
    for (const label of folderPath(feature)) {
      if (!node.children.has(label)) node.children.set(label, { label, children: new Map(), features: [] });
      node = node.children.get(label);
    }
    node.features.push(feature);
  }
  return root;
}

export function descendants(node) {
  return [...node.features, ...[...node.children.values()].flatMap(descendants)];
}

export function selectionState(features, selected) {
  const count = features.filter(feature => selected.has(feature.id)).length;
  return { checked: features.length > 0 && count === features.length, indeterminate: count > 0 && count < features.length };
}

export function setSelection(features, selected, checked) {
  for (const feature of features) checked ? selected.add(feature.id) : selected.delete(feature.id);
}

export function escapeMarkup(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
