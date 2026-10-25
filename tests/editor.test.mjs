import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { History, initialScene, newLayer, addFeature, vertex, translateFeature, deleteVertex, deletePoint, groupNodes, children, moveNode, stepNode, orderedLayers, toGeoJSON, writable } from '../frontend/src/scene.mjs';
import { addTwist, validCoords, pathD, unionAreas, snapPoint, insideBox } from '../frontend/src/geometry.mjs';
import { DEMO_FEATURES } from '../frontend/src/demo.mjs';
const require=createRequire(import.meta.url),clipping=require('../frontend/vendor/polygon-clipping/polygon-clipping.js');
const fresh=()=>({version:2,nodes:[],features:[]});

test('histórico desfaz/refaz criação, exclusão e estilo; falhas restauram estado',()=>{
 const h=new History(fresh());h.change(s=>newLayer(s,'line'));const id=h.scene.nodes[0].id;
 h.change(s=>{s.nodes[0].style.width=9;});h.undo();assert.equal(h.scene.nodes[0].style.width,3);h.redo();assert.equal(h.scene.nodes[0].style.width,9);
 assert.throws(()=>h.change(s=>{s.nodes=[];throw Error('falha')}));assert.equal(h.scene.nodes[0].id,id);
 h.change(s=>s.nodes=[]);h.undo();assert.equal(h.scene.nodes.length,1);h.undo();h.change(s=>s.nodes[0].name='Nova');assert.equal(h.redo(),false);
});
test('movimento de conjunto preserva reta relativa e movimento gráfico não altera âncora',()=>{
 const f={vertices:[vertex([1,2])],badges:{}};f.badges[f.vertices[0].id]=[3,5];translateFeature(f,2,4);
 assert.deepEqual(f.vertices[0].coord,[3,6]);assert.deepEqual(f.badges[f.vertices[0].id],[5,9]);
 f.badges[f.vertices[0].id]=[8,10];assert.deepEqual(f.vertices[0].coord,[3,6]);
});
test('multiponto mantém identidade e estilo da camada ao adicionar ou remover ocorrência',()=>{
 const s=fresh(),n=newLayer(s,'point'),f=addFeature(s,n.id,[[0,0],[1,1],[2,2]]);const id=f.id;
 deletePoint(f,f.vertices[1].id);assert.equal(f.id,id);assert.equal(s.features.length,1);assert.equal(f.vertices.length,2);
 n.style.rotation=45;assert.equal(s.nodes[0].style.rotation,45);
});
test('envolvimento usa três vértices e encaixa no fim preservando a extensão',()=>{
 const f={vertices:[[0,0],[10,0]].map(vertex),badges:{},twist:null};const end=f.vertices.at(-1).id;
 addTwist(f,end);assert.equal(f.vertices.length,3);assert.deepEqual(f.vertices.map(v=>v.coord),[[0,0],[5,0],[10,0]]);assert.equal(f.twist.length,3);
 const ids=f.twist;f.vertices[1].coord=[5,1];assert.deepEqual(f.twist,ids);
 // Give the line one more vertex so deletion is geometrically valid.
 f.vertices.push(vertex([15,0]));deleteVertex(f,ids[1]);assert.equal(f.twist,null);
});
test('aplicar novamente substitui o único envolvimento',()=>{
 const f={vertices:[[0,0],[1,0],[2,0],[3,0]].map(vertex),badges:{}};
 addTwist(f,f.vertices[0].id);addTwist(f,f.vertices[1].id);assert.equal(f.twist.length,3);assert.equal(f.twist[0],f.vertices[1].id);
});
test('suavização altera o caminho desenhado, não as coordenadas',()=>{
 const p=[{x:0,y:0},{x:10,y:10},{x:20,y:0}],before=structuredClone(p);
 assert.match(pathD(p,true),/Q/);assert.deepEqual(p,before);
});
test('snap encontra vértices/segmentos fornecidos e respeita exclusão',()=>{
 const f={vertices:[[0,0],[100,0]].map(vertex)},project=c=>({x:c[0],y:c[1]}),unproject=p=>[p.x,p.y];
 assert.deepEqual(snapPoint({x:30,y:3},[f],project,unproject),[30,0]);
 assert.deepEqual(snapPoint({x:30,y:3},[f],project,unproject,f.vertices.map(v=>v.id)),[30,3]);
 assert.deepEqual(snapPoint({x:30,y:3},[{...f,pointsOnly:true}],project,unproject),[30,3]);
});
test('retângulo seleciona apenas objetos inteiramente contidos',()=>{
 assert.equal(insideBox([{x:3,y:3},{x:5,y:5}],{x:0,y:0,w:10,h:10}),true);
 assert.equal(insideBox([{x:3,y:3},{x:11,y:5}],{x:0,y:0,w:10,h:10}),false);
});
test('união exige mesma camada e conectividade; preserva buracos',()=>{
 const poly=(coords,id='one')=>({layerId:id,rings:[coords.map(vertex)]});
 const a=poly([[0,0],[1,0],[1,1],[0,1]]),b=poly([[1,0],[2,0],[2,1],[1,1]]);
 assert.equal(unionAreas([a,b],clipping.union).length,1);
 assert.throws(()=>unionAreas([a,{...b,layerId:'other'}],clipping.union),/mesma camada/);
 assert.throws(()=>unionAreas([a,poly([[3,0],[4,0],[4,1],[3,1]])],clipping.union),/encostar/);
 const frame=poly([[0,0],[4,0],[4,4],[0,4]]);frame.rings.push([[1,1],[1,3],[3,3],[3,1]].map(vertex));
 assert.equal(unionAreas([frame,poly([[4,0],[5,0],[5,4],[4,4]])],clipping.union).length,2);
});
test('grupos preservam ordem e não admitem ciclos',()=>{
 const s=fresh(),a=newLayer(s,'line',{},null,'A'),b=newLayer(s,'line',{},null,'B'),c=newLayer(s,'area',{},null,'C');
 const before=orderedLayers(s).map(n=>n.id),group=groupNodes(s,[a.id,b.id]);
 assert.equal(children(s,null)[1].id,group.id);assert.deepEqual(children(s,group.id).map(n=>n.id),before.filter(id=>[a.id,b.id].includes(id)));
 assert.throws(()=>moveNode(s,group.id,a.id));
 moveNode(s,c.id,group.id);assert.throws(()=>moveNode(s,group.id,c.id));
 stepNode(s,c.id,-1);assert.equal(children(s,group.id).at(-2).id,c.id);
});
test('validação rejeita linhas sem extensão, áreas degeneradas e cruzadas',()=>{
 assert.throws(()=>validCoords([[0,0],[0,0]],'line'));
 assert.throws(()=>validCoords([[0,0],[1,1],[2,2]],'area'));
 assert.throws(()=>validCoords([[0,0],[3,3],[0,3],[3,0]],'area'));
 assert.equal(validCoords([[0,0],[3,0],[3,3],[0,3]],'area'),true);
});
test('exportação é rascunho GeoJSON e nunca altera fixture publicada',()=>{
 const before=JSON.stringify(DEMO_FEATURES),s=initialScene(DEMO_FEATURES),h=new History(s);
 h.change(s=>s.features[0].name='Alterado');assert.equal(JSON.stringify(DEMO_FEATURES),before);
 const json=toGeoJSON(h.scene);assert.equal(json.properties.state,'local-draft');assert.equal(json.features[0].properties.state,'draft');
 const layer=h.scene.nodes.find(n=>n.protected);assert.throws(()=>writable(h.scene,layer.id,'azul'),/protegida/);assert.equal(writable(h.scene,layer.id,'direx').id,layer.id);
 const red=h.scene.nodes.find(n=>n.source?.party==='vermelho'&&n.source.kind==='position');assert.equal(red.style.color,'#bf3b46');
 const ownRed=initialScene(DEMO_FEATURES.filter(f=>f.party==='vermelho'),'vermelho').nodes.find(n=>n.type==='point');assert.equal(ownRed.style.color,'#2377bd');
});
