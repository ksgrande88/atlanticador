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
