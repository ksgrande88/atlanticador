import test from 'node:test';
import assert from 'node:assert/strict';
import {cloneSceneNodes} from '../frontend/src/scene-asset-cache.mjs';

test('reconstruções preservam a identidade dos ícones e de suas variantes para o cache',()=>{
 const image={type:'png',data:'original',hostile:{type:'svg',data:'hostile'}};
 const nodes=[{id:'troop',style:{image,size:6000}},{id:'group',type:'group'}];
 const first=cloneSceneNodes(nodes),second=cloneSceneNodes(nodes);
 assert.equal(first[0].style.image,image);assert.equal(second[0].style.image,image);
 assert.equal(first[0].style.image.hostile,image.hostile);
});

test('editar metadados da cena não altera a fonte do mapa',()=>{
 const nodes=[{id:'troop',style:{image:{type:'png',data:'original'},size:6000},officialState:{damage:0}}];
 const copy=cloneSceneNodes(nodes);copy[0].style.size=9000;copy[0].officialState.damage=40;
 assert.equal(nodes[0].style.size,6000);assert.equal(nodes[0].officialState.damage,0);
});
