// Shared compact tree for the working scene and the three import decisions.
import {children,nodeIdsBelow,moveNode} from './scene.mjs';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
export function topSelection(scene,ids){const set=new Set(ids);return scene.nodes.filter(n=>set.has(n.id)&&!scene.nodes.some(p=>p.id!==n.id&&set.has(p.id)&&nodeIdsBelow(scene,p.id).includes(n.id))).map(n=>n.id);}
export function moveLayers(scene,ids,parent,before=null){
 const top=topSelection(scene,ids),original=structuredClone(scene);
 try{for(const id of top)if(nodeIdsBelow(scene,id).includes(parent)||id===before)throw Error('Destino inválido para a seleção.');for(const id of top)moveNode(scene,id,parent,before);}catch(e){Object.assign(scene,original);throw e;}
}
export function setLayerVisibility(scene,id,value){
 const ids=new Set(nodeIdsBelow(scene,id));for(const n of scene.nodes)if(ids.has(n.id))n.visible=value;
 if(value){let n=scene.nodes.find(n=>n.id===id);while(n?.parent){n=scene.nodes.find(x=>x.id===n.parent);if(n)n.visible=true;}}
}
export function ungroupLayers(scene,ids){const groups=topSelection(scene,ids).map(id=>scene.nodes.find(n=>n.id===id));if(groups.some(g=>g?.type!=='group'||g.branch))throw Error('Selecione grupos internos para desagrupar.');for(const g of groups){const id=g.id;const at=scene.nodes.indexOf(g),direct=children(scene,id);for(const n of direct)n.parent=g.parent;scene.nodes=scene.nodes.filter(n=>n.id!==id&&!direct.includes(n));scene.nodes.splice(Math.min(at,scene.nodes.length),0,...direct);}}
export class LayerTree{
 constructor(host,options){this.host=host;this.o=options;this.expanded=options.expanded||new Map();this.anchor=null;this.render();}
 focusRow(id){
  const row=this.host.querySelector('.node-row[data-node-id="'+CSS.escape(id)+'"]');
  row?.focus({preventScroll:true});
  return row;
 }
 rename(id){
  const node=this.o.scene().nodes.find(n=>n.id===id);
  if(!this.o.rename||!node||node.branch)return;
  const row=this.focusRow(id),title=row?.querySelector('button.node-name');
  if(!title)return;
  const input=el('input','node-rename');input.value=node.name;input.maxLength=120;
  input.setAttribute('aria-label','Nome da camada');
  row.draggable=false;title.replaceWith(input);
  let finished=false;
  const finish=(save,focus)=>{
   if(finished||input.parentNode!==row||!row.isConnected)return;
   finished=true;
   input.replaceWith(title);row.draggable=true;
   const name=input.value.trim();
   if(save&&name&&name!==node.name)this.o.rename(id,name);
   if(focus)this.focusRow(id);
  };
  input.addEventListener('keydown',event=>{
   event.stopPropagation();
   if(event.key==='Enter'||event.key==='Escape'){
    event.preventDefault();finish(event.key==='Enter',true);
   }
  });
  input.addEventListener('blur',()=>queueMicrotask(()=>finish(false,false)));
  input.focus();input.select();
 }
 render(){
  const o=this.o,s=o.scene(),selected=o.selected(),scroll=this.host.scrollTop;this.host.replaceChildren();this.host.classList.add('compact-tree');this.host.setAttribute('role','tree');this.host.setAttribute('aria-multiselectable','true');const eligible=o.include||(()=>true),matches=n=>eligible(n)&&(!o.query||n.name.toLocaleLowerCase().includes(o.query.toLocaleLowerCase())||children(s,n.id).some(matches));
  const byParent=new Map();for(const n of s.nodes){if(!byParent.has(n.parent))byParent.set(n.parent,[]);byParent.get(n.parent).push(n);}const childRows=parent=>byParent.get(parent)||[];
  const visible=[];const descendants=n=>n.type==='group'?childRows(n.id).flatMap(descendants):eligible(n)?[n]:[];
  const build=(parent,container)=>{for(const n of childRows(parent)){
   if(!matches(n))continue;const item=el('div','node-item'),row=el('div','node-row'+(selected.has(n.id)?' node-selected':''));item.dataset.nodeId=n.id;row.dataset.nodeId=n.id;row.setAttribute('role','treeitem');row.tabIndex=0;row.setAttribute('aria-selected',String(selected.has(n.id)));row.draggable=o.fixedRoots===false||!n.branch;visible.push(n.id);
   const list=childRows(n.id).filter(matches),hasChildren=list.length>0||o.features&&s.features.some(f=>f.layerId===n.id),open=this.expanded.get(n.id)??(n.parent===null||s.nodes.find(p=>p.id===n.parent)?.parent===null);
   const toggle=el('button','tree-expander',hasChildren?(open?'▾':'▸'):'');toggle.type='button';toggle.disabled=!hasChildren;toggle.setAttribute('aria-label',(open?'Recolher ':'Expandir ')+n.name);if(hasChildren)row.setAttribute('aria-expanded',String(open));toggle.addEventListener('click',e=>{e.stopPropagation();this.expanded.set(n.id,!open);this.render();});
   const check=el('input');check.type='checkbox';check.checked=!!n.visible;check.setAttribute('aria-label','Exibir '+n.name);const leaves=n.type==='group'?descendants(n):[];if(n.type==='group'&&leaves.length){check.checked=!!n.visible&&leaves.every(x=>x.visible);check.indeterminate=!!n.visible&&leaves.some(x=>x.visible)&&!leaves.every(x=>x.visible);}let wasPartial=check.indeterminate;check.addEventListener('click',e=>{e.stopPropagation();if(wasPartial){check.checked=false;wasPartial=false;}});check.addEventListener('change',()=>o.visibility(n.id,check.checked));
   const icon=el('span','layer-swatch',n.type==='group'?'▱':n.type==='point'?'●':n.type==='line'?'━':'▰');icon.style.color=n.style?.color||'#d9b679';icon.setAttribute('aria-hidden','true');
   const title=el('button','node-name',n.name);title.type='button';title.title=n.name;title.addEventListener('click',e=>choose(e));title.addEventListener('dblclick',e=>{e.stopPropagation();o.activate?.(n.id);});
   const choose=e=>{let next=new Set(o.selected());if(e.shiftKey&&this.anchor&&visible.includes(this.anchor)){const all=this.visibleIds,a=all.indexOf(this.anchor),b=all.indexOf(n.id);if(!e.ctrlKey&&!e.metaKey)next.clear();for(const id of all.slice(Math.min(a,b),Math.max(a,b)+1))next.add(id);}else{if(!e.ctrlKey&&!e.metaKey)next.clear();if((e.ctrlKey||e.metaKey)&&next.has(n.id))next.delete(n.id);else next.add(n.id);this.anchor=n.id;}o.select(next,n.id);this.render();if(o.rename)this.focusRow(n.id);};
   row.addEventListener('click',e=>{if(e.target===row||e.target===icon)choose(e);});
   if(o.rename&&!n.branch){
    row.setAttribute('aria-keyshortcuts','F2');
    row.addEventListener('keydown',e=>{if(e.key==='F2'){e.preventDefault();this.rename(n.id);}});
   }
   row.addEventListener('keydown',e=>{if(e.target!==row)return;if(e.key===' '||e.key==='Enter'){e.preventDefault();choose(e);}else if(e.key==='ArrowRight'){e.preventDefault();this.expanded.set(n.id,true);this.render();}else if(e.key==='ArrowLeft'){e.preventDefault();this.expanded.set(n.id,false);this.render();}});
   row.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();if(!o.selected().has(n.id))o.select(new Set([n.id]),n.id);o.context?.(n.id,e);this.render();});
   row.addEventListener('dragstart',e=>{e.stopPropagation();const ids=o.selected().has(n.id)?[...o.selected()]:[n.id];if(!o.selected().has(n.id))o.select(new Set(ids),n.id);e.dataTransfer.setData('application/x-atlanticador-layers',JSON.stringify({ids,scope:o.scope||'scene'}));e.dataTransfer.setData('text/plain',n.id);e.dataTransfer.effectAllowed='move';});
   row.addEventListener('dragover',e=>{if(!o.move)return;e.preventDefault();e.stopPropagation();row.classList.add('drop-target');});row.addEventListener('dragleave',()=>row.classList.remove('drop-target'));
   row.addEventListener('drop',e=>{if(!o.move)return;e.preventDefault();e.stopPropagation();row.classList.remove('drop-target');let payload;try{payload=JSON.parse(e.dataTransfer.getData('application/x-atlanticador-layers'));}catch{payload={ids:[e.dataTransfer.getData('text/plain')],scope:o.scope||'scene'};}const r=row.getBoundingClientRect(),ratio=(e.clientY-r.y)/r.height;
    if(payload.scope!==o.scope&&o.foreignDrop){o.foreignDrop(payload);return;}if(n.type==='group'&&ratio>.25&&ratio<.75)o.move(payload.ids,n.id,null);else{const siblings=children(s,n.parent),next=siblings[siblings.indexOf(n)+1];o.move(payload.ids,n.parent,ratio>.65?next?.id||null:n.id);}});
   row.append(toggle,check,icon,title);item.append(row);container.append(item);
   if(open){const nested=el('div','node-children');nested.setAttribute('role','group');item.append(nested);build(n.id,nested);if(o.features)for(const f of s.features.filter(f=>f.layerId===n.id)){const b=el('button','tree-feature',f.name);b.dataset.fid=f.id;b.addEventListener('click',()=>o.feature?.(f.id));nested.append(b);}}
  }};
  build(null,this.host);this.visibleIds=visible;if(!this.host.children.length)this.host.append(el('p','tree-empty','Nenhuma camada'));this.host.scrollTop=scroll;
 }
 flatVisible(){const s=this.o.scene(),out=[];const visit=p=>{for(const n of children(s,p)){if(this.o.include&&!this.o.include(n))continue;out.push(n.id);if(this.expanded.get(n.id)??(n.parent===null||s.nodes.find(p=>p.id===n.parent)?.parent===null))visit(n.id);}};visit(null);return out;}
}
