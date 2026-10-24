import test from 'node:test';
import assert from 'node:assert/strict';
import { availableFeatures, presentation, makeTree, descendants, selectionState, setSelection, matchingFeatures, escapeMarkup } from '../frontend/src/model.mjs';
import { DEMO_FEATURES } from '../frontend/src/demo.mjs';
import { symbolSVG } from '../frontend/src/symbols.mjs';

test('cada partido vê posições próprias e suas estimativas, sem posição própria inimiga', () => {
  for (const observer of ['azul', 'vermelho']) {
    const features = availableFeatures(DEMO_FEATURES, observer);
    assert(features.some(feature => feature.kind === 'position'));
    assert(features.some(feature => feature.kind === 'estimate'));
    assert(features.every(feature => feature.kind !== 'position' || feature.party === observer));
    assert(features.every(feature => feature.kind !== 'estimate' || feature.author === observer));
  }
});

test('a DIREx vê Azul como retângulo e Vermelho como losango, inclusive nas estimativas', () => {
  for (const feature of DEMO_FEATURES.filter(feature => feature.kind !== 'intervention')) {
    const view = presentation(feature, 'direx');
    assert.equal(view.shape, feature.party === 'azul' ? 'rectangle' : 'diamond');
    assert.equal(view.estimated, feature.kind === 'estimate');
  }
});

test('Vermelho se vê como amigo azul e a estimativa do Azul como inimigo', () => {
  assert.equal(presentation(DEMO_FEATURES.find(f => f.id === 'vm-boreal'), 'vermelho').affiliation, 'friendly');
  assert.equal(presentation(DEMO_FEATURES.find(f => f.id === 'vm-est-aurora'), 'vermelho').shape, 'diamond');
});

test('versões pendentes e futuras não entram no conjunto publicado', () => {
  for (const status of ['draft', 'pending', 'scheduled', 'approved']) {
    for (const observer of ['direx', 'azul', 'vermelho']) {
      assert.equal(availableFeatures([{ ...DEMO_FEATURES[0], status }], observer).length, 0);
    }
  }
});

test('intervenção respeita audiência na demonstração', () => {
  const feature = { ...DEMO_FEATURES.at(-1), audiences: ['azul'] };
  assert.equal(availableFeatures([feature], 'vermelho').length, 0);
  assert.equal(availableFeatures([feature], 'azul').length, 1);
  assert.equal(availableFeatures([feature], 'direx').length, 1);
});

test('árvore mantém subdivisões e seleção parcial de descendentes', () => {
  const tree = makeTree(DEMO_FEATURES);
  const root = tree.children.get('Partido Azul');
  assert(root.children.get('Movimento e Manobra').children.has('Elementos terrestres'));
  const features = descendants(root);
  const selection = new Set();
  setSelection(features.slice(0, 1), selection, true);
  assert.deepEqual(selectionState(features, selection), { checked: false, indeterminate: true });
  setSelection(features, selection, true);
  assert.deepEqual(selectionState(features, selection), { checked: true, indeterminate: false });
  setSelection(features, selection, false);
  assert.deepEqual(selectionState(features, selection), { checked: false, indeterminate: false });
  assert.equal(descendants(tree).length, DEMO_FEATURES.length);
});

test('busca aceita acentos e destinos; nomes não injetam HTML no símbolo', () => {
  assert(matchingFeatures(DEMO_FEATURES, 'logistica').length >= 2);
  assert.equal(matchingFeatures(DEMO_FEATURES, 'zzzz').length, 0);
  assert.equal(escapeMarkup('<script>'), '&lt;script&gt;');
  assert(!symbolSVG({ ...DEMO_FEATURES[0], echelon: '<script>' }, 'direx').includes('<script>'));
});

test('estimativa tem hachura em SVG e posição própria tem preenchimento sólido', () => {
  const estimate = symbolSVG(DEMO_FEATURES.find(f => f.kind === 'estimate'), 'direx');
  const position = symbolSVG(DEMO_FEATURES[0], 'direx');
  assert.match(estimate, /fill="url\(#estimate-/);
  assert.doesNotMatch(position, /fill="url\(#estimate-/);
});
