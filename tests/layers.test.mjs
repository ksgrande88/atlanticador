import test from 'node:test';
import assert from 'node:assert/strict';
import {children,groupNodes,orderedLayers} from '../frontend/src/scene.mjs';
import {moveLayers,setLayerVisibility,topSelection,ungroupLayers} from '../frontend/src/layer-tree.mjs';
import {resolveArchivePath} from '../frontend/src/exchange.mjs';
const fresh=()=>({nodes:[{id:'r',type:'group',parent:null,branch:'direx',visible:true},{id:'g',type:'group',parent:'r',visible:true},{id:'a',type:'line',parent:'g',visible:true},{id:'b',type:'line',parent:'g',visible:false},{id:'c',type:'area',parent:'r',visible:true}],features:[]});
test('arrasto múltiplo preserva ordem, evita duplicar descendentes e reverte ciclos',()=>{
 const s=fresh();assert.deepEqual(topSelection(s,['g','a']),['g']);
 moveLayers(s,['a','b'],'r','c');assert.deepEqual(children(s,'r').map(n=>n.id),['g','a','b','c']);
 const before=structuredClone(s);assert.throws(()=>moveLayers(s,['a','g'],'g'));assert.deepEqual(s,before);
});
test('agrupar níveis diferentes usa ancestral comum e mantém o ramo',()=>{
 const s=fresh(),g=groupNodes(s,['a','c']);assert.equal(g.parent,'r');
 assert.deepEqual(children(s,g.id).map(n=>n.id),['a','c']);assert.throws(()=>groupNodes(s,['r']));
});
test('desagrupar preserva feições e ordem; seleção inválida é atômica',()=>{
 const s=fresh(),before=structuredClone(s);assert.throws(()=>ungroupLayers(s,['g','r']));assert.deepEqual(s,before);
 const order=orderedLayers(s).map(n=>n.id);ungroupLayers(s,['g']);assert.deepEqual(orderedLayers(s).map(n=>n.id),order);assert(s.nodes.filter(n=>n.type!=='group').every(n=>n.parent==='r'));
});
test('visibilidade de grupo propaga e reexibir folha habilita ancestrais',()=>{
 const s=fresh();setLayerVisibility(s,'r',false);assert(s.nodes.every(n=>!n.visible));
 setLayerVisibility(s,'a',true);assert(s.nodes.find(n=>n.id==='r').visible);assert(s.nodes.find(n=>n.id==='g').visible);assert(!s.nodes.find(n=>n.id==='b').visible);
});
test('recursos de KMZ resolvem caminhos relativos sem buscar URLs nem escapar do arquivo',()=>{
 assert.equal(resolveArchivePath('maps/doc.kml','../icons/a%20b.png'),'icons/a b.png');
 for(const href of ['../../outside.png','https://example.org/a.png','/a.png','%xx'])assert.equal(resolveArchivePath('maps/doc.kml',href),null);
});
