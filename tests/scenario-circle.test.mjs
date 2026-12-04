import test from 'node:test';
import assert from 'node:assert/strict';
import {circleRing} from '../frontend/src/map-measure.mjs';
import {circleDefinition} from '../frontend/src/scenario-circle-editor.mjs';
test('recupera centro e raio de círculos antigos em diferentes latitudes',()=>{
 for(const center of [{lng:-43,lat:-23},{lng:-70,lat:-55},{lng:-60,lat:4}]){
  const area={name:'Área circular 1',features:[{rings:[circleRing(center,18000).map(p=>({coord:[p.lng,p.lat]}))]}]};
  const result=circleDefinition(area);assert(Math.abs(result.center[0]-center.lng)<1e-8);assert(Math.abs(result.center[1]-center.lat)<1e-8);assert(Math.abs(result.radius-18000)<.001);
  area.features[0].rings[0][0].coord[0]+=.1;assert.equal(circleDefinition(area),null);
 }
});
test('metadados são copiados e polígonos convertidos permanecem polígonos',()=>{
 const circle={center:[-43,-23],radius:10000},area={circle};
 const result=circleDefinition(area);result.center[0]=0;assert.equal(circle.center[0],-43);
 assert.equal(circleDefinition({name:'Polígono 1',features:[]}),null);
});
