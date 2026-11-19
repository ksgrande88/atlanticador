import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rectangleArea,polygonArea,circleRing,rectangleCorners} from '../frontend/src/map-measure.mjs';

test('retângulo cruza o antimeridiano pelo arco menor',()=>{
 const a={lat:0,lng:179},b={lat:1,lng:-179};
 assert.deepEqual(rectangleCorners(a,b).map(p=>p.lng),[179,181,181,179]);
 assert.ok(Math.abs(rectangleArea(a,b)/rectangleArea({lat:0,lng:0},{lat:1,lng:2})-1)<1e-12);
});
test('área esférica aceita orientação inversa e polígono côncavo',()=>{
 const p=[{lat:0,lng:0},{lat:0,lng:1},{lat:1,lng:1},{lat:1,lng:0}];
 const area=polygonArea(p);
 assert.ok(area>1.23e10&&area<1.24e10);
 assert.ok(Math.abs(polygonArea([...p].reverse())/area-1)<1e-12);
 const triangles=polygonArea([p[0],p[1],p[2]])+polygonArea([p[0],p[2],p[3]]);
 assert.ok(Math.abs(triangles/area-1)<1e-12);
 const c=[p[0],p[1],{lat:.3,lng:.5},p[2],p[3]];
 assert.ok(polygonArea(c)<area);
 assert.equal(polygonArea(p.slice(0,2)),0);
});
test('círculo conserva raio geodésico inclusive em latitude elevada',()=>{
 const radius=12000,origin={lat:-60,lng:170};
 for(const point of circleRing(origin,radius)){
  const radians=Math.PI/180,a=origin.lat*radians,b=point.lat*radians;
  const chord=Math.sin((b-a)/2)**2+Math.cos(a)*Math.cos(b)*Math.sin((point.lng-origin.lng)*radians/2)**2;
  assert.ok(Math.abs(6371000*2*Math.atan2(Math.sqrt(chord),Math.sqrt(1-chord))-radius)<1e-6);
 }
});
