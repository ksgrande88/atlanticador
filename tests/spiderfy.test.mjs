import test from 'node:test';
import assert from 'node:assert/strict';
import {overlappingPoints,spiderLayout} from '../frontend/src/spiderfy.mjs';
const point=(key,x=200,y=200,width=32,height=32)=>({key,x,y,width,height});
test('dispersor seleciona apenas símbolos próximos visíveis',()=>{
 const points=[point('a'),point('b',215),point('longe',400),{...point('oculto'),visible:false},{...point('transparente'),opacity:0}];
 assert.deepEqual(overlappingPoints(points,'a').map(p=>p.key),['a','b']);assert.deepEqual(overlappingPoints(points,'ausente'),[]);
});
test('estrela separa símbolos sem reescrever suas posições de origem',()=>{
 const points=Array.from({length:8},(_,i)=>point(String(i),400,300)),before=structuredClone(points);
 const layout=spiderLayout(points,{width:900,height:650});assert.equal(layout.size,8);assert.deepEqual(points,before);
 const positions=[...layout.values()];assert.equal(new Set(positions.map(p=>p.x+','+p.y)).size,8);
 for(let i=0;i<positions.length;i++)for(let j=i+1;j<positions.length;j++)assert(Math.hypot(positions[i].x-positions[j].x,positions[i].y-positions[j].y)>32);
});
test('dispersão junto às bordas cabe na área livre do mapa',()=>{
 const points=Array.from({length:10},(_,i)=>point(String(i),5,5,100,80)),bounds={width:340,height:240,left:30,right:25,top:15,bottom:20};
 const layout=spiderLayout(points,bounds);
 for(const p of layout.values()){assert(p.x-50*p.scale>=29.99);assert(p.x+50*p.scale<=315.01);assert(p.y-40*p.scale>=14.99);assert(p.y+40*p.scale<=220.01);assert(p.scale>0&&p.scale<=1);}
});
test('grupos grandes se distribuem em espiral com identidades preservadas',()=>{
 const points=Array.from({length:40},(_,i)=>point(String(i))),layout=spiderLayout(points,{width:1000,height:700});
 assert.equal(layout.size,40);assert.deepEqual([...layout.keys()],points.map(p=>p.key));assert([...layout.values()].every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
 assert.equal(spiderLayout([point('unico')],{width:500,height:400}).size,0);
});

test('símbolos pequenos próximos também são dispersos',()=>{
 const points=[point('a',100,100,10,10),point('b',126,100,10,10),point('longe',180,100,10,10)];
 assert.deepEqual(overlappingPoints(points,'a').map(p=>p.key),['a','b']);
});
