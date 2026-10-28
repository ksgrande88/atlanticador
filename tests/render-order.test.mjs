import test from 'node:test';
import assert from 'node:assert/strict';
import {paintLayers} from '../frontend/src/render-order.mjs';
const layer=(id,name,color,width,kml=true,parent='manobra',type='line')=>({id,name,parent,type,kml,style:{color,width}});
test('traço escuro fica sobre seu contorno branco KML, conservando a fonte',()=>{
 const halo=layer('halo','Eixo (contorno)','#ffffff',7),core=layer('core','Eixo','#141414',3);
 const input=[halo,core],before=structuredClone(input);
 assert.deepEqual(paintLayers(input).map(n=>n.id),['halo','core']);assert.deepEqual(input,before);
 assert.deepEqual(paintLayers([core,halo]).map(n=>n.id),['halo','core']);
});
test('setas e elipses em geometrias múltiplas mantêm o contorno sob cada tipo',()=>{
 const input=['line','area'].flatMap(type=>[layer(type+'-halo','Objetivo (contorno) · '+type,'#ffffff',8,true,'mov',type),layer(type+'-core','Objetivo · '+type,'#4a148c',4,true,'mov',type)]);
 const ids=paintLayers(input).map(n=>n.id);
 for(const type of ['line','area'])assert(ids.indexOf(type+'-halo')<ids.indexOf(type+'-core'));
});
test('demais camadas e contornos sem par preservam a ordem do editor',()=>{
 const input=[layer('a','Eixo (contorno)','#ffffff',7,false),layer('b','Eixo','#141414',3,false),layer('c','Outro','#00ffff',3)];
 assert.deepEqual(paintLayers(input),[...input].reverse());
 const orphan=[layer('a','Eixo (contorno)','#ffffff',7,true,'A'),layer('b','Eixo','#141414',3,true,'B')];
 assert.deepEqual(paintLayers(orphan),[...orphan].reverse());
});

test('fonte DIREx fica sob os partidos independentemente da ordem local',()=>{
 const blue={...layer('azul','Tropa Azul','#000',3),kmzParty:'azul'},red={...layer('vermelho','Tropa Vermelha','#000',3),kmzParty:'vermelho'},reference={...layer('direx','Base','#aaa',3),kmzParty:'direx'};
 for(const nodes of [[reference,blue,red],[blue,reference,red],[blue,red,reference]])assert.equal(paintLayers(nodes)[0].id,'direx');
});
