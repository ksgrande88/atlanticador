import {test} from 'node:test';
import assert from 'node:assert/strict';
import {toggleSmoothing,cutCurve} from '../frontend/src/cartographic-tools.mjs';
import {transformDrawing} from '../frontend/src/cartographic-geometry.mjs';
import {stretchDrawing} from '../frontend/src/cartographic-select-transform.mjs';
const line=()=>({kind:'line',name:'Linha',coordinates:[[0,0],[1,0],[1,1]],style:{smooth:false,color:'#111111'}});
test('smoothing toggles restore exact geometry without accumulating rounding',()=>{
 const original=line(),rounded=toggleSmoothing(original);
 assert.ok(rounded.smoothingOriginal);
 assert.deepEqual(toggleSmoothing(rounded),original);
 assert.deepEqual(toggleSmoothing(toggleSmoothing(rounded)),rounded);
 const recolored=structuredClone(rounded);recolored.style.color='#ff0000';
 assert.equal(toggleSmoothing(recolored).style.color,'#ff0000');
});
test('restoring after movement or stretch keeps the transformed position',()=>{
 const original=line(),rounded=toggleSmoothing(original);
 assert.deepEqual(toggleSmoothing(transformDrawing(rounded,{offset:[2,3]})).coordinates,
                  transformDrawing(original,{offset:[2,3]}).coordinates);
 const stretched=stretchDrawing(rounded,p=>p,p=>p,{origin:[0,0],scale:[2,1]});
 assert.deepEqual(toggleSmoothing(stretched).coordinates,[[0,0],[2,0],[2,1]]);
});
test('turning smoothing off after a cut does not resurrect the whole line',()=>{
 const pieces=cutCurve(toggleSmoothing(line()),{index:1,t:.5});
 for(const piece of pieces){
  const restored=toggleSmoothing(piece);
  assert.deepEqual(restored.coordinates,piece.coordinates);
  assert.deepEqual(restored.controls,{});
  assert.equal(restored.smoothingOriginal,undefined);
 }
});
