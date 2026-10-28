import test from 'node:test';
import assert from 'node:assert/strict';
import {visiblePoints,pointsCSV} from '../frontend/src/point-export.mjs';

const fixture=()=>({nodes:[
 {id:'root',branch:'azul',type:'group',name:'País Azul',visible:true},
 {id:'mm',parent:'root',type:'group',name:'Mov Man',visible:true},
 {id:'unit',parent:'mm',type:'point',name:'Tropa',visible:true,kmzParty:'azul'},
 {id:'hidden',parent:'root',type:'group',name:'Ocultas',visible:false},
 {id:'event',parent:'hidden',type:'point',visible:true},
 {id:'line',parent:'mm',type:'line',visible:true},{id:'area',parent:'mm',type:'area',visible:true}],
 features:[{id:'troop',layerId:'unit',name:'Tropa; "Águia"',vertices:[{id:'a',coord:[-45,-23]},{id:'b',coord:[-45.1,-23.1]}],badges:{a:[-40,-20]}},
 {id:'event',layerId:'event',vertices:[{coord:[-45,-23]}]},
 {id:'line',layerId:'line',vertices:[{coord:[-45,-23]}]},
 {id:'area',layerId:'area',rings:[[{coord:[-45,-23]}]]}]});

test('lista somente pontos de camadas visíveis, com ancestral, nome, fonte e âncoras originais',()=>{
 const scene=fixture(),before=structuredClone(scene),rows=visiblePoints(scene);
 assert.equal(rows.length,2);assert.equal(rows[0].source,'Azul');assert.equal(rows[0].path,'Mov Man');
 assert.equal(rows[0].longitude,-45);assert.equal(rows[0].latitude,-23);assert.equal(rows[1].point,2);
 assert.equal(rows[0].zone,23);assert.equal(rows[0].hemisphere,'S');assert(Math.abs(rows[0].easting-500000)<.01);
 assert.deepEqual(scene,before);
 scene.nodes[1].visible=false;assert.equal(visiblePoints(scene).length,0);
});
test('recorte opcional inclui só âncoras aceitas; transparência total e ponto inválido não geram linhas',()=>{
 const scene=fixture();assert.equal(visiblePoints(scene,{include:c=>c[0]===-45}).length,1);
 assert.equal(visiblePoints(scene,{opacity:0}).length,0);
 scene.features[0].vertices.push({coord:[NaN,-23]},{coord:[200,-23]});assert.equal(visiblePoints(scene).length,2);
 scene.nodes[2].style={opacity:0};assert.equal(visiblePoints(scene).length,0);
});
test('latitude polar preserva GEO sem inventar UTM; pontos repetidos não são eliminados',()=>{
 const scene=fixture();scene.features[0].vertices=[{coord:[20,87]},{coord:[20,87]}];
 const rows=visiblePoints(scene);assert.equal(rows.length,2);assert.equal(rows[0].zone,'');assert.equal(rows[0].easting,null);
});
test('CSV UTF-8 para Excel preserva acentos/separadores, neutraliza fórmulas e mantém números negativos',()=>{
 const rows=visiblePoints(fixture());rows[0].name='  =HYPERLINK("x")';rows[0].path='@soma';
 const csv=pointsCSV(rows);assert(csv.startsWith('\uFEFF'));assert(csv.includes('"\'  =HYPERLINK(""x"")"'));assert(csv.includes('"\'@soma"'));
 assert(csv.includes('-23,000000;-45,000000;23;"S";500000,00;'));assert(csv.includes('Tropa; ""Águia""'));
 assert.equal(csv.split('\r\n').filter(Boolean).length,3);
});
