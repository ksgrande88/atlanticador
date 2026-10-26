// Local working scenes. Published fixtures are never mutated or shared by this editor.
import { presentation, PARTIES } from './model.mjs';
export const clone = value => structuredClone(value);
export const uid = () => globalThis.crypto.randomUUID();
export const vertex = coord => ({ id: uid(), coord: [...coord] });
export const verticesOf = feature => feature.rings ? feature.rings.flat() : feature.vertices;
export const styleDefaults = () => ({ color: '#367eb3', fill: '#81c8ea', opacity: 1, fillOpacity: .2, width: 3, dash: '', smooth: false, arrows: 'none', size: 6000, rotation: 0, symbol: 'calunga', nature: 'Infantaria', echelon: 'II', image: null, monochrome: false, ratio: 1.03 });

export function initialScene(features, observer = 'direx') {
  const scene = { version: 2, nodes: [], features: [] };
  const folders = new Map();
  for (const source of features) {
    const type = source.geometry.type === 'Point' ? 'point' : source.geometry.type === 'Polygon' ? 'area' : 'line';
    let parent = null;
    const origin = source.kind === 'estimate' ? `Estimativas do ${PARTIES[source.author]}` : source.kind === 'intervention' ? 'DIREx' : `Partido ${PARTIES[source.party]}`;
    const parts = [origin, ...source.folders]; let key = '';
    for (const name of parts) {
      key += '/' + name;
      if (!folders.has(key)) { const id = `initial-${observer}-group-${encodeURIComponent(key)}`; folders.set(key, id); scene.nodes.push({ id, name, type: 'group', parent, visible: true }); }
      parent = folders.get(key);
    }
    const id = `initial-${observer}-${source.id}`;
    const visual=presentation(source,observer);
    scene.nodes.push({ id, parent, name: source.name, type, visible: true, protected: source.kind === 'intervention', source: clone(source), style: { ...styleDefaults(), color:visual.color, fill:visual.fill, nature: source.nature, echelon: source.echelon } });
    const f = { id: `initial-${observer}-feature-${source.id}`, layerId: id, name: source.name, description: source.description, twist: null, badges: {} };
    if (type === 'area') f.rings = source.geometry.coordinates.map(ring => ring.slice(0, -1).map(vertex));
    else f.vertices = (type === 'point' ? [source.geometry.coordinates] : source.geometry.coordinates).map(vertex);
    if (type === 'point') { const v = f.vertices[0]; f.badges[v.id] = [v.coord[0] + .018, v.coord[1] + .012]; }
    let vi=0;const oldBadges=f.badges;f.badges={};for(const v of verticesOf(f)){const old=v.id;v.id=`${f.id}-vertex-${vi++}`;if(oldBadges[old])f.badges[v.id]=oldBadges[old];}
    scene.features.push(f);
  }
  return scene;
}

export function children(scene, parent = null) { return scene.nodes.filter(node => node.parent === parent); }
export function nodeIdsBelow(scene, id) { return [id, ...children(scene, id).flatMap(node => nodeIdsBelow(scene, node.id))]; }
export function orderedLayers(scene, parent = null) { return children(scene, parent).flatMap(node => node.type === 'group' ? orderedLayers(scene, node.id) : [node]); }
export function visibleNode(scene, node) { return node.visible && (!node.parent || visibleNode(scene, scene.nodes.find(n => n.id === node.parent))); }
export function safeName(name) { const s = String(name).trim().slice(0, 120); if (!s) throw Error('Informe um nome.'); return s; }
export function writable(scene, layerId, observer) {
  const layer = scene.nodes.find(n => n.id === layerId);
  if (!layer || layer.type === 'group') throw Error('Escolha uma camada de feições.');
  if (layer.protected && observer !== 'direx') throw Error('Camada protegida da DIREx. A alteração depende da direção.');
  return layer;
}

export class History {
  constructor(scene) { this.scene = clone(scene); this.past = []; this.future = []; }
  change(action) {
    const before = clone(this.scene);
    try { action(this.scene); } catch (error) { this.scene = before; throw error; }
    this.past.push(before); if (this.past.length > 100) this.past.shift(); this.future = [];
  }
  undo() { if (!this.past.length) return false; this.future.push(clone(this.scene)); this.scene = this.past.pop(); return true; }
  redo() { if (!this.future.length) return false; this.past.push(clone(this.scene)); this.scene = this.future.pop(); return true; }
}

