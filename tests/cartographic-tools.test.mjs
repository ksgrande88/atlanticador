import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {curveDrawing,sampledPath,nearestCurve,insertCurveVertex,cutCurve,trimCurve,moveVertex,snapCoordinate,pathIntersectsBox,combineAreas,reverseDrawing} from '../frontend/src/cartographic-tools.mjs';
const require=createRequire(import.meta.url),clipping=require('../frontend/vendor/polygon-clipping/polygon-clipping.js');
import {joinLines} from '../frontend/src/cartographic-geometry.mjs';
const line=()=>({id:'a',kind:'line',source:'azul',name:'L1',coordinates:[[0,0],[1,1],[2,0]],style:{}});
test('inserting and splitting a cubic preserves its geographic shape and control handles',()=>{
 const item=curveDrawing(line()),at={index:0,t:.37},inserted=insertCurveVertex(item,at),parts=cutCurve(item,at);
 assert.equal(inserted.coordinates.length,4);assert.deepEqual(parts[0].coordinates.at(-1),parts[1].coordinates[0]);
 const sample=sampledPath(item,50);for(const point of sample){const near=nearestCurve(inserted,point);assert.ok(near.distance<.001);}
 assert.ok(parts.every(x=>Object.keys(x.controls).length));
});
test('trimming inside one cubic removes the requested interval',()=>{
 const item=curveDrawing(line()),parts=trimCurve(item,{index:0,t:.2},{index:0,t:.7});
 assert.equal(parts.length,2);assert.deepEqual(parts[0].coordinates[0],item.coordinates[0]);assert.deepEqual(parts[1].coordinates.at(-1),item.coordinates.at(-1));assert.notDeepEqual(parts[0].coordinates.at(-1),parts[1].coordinates[0]);
});
test('snapping excludes the vertices that are being moved',()=>{
 const items=[line()];assert.deepEqual(snapCoordinate([.02,.02],items,p=>p,{threshold:.1}),[0,0]);assert.deepEqual(snapCoordinate([.02,.02],items,p=>p,{threshold:.1,exclude:()=>true}),[.02,.02]);
});
test('rectangle selection detects crossing lines and enclosing areas, not only vertices',()=>{
 assert.ok(pathIntersectsBox([[-2,0],[2,0]],[-1,-1,1,1]));assert.ok(pathIntersectsBox([[-2,-2],[2,-2],[2,2],[-2,2]],[-1,-1,1,1],true));assert.equal(pathIntersectsBox([[3,3],[5,5]],[-1,-1,1,1]),false);
});
test('area subtraction preserves holes and disconnected union preserves all parts',()=>{
 const area=(id,c)=>({id,kind:'area',source:'azul',name:id,coordinates:c,style:{}}),outer=area('outer',[[0,0],[4,0],[4,4],[0,4]]),inner=area('inner',[[1,1],[2,1],[2,2],[1,2]]);
 const difference=combineAreas([outer,inner],'difference',clipping);assert.equal(difference[0].holes.length,1);assert.equal(outer.holes,undefined);
 assert.equal(combineAreas([outer,area('other',[[6,6],[7,6],[7,7],[6,7]])],'union',clipping).length,2);
});
test('moving anchors translates their handles; reversing twice retains the curve',()=>{
 const item=curveDrawing(line()),before=structuredClone(item);moveVertex(item,1,[2,2]);assert.ok(Math.abs(item.controls[1].out[0]-before.controls[1].out[0]-1)<1e-10);assert.deepEqual(reverseDrawing(reverseDrawing(before)),before);
});

test('joining curved lines keeps both sets of editable controls',()=>{const a=curveDrawing(line()),b=curveDrawing({...line(),coordinates:[[2,0],[3,-1],[4,0]]}),joined=joinLines(a,b);assert.equal(joined.coordinates.length,5);assert.ok(joined.controls[1]);assert.ok(joined.controls[3]);assert.ok(sampledPath(joined).length>5);});

test('legacy KMZ command styles cannot inject image assets or unbounded values',async()=>{const {readCommandStyle}=await import('../frontend/src/command-symbols.mjs');const style=readCommandStyle({normStyle:'axis',normWidth:24,labelFont:999,image:{data:'javascript:bad'},normType:'LSAA',labelPosition:[-43,-22]});assert.equal(style.normStyle,'axis');assert.equal(style.normWidth,24);assert.equal(style.labelFont,undefined);assert.equal(style.image,undefined);assert.deepEqual(style.labelPosition,[-43,-22]);});

test('curve sampling stays within the publication limit without discarding anchors',()=>{const item=curveDrawing({...line(),coordinates:Array.from({length:400},(_,i)=>[-44+i*.001,-22+Math.sin(i)*.001])}),sample=sampledPath(item);assert.ok(sample.length<=2000);assert.deepEqual(sample[0],item.coordinates[0]);assert.ok(Math.abs(sample.at(-1)[0]-item.coordinates.at(-1)[0])<1e-10);});
