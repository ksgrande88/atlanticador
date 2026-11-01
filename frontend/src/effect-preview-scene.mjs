import {applyConditionChange} from './unit-conditions.mjs';
import {styleDefaults} from './scene.mjs';
import {effectSymbolPreview} from './effect-symbol-preview.mjs';
const status={aprovacao_partido:'Aprovação interna',enviada_direx:'Enviada para DIREx',aprovada_parcial:'Aprovada parcial',aprovada_total:'Aprovada total',implementada_parcial:'Implementada parcial',implementada_total:'Implementada total',rascunho:'Rascunho',devolvido:'Devolvido',em_aprovacao:'Em aprovação',agendado:'Agendado',negado:'Negado',conflito:'Conflito'};
export function appendEffectWorkspace(scene,effects,{party:workspaceParty='direx'}={}){
 const branchId='branch-'+workspaceParty,rootName=workspaceParty==='direx'?'Efeitos DIREx':'Propostas do partido';
 if(!effects.length)return;
 if(!scene.nodes.some(n=>n.id===branchId))scene.nodes.push({id:branchId,type:'group',name:workspaceParty,parent:null,visible:true,branch:workspaceParty});
 let root=scene.nodes.find(n=>n.kmzParty===workspaceParty&&n.name===rootName);
 if(!root){root={id:'draft-effects-root',type:'group',name:rootName,parent:branchId,visible:true,kmzParty:workspaceParty,effectLayer:true};scene.nodes.push(root);}
 const originals=scene.features.slice(),originalNodes=scene.nodes.slice();
 for(const effect of effects.filter(e=>!(e.proposal&&e.terminal)&&!['efetivado','anulado','revertido'].includes(e.status))){
  let group=scene.nodes.find(n=>n.parent===root.id&&n.name===effect.trigger_name);
  if(!group){group={id:'draft-trigger-'+effect.trigger,type:'group',name:effect.trigger_name,parent:root.id,visible:true,kmzParty:workspaceParty};scene.nodes.push(group);}
  const parent='draft-effect-'+effect.id,label=status[effect.status]||effect.status;
  scene.nodes.push({id:parent,type:'group',name:(effect.name||'Sem nome')+' · '+label,parent:group.id,visible:false,kmzParty:workspaceParty});
  function layer(id,name,type,style){const node={id,name,parent,type,visible:true,kmzParty:workspaceParty,effectPreview:true,style:{...styleDefaults(),...style,custom:true}};scene.nodes.push(node);return node;}
  for(const[index,item]of(effect.additions||[]).entries()){
   if(item.kind==='layer'){scene.nodes.push({id:parent+'-empty-'+index,name:item.name,type:'group',parent,visible:true,kmzParty:workspaceParty});continue;}
   if(!item.coordinates?.length)continue;const id=parent+'-add-'+index,type=item.kind==='point'?'point':item.kind==='area'?'area':'line';let image=null;
   if(type==='point'){const svg=effectSymbolPreview({...item,affiliation:item.source});image={type:'svg',data:new XMLSerializer().serializeToString(svg),ratio:(svg.viewBox.baseVal.width/svg.viewBox.baseVal.height)||128/140,monochrome:false};}
   const node=layer(id,item.name+' · '+label,type,{...(item.style||{}),symbol:type==='point'?'image':'circle',image,calunga:type==='point',sizeMode:'screen',screenSize:48,arrows:item.kind==='arrow'?(item.arrows||'end'):'none',dash:item.style?.dash?'7 5':''});
   const vertices=item.coordinates.map((coord,i)=>({id:id+'-v'+i,coord:[...coord]})),feature={id:id+'-feature',name:'['+label+'] '+item.name,layerId:node.id,description:'Prévia de efeito ainda não efetivado.',badges:{},twist:null};
   if(type==='area')feature.rings=[vertices];else feature.vertices=vertices;
   if(type==='point'&&item.visual)feature.badges[vertices[0].id]=[...item.visual];scene.features.push(feature);
  }

 }
}

// Editing metadata does not change geometry or require rebuilding the official map.
export function effectPreviewSignature(effects){
 return JSON.stringify(effects.filter(e=>e.operations?.length||e.additions?.length).map(e=>({id:e.id,name:e.name,status:e.status,terminal:e.terminal,trigger:e.trigger,trigger_name:e.trigger_name,operations:e.operations,additions:e.additions})));
}
