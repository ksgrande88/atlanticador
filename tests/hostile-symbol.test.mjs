import test from 'node:test';
import assert from 'node:assert/strict';
import {friendlyFrame} from '../frontend/src/hostile-symbol.mjs';
const bitmap=shape=>{const width=48,height=48,data=new Uint8ClampedArray(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(shape(x,y)){const i=(y*width+x)*4;data.set([128,224,255,255],i);}return {data,width,height};};
test('reconhece moldura retangular azul sem modificar os pixels de origem',()=>{
 const p=bitmap((x,y)=>x>=6&&x<=41&&y>=12&&y<=35),before=p.data.slice();const f=friendlyFrame(p.data,p.width,p.height);
 assert(f);assert.equal(f.x0,6);assert.equal(f.x1,41);assert.equal(f.y0,12);assert.equal(f.y1,35);assert(!f.staff);assert(!f.dashed);assert.deepEqual(p.data,before);
});
test('recusa imagens sem moldura e um marcador circular azul',()=>{
 const empty=bitmap(()=>false);assert.equal(friendlyFrame(empty.data,48,48),null);
 const circle=bitmap((x,y)=>Math.hypot(x-24,y-24)<=13);assert.equal(friendlyFrame(circle.data,48,48),null);
});
