import test from 'node:test';
import assert from 'node:assert/strict';
import {appendEffectWorkspace,effectPreviewSignature} from '../frontend/src/effect-preview-scene.mjs';

test('prévia privada de proposta permanece na fonte do partido e preserva a posição oficial',()=>{
 const scene={nodes:[{id:'branch-azul',branch:'azul',type:'group',parent:null},{id:'unit',name:'Unidade',officialId:'u',type:'point',parent:'branch-azul',kmzParty:'azul',style:{},officialState:{damage:0,condition:'operacional'}}],features:[{id:'f',layerId:'unit',vertices:[{id:'v',coord:[-43,-22]}],badges:{}}]};
 const proposal={id:'p',proposal:true,revision:1,status:'aprovacao_partido',trigger:'t',trigger_name:'Pedido',name:'Proposta FTC',operations:[{element_id:'u',action:'mover',destination:[-44,-21]}],additions:[]};
 appendEffectWorkspace(scene,[proposal],{party:'azul'});
 assert(!scene.nodes.some(n=>n.id==='branch-direx'));
 assert(scene.nodes.filter(n=>n.id.startsWith('draft-')).every(n=>n.kmzParty==='azul'));
 assert.equal(scene.nodes.find(n=>n.id==='draft-effect-p').visible,false);
 assert.deepEqual(scene.features[0].vertices[0].coord,[-43,-22]);
 assert.equal(scene.features.length,1); // movement uses the live official layer, never a duplicate symbol

});

test('rascunhos vazios e metadados não obrigam a reconstruir o mapa',()=>{
 const draft={id:'p',revision:0,name:'Novo',status:'rascunho',operations:[],additions:[]};
 assert.equal(effectPreviewSignature([draft]),effectPreviewSignature([]));
 const content={...draft,operations:[{element_id:'u',action:'mover',destination:[1,2]}]};
 assert.equal(effectPreviewSignature([content]),effectPreviewSignature([{...content,revision:7,description:'Texto',categories:['movement']}]));
 assert.notEqual(effectPreviewSignature([content]),effectPreviewSignature([{...content,status:'efetivado'}]));
});
