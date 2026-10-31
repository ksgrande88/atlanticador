import test from 'node:test';
import assert from 'node:assert/strict';
import {friendlyFrame,hostileFrame} from '../frontend/src/hostile-symbol.mjs';
const bitmap=shape=>{const width=48,height=48,data=new Uint8ClampedArray(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(shape(x,y)){const i=(y*width+x)*4;data.set([128,224,255,255],i);}return {data,width,height};};
test('reconhece moldura retangular azul sem modificar os pixels de origem',()=>{
 const p=bitmap((x,y)=>x>=6&&x<=41&&y>=12&&y<=35),before=p.data.slice();const f=friendlyFrame(p.data,p.width,p.height);
 assert(f);assert.equal(f.x0,6);assert.equal(f.x1,41);assert.equal(f.y0,12);assert.equal(f.y1,35);assert(!f.staff);assert(!f.dashed);assert.deepEqual(p.data,before);
});
test('recusa imagens sem moldura e um marcador circular azul',()=>{
 const empty=bitmap(()=>false);assert.equal(friendlyFrame(empty.data,48,48),null);
 const circle=bitmap((x,y)=>Math.hypot(x-24,y-24)<=13);assert.equal(friendlyFrame(circle.data,48,48),null);
});

test('moldura azul clara também é reconhecida',()=>{const p=bitmap((x,y)=>x>=6&&x<=41&&y>=12&&y<=35);for(let i=0;i<p.data.length;i+=4)if(p.data[i+3])p.data.set([173,216,230,255],i);assert(friendlyFrame(p.data,48,48));});
test('reconhece losango vermelho e recusa retângulo ou círculo vermelhos',()=>{const make=shape=>{const p=bitmap(shape);for(let i=0;i<p.data.length;i+=4)if(p.data[i+3])p.data.set([241,162,168,255],i);return p;};const diamond=make((x,y)=>Math.abs(x-24)+Math.abs(y-24)<=16);assert(hostileFrame(diamond.data,48,48));for(const shape of [(x,y)=>x>=8&&x<=40&&y>=8&&y<=40,(x,y)=>Math.hypot(x-24,y-24)<=16]){const p=make(shape);assert.equal(hostileFrame(p.data,48,48),null);}});
