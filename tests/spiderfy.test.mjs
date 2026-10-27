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
test('grupos grandes se distribuem em círculo com identidades preservadas',()=>{
 const points=Array.from({length:40},(_,i)=>point(String(i))),layout=spiderLayout(points,{width:1000,height:700});
 assert.equal(layout.size,40);assert.deepEqual([...layout.keys()],points.map(p=>p.key));assert([...layout.values()].every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
 assert.equal(spiderLayout([point('unico')],{width:500,height:400}).size,0);
});

test('símbolos pequenos próximos também são dispersos',()=>{
 const points=[point('a',100,100,10,10),point('b',126,100,10,10),point('longe',180,100,10,10)];
 assert.deepEqual(overlappingPoints(points,'a').map(p=>p.key),['a','b']);
});

test('quatro setores respeitam esquerda, direita, acima e abaixo, sem depender da ordem',()=>{
 const points=[point('esquerda',388,300),point('baixo',400,312),point('direita',412,300),point('cima',400,288)];
 const bounds={width:900,height:650},layout=spiderLayout(points,bounds);
 assert(layout.get('esquerda').x<388);assert(Math.abs(layout.get('esquerda').y-300)<1e-8);
 assert(layout.get('direita').x>412);assert(Math.abs(layout.get('direita').y-300)<1e-8);
 assert(layout.get('cima').y<288);assert(Math.abs(layout.get('cima').x-400)<1e-8);
 assert(layout.get('baixo').y>312);assert(Math.abs(layout.get('baixo').x-400)<1e-8);
 const reversed=spiderLayout([...points].reverse(),bounds);
 for(const p of points)assert.deepEqual(reversed.get(p.key),layout.get(p.key));
});
const crossing=(a,b,c,d)=>{
 const side=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
 return side(a,b,c)*side(a,b,d)<-1e-8&&side(c,d,a)*side(c,d,b)<-1e-8;
};
test('grupo irregular mantém setores de 360/N e ligações sem cruzamento',()=>{
 const points=[[8,-4],[-12,-8],[2,17],[19,3],[-7,1],[-2,-19],[1,0],[-15,11],[10,12],[4,-12]].map(([x,y],i)=>point(String(i),400+x,300+y));
 const layout=spiderLayout(points,{width:900,height:650});
 for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++)assert(!crossing(points[i],layout.get(points[i].key),points[j],layout.get(points[j].key)));
 const center={x:400.8,y:300.1};
 const angles=[...layout.values()].map(p=>(Math.atan2(p.y-center.y,p.x-center.x)+2*Math.PI)%(2*Math.PI)).sort((a,b)=>a-b);
 for(let i=0;i<angles.length;i++)assert(Math.abs((angles[(i+1)%angles.length]-angles[i]+2*Math.PI)%(2*Math.PI)-2*Math.PI/points.length)<1e-8);
});
