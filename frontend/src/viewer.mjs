import {installZoomTransition} from './zoom-transition.mjs';
import {gameCalendar} from './game-calendar.mjs';
import {overlappingPoints,spiderLayout} from './spiderfy.mjs';
import {displayStyle} from './viewer-style.mjs';
import {Renderer, svg} from './renderer.mjs';
import {LayerTree, moveLayers, setLayerVisibility, ungroupLayers} from './layer-tree.mjs';
import {groupNodes, stepNode, children, nodeIdsBelow, verticesOf, visibleNode, safeName} from './scene.mjs';
import {readMapFile} from './exchange.mjs';
import {latLonToUtm, isUtmLatitudeSupported} from './utm.mjs';
import {drawUtmGrid, drawGeographicGrid} from './map-grids.mjs';
import {icon} from './viewer-icons.mjs';

const $ = id => document.getElementById(id);
function updateGameCalendar() {
  const value=gameCalendar();
  $('game-day').textContent=value.day;
  $('game-day').title=value.title;
  $('game-time').textContent=value.time;
  $('game-time').title='Brasília: 08h–16h reais equivalem a 00h–24h no jogo (3×). Fora da jornada, 00:00.';
}
updateGameCalendar();
setInterval(updateGameCalendar, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) updateGameCalendar(); });

const sessionResponse = await fetch('/api/session');
if (!sessionResponse.ok) { location.replace('/'); throw Error('Sessão encerrada'); }
const session = await sessionResponse.json();
$('user-name').textContent = `${session.user.rank} ${session.user.name}`;
$('user-role').textContent = session.user.role === 'tutor' ? 'Tutor · acesso geral' : 'DIREx · acesso geral';
for (const button of document.querySelectorAll('[data-icon]')) button.innerHTML = icon(button.dataset.icon);
$('logout').onclick = async () => {
  try {
    const response = await fetch('/api/logout', {method:'POST', headers:{'Content-Type':'application/json','X-CSRF-Token':session.csrf}, body:'{}'});
    if (!response.ok) throw Error('Não foi possível encerrar a sessão.');
    location.replace('/');
  } catch (error) { notify(error.message); }
};
// Restored pages must revalidate the session, including browser back/forward cache.
addEventListener('pageshow', event => { if (event.persisted) location.reload(); });

const map = L.map('map', {rotate:true, bearing:0, rotateControl:false, touchRotate:false,
  shiftKeyRotate:false, compassBearing:false, zoomControl:false, minZoom:3, maxZoom:19, zoomSnap:.25})
  .setView([-21.7, -44.7], 7);
