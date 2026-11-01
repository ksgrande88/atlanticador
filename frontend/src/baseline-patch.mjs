import {appendTemplate} from './official-additions.mjs';
import {applyOfficialState} from './official-scene.mjs';
export function patchBaseline(baseline,oldHashes,index,templates,source){
 const changed=new Set(Object.keys(index.hashes).filter(id=>oldHashes[id]!==index.hashes[id]));
 if(templates.length!==changed.size||templates.some(t=>!changed.has(t.id)))throw Error('Diferenças incompletas.');
 const removed=new Set(baseline.nodes.filter(n=>n.officialId&&(!index.hashes[n.officialId]||changed.has(n.officialId))).map(n=>n.id));
 const scene={...baseline,nodes:baseline.nodes.filter(n=>!removed.has(n.id)),features:baseline.features.filter(f=>!removed.has(f.layerId))};
 for(const template of templates){
  let parent='branch-'+source,path='';
  for(const name of template.path||['Base atualizada']){path+=(path?'/':'')+name;let group=scene.nodes.find(n=>n.type==='group'&&n.kmzPath===path&&n.kmzParty===source);if(!group){const id='base-patch-'+source+'-'+scene.nodes.length;group={id,parent,name,type:'group',visible:true,kmzParty:source,kmzPath:path};scene.nodes.push(group);}parent=group.id;}
  appendTemplate(scene,template,{id:template.id,anchor:template.anchor,revision:0,damage:0,condition:'operacional',publicHistory:[]},{parent,prefix:'base-patch-'+source,source});
 }
 return scene;
}
