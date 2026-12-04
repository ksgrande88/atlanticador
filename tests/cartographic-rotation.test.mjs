import test from 'node:test';
import assert from 'node:assert/strict';
import {rotationCentroid} from '../frontend/src/cartographic-rotation.mjs';
test('rotation uses the area centroid and subtracts holes independently of winding',()=>{
 const a={kind:'area',coordinates:[[0,0],[4,0],[4,4],[0,4]],holes:[[[2,0],[4,0],[4,2],[2,2]]]};
 const p=rotationCentroid([a]);assert.ok(Math.abs(p[0]-5/3)<1e-9);assert.ok(Math.abs(p[1]-7/3)<1e-9);a.holes[0].reverse();assert.deepEqual(rotationCentroid([a]),p);
});
test('line and point selections have a finite fallback pivot',()=>{assert.deepEqual(rotationCentroid([{kind:'line',coordinates:[[0,0],[2,2]]}]),[1,1]);assert.deepEqual(rotationCentroid([{kind:'point',coordinates:[[4,5]]}]),[4,5]);});

test('adding collinear vertices does not displace a line pivot',()=>{assert.deepEqual(rotationCentroid([{kind:'line',coordinates:[[0,0],[1,0],[10,0]]}]),[5,0]);assert.deepEqual(rotationCentroid([{kind:'point',coordinates:[[0,0]],visual:[4,5]}]),[4,5]);});
test('symbol rotation uses the SVG direction corresponding to the geographic rotation',async()=>{const {transformDrawing}=await import('../frontend/src/cartographic-geometry.mjs');const item={kind:'point',name:'Símbolo',coordinates:[[0,0]],visual:[1,0],style:{normRotation:0}};const next=transformDrawing(item,{angle:90,origin:[0,0]});assert.equal(next.style.normRotation,-90);assert.ok(next.visual[1]>.99);});