const grid = svg('svg', {class:'map-grid', 'aria-hidden':'true'});
const gridLabels=svg('svg',{class:'map-grid-labels','aria-hidden':'true'});
const root = svg('svg', {id:'vector-scene', class:'vector-scene', 'aria-label':'Feições dos KMZ'});
const overlay = svg('svg', {class:'vector-scene edit-overlay', 'aria-hidden':'true'});
map.getContainer().append(grid, root, overlay, gridLabels);
const renderer = new Renderer(map, root, overlay,{onAssetReady:schedule});
let scene = {version:2,nodes:[],features:[]}, activeParty = 'direx', selected = new Set(), tree;
let sources = new Map(), remoteStatus = [], sourceErrors = new Map(), expanded = new Map();
let frame, baseLayer, noticeTimer, fitted = false, menuTarget = null, menuTimer;
let spiderPositions=new Map();
let zoomTransition=null;
let featureScale=1,featureOpacity=1; // Temporary display magnification; never written to storage or the source scene.
let gridVisibility = readPreference('grid-visibility', 'auto');
if(!['on','off','auto'].includes(gridVisibility))gridVisibility='auto';
let gridMode = readPreference('grid', 'utm'), local = readPreference('layers', {}), undoStack = [];
const storagePrefix = `atlanticador.viewer.${session.user.login}.`;
// Preferences contain only layer organization/visibility; credentials and KMZ bytes are never stored here.
function readPreference(key, fallback) {
  try { return JSON.parse(localStorage.getItem(`atlanticador.viewer.${session.user.login}.${key}`)) ?? fallback; }
  catch { return fallback; }
}
function writePreference(key, value) {
  try { localStorage.setItem(storagePrefix + key, JSON.stringify(value)); } catch { /* Session still works without storage. */ }
}
function notify(message, {spider=false}={}) {
  $('notice').textContent = message; $('notice').hidden = false;
  $('notice').dataset.kind=spider?'spider':'general';
  clearTimeout(noticeTimer); noticeTimer = setTimeout(() => $('notice').hidden = true, spider?3000:6500);
}
function branch(id, target = scene) {
  const nodes = new Map(target.nodes.map(n => [n.id,n])); let node = nodes.get(id), seen = new Set();
  while (node && !seen.has(node.id)) { if (node.branch) return node.branch; seen.add(node.id); node = nodes.get(node.parent); }
  return null;
}
function displayScene() {
  const query = $('search').value.trim().toLocaleLowerCase();
  const nodes = new Map(scene.nodes.map(n => [n.id,n]));
  const matches = new Map();
  function match(node) {
    if (!node) return false;
    if (matches.has(node.id)) return matches.get(node.id);
    const result = node.name.toLocaleLowerCase().includes(query) || match(nodes.get(node.parent));
    matches.set(node.id, result); return result;
  }
  return {...scene,nodes:scene.nodes.map(node => ({...node,style:displayStyle(node,{party:activeParty}),
    visible:node.visible && (!node.branch || activeParty === 'direx' || node.branch === activeParty)
      && (!query || node.type === 'group' || match(node))}))};
}
function render() {
  const view = displayScene();
  renderer.render(view, {observer:'direx',selection:new Map(),editId:null,vertexMode:null,cullOffscreen:true,featureScale,featureOpacity,spiderPositions});
  root.querySelectorAll('title').forEach(title => { title.textContent = title.textContent.replace(' · rascunho local', ''); });
  $('visible-count').textContent = `${renderer.bounds.size} feições`;
  const zoom = map.getZoom(); $('zoom-slider').value = zoom;grid.classList.toggle('overview',zoom<=7);
  $('zoom-slider').style.setProperty('--zoom-fill', `${(zoom-3)/16*100}%`);
  $('zoom-out').disabled = zoom <= 3; $('zoom-in').disabled = zoom >= 19;
  const bearing = ((Math.round(map.getBearing())%360)+360)%360;
  $('bearing-label').value = `${bearing}°`; $('compass').style.transform = `rotate(${bearing}deg)`;
  (gridMode === 'geographic' ? drawGeographicGrid : drawUtmGrid)(map, grid, {visibility:gridVisibility});
  gridLabels.setAttribute('width',grid.getAttribute('width'));gridLabels.setAttribute('height',grid.getAttribute('height'));gridLabels.replaceChildren(...grid.querySelectorAll('text'));
  updateScale();
}
function schedule() { if (zoomTransition?.active) return; if (!frame) frame = requestAnimationFrame(() => {frame=null;render();}); }
function renderTree() {
  const lookup=new Map(scene.nodes.map(n=>[n.id,n])), branches=new Map();
  const party=n=>{if(!n)return null;if(branches.has(n.id))return branches.get(n.id);const value=n.branch||party(lookup.get(n.parent));branches.set(n.id,value);return value;};
  const allowed = new Map(scene.nodes.map(n => [n.id, activeParty === 'direx' || party(n) === activeParty]));
  const options = {scene:()=>scene,selected:()=>selected,expanded,scope:'viewer',fixedRoots:true,
    query:$('search').value.trim(),include:n=>allowed.get(n.id),
    select:next=>{selected=next;},visibility:(id,value)=>mutate(s=>setLayerVisibility(s,id,value)),
    activate:id=>fitNode(id),context:(id,event)=>showMenu(id,event.clientX,event.clientY),
    move:(ids,parent,before)=>mutate(s=>{
      if (ids.some(id=>s.nodes.find(n=>n.id===id)?.branch)) throw Error('Os grupos dos partidos são fixos.');
      if (!parent) throw Error('Solte dentro de um grupo do partido.');
      if (ids.some(id=>branch(id,s)!==branch(parent,s))) throw Error('Mantenha a camada dentro do seu partido.');
      moveLayers(s,ids,parent,before);
    })};
  if (tree) {tree.o=options;tree.render();} else tree=new LayerTree($('layer-tree'),options);
}
function remember() {
  local = Object.fromEntries(scene.nodes.map((n,index)=>[n.id,{parent:n.parent,name:n.name,visible:n.visible,index,
    ...(n.localGroup?{localGroup:true,type:'group'}:{})}]));
  writePreference('layers',local);
}
function mutate(action) {
  closeSpider();
  const previous = structuredClone(scene);
  try { action(scene); undoStack.push(previous); if(undoStack.length>12)undoStack.shift();remember();renderTree();schedule(); }
  catch(error) {scene=previous;notify(error.message);}
}
function assemble() {
  closeSpider();
  scene={version:2,nodes:[],features:[]};
  for (const [party, entry] of sources) {
    scene.nodes.push({id:'branch-'+party,type:'group',name:party==='azul'?'País Azul':'País Vermelho',parent:null,visible:true,branch:party});
    scene.nodes.push(...structuredClone(entry.scene.nodes));scene.features.push(...entry.scene.features);
  }
  const known = new Set(scene.nodes.map(n=>n.id));
  for (const [id,value] of Object.entries(local)) if(value.localGroup) {scene.nodes.push({id,...value});known.add(id);}
  for (const node of scene.nodes) {
    const value=local[node.id]; if(!value||node.branch)continue;
    node.visible=value.visible??node.visible;node.name=value.name||node.name;
    if (value.parent && known.has(value.parent)) node.parent=value.parent;
  }
  // Ignore stale local cycles rather than losing the downloaded KMZ.
  const lookup=new Map(scene.nodes.map(n=>[n.id,n]));
  for(const node of scene.nodes){let parent=lookup.get(node.parent),seen=new Set([node.id]);while(parent){if(seen.has(parent.id)){node.parent='branch-'+(node.id.startsWith('azul-')?'azul':'vermelho');break;}seen.add(parent.id);parent=lookup.get(parent.parent);}}
  scene.nodes.sort((a,b)=>(local[a.id]?.index??1e6)-(local[b.id]?.index??1e6));
  selected=new Set([...selected].filter(id=>known.has(id)));undoStack=[];
  renderTree();schedule();
}
function stableScene(input,party) {
  const lookup=new Map(input.nodes.map(n=>[n.id,n])), ids=new Map(), duplicates=new Map();
  function path(node){const parent=lookup.get(node.parent);return (parent?path(parent)+'/':'')+node.name;}
  const hash=text=>{let h=2166136261;for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0).toString(36);};
  for(const n of input.nodes){const key=path(n)+'|'+n.type,ordinal=duplicates.get(key)||0;duplicates.set(key,ordinal+1);ids.set(n.id,`${party}-${hash(key)}-${ordinal}`);}
  const nodes=input.nodes.map(n=>({...n,id:ids.get(n.id),parent:n.parent?ids.get(n.parent):'branch-'+party,kmzParty:party,kmzPath:path(n)}));
  const features=input.features.map((f,index)=>{const vmap=new Map(verticesOf(f).map((v,i)=>[v.id,`${party}-f${index}-v${i}`]));const vertex=v=>({id:vmap.get(v.id),coord:v.coord});return {...f,id:`${party}-f${index}`,layerId:ids.get(f.layerId),
    ...(f.rings?{rings:f.rings.map(r=>r.map(vertex))}:{vertices:f.vertices.map(vertex)}),
    badges:Object.fromEntries(Object.entries(f.badges||{}).map(([id,c])=>[vmap.get(id),c]))};});
  return {version:2,nodes,features};
}
async function loadSource(state) {
  if(!state.version||sources.get(state.id)?.version===state.version)return;
  try {
    const response=await fetch('/api/kmz/'+state.id);
    if(response.status===401){location.replace('/');return;}
    if(!response.ok)throw Error('Fonte indisponível');
    const {scene:incoming,warnings}=await readMapFile(new File([await response.blob()],state.id+'.kmz'));
    // External symbols are served only through a session-protected allowlist derived from this KMZ.
    try {
      const manifestResponse=await fetch('/api/icon-manifest/'+state.id);
      if(manifestResponse.ok){
        const manifest=new Map((await manifestResponse.json()).icons.map(item=>[item.href,item.key])),assets=new Map();
        for(const node of incoming.nodes){const key=manifest.get(node.style?.iconHref);if(key){
          if(!assets.has(key))assets.set(key,{type:'png',data:`/api/icons/${state.id}/${key}`,ratio:1,monochrome:false});node.style.image=assets.get(key);node.style.symbol='image';
        }}
        for(let i=warnings.length-1;i>=0;i--)if(warnings[i].startsWith('Ícone externo ou ausente não carregado: ')&&[...manifest.keys()].some(href=>warnings[i].endsWith(href.slice(0,180))))warnings.splice(i,1);
      }
    } catch { warnings.push('Não foi possível consultar os símbolos externos.'); }

    // ETag binds the bytes to their actual snapshot even if the server updated after the manifest response.
    const version=response.headers.get('ETag')?.replaceAll('"','')||state.version;
    sources.set(state.id,{version,scene:stableScene(incoming,state.id),warnings});
    sourceErrors.delete(state.id);
  } catch(error) {sourceErrors.set(state.id,error.message);}
}
function gdh(iso) {
  if(!iso)return '—';
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'America/Sao_Paulo',day:'2-digit',hour:'2-digit',minute:'2-digit',month:'2-digit',year:'numeric',hourCycle:'h23'}).formatToParts(new Date(iso)).map(p=>[p.type,p.value]));
  return `${parts.day}${parts.hour}${parts.minute}${['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'][Number(parts.month)-1]}${parts.year}`;
}
function syncLabel() {
  const relevant=remoteStatus.filter(s=>activeParty==='direx'||s.id===activeParty);
  $('sync-status').classList.toggle('is-error',relevant.some(s=>s.status==='error'||sourceErrors.has(s.id)));
  $('sync-status').textContent=relevant.map(s=>{
    const label=s.id==='azul'?'Azul':'Vermelho', loaded=sources.get(s.id), failed=s.status==='error'||sourceErrors.has(s.id);
    if(!loaded)return `${label}: ${sourceErrors.has(s.id)?'falha na leitura':'aguardando KMZ'}`;
    if(loaded.version!==s.version)return `${label}: atualização pendente · última versão válida mantida`;
    return `${label}: ${failed?'falha de sincronização · última versão válida':'sincronizado'} · ${gdh(s.updated_at)}`;
  }).join(' | ')||'Nenhuma fonte configurada';
  $('sync-status').title=relevant.map(s=>`${s.name}: ${s.time_kind==='source'?'data informada pela fonte':'recebido pelo servidor'} ${gdh(s.updated_at)}; verificado ${gdh(s.checked_at)}${sources.get(s.id)?.warnings.length?' · '+sources.get(s.id).warnings.join('; '):''}`).join('\n');
}
async function poll() {
  try {
    const response=await fetch('/api/sources');
    if(response.status===401){location.replace('/');return;}
    if(!response.ok)throw Error('Servidor indisponível');
    remoteStatus=(await response.json()).sources;
    const before=[...sources.values()].map(s=>s.version).join();
    await Promise.all(remoteStatus.map(loadSource));
    if(before!==[...sources.values()].map(s=>s.version).join()){
      assemble();if(!fitted&&scene.features.length){fitAll();fitted=true;}
    }
    syncLabel();
  } catch { $('sync-status').textContent='Sem conexão com o servidor · última visualização preservada';$('sync-status').classList.add('is-error'); }
  setTimeout(poll,15000);
}
function fitNode(id) {
  const ids=new Set(nodeIdsBelow(scene,id));fitFeatures(scene.features.filter(f=>ids.has(f.layerId)));
}
function fitFeatures(features) {
  const points=features.flatMap(f=>verticesOf(f).map(v=>[v.coord[1],v.coord[0]]));
  if(points.length)map.fitBounds(L.latLngBounds(points),{paddingTopLeft:[innerWidth>800?$('layers-panel').offsetWidth+32:24,65],paddingBottomRight:[30,120],maxZoom:12});
}
function fitAll() {const view=displayScene();fitFeatures(view.features.filter(f=>visibleNode(view,view.nodes.find(n=>n.id===f.layerId))));}
function setPanel(open) {closeSpider();$('layers-panel').classList.toggle('is-open',open);$('toggle-layers').setAttribute('aria-expanded',String(open));$('layers-panel').inert=!open;}
$('toggle-layers').onclick=()=>setPanel(!$('layers-panel').classList.contains('is-open'));
$('close-layers').onclick=()=>setPanel(false);
$('search').oninput=()=>{closeSpider();renderTree();schedule();};
document.querySelectorAll('[data-party]').forEach(tab=>tab.onclick=()=>{
  closeSpider();activeParty=tab.dataset.party;selected.clear();
  document.querySelectorAll('[data-party]').forEach(t=>t.setAttribute('aria-selected',String(t===tab)));
  renderTree();schedule();syncLabel();
});
function selectionIds() {return [...selected].filter(id=>!scene.nodes.find(n=>n.id===id)?.branch);}
function stepSelection(direction) {
  mutate(s=>{const ids=selectionIds();if(!ids.length)throw Error('Selecione uma camada.');for(const id of direction>0?[...ids].reverse():ids)stepNode(s,id,direction);});
}
function groupSelection() {
  mutate(s=>{const ids=selectionIds();if(!ids.length)throw Error('Selecione camadas para agrupar.');
    if(new Set(ids.map(id=>s.nodes.find(n=>n.id===id).parent)).size!==1)throw Error('Selecione camadas do mesmo grupo.');
    groupNodes(s,ids);const group=s.nodes.find(n=>n.type==='group'&&!sceneBeforeIds.has(n.id));
    if(group){group.localGroup=true;selected=new Set([group.id]);expanded.set(group.id,true);}
  });
}
let sceneBeforeIds;
$('group').onclick=()=>{sceneBeforeIds=new Set(scene.nodes.map(n=>n.id));groupSelection();};
$('ungroup').onclick=()=>mutate(s=>ungroupLayers(s,selectionIds()));
$('layer-up').onclick=()=>stepSelection(-1);$('layer-down').onclick=()=>stepSelection(1);
function closeMenu(){const menu=$('context-menu');if(menu.hidden)return;menu.classList.remove('is-open');menu.classList.add('is-closing');clearTimeout(menuTimer);menuTimer=setTimeout(()=>{menu.hidden=true;menu.classList.remove('is-closing');},190);}
function showMenu(id,x,y) {
  clearTimeout(menuTimer);menuTarget=id;
  const menu=$('context-menu');menu.replaceChildren();menu.hidden=false;menu.classList.remove('is-closing');menu.classList.add('is-open');
  const node=scene.nodes.find(n=>n.id===id),fixed=!node||!!node.branch;
  const actions=[['Subir seleção',()=>stepSelection(-1),fixed],['Descer seleção',()=>stepSelection(1),fixed],
    ['Alterar / renomear',()=>{if(!node)return;$('layer-name').value=node.name;$('rename-dialog').showModal();},fixed],
    ['Agrupar',()=>{sceneBeforeIds=new Set(scene.nodes.map(n=>n.id));groupSelection();},fixed],
    ['Desagrupar',()=>mutate(s=>ungroupLayers(s,selectionIds())),fixed||node?.type!=='group'],
    ['Ocultar camada/grupo',()=>mutate(s=>{for(const id of selectionIds())setLayerVisibility(s,id,false);}),fixed],
    ['Desfazer organização',()=>{const previous=undoStack.pop();if(previous){scene=previous;remember();renderTree();schedule();}},!undoStack.length]];
  for(const [name,action,disabled] of actions){const button=document.createElement('button');button.textContent=name;button.type='button';button.setAttribute('role','menuitem');button.disabled=disabled;button.onclick=()=>{closeMenu();action();};menu.append(button);}
  const bounds=document.querySelector('main').getBoundingClientRect();
  const rect=menu.getBoundingClientRect();menu.style.left=Math.max(6,Math.min(x-bounds.left,bounds.width-rect.width-6))+'px';
  menu.style.top=Math.max(6,Math.min(y-bounds.top,bounds.height-rect.height-65))+'px';
  menu.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
}
$('layer-settings').onclick=()=>{const rect=$('layer-settings').getBoundingClientRect();showMenu([...selected][0],rect.left,rect.bottom+6);};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#context-menu')&&!e.target.closest('#layer-settings'))closeMenu();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeSpider();closeMenu();if($('rename-dialog').open)$('rename-dialog').close();}});
$('rename-dialog').addEventListener('close',()=>{if($('rename-dialog').returnValue==='save')mutate(s=>{const n=s.nodes.find(n=>n.id===menuTarget);if(n&&!n.branch)n.name=safeName($('layer-name').value);});});
let resizeStart;
function applyWidth(width,save=true) {
  width=Math.max(250,Math.min(560,innerWidth-20,width));
  document.documentElement.style.setProperty('--layer-width',width+'px');
  if(save)writePreference('width',width);
}
applyWidth(readPreference('width',330));
$('layer-resize').onpointerdown=e=>{
  resizeStart={x:e.clientX,width:$('layers-panel').getBoundingClientRect().width};
  $('layers-panel').classList.add('is-resizing');$('layer-resize').setPointerCapture(e.pointerId);e.preventDefault();
};
$('layer-resize').onpointermove=e=>{if(resizeStart)applyWidth(resizeStart.width+e.clientX-resizeStart.x,false);};
$('layer-resize').onpointerup=$('layer-resize').onpointercancel=()=>{
  if(resizeStart)writePreference('width',$('layers-panel').getBoundingClientRect().width);
  resizeStart=null;$('layers-panel').classList.remove('is-resizing');
};
$('layer-resize').onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();applyWidth($('layers-panel').offsetWidth+(e.key==='ArrowLeft'?-20:20));}};
$('zoom-out').onclick=()=>map.zoomOut();$('zoom-in').onclick=()=>map.zoomIn();
$('zoom-slider').oninput=()=>map.setZoom(Number($('zoom-slider').value));
$('rotate-left').onclick=()=>map.setBearing(map.getBearing()-15);$('rotate-right').onclick=()=>map.setBearing(map.getBearing()+15);
$('north').onclick=()=>map.setBearing(0);$('fit').onclick=fitAll;
function updateGridToggle() {$('grid-toggle').classList.toggle('is-geographic',gridMode==='geographic');$('grid-toggle').setAttribute('aria-checked',String(gridMode==='geographic'));}
$('grid-toggle').onclick=()=>{gridMode=gridMode==='utm'?'geographic':'utm';writePreference('grid',gridMode);updateGridToggle();schedule();};updateGridToggle();
function updateGridVisibility(){document.querySelectorAll('[data-grid-visibility]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.gridVisibility===gridVisibility)));}
document.querySelectorAll('[data-grid-visibility]').forEach(button=>button.onclick=()=>{gridVisibility=button.dataset.gridVisibility;writePreference('grid-visibility',gridVisibility);updateGridVisibility();schedule();});
updateGridVisibility();
function setFeatureScale(percent){
  const value=Math.min(300,Math.max(50,Math.round(Number(percent)/10)*10));
  if(!Number.isFinite(value))return;
  closeSpider();featureScale=value/100;$('feature-size').value=value;$('feature-size-value').value=value+'%';
  $('feature-size-less').disabled=value<=50;$('feature-size-more').disabled=value>=300;schedule();
}
$('feature-size').oninput=()=>setFeatureScale($('feature-size').value);
$('feature-size-less').onclick=()=>setFeatureScale(featureScale*100-10);
$('feature-size-more').onclick=()=>setFeatureScale(featureScale*100+10);
$('feature-size-reset').onclick=()=>setFeatureScale(100);
function setFeatureTransparency(percent){
  const value=Math.min(100,Math.max(0,Math.round(Number(percent)/5)*5));
  if(!Number.isFinite(value))return;
  if(value===100)closeSpider();featureOpacity=1-value/100;$('feature-opacity').value=value;$('feature-opacity-value').value=value+'%';
  $('feature-opacity-less').disabled=value<=0;$('feature-opacity-more').disabled=value>=100;schedule();
}
$('feature-opacity').oninput=()=>setFeatureTransparency($('feature-opacity').value);
$('feature-opacity-less').onclick=()=>setFeatureTransparency((1-featureOpacity)*100-5);
$('feature-opacity-more').onclick=()=>setFeatureTransparency((1-featureOpacity)*100+5);
$('feature-opacity-reset').onclick=()=>setFeatureTransparency(0);

function changeBase() {
  if(baseLayer)map.removeLayer(baseLayer);
  if($('basemap').value==='none')return;
  const topo=$('basemap').value==='topo';
  baseLayer=L.tileLayer(topo?'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png':'https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxNativeZoom:topo?17:19,maxZoom:19,referrerPolicy:'strict-origin-when-cross-origin',attribution:topo?'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · SRTM | <a href="https://opentopomap.org/">OpenTopoMap</a> (CC-BY-SA)':'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
}
$('basemap').onchange=changeBase;changeBase();
function geo(value,lat) {const absolute=Math.abs(value),degrees=Math.floor(absolute),minutes=(absolute-degrees)*60;return `${degrees}°${minutes.toFixed(3).padStart(6,'0')}′${lat?(value<0?'S':'N'):(value<0?'W':'E')}`;}
map.on('mousemove',e=>{
  const {lat,lng}=e.latlng,lon=((lng+180)%360+360)%360-180;
  const utm=isUtmLatitudeSupported(lat)?latLonToUtm(lat,lon):null;
  $('geo-coordinate').textContent=`GEO ${geo(lat,true)} ${geo(lon,false)}`;
  $('utm-coordinate').textContent=`UTM ${utm?`${utm.zone}${utm.hemisphere} ${Math.round(utm.easting)}E ${Math.round(utm.northing)}N`:'fora de cobertura'}`;
});
// Menus preserve both the last reading and the fixed-width coordinate slots.
function updateScale() {
  const width=innerWidth<=800?150:180,center=map.getSize().divideBy(2),a=map.containerPointToLatLng(center),b=map.containerPointToLatLng(center.add([width,0]));
  const max=map.distance(a,b),step=10**Math.floor(Math.log10(max/3));
  const segment=[1,1.5,2,2.5,3,4,5,6,8,10].map(n=>n*step).reverse().find(n=>n*3<=max)||step;
  const unit=segment*3>=1000?'km':'m',divisor=unit==='km'?1000:1;
  $('scale-one').textContent=Number((segment/divisor).toPrecision(3));$('scale-two').textContent=Number((segment*2/divisor).toPrecision(3));$('scale-three').textContent=Number((segment*3/divisor).toPrecision(3));$('scale-unit').textContent=unit;
  $('scale-track').style.width=(width*segment*3/max)+'px';$('graphic-scale').style.width='auto';
}
function closeSpider(){
  if($('notice').dataset.kind==='spider'){clearTimeout(noticeTimer);$('notice').hidden=true;}
  if(spiderPositions.size){spiderPositions=new Map();schedule();}
}
function disperse(event){
  if(featureOpacity<=0)return;
  const keyboard=event.type==='keydown';
  if(keyboard&&!['Enter',' '].includes(event.key))return;
  const symbols=[...root.querySelectorAll('.point-symbol')].filter(n=>Number(n.dataset.pointOpacity)>0);
  const symbolKeys=new Set(symbols.map(n=>n.dataset.pointKey));
  const direct=event.target.closest('[data-point-key]');
  let key=direct&&root.contains(direct)?direct.dataset.pointKey:null;
  if(!key&&!keyboard){
    // SVG polygons, hit paths, and labels can lie above the actual image.
    // Capture the physical map click and resolve the nearby visible symbol underneath.
    const candidates=[...symbols,...root.querySelectorAll('.scene-label[data-point-key]')].map(node=>{
      const box=node.getBoundingClientRect(),padding=node.classList.contains('scene-label')?5:9;
      return {key:node.dataset.pointKey,box,padding,distance:Math.hypot(event.clientX-(box.left+box.width/2),event.clientY-(box.top+box.height/2))};
    }).filter(p=>symbolKeys.has(p.key)&&event.clientX>=p.box.left-p.padding&&event.clientX<=p.box.right+p.padding&&event.clientY>=p.box.top-p.padding&&event.clientY<=p.box.bottom+p.padding).sort((a,b)=>a.distance-b.distance);
    key=candidates[0]?.key;
  }
  if(!key)return;
  if(spiderPositions.has(key)){
    event.preventDefault();event.stopPropagation();
    const feature=scene.features.find(f=>f.id===key.slice(0,key.indexOf('/')));if(feature)notify(feature.name,{spider:true});return;
  }
  const points=symbols.map(n=>({key:n.dataset.pointKey,x:Number(n.dataset.originX),y:Number(n.dataset.originY),width:Number(n.dataset.pointWidth),height:Number(n.dataset.pointHeight),opacity:Number(n.dataset.pointOpacity)}));
  const group=overlappingPoints(points,key);
  if(group.length<2)return;
  event.preventDefault();event.stopPropagation();closeSpider();
  if(innerWidth<800&&$('layers-panel').classList.contains('is-open'))setPanel(false);
  const size=map.getSize(),mapRect=map.getContainer().getBoundingClientRect();
  const left=$('layers-panel').classList.contains('is-open')?Math.min(size.x-140,$('layers-panel').getBoundingClientRect().right-mapRect.left+18):18;
  spiderPositions=spiderLayout(group,{width:size.x,height:size.y,left:Math.max(18,left),right:110,top:34,bottom:32});
  schedule();notify(`${group.length} feições dispersas. Clique no mapa para recolher.`,{spider:true});
}
function renderZoomBoundary() {
  if(frame){cancelAnimationFrame(frame);frame=null;}
  render();
}
zoomTransition=installZoomTransition(map,[root,overlay,grid],{beforeZoom:renderZoomBoundary,afterZoom:renderZoomBoundary});
map.getContainer().addEventListener('click',disperse,true);
root.addEventListener('keydown',disperse);
map.on('click movestart zoomstart rotate resize',closeSpider);
map.on('move zoom rotate resize',schedule);
addEventListener('resize',()=>map.invalidateSize());
renderTree();schedule();poll();
// Support diagnostics never include credentials, cookies or hashes.
window.atlanticador={getState:()=>structuredClone(scene),getFeatureScale:()=>featureScale,getFeatureOpacity:()=>featureOpacity,getSpiderCount:()=>spiderPositions.size,getZoom:()=>map.getZoom(),getBearing:()=>map.getBearing(),getGrid:()=>gridMode,getGridVisibility:()=>gridVisibility,
  getSources:()=>remoteStatus.map(s=>({...s})),getUser:()=>({...session.user}),refreshSources:poll,setView:(center,zoom)=>map.setView(center,zoom)};
