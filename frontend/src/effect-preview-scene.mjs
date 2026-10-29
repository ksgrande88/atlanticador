import {styleDefaults} from './scene.mjs';
import {effectSymbolPreview} from './effect-symbol-preview.mjs';
const status={rascunho:'Rascunho',devolvido:'Devolvido',em_aprovacao:'Em aprovação',agendado:'Agendado',negado:'Negado',conflito:'Conflito'};
export function appendEffectWorkspace(scene,effects){
 if(!effects.length)return;
 if(!scene.nodes.some(n=>n.id==='branch-direx'))scene.nodes.push({id:'branch-direx',type:'group',name:'DIREx',parent:null,visible:true,branch:'direx'});
 let root=scene.nodes.find(n=>n.kmzParty==='direx'&&n.name==='Efeitos DIREx');
 if(!root){root={id:'draft-effects-root',type:'group',name:'Efeitos DIREx',parent:'branch-direx',visible:true,kmzParty:'direx',effectLayer:true};scene.nodes.push(root);}
 const originals=scene.features.slice(),originalNodes=scene.nodes.slice();
 for(const effect of effects.filter(e=>e.status!=='efetivado')){
  let group=scene.nodes.find(n=>n.parent===root.id&&n.name===effect.trigger_name);
  if(!group){group={id:'draft-trigger-'+effect.trigger,type:'group',name:effect.trigger_name,parent:root.id,visible:true,kmzParty:'direx'};scene.nodes.push(group);}
  const parent='draft-effect-'+effect.id,label=status[effect.status]||effect.status;
  scene.nodes.push({id:parent,type:'group',name:(effect.name||'Sem nome')+' · '+label,parent:group.id,visible:false,kmzParty:'direx'});
  function layer(id,name,type,style){const node={id,name,parent,type,visible:true,kmzParty:'direx',effectPreview:true,style:{...styleDefaults(),...style,custom:true}};scene.nodes.push(node);return node;}
  for(const[index,item]of(effect.additions||[]).entries()){
   if(item.kind==='layer'){scene.nodes.push({id:parent+'-empty-'+index,name:item.name,type:'group',parent,visible:true,kmzParty:'direx'});continue;}
   if(!item.coordinates?.length)continue;const id=parent+'-add-'+index,type=item.kind==='point'?'point':item.kind==='area'?'area':'line';let image=null;
   if(type==='point'){const svg=effectSymbolPreview({...item,affiliation:item.source});image={type:'svg',data:new XMLSerializer().serializeToString(svg),ratio:(svg.viewBox.baseVal.width/svg.viewBox.baseVal.height)||128/140,monochrome:false};}
   const node=layer(id,item.name+' · '+label,type,{...(item.style||{}),symbol:type==='point'?'image':'circle',image,calunga:type==='point',sizeMode:'screen',screenSize:48,arrows:item.kind==='arrow'?(item.arrows||'end'):'none',dash:item.style?.dash?'7 5':''});
   const vertices=item.coordinates.map((coord,i)=>({id:id+'-v'+i,coord:[...coord]})),feature={id:id+'-feature',name:'['+label+'] '+item.name,layerId:node.id,description:'Prévia de efeito ainda não efetivado.',badges:{},twist:null};
   if(type==='area')feature.rings=[vertices];else feature.vertices=vertices;
   if(type==='point'&&item.visual)feature.badges[vertices[0].id]=[...item.visual];scene.features.push(feature);
  }
  const operations=new Map();for(const op of effect.operations||[]){if(!operations.has(op.element_id))operations.set(op.element_id,[]);operations.get(op.element_id).push(op);}
  for(const[identity,changes]of operations){
   const original=originalNodes.find(n=>n.officialId===identity);if(!original)continue;const movement=changes.find(o=>o.action==='mover'),last=changes.at(-1),node=layer(parent+'-target-'+identity,original.name+' · '+label,original.type,structuredClone(original.style));
   let state={damage:0,condition:'operacional',...(original.officialState||{})};for(const change of changes){if(change.action==='degradar')state.damage=Math.min(100,state.damage+Number(change.amount||0));if(change.action==='restaurar'){state.damage=Math.max(0,state.damage-Number(change.amount));if(!['neutralizado','bloqueado'].includes(state.condition))state.condition='recuperado';}if(change.action==='confirmar')state.condition='confirmado';if(change.action==='neutralizar')state.condition='neutralizado';if(change.action==='bloquear')state.condition='bloqueado';if(change.action==='destruir'){state.condition='destruido';}if(change.action==='recuperar'){state.condition='recuperado';}}
   node.officialState=state;
   for(const source of originals.filter(f=>f.layerId===original.id)){
    const feature=structuredClone(source),points=feature.rings?feature.rings.flat():feature.vertices;const bounds=points.reduce((b,v)=>[Math.min(b[0],v.coord[0]),Math.min(b[1],v.coord[1]),Math.max(b[2],v.coord[0]),Math.max(b[3],v.coord[1])],[Infinity,Infinity,-Infinity,-Infinity]),anchor=[(bounds[0]+bounds[2])/2,(bounds[1]+bounds[3])/2];
    const delta=movement?.destination?.length===2?movement.destination.map((v,i)=>v-anchor[i]):[0,0];feature.id=parent+'-'+source.id;feature.layerId=node.id;feature.name='['+label+'] '+source.name;const badges={};
    for(const vertex of points){const old=vertex.id;vertex.id=parent+'-'+old;vertex.coord=vertex.coord.map((v,i)=>v+delta[i]);if(feature.badges?.[old])badges[vertex.id]=feature.badges[old].map((v,i)=>v+delta[i]);}feature.badges=badges;scene.features.push(feature);
   }
  }
 }
}