export function newLayer(scene, type, style = {}, parent = null, name) {
  const node = { id: uid(), name: name || `${type === 'point' ? 'Símbolos' : type === 'line' ? 'Linhas' : 'Áreas'} ${scene.nodes.filter(n => n.type === type).length + 1}`, type, parent, visible: true, protected: false, source: null, style: { ...styleDefaults(), ...clone(style) } };
  const first = scene.nodes.findIndex(n => n.parent === parent);
  scene.nodes.splice(first < 0 ? scene.nodes.length : first, 0, node);
  return node;
}
export function addFeature(scene, layerId, coords, name, badges = {}) {
  const layer = scene.nodes.find(n => n.id === layerId);
  if (!layer || layer.type === 'group') throw Error('Camada inválida.');
  const feature = { id: uid(), layerId, name: name || `${layer.name} · ${scene.features.filter(f => f.layerId === layerId).length + 1}`, description: '', twist: null, badges: clone(badges) };
  if (layer.type === 'area') feature.rings = [coords.map(vertex)]; else feature.vertices = coords.map(vertex);
  scene.features.push(feature); return feature;
}
export function deleteVertex(feature, id) {
  const lists = feature.rings || [feature.vertices];
  const ring = lists.find(list => list.some(v => v.id === id));
  if (!ring) return;
  const min = feature.rings ? 3 : 2;
  // A one-point multipoint is removed through feature deletion instead.
  if (ring.length <= min) throw Error(`A geometria precisa manter ${min} vértices. Use Deletar para excluir a feição.`);
  ring.splice(ring.findIndex(v => v.id === id), 1);
  if (feature.twist?.includes(id)) feature.twist = null;
  delete feature.badges[id];
}
export function deletePoint(feature, id) {
  if (feature.vertices.length <= 1) throw Error('Use Deletar para remover a última ocorrência e a feição.');
  feature.vertices = feature.vertices.filter(v => v.id !== id); delete feature.badges[id];
}
export function translateFeature(feature, dx, dy) {
  for (const v of verticesOf(feature)) v.coord = [v.coord[0] + dx, v.coord[1] + dy];
  for (const id of Object.keys(feature.badges)) feature.badges[id] = [feature.badges[id][0] + dx, feature.badges[id][1] + dy];
}
export function moveNode(scene, id, parent, beforeId = null) {
  const node = scene.nodes.find(n => n.id === id);
  if(node?.branch)throw Error('Os três ramos principais são fixos.');
  if (!node || id === parent || nodeIdsBelow(scene, id).includes(parent)) throw Error('Não é possível colocar um grupo dentro dele mesmo.');
  if (parent && scene.nodes.find(n => n.id === parent)?.type !== 'group') throw Error('Destino deve ser um grupo.');
  scene.nodes.splice(scene.nodes.indexOf(node), 1); node.parent = parent;
  const before = scene.nodes.findIndex(n => n.id === beforeId && n.parent === parent);
  scene.nodes.splice(before < 0 ? scene.nodes.length : before, 0, node);
}
export function stepNode(scene, id, direction) {
  const node = scene.nodes.find(n => n.id === id); if (!node) return;
  const siblings = children(scene, node.parent), i = siblings.indexOf(node), next = siblings[i + direction];
  if (!next) return;
  const a = scene.nodes.indexOf(node), b = scene.nodes.indexOf(next);
  [scene.nodes[a], scene.nodes[b]] = [scene.nodes[b], scene.nodes[a]];
}
export function groupNodes(scene, ids) {
  const distinct = [...new Set(ids)].filter(id => scene.nodes.some(n => n.id === id));
  const top = distinct.filter(id => !distinct.some(other => other !== id && nodeIdsBelow(scene, other).includes(id)));
  if (!top.length) throw Error('Selecione camadas ou feições para agrupar.');
  const nodes = scene.nodes.filter(n => top.includes(n.id));
  if(nodes.some(n=>n.branch))throw Error('Os três ramos principais são fixos.');
  const ancestors=n=>{const out=[n.parent];while(out.at(-1)){const p=scene.nodes.find(x=>x.id===out.at(-1));out.push(p?.parent??null);}return out;};
  const paths=nodes.map(ancestors),parent=paths[0].find(id=>paths.every(p=>p.includes(id)))??null;
  const first = nodes[0], group = { id: uid(), name: 'Novo grupo', type: 'group', parent, visible: true };
  scene.nodes.splice(scene.nodes.indexOf(first), 0, group);
  for (const node of nodes) node.parent = group.id;
  return group;
}

export function geometry(feature, type) {
  if (type === 'area') return { type: 'Polygon', coordinates: feature.rings.map(r => [...r.map(v => v.coord), r[0].coord]) };
  return { type: type === 'line' ? 'LineString' : 'MultiPoint', coordinates: feature.vertices.map(v => v.coord) };
}
export function toGeoJSON(scene) {
  return { type: 'FeatureCollection', properties: { state: 'local-draft', warning: 'Rascunho local, sem aprovação ou publicação', version: 2, layers: scene.nodes.map(clone) }, features: scene.features.map(f => {
    const layer = scene.nodes.find(n => n.id === f.layerId);
    return { type: 'Feature', id: f.id, properties: { name: f.name, description: f.description, layerId: f.layerId, style: layer.style, badges: f.badges, twist: f.twist, editorVertices:f.rings||f.vertices, state: 'draft' }, geometry: geometry(f, layer.type) };
  }) };
}

