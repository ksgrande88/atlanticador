import test from 'node:test';
import assert from 'node:assert/strict';
import {partyReference,sourceVisible,startupVisibility} from '../frontend/src/source-view.mjs';
test('reconhece documentação por pasta exata, inclusive sem acento',()=>{
 assert(partyReference('KMZ Vermelho/Documentação de Exercício/VERMELHO/Tropa'));
 assert(partyReference('KMZ Azul/Documentacao do Exercicio'));
 assert(!partyReference('KMZ Azul/Mov Man/Referência'));
});
test('documentação do partido só fica oculta na visão conjunta e não muda preferência',()=>{
 const node={kmzParty:'vermelho',kmzPath:'KMZ/Documentação de Exercício/Unidades',visible:true};
 assert(!sourceVisible(node,'direx'));assert(sourceVisible(node,'vermelho'));assert(!sourceVisible(node,'azul'));assert(node.visible);
 assert(sourceVisible({kmzParty:'direx',kmzPath:'KMZ DIREx/Documentação de Exercício'},'direx'));
 assert(!sourceVisible({kmzParty:'direx'},'azul'));
 assert(sourceVisible({kmzParty:'azul',kmzPath:'KMZ/Mov Man'},'direx'));
});

test('abertura seleciona manobra dos partidos e limites/áreas da DIREx com seus ancestrais',()=>{
 const nodes=[{id:'blue',branch:'azul',visible:false},{id:'doc',parent:'blue',kmzParty:'azul',kmzPath:'KMZ/Documentação de Exercício',visible:true},{id:'mm',parent:'blue',kmzParty:'azul',kmzPath:'KMZ/Mov Man',visible:false},{id:'tropa',parent:'mm',kmzParty:'azul',kmzPath:'KMZ/Mov Man/Tropa',visible:false},{id:'fogos',parent:'blue',kmzParty:'azul',kmzPath:'KMZ/Fogos',visible:true},{id:'dir',branch:'direx',visible:true},{id:'ref',parent:'dir',kmzParty:'direx',kmzPath:'KMZ DIREx/Documentação de Exercício',visible:false},{id:'limits',parent:'ref',kmzParty:'direx',kmzPath:'KMZ DIREx/Documentação de Exercício/0 LIMITES E ÁREAS',visible:false},{id:'country',parent:'limits',kmzParty:'direx',kmzPath:'KMZ DIREx/Documentação de Exercício/0 LIMITES E ÁREAS/Países',visible:false},{id:'om',parent:'ref',kmzParty:'direx',kmzPath:'KMZ DIREx/Documentação de Exercício/Organizações militares',visible:true}];
 const original=structuredClone(nodes),flags=startupVisibility(nodes);
 for(const id of ['blue','mm','tropa','dir','ref','limits','country'])assert.equal(flags.get(id),true,id);
 for(const id of ['doc','fogos','om'])assert.equal(flags.get(id),false,id);
 assert.deepEqual(nodes,original);
});

test('confirmed enemy is initially visible to receiving party and suppressed in DIREx joint view',()=>{const nodes=[{id:'r',type:'group',parent:null,kmzParty:'vermelho',visible:true},{id:'m',type:'group',parent:'r',kmzParty:'vermelho',kmzPath:'Mov Man',visible:true},{id:'g',type:'group',parent:'r',kmzParty:'vermelho',visible:true},{id:'e',type:'point',parent:'g',kmzParty:'vermelho',confirmedEnemy:true,visible:true}];const visible=startupVisibility(nodes);assert.equal(visible.get('e'),true);assert.equal(visible.get('g'),true);assert.equal(sourceVisible(nodes[3],'vermelho'),true);assert.equal(sourceVisible(nodes[3],'direx'),false);});

test('private editor drawings stay visible alongside operational exercise folders',()=>{
 for(const source of ['direx','azul','vermelho']){
 const nodes=[{id:'branch-'+source,branch:source,visible:true},{id:'operational',parent:'branch-'+source,kmzParty:source,kmzPath:source==='direx'?'0 LIMITES E ÁREAS':'Mov Man',visible:true},{id:'private',parent:'branch-'+source,kmzParty:source,cartographicLayerId:'local-layer',visible:true},{id:'line',parent:'private',kmzParty:source,cartographicId:'local-line',visible:true}];
 const flags=startupVisibility(nodes);assert.equal(flags.get('private'),true,source+' private layer');assert.equal(flags.get('line'),true,source+' finished line');
 }
});
