import test from 'node:test';
import assert from 'node:assert/strict';
import {validateDrawing,splitLine,joinLines,nearestSegment,transformDrawing,appendCartographicDrafts,cartographicLayers,commandLayerSnapshot} from '../frontend/src/cartographic-geometry.mjs';
const line=(coordinates,source='azul')=>({id:'a',kind:'line',name:'L Ct',source,coordinates,style:{width:3,color:'#123456'}});
test('cut preserves both endpoints and reconstructs original route on joining',()=>{
 const original=line([[0,0],[2,0],[3,1]]),at=nearestSegment(original.coordinates,[1,.1]);
 const [a,b]=splitLine(original,at);assert.deepEqual(a.coordinates,[[0,0],[1,0]]);assert.deepEqual(b.coordinates,[[1,0],[2,0],[3,1]]);
 assert.deepEqual(joinLines(a,b).coordinates,[[0,0],[1,0],[2,0],[3,1]]);assert.deepEqual(original.coordinates,[[0,0],[2,0],[3,1]]);
 assert.throws(()=>splitLine(original,{index:0,coord:[0,0]}));
});
test('named layers retain stable identity and proposed snapshots are independent',()=>{
 const a={...line([[0,0],[1,1]]),layerId:'manobra',layerName:'Manobra'},b={...line([[2,2],[3,3]]),id:'b',layerId:'eng',layerName:'Engenharia'};
 const layers=cartographicLayers([a,b]),snapshot=commandLayerSnapshot(layers[0]);
 a.name='Alteração privada';a.coordinates[0][0]=20;assert.equal(snapshot[0].name,'L Ct');assert.equal(snapshot[0].coordinates[0][0],0);assert.equal(snapshot[0].command_layer_id,'manobra');assert.equal(snapshot[0].layer,'Manobra');
 const scene={nodes:[],features:[]};appendCartographicDrafts(scene,[a,b]);assert.equal(scene.nodes.filter(n=>n.cartographicLayerId).length,2);
});
test('join chooses nearest endpoint orientation and rejects mixed parties',()=>{
 const a=line([[0,0],[1,0]]),b=line([[2,0],[1,0]]);assert.deepEqual(joinLines(a,b).coordinates,[[0,0],[1,0],[2,0]]);
 assert.throws(()=>joinLines(a,line([[1,0],[2,0]],'vermelho')));
});
test('transform rotates in a local geographic frame and rejects out of bounds',()=>{
 const item=line([[-44,-20],[-43,-20]]);assert.deepEqual(transformDrawing(item).coordinates,item.coordinates);
 const rotated=transformDrawing(item,{angle:180});assert.ok(Math.abs(rotated.coordinates[0][0]+43)<1e-9);
 assert.throws(()=>transformDrawing(item,{offset:[400,0]}));assert.throws(()=>validateDrawing(line([[1,1],[1,1]])));
});
test('drafts become ordinary exportable scene geometry with stable party and ids',()=>{
 const scene={nodes:[],features:[]};appendCartographicDrafts(scene,[line([[0,0],[1,1]])]);
 assert.equal(scene.nodes[0].parent,'branch-azul');assert.equal(scene.nodes[1].cartographicId,'a');assert.equal(scene.features[0].vertices.length,2);
});

test('standard nucleus dimensions remain metric at different latitudes',async()=>{
 const {standardAreaCoordinates}=await import('../frontend/src/cartographic-geometry.mjs');
 const distance=(a,b)=>{const r=Math.PI/180,lat=(b[1]-a[1])*r,lon=(b[0]-a[0])*r,h=Math.sin(lat/2)**2+Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin(lon/2)**2;return 6371008.8*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));};
 for(const latitude of [0,-25,-50]){const points=standardAreaCoordinates([-50,latitude],[500,400]);assert.equal(points.length,64);assert.ok(Math.abs(distance(points[0],points[32])-500)<.1);assert.ok(Math.abs(distance(points[16],points[48])-400)<.1);}
});
