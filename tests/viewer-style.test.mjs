import test from 'node:test';
import assert from 'node:assert/strict';
import {displayStyle} from '../frontend/src/viewer-style.mjs';
test('linhas exageradas da Logística Azul recebem limite visual sem alterar o KMZ',()=>{
 const original={type:'line',kmzParty:'azul',kmzPath:'KMZ Azul/Logística/CLTO/Limite ZA - ZI',style:{width:100,color:'#00ff00'}};
 assert.equal(displayStyle(original).width,5);assert.equal(original.style.width,100);assert.equal(displayStyle(original).color,'#00ff00');
 for(const node of [{...original,kmzParty:'vermelho'},{...original,kmzPath:'KMZ Azul/Mov Man'},{...original,type:'area'}])assert.equal(displayStyle(node).width,100);
 assert.equal(displayStyle({...original,style:{width:2}}).width,2);
});

test('calungas do Vermelho usam afiliação conforme o observador, preservando o estilo original',()=>{
 const node={type:'point',kmzParty:'vermelho',style:{symbol:'image',color:'#fff',image:{type:'png',data:'original'}}};
 const before=structuredClone(node);
 assert.equal(displayStyle(node).symbolAffiliation,'vermelho');
 assert.equal(displayStyle(node,{party:'vermelho'}).symbolAffiliation,'azul');
 assert.equal(displayStyle({...node,kmzParty:'azul'}),node.style);
 assert.equal(displayStyle({...node,type:'line'}),node.style);
 assert.deepEqual(node,before);
});

test('referência documental de tropa vermelha mantém afiliação hostil na DIREx',()=>{
 const style={symbol:'image',image:{type:'png',data:'source'}};
 const node={type:'point',kmzParty:'direx',kmzPath:'KMZ DIREx / Documentação de Exercício / VERMELHO / Organizações militares',style};
 assert.equal(displayStyle(node,{party:'direx'}).symbolAffiliation,'vermelho');
 assert.equal(displayStyle({...node,kmzPath:'KMZ DIREx / Pontos de interesse'},{party:'direx'}),style);
});

test('DIREx vê contato Azul confirmado na fonte Vermelho em azul; o partido Vermelho vê inimigo vermelho',()=>{
 const node={type:'point',kmzParty:'vermelho',confirmedEnemy:true,officialState:{confirmed:true},style:{symbol:'image',image:{type:'png',data:'source'}}},before=structuredClone(node);
 assert.equal(displayStyle(node,{party:'direx'}).symbolAffiliation,'azul');
 assert.equal(displayStyle(node,{party:'vermelho'}).symbolAffiliation,'vermelho');
 assert.equal(displayStyle({...node,kmzParty:'azul'},{party:'direx'}).symbolAffiliation,'vermelho');
 assert.equal(displayStyle({...node,kmzParty:'azul'},{party:'azul'}).symbolAffiliation,'vermelho');
 assert.deepEqual(node,before);
});
