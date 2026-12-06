import {frameLegacyMap,legacyPreview} from './legacy-startup-map.mjs';
import './button-feedback.mjs';
import {bindWorkspace} from './workspace-fetch.mjs';
import {restoreOnlineState,installOnlineSave,persistOnlineImports} from './online-save.mjs';
import {installCartographicEditor} from './cartographic-editor.mjs';
import {appendCartographicDrafts,cartographicLayers} from './cartographic-geometry.mjs';
import {blockUntil,showError,showWarning} from './feedback.mjs';
import {installMapImport,militaryBatchName} from './map-import.mjs';
import {installMapMeasure} from './map-measure.mjs';
import {circleDefinition,editScenarioCircle} from './scenario-circle-editor.mjs';
import {geographyDraft} from './geography-workspace.mjs';
import {effectMapTools} from './effect-map-tools.mjs';
import {editScenarioVertices} from './scenario-vertex-editor.mjs';
import {installConfrontations} from './confrontations.mjs';
import {installPanTransition} from './pan-transition.mjs';
import {createMapCache} from './map-cache.mjs';
import {patchBaseline} from './baseline-patch.mjs';
import {cloneSceneNodes} from './scene-asset-cache.mjs';
import {appendOfficialDetails} from './official-additions.mjs';
import {applyOfficialState} from './official-scene.mjs';
import './colour-picker.mjs';
import {liveEditingScene} from './effect-live-edit.mjs';
import {dockBox} from './box-dock.mjs';
import {appendEffectWorkspace,effectPreviewSignature} from './effect-preview-scene.mjs';
import {installSituationUI} from './situation-ui.mjs';
import {pickMapArea} from './map-crop.mjs';
import {exportDimensions,exportSubset} from './map-export-core.mjs';
import {captureMap,rasterExport,kmzExport} from './map-export.mjs';
import {visiblePoints,pointsCSV} from './point-export.mjs';
import {SOURCE_ORDER,SOURCE_LABELS,partyReference,sourceVisible,startupVisibility} from './source-view.mjs';
import {installScenarioSetup} from './scenario-setup.mjs';
import {installScenarioUsers} from './scenario-users.mjs';
import {installZoomTransition} from './zoom-transition.mjs';
import {gameCalendar} from './game-calendar.mjs';
import {installExerciseClock} from './exercise-clock.mjs';
import {overlappingPoints,spiderLayout} from './spiderfy.mjs';
import {displayStyle} from './viewer-style.mjs';
import {Renderer, svg,selectionFrame} from './renderer.mjs';
import {LayerTree, moveLayers, setLayerVisibility, ungroupLayers} from './layer-tree.mjs';
import {groupNodes, stepNode, children, nodeIdsBelow, verticesOf, visibleNode, safeName} from './scene.mjs';
import {readMapFile,checkedScene} from './exchange.mjs';
import {latLonToUtm, isUtmLatitudeSupported} from './utm.mjs';
import {installCopyCoordinates} from './copy-coordinates.mjs';
import {drawUtmGrid, drawGeographicGrid} from './map-grids.mjs';
import {icon} from './viewer-icons.mjs';

const $ = id => document.getElementById(id);

let exerciseClock=null;
function updateGameCalendar() {
  if(exerciseClock?.custom)return;
  const value=gameCalendar();
  $('game-day').textContent=value.day;
  $('game-day').title=value.title;
  $('game-time').textContent=value.time;
  $('game-time').title='Brasília: 08h–16h reais equivalem a 00h–24h no jogo (3×). Fora da jornada, 00:00.';
}
updateGameCalendar();
setInterval(updateGameCalendar, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) updateGameCalendar(); });

bindWorkspace(document.querySelector('meta[name="atlanticador-workspace"]')?.content);
const sessionResponse = await fetch('/api/session');
if (!sessionResponse.ok) { location.replace('/'); throw Error('Sessão encerrada'); }
const session = await sessionResponse.json();
const onlineState = await restoreOnlineState(session);
exerciseClock=installExerciseClock({session});
const sourceNames = {...session.source_names};
const sourceName = key => sourceNames[key] || SOURCE_LABELS[key];
function updatePartyTabs() {
  for (const tab of document.querySelectorAll('#party-tabs [data-party]')) {
    tab.textContent = sourceName(tab.dataset.party);
  }
}
if (session.scenario_name) {
  document.title = `ATLANTICADOR · ${session.scenario_name}`;
  const emblem = document.querySelector('.identity > img');
  emblem.src = '/assets/login/atlanticador.png';
  emblem.alt = 'Brasão do Atlanticador';
  let favicon = document.querySelector('link[rel="icon"]');
  if (!favicon) { favicon = document.createElement('link'); favicon.rel = 'icon'; document.head.append(favicon); }
  favicon.href = '/assets/login/atlanticador.png';
  document.querySelector('.viewer-release span').textContent = 'Versão 3.0';
  document.querySelector('.edition').textContent = session.scenario_name;
  document.querySelector('.brand-copy p').textContent = 'Carta de situação do exercício';
  $('map').setAttribute('aria-label', 'Carta de situação do exercício');
  updatePartyTabs();
}
if(session.legacy_experiment&&!session.demo_scenario){
  document.title='ATLANTICADOR · AZUVER 2026 — Legado';
  document.querySelector('.edition').textContent='AZUVER 2026 · Legado';
  $('logout').textContent='Encerrar experimento';
  $('logout').title='Descartar as alterações desta sessão e voltar à abertura';
  document.body.classList.add('legacy-experiment');
  if(session.exploration_only){
    document.title='ATLANTICADOR · AZUVER 2026 — Exploração';
    document.querySelector('.viewer-release span').textContent='Versão 3.0';
    document.querySelector('.edition').textContent='AZUVER 2026 · Exploração';
    $('logout').textContent='Reiniciar exploração';
    $('logout').title='Descartar as alterações desta sessão e reabrir o acervo original';
  }
}
if(session.demo_scenario){
  document.title='ATLANTICADOR · Novo cenário — Exploração';
  document.querySelector('.edition').textContent='Novo cenário · Exploração';
  $('logout').textContent='Encerrar exploração';
  $('logout').title='Descartar este cenário temporário e voltar à abertura';
}
const mapCache=createMapCache(session.user);
const allowedSources = new Set(session.user.allowed_sources || []);
$('user-name').textContent = `${session.user.rank} ${session.user.name}`;
$('user-role').textContent = session.legacy_experiment ? 'Experimento · poderes completos' : session.user.party === 'tutor' ? 'Tutor · acesso geral' : 'DIREx · acesso geral';
for (const button of document.querySelectorAll('[data-icon]')) button.innerHTML = icon(button.dataset.icon);
$('logout').onclick = async () => {
  try {
    const response = await fetch('/api/logout', {method:'POST', headers:{'Content-Type':'application/json','X-CSRF-Token':session.csrf}, body:'{}'});
    if (!response.ok) throw Error('Não foi possível encerrar a sessão.');
    await mapCache.clear();location.replace('/');
  } catch (error) { showError(error); }
};
// Restored pages must revalidate the session, including browser back/forward cache.
addEventListener('pageshow', event => { if (event.persisted) location.reload(); });

const publicLegacy = session.exploration_only && session.legacy_experiment && !session.demo_scenario;
const map = legacyPreview?.map ?? L.map('map', {rotate:true, bearing:0, rotateControl:false, touchRotate:false,
  shiftKeyRotate:false, compassBearing:false, doubleClickZoom:true, zoomControl:false, minZoom:3, maxZoom:19, zoomSnap:.5, zoomDelta:.5, wheelPxPerZoomLevel:120})
  .setView(session.scenario_name ? [-15.7939, -47.8828] : [-21.7, -44.7], session.scenario_name ? 10 : 7);
if(publicLegacy && !legacyPreview)frameLegacyMap(map);
const startupViewKey=`atlanticador.viewer.${session.user.login}.${session.user.party}.startup-bounds`;
if(!publicLegacy)try{const bounds=JSON.parse(localStorage.getItem(startupViewKey));if(Array.isArray(bounds)&&bounds.length===2&&bounds.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))&&bounds.every(p=>Math.abs(p[0])<=90&&Math.abs(p[1])<=180))map.fitBounds(bounds,{paddingTopLeft:[innerWidth>800?$('layers-panel').offsetWidth+32:24,65],paddingBottomRight:[30,120],maxZoom:12,animate:false});}catch{}
const grid = svg('svg', {class:'map-grid', 'aria-hidden':'true'});
const gridLabels=svg('svg',{class:'map-grid-labels','aria-hidden':'true'});
const root = svg('svg', {id:'vector-scene', class:'vector-scene', 'aria-label':'Feições dos KMZ'});
const overlay = svg('svg', {class:'vector-scene edit-overlay', 'aria-hidden':'true'});
map.getContainer().append(grid, root, overlay, gridLabels);
let assetRevision=0,renderedKey='',renderedView=null,displayCache=null;
const renderer = new Renderer(map, root, overlay,{onAssetReady:()=>{assetRevision++;schedule();}});
let scene = {version:2,nodes:[],features:[]}, activeParty = ['azul','vermelho'].includes(session.user.party)?session.user.party:'direx', selected = new Set(), tree;
const structuredBaselines = new Map(),baselineJobs=new Map();
const localImports=onlineState?.imports||[];
function saveOnlineImports(){persistOnlineImports(session,localImports)?.catch(()=>notify('Não foi possível guardar as camadas locais no navegador. Use Salvar antes de sair.'));}
let cartographicEditor=null,cartographicLayerDefinitions=[],cartographicDrawings=[],cartographicSelected=new Set();
const scenarioAreas=new Map();
const scenarioAreaStore=session.user.party==='direx'
 ? geographyDraft(JSON.stringify(['scenario-areas',session.user.login,session.scenario_name||'AZUVER'])) : null;
let stopMeasurement=()=>{};
let areaPreview=null;

function appendScenarioArea(target, area, style, party, preview=false) {
 const id=preview?'scenario-area-preview':'scenario-area-'+party+'-'+area.id;
 target.nodes.push({id,parent:'branch-'+party,type:'area',name:area.name,visible:true,scenarioAreaParty:party,
  style:{color:style.color,fill:style.color,fillOpacity:style.fillOpacity,opacity:1,width:2,custom:true}});
 area.features.forEach((feature,index)=>{
  const fid=id+'-'+index;
  const rings=feature.rings.map((ring,r)=>ring.map((vertex,v)=>({id:fid+'-'+r+'-'+v,coord:vertex.coord})));
  target.features.push({id:fid,layerId:id,name:area.name,rings,badges:{}});
 });
}
let localImportSequence = Math.max(0,...localImports.map(entry=>Number(entry.prefix?.match(/^local-import-(\d+)$/)?.[1])||0));
let sources = new Map(), remoteStatus = [], sourceErrors = new Map(), expanded = new Map();
let frame, baseLayer = legacyPreview?.baseLayer, noticeTimer, fitted = publicLegacy, menuTimer;
let spiderPositions=new Map();
let effectsAdmin=false;
let panTransition=null,zoomTransition=null,situationUI=null,pollTimer,effectMapMode=false,effectWorkspace=[],effectWorkspaceKey='[]',liveEditKey='',liveEdit={ids:[],movements:[]};
for(const tab of document.querySelectorAll('[data-party]')){if(!allowedSources.has(tab.dataset.party))tab.remove();else tab.setAttribute('aria-selected',String(tab.dataset.party===activeParty));}
let featureScale=1,featureOpacity=1; // Temporary display magnification; never written to storage or the source scene.
let gridVisibility = readPreference('grid-visibility', 'auto');
if(!['on','off','auto'].includes(gridVisibility))gridVisibility='auto';
let gridMode = readPreference('grid', 'utm'), local = readPreference('layers', {}), undoStack = [];
const storagePrefix = `atlanticador.viewer.${session.user.login}.${session.user.party}.`;
// Preferences contain only layer organization/visibility; credentials and KMZ bytes are never stored here.
function readPreference(key, fallback) {
  try { return JSON.parse(localStorage.getItem(`atlanticador.viewer.${session.user.login}.${session.user.party}.${key}`)) ?? fallback; }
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
  const editKey=JSON.stringify([liveEdit.movements,liveEdit.states,liveEdit.additionEffect,liveEdit.movements?.length?liveEdit.ids:[],[...cartographicSelected].sort()]);
  if(displayCache?.scene===scene&&displayCache.party===activeParty&&displayCache.query===query&&displayCache.editKey===editKey)return displayCache.view;
  const nodes = new Map(scene.nodes.map(n => [n.id,n]));
  const matches = new Map();
  function match(node) {
    if (!node) return false;
    if (matches.has(node.id)) return matches.get(node.id);
    const result = node.name.toLocaleLowerCase().includes(query) || match(nodes.get(node.parent));
    matches.set(node.id, result); return result;
  }
  const previewNodes=new Set();if(liveEdit.additionEffect){const lookup=new Map(scene.nodes.map(n=>[n.id,n]));for(const addition of scene.nodes.filter(n=>n.id.startsWith('draft-effect-'+liveEdit.additionEffect+'-add-'))){let n=addition;while(n&&!previewNodes.has(n.id)){previewNodes.add(n.id);n=lookup.get(n.parent);}}}
  const view=liveEditingScene({...scene,nodes:scene.nodes.map(node => ({...node,style:displayStyle(node,{party:activeParty}),
    visible:(previewNodes.has(node.id)||node.visible && sourceVisible(node,activeParty,node.kmzParty||node.branch||branch(node.id)))
      && (!query || node.type === 'group' || match(node))}))},liveEdit);
  if(cartographicSelected.size){
    const lookup=new Map(view.nodes.map(node=>[node.id,node])),forced=new Set(),visibility=new Map();
    // Resolve inherited visibility before reopening the selected geometry's ancestors.
    // Hidden siblings remain hidden; only the editing preview gets an exception.
    function wasVisible(node){if(!node)return false;if(visibility.has(node.id))return visibility.get(node.id);visibility.set(node.id,false);const value=Boolean(node.visible&&(!node.parent||wasVisible(lookup.get(node.parent))));visibility.set(node.id,value);return value;}
    for(const node of view.nodes)wasVisible(node);
    for(const node of view.nodes.filter(node=>cartographicSelected.has(node.cartographicId))){let current=node;while(current&&!forced.has(current.id)){forced.add(current.id);current=lookup.get(current.parent);}}
    if(forced.size)view.nodes=view.nodes.map(node=>({...node,visible:forced.has(node.id)||visibility.get(node.id)}));
  }
  displayCache={scene,party:activeParty,query,editKey,view};return view;
}
function effectiveCartographicDrawings(){const lookup=new Map(scene.nodes.map(n=>[n.id,n]));return cartographicDrawings.map(item=>{const node=lookup.get('cartography-'+item.id),group=lookup.get(node?.parent);return {...item,name:node?.name||item.name,...(group&&!group.branch?{layerId:group.cartographicLayerId||group.id,layerName:group.name.replace(/ - Menu Editar$/,'')}:{})};});}
function exportRows() {
  const viewport=$('export-viewport').checked,size=map.getSize();
  return visiblePoints(displayScene(),{include:coord=>{
    if(!viewport)return true;
    const point=map.latLngToContainerPoint([coord[1],coord[0]]);
    return point.x>=0&&point.y>=0&&point.x<=size.x&&point.y<=size.y;
  }});
}
function updateExportCount() {
  const count=exportRows().length;
  $('export-count').textContent=`${count} ${count===1?'ponto disponível':'pontos disponíveis'} · visão ${sourceName(activeParty)}`;
  blockUntil($('download-points'), count ? '' : 'Nenhum ponto visível. Mostre uma camada com pontos para exportar as coordenadas.');
}
function closeExportTools(){ $('export-tools').hidden=true;$('export-points').setAttribute('aria-expanded','false'); }
$('export-points').onclick=()=>{
  const menu=$('export-tools'),open=menu.hidden;closeExportTools();if(!open)return;
  const rect=$('export-points').getBoundingClientRect();menu.style.left=Math.max(8,Math.min(innerWidth-240,rect.left))+'px';menu.style.top=(rect.bottom+6)+'px';menu.hidden=false;$('export-points').setAttribute('aria-expanded','true');$('export-image-tool').focus();
};
$('export-coordinate-tool').onclick=()=>{closeExportTools();updateExportCount();$('export-dialog').showModal();};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#export-tools')&&!e.target.closest('#export-points'))closeExportTools();});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')closeExportTools();
  if(!$('export-tools').hidden&&['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();const items=[$('export-image-tool'),$('export-coordinate-tool')];items[(items.indexOf(document.activeElement)+1)%2].focus();}
});
let imageExportController=null,imageCrop=null,cropPicker=null;
function redrawCropSummary(){if(!$('image-export-dialog').hidden)updateImageExport();}
$('draw-export-area').onclick=()=>{
  if(imageExportController||cropPicker)return;
  stopMeasurement();
  closeSpider();
  const restore=()=>{cropPicker=null;updateImageExport();};
  cropPicker=pickMapArea(map,{hintHost:$('image-export-body'),onComplete:region=>{imageCrop=region;restore();},onCancel:restore});
  updateImageExport();
};
$('clear-export-area').onclick=()=>{imageCrop=null;redrawCropSummary();};
map.on('movestart zoomstart rotate resize',()=>{if(imageCrop&&!cropPicker){imageCrop=null;redrawCropSummary();}});
function exportSelection(){const scope=$('image-export-scope').value;return scope==='selected'?new Set(selected):scope==='layers'?new Set([...$('image-export-layers').selectedOptions].map(x=>x.value)):null;}
function imageExportScene(){return exportSelection()===null?displayScene():{...scene,nodes:scene.nodes.map(n=>({...n,visible:true,style:displayStyle(n,{party:activeParty})}))};}
function imageExportSubset(){return exportSubset(imageExportScene(),exportSelection());}
function refreshExportLayers(){const choices=$('image-export-layers'),chosen=new Set([...choices.selectedOptions].map(x=>x.value)),view=exportSubset({...scene,nodes:scene.nodes.map(n=>({...n,visible:true}))}),lookup=new Map(view.nodes.map(n=>[n.id,n]));choices.replaceChildren();for(const node of view.nodes){if(node.branch||node.type!=='group'&&lookup.get(node.parent)?.type==='group'&&!lookup.get(node.parent)?.branch)continue;const path=[node.name];let p=lookup.get(node.parent);while(p){path.unshift(p.name);p=lookup.get(p.parent);}const option=document.createElement('option');option.value=node.id;option.textContent=(node.cartographicLayerId?'Privada · ':node.effectPreview?'Proposta · ':'')+node.name+' — '+path[0];option.title=path.join(' / ');option.selected=chosen.has(node.id);choices.append(option);}if(!choices.options.length){const empty=document.createElement('option');empty.textContent='Nenhuma camada com feições disponível';empty.disabled=true;choices.append(empty);}}

function updateImageExport(){
  const format=$('image-export-format').value,vector=format==='kmz',busy=!!imageExportController||!!cropPicker,size=map.getSize();
  $('image-export-resolution-label').hidden=vector;$('image-export-decoration-label').hidden=vector;$('image-export-scope-label').hidden=false;$('image-export-layer-label').hidden=$('image-export-scope').value!=='layers';$('image-export-base-label').hidden=vector;$('image-export-crop-actions').hidden=vector;
  $('draw-export-area').textContent=imageCrop?'Redesenhar porção do mapa':'Desenhar porção do mapa';$('clear-export-area').hidden=!imageCrop;$('draw-export-area').disabled=busy;$('clear-export-area').disabled=busy;
  const download=$('download-image');
  const selectedCount=vector||exportSelection()!==null||!$('image-export-base').checked||!baseLayer||!map.hasLayer(baseLayer) ? imageExportSubset().features.length : null;
  download.disabled=busy;
  const scope=$('image-export-scope').value;
  const missingLayers=scope==='layers' ? 'Escolha camadas com feições ou crie uma camada e adicione uma feição.' : scope==='selected' ? 'Selecione na árvore Camadas uma camada ou feição para exportar.' : 'Adicione ou mostre uma camada com feições para gerar o arquivo.';
  blockUntil(download, !busy&&selectedCount===0 ? missingLayers : '');
  if(vector){
    const count=selectedCount;$('image-export-summary').textContent=`${count} feições nas camadas escolhidas · visão ${sourceName(activeParty)}`;
    $('image-export-detail').textContent='Pastas, símbolos incorporados e coordenadas originais. Inclui linhas e áreas; não inclui mapa-base, grade ou dispersão em estrela. Traços e setas podem variar no Google Earth.';
  }else{
    const dimensions=exportDimensions(imageCrop?.width||size.x,imageCrop?.height||size.y,Number($('image-export-width').value));
    $('image-export-summary').textContent=(exportSelection()!==null?selectedCount+' feições selecionadas · ':'')+`${dimensions.width.toLocaleString('pt-BR')} × ${dimensions.height.toLocaleString('pt-BR')} px · ${imageCrop?'porção desenhada':'enquadramento atual'}`;
    $('image-export-detail').textContent=(format==='geotiff'?'GeoTIFF em Web Mercator (EPSG:3857), preservando posição e rotação. ':format==='jpg'?'JPG sem menus. ':'PNG sem menus; sem mapa-base, o fundo é transparente. ')+ 'Vetores em alta resolução; o detalhe do mapa-base e dos símbolos raster depende das imagens de origem.';
  }
  for(const id of ['image-export-format','image-export-width','image-export-scope','image-export-decorations'])$(id).disabled=busy;
}
const imagePanel=$('image-export-dialog');
document.querySelector('main').append(imagePanel);
const imageMapIcon=document.createElement('button');
imageMapIcon.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="m3 7 8-3 10 4 8-3v21l-8 3-10-4-8 3Z M11 4v21 M21 8v21" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="m6 19 7-8 5 9 8-8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg>';
function closeImageExport(){
 imageExportController?.abort();cropPicker?.();cropPicker=null;
 imagePanel.hidden=true;
}
const imageDock=dockBox(imagePanel,{title:'Exportar imagem',icon:imageMapIcon,onClose:closeImageExport,onCollapse:collapsed=>{
 imagePanel.classList.toggle('is-open',!collapsed);$('image-export-body').hidden=collapsed;
}});
$('cancel-image-export').onclick=closeImageExport;
$('export-image-tool').onclick=()=>{
 closeExportTools();
 imagePanel.hidden=false;imageDock.setCollapsed(false);$('image-export-status').textContent='';refreshExportLayers();updateImageExport();
};
// Open the dock directly from the main toolbar; keep coordinate export inside it.
$('export-points').onclick=()=>{$('export-image-tool').click();};
$('export-coordinate-tool').className='control';
$('export-coordinate-tool').removeAttribute('role');
const coordinatesSection=document.createElement('details');coordinatesSection.className='export-coordinates-section';const coordinatesTitle=document.createElement('summary');coordinatesTitle.textContent='Exportar coordenadas (CSV)';const coordinatesHelp=document.createElement('p');coordinatesHelp.textContent='Gera uma tabela com as coordenadas dos pontos visíveis. É uma exportação separada da imagem e do KMZ.';$('export-coordinate-tool').textContent='Preparar CSV de coordenadas';coordinatesSection.append(coordinatesTitle,coordinatesHelp,$('export-coordinate-tool'));$('image-export-body').append(coordinatesSection);
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!imagePanel.hidden&&!cropPicker&&!document.querySelector('dialog[open]')){event.preventDefault();closeImageExport();}
});
for(const id of ['image-export-format','image-export-width','image-export-scope','image-export-layers','image-export-base'])$(id).onchange=updateImageExport;
$('image-export-scope').onchange=()=>{refreshExportLayers();updateImageExport();};
document.addEventListener('atl-private-layers-changed',()=>{if(!imagePanel.hidden){refreshExportLayers();updateImageExport();}});
$('download-image').onclick=async()=>{
  if(imageExportController)return;
  if(zoomTransition?.active){showWarning('Aguarde o movimento do mapa terminar para exportar.');return;}
  const controller=new AbortController();imageExportController=controller;updateImageExport();
  const progress=text=>{$('image-export-status').textContent=text;};
  try{
    const format=$('image-export-format').value,signal=controller.signal;let blob;
    if(format==='kmz')blob=await kmzExport(imageExportScene(),{map,selection:exportSelection(),featureScale,opacity:featureOpacity,signal,progress});
    else{
      const plain=document.createElement('div');plain.innerHTML=baseLayer&&map.hasLayer(baseLayer)?baseLayer.options.attribution:'';
      const subset=imageExportSubset(),keep=new Set(subset.nodes.map(n=>n.id)),includeBase=$('image-export-base').checked;
      let exportRoot=root;if(exportSelection()!==null){exportRoot=svg('svg',{class:'vector-scene'});new Renderer(map,exportRoot,svg('svg')).render(subset,{observer:'direx',selection:new Map(),editId:null,vertexMode:null,featureScale,featureOpacity});}
      const capture=captureMap({map,baseLayer:includeBase?baseLayer:null,root:exportRoot,grid,gridLabels,layerIds:exportSelection()===null?null:keep,transparent:!includeBase,crop:imageCrop,decorations:$('image-export-decorations').checked,scaleValues:{width:$('scale-track').getBoundingClientRect().width,values:['0',$('scale-one').textContent,$('scale-two').textContent,$('scale-three').textContent],unit:$('scale-unit').textContent},attribution:plain.textContent||'Sem mapa-base'});
      blob=await rasterExport(capture,{width:Number($('image-export-width').value),format,signal,progress});
    }
    controller.signal.throwIfAborted();
    const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`atlanticador-${activeParty}-${new Date().toISOString().replace(/[:.]/g,'-')}.${format==='geotiff'?'tif':format}`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    closeImageExport();notify('Arquivo exportado.');
  }catch(error){if(!controller.signal.aborted){$('image-export-status').textContent=error.message||'Não foi possível exportar a imagem.';showError(error);}}
  finally{if(imageExportController===controller)imageExportController=null;updateImageExport();}
};
$('export-viewport').onchange=updateExportCount;
$('download-points').onclick=()=>{
  const rows=exportRows();if(!rows.length){updateExportCount();return;}
  const url=URL.createObjectURL(new Blob([pointsCSV(rows)],{type:'text/csv;charset=utf-8'})),link=document.createElement('a');
  link.href=url;link.download=`atlanticador-pontos-${activeParty}-${new Date().toISOString().replace(/[:.]/g,'-')}.csv`;
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  $('export-dialog').close();notify(`${rows.length} pontos exportados com coordenadas GEO e UTM.`);
};
let warningView;
function updateSymbolLoadWarning(view) {
  if (warningView === view) return;
  warningView = view;
  const layers = new Map(view.nodes.map(node => [node.id, node]));
  const visibility = new Map();
  function visible(layer) {
    if (!layer) return false;
    if (!visibility.has(layer.id)) {
      visibility.set(layer.id, layer.visible && (!layer.parent || visible(layers.get(layer.parent))));
    }
    return visibility.get(layer.id);
  }
  let symbols = 0;
  for (const feature of view.features) {
    const layer = layers.get(feature.layerId);
    if (layer?.type === 'point' && visible(layer)) symbols += feature.vertices.length;
    if (symbols > 5000) break;
  }
  $('symbol-load-warning').hidden = symbols <= 5000;
}

function render() {
  const view = displayScene();
  updateSymbolLoadWarning(view);
  const center=map.getCenter(),key=[center.lat,center.lng,map.getZoom(),map.getBearing(),map.getSize().x,map.getSize().y,featureScale,featureOpacity,assetRevision,spiderPositions.size].join('|');
  if(renderedView!==view||renderedKey!==key){renderer.render(view, {observer:'direx',selection:new Map(),editId:null,vertexMode:null,cullOffscreen:true,featureScale,featureOpacity,editingIds:new Set(liveEdit.ids),spiderPositions,assetRevision});renderedView=view;renderedKey=key;}
  else overlay.replaceChildren();
  for(const node of root.querySelectorAll('.effect-edit-blink'))node.classList.remove('effect-edit-blink');
  const editing=new Set(liveEdit.ids),viewNodes=new Map(view.nodes.map(n=>[n.id,n]));
  for(const feature of view.features){const layer=viewNodes.get(feature.layerId);if(!cartographicSelected.has(layer?.cartographicId)&&!editing.has(layer?.officialId)&&!(liveEdit.additionEffect&&layer?.effectPreview&&layer.id.startsWith('draft-effect-'+liveEdit.additionEffect+'-add-')))continue;const points=renderer.bounds.get(feature.id);if(!points?.length)continue;const xs=points.map(p=>p.x),ys=points.map(p=>p.y),x=Math.min(...xs)-6,y=Math.min(...ys)-6;overlay.append(selectionFrame({x,y,width:Math.max(...xs)-x+6,height:Math.max(...ys)-y+6,rx:3,class:'effect-selection-outline'}));}
  for(const movement of liveEdit.movements||[]){
   const selectedLayers=new Set(scene.nodes.filter(n=>n.officialId===movement.element_id).map(n=>n.id)),points=scene.features.filter(f=>selectedLayers.has(f.layerId)).flatMap(f=>verticesOf(f).map(v=>v.coord));if(!points.length)continue;
   const bounds=points.reduce((b,p)=>[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])],[Infinity,Infinity,-Infinity,-Infinity]),origin=[(bounds[0]+bounds[2])/2,(bounds[1]+bounds[3])/2],a=renderer.project(origin),b=renderer.project(movement.destination);
   if(Math.hypot(b.x-a.x,b.y-a.y)<1)continue;
   overlay.append(svg('path',{d:`M${a.x},${a.y}L${b.x},${b.y}`,fill:'none',stroke:'#ffd18a','stroke-width':2,'stroke-dasharray':'7 5','pointer-events':'none',class:'effect-movement-trail'}));
  }
  overlay.style.setProperty('--edit-pulse-delay',root.style.getPropertyValue('--edit-pulse-delay'));

  root.querySelectorAll('title').forEach(title => { title.textContent = title.textContent.replace(' · rascunho local', ''); });
  $('visible-count').textContent = `${renderer.bounds.size} feições`;
  const zoom = map.getZoom(); $('zoom-slider').value = zoom;grid.classList.toggle('overview',zoom<=7);
  $('zoom-slider').style.setProperty('--zoom-fill', `${(zoom-3)/16*100}%`);
  $('zoom-out').disabled = zoom <= 3; $('zoom-in').disabled = zoom >= 19;
  const bearing = ((Math.round(map.getBearing())%360)+360)%360;
  $('bearing-label').value = `${bearing}°`; $('compass').style.transform = `rotate(${bearing}deg)`;
  const gridKey=key+'|'+gridMode+'|'+gridVisibility;
  if(grid.dataset.renderKey!==gridKey){(gridMode === 'geographic' ? drawGeographicGrid : drawUtmGrid)(map, grid, {visibility:gridVisibility});grid.dataset.renderKey=gridKey;
  gridLabels.setAttribute('width',grid.getAttribute('width'));gridLabels.setAttribute('height',grid.getAttribute('height'));gridLabels.replaceChildren(...grid.querySelectorAll('text'));}
  updateScale();if($('export-dialog').open)updateExportCount();if(!$('image-export-dialog').hidden&&!imageExportController)updateImageExport();
}
function schedule() { if (zoomTransition?.active||panTransition?.active) return; if (!frame) frame = requestAnimationFrame(() => {frame=null;render();}); }
function renderTree() {
  displayCache=null;
  const lookup=new Map(scene.nodes.map(n=>[n.id,n])), branches=new Map();
  const party=n=>{if(!n)return null;if(branches.has(n.id))return branches.get(n.id);const value=n.branch||party(lookup.get(n.parent));branches.set(n.id,value);return value;};
  const allowed = new Map(scene.nodes.map(n => [n.id, sourceVisible(n,activeParty,party(n))]));
  const options = {scene:()=>scene,selected:()=>selected,expanded,scope:'viewer',fixedRoots:true,
    query:$('search').value.trim(),include:n=>allowed.get(n.id),
    select:next=>{selected=next;cartographicEditor?.selectLayerNodes([...next]);if(next.size===1)cartographicEditor?.selectLayerNode([...next][0]);},visibility:(id,value)=>mutate(s=>setLayerVisibility(s,id,value)),
    rename:(id,name)=>{const node=scene.nodes.find(n=>n.id===id);if(node?.cartographicLayerId&&cartographicEditor?.renameLayer(node.cartographicLayerId,safeName(name)))return;mutate(s=>{const node=s.nodes.find(n=>n.id===id);if(node&&!node.branch)node.name=safeName(name);});},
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
  catch(error) {scene=previous;showError(error);}
}
function assemble() {
  closeSpider();
  const sessionVisibility=new Map(scene.nodes.map(n=>[n.id,n.visible]));
  scene={version:2,nodes:[],features:[]};
  for (const party of SOURCE_ORDER) {
    const entry=sources.get(party);if(!allowedSources.has(party)||(!entry&&!session.scenario_name))continue;
    scene.nodes.push({id:'branch-'+party,type:'group',name:sourceNames[party] || (party==='direx'?'DIREx':'País '+SOURCE_LABELS[party]),parent:null,visible:true,branch:party});
    if(entry){
      const sourceNodes=cloneSceneNodes(entry.scene.nodes);
      const batches=new Set(sourceNodes.filter(node=>node.militaryBatch).map(node=>node.id));
      const envelopes=new Set(sourceNodes.filter(node=>node.type==='group'&&node.parent==='branch-'+party&&node.name===party&&
        sourceNodes.some(child=>child.parent===node.id&&batches.has(child.id))&&
        sourceNodes.every(child=>child.parent!==node.id||batches.has(child.id))).map(node=>node.id));
      const troopNames=new Map();
      for(const node of sourceNodes){
        if(batches.has(node.id)||envelopes.has(node.id))continue;
        if(batches.has(node.parent)){
          node.parent='troops-'+party;
          const name=node.name.replace(/^(\d+)[º°]? B Art AAAe Busca de Alvos$/u,'$1º GBA');
          if(name!==node.name)troopNames.set(node.id,name);
          node.name=name;
        }
        scene.nodes.push(node);
      }
      scene.features.push(...entry.scene.features.map(feature=>troopNames.has(feature.layerId)
        ?{...feature,name:troopNames.get(feature.layerId)}:feature));
    }
  }
  for(const {id,name} of draftInstitutions)scene.nodes.push({id:'branch-'+id,type:'group',name,parent:null,visible:true,branch:id});
  if(allowedSources.has('direx'))appendEffectWorkspace(scene,effectWorkspace);
  else if(['azul','vermelho'].includes(session.user.party))appendEffectWorkspace(scene,effectWorkspace.filter(e=>e.proposal),{party:session.user.party});
  for(const entry of localImports){scene.nodes.push(...entry.nodes);scene.features.push(...entry.features);}
  appendCartographicDrafts(scene,cartographicDrawings,cartographicLayerDefinitions);
  for(const {branch} of scene.nodes.filter(node=>node.branch)){
    const id='troops-'+branch;
    if(scene.nodes.some(node=>node.parent===id)){
      scene.nodes.push({id,type:'group',name:'Tropas',parent:'branch-'+branch,visible:true,kmzParty:branch});
    }
  }
  for(const {area,style} of scenarioAreas.values()){
    for(const party of [...allowedSources,...draftInstitutions.map(item=>item.id)])appendScenarioArea(scene,area,style,party);
  }
  if(areaPreview)appendScenarioArea(scene,areaPreview.area,areaPreview.style,activeParty,true);
  const known = new Set(scene.nodes.map(n=>n.id));
  for (const [id,value] of Object.entries(local)) if(value.localGroup&&!known.has(id)) {scene.nodes.push({id,...value});known.add(id);}
  for (const node of scene.nodes) {
    const value=local[node.id]; if(!value||node.branch)continue;
    node.name=value.name||node.name;
    if (value.parent && known.has(value.parent)) node.parent=value.parent;
  }
  // Ignore stale local cycles rather than losing the downloaded KMZ.
  const lookup=new Map(scene.nodes.map(n=>[n.id,n]));
  for(const node of scene.nodes){let parent=lookup.get(node.parent),seen=new Set([node.id]);while(parent){if(seen.has(parent.id)){node.parent='branch-'+(node.kmzParty||'direx');break;}seen.add(parent.id);parent=lookup.get(parent.parent);}}
  scene.nodes.sort((a,b)=>(local[a.id]?.index??1e6)-(local[b.id]?.index??1e6));
  scene.nodes=[...scene.nodes.filter(n=>n.branch).sort((a,b)=>SOURCE_ORDER.indexOf(a.branch)-SOURCE_ORDER.indexOf(b.branch)),...scene.nodes.filter(n=>!n.branch)];
  const initial=startupVisibility(scene.nodes);
  for(const node of scene.nodes){
    node.visible=sessionVisibility.has(node.id)?sessionVisibility.get(node.id):initial.get(node.id);
    if(!sessionVisibility.has(node.id)){
      let parent=lookup.get(node.parent),seen=new Set();
      while(parent&&!seen.has(parent.id)){seen.add(parent.id);if(sessionVisibility.get(parent.id)===false){node.visible=false;break;}parent=lookup.get(parent.parent);}
    }
  }

  selected=new Set([...selected].filter(id=>known.has(id)));undoStack=[];
  renderTree();schedule();
}
function stableScene(input,party) {
  const lookup=new Map(input.nodes.map(n=>[n.id,n])), ids=new Map(), duplicates=new Map();
  function path(node){const parent=lookup.get(node.parent);return (parent?path(parent)+'/':'')+node.name;}
  const hash=text=>{let h=2166136261;for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0).toString(36);};
  for(const n of input.nodes){const key=path(n)+'|'+n.type,ordinal=duplicates.get(key)||0;duplicates.set(key,ordinal+1);ids.set(n.id,`${party}-${hash(key)}-${ordinal}`);}
  const roots=input.nodes.filter(n=>!n.parent);
  const envelope=party==='direx'&&roots.length===1&&roots[0].type==='group'?roots[0].id:null;
  const nodes=input.nodes.filter(n=>n.id!==envelope).map(n=>({...n,id:ids.get(n.id),parent:n.parent&&n.parent!==envelope?ids.get(n.parent):'branch-'+party,kmzParty:party,kmzPath:path(n),partyReference:party!=='direx'&&partyReference(path(n))}));
  const features=input.features.map((f,index)=>{const vmap=new Map(verticesOf(f).map((v,i)=>[v.id,`${party}-f${index}-v${i}`]));const vertex=v=>({id:vmap.get(v.id),coord:v.coord});return {...f,id:`${party}-f${index}`,layerId:ids.get(f.layerId),
    ...(f.rings?{rings:f.rings.map(r=>r.map(vertex))}:{vertices:f.vertices.map(vertex)}),
    badges:Object.fromEntries(Object.entries(f.badges||{}).map(([id,c])=>[vmap.get(id),c]))};});
  return {version:2,nodes,features};
}
async function loadSource(state,structured,target=sources) {
 if(!allowedSources.has(state.id)||!state.version||sources.get(state.id)?.version===state.version)return;
 const source=state.id,isStructured=state.transport==='structured-v2';
 const manifestRequest=fetch('/api/icon-manifest/'+source).then(r=>r.ok?r.json():null).catch(()=>null);
 const project=(base,current)=>appendOfficialDetails(applyOfficialState(base,current.states),current);
 async function requestJSON(url){const response=await fetch(url);if(response.status===401){endSession();throw Error('Sessão encerrada');}if(!response.ok)throw Error('Atualização indisponível');return response.json();}
 async function icons(incoming,warnings){
  if(!incoming.nodes.some(n=>n.style?.iconHref&&!n.style.image))return;
  try{const manifest=await manifestRequest;if(!manifest)throw Error('Símbolos indisponíveis');const lookup=new Map(manifest.icons.map(i=>[i.href,i.key])),assets=new Map();
   for(const node of incoming.nodes){const key=lookup.get(node.style?.iconHref);if(key){if(!assets.has(key))assets.set(key,{type:'png',data:`/api/icons/${source}/${key}`,ratio:1,monochrome:false});node.style.image=assets.get(key);node.style.symbol='image';}}
   for(let i=warnings.length-1;i>=0;i--)if(warnings[i].startsWith('Ícone externo ou ausente não carregado: ')&&[...lookup.keys()].some(href=>warnings[i].endsWith(href.slice(0,180))))warnings.splice(i,1);
  }catch{warnings.push('Não foi possível consultar os símbolos externos.');}
 }
 async function full(){
  if(baselineJobs.has(source))return baselineJobs.get(source);
  const job=(async()=>{
   const response=await fetch((isStructured?'/api/map-baseline/':'/api/kmz/')+source);
   if(response.status===401){endSession();throw Error('Sessão encerrada');}if(!response.ok)throw Error('Fonte indisponível');
   const version=response.headers.get('ETag')?.replaceAll('"','')||state.version;
   if(isStructured&&version!==state.baseline_version)throw Error('A base oficial mudou durante a leitura.');
   const indexRequest=isStructured?requestJSON('/api/map-baseline-index/'+source+'?version='+version).catch(()=>null):Promise.resolve(null);
   const file=new File([await response.blob()],source+'.kmz');
   const {scene:incoming,warnings}=await readMapFile(file,{background:true});
   const index=await indexRequest;
   // Store embedded assets before substituting authorized external icon URLs.
   if(isStructured)await mapCache.put(source,{version,scene:incoming,warnings,hashes:index?.hashes||null});
   await icons(incoming,warnings);const imported=stableScene(incoming,source);
   const entry={version,scene:imported,warnings,hashes:index?.hashes};if(isStructured)structuredBaselines.set(source,entry);return entry;
  })();baselineJobs.set(source,job);try{return await job;}finally{baselineJobs.delete(source);}
 }
 try{
  let known=structuredBaselines.get(source);
  if(isStructured&&!known){const record=await mapCache.get(source);if(record){try{
   const incoming=await checkedScene(record.scene),warnings=[...(record.warnings||[])];await icons(incoming,warnings);
   known={version:record.version,scene:stableScene(incoming,source),warnings,hashes:record.hashes};structuredBaselines.set(source,known);
  }catch{known=null;}}}
  const current=isStructured?structured.sources.find(s=>s.id===source):null;
  if(isStructured&&known?.version===state.baseline_version){target.set(source,{version:state.version,scene:project(known.scene,current),warnings:known.warnings});sourceErrors.delete(source);return;}
  if(isStructured&&known?.hashes){
   try{
    const index=await requestJSON('/api/map-baseline-index/'+source+'?version='+state.baseline_version);
    const changed=Object.keys(index.hashes).filter(id=>known.hashes[id]!==index.hashes[id]),templates=[];
    for(let i=0;i<changed.length;i+=96){const part=await requestJSON('/api/map-baseline-features/'+source+'?version='+index.version+'&ids='+changed.slice(i,i+96).join(','));if(part.version!==index.version)throw Error('Base mudou');templates.push(...part.templates);}
    const patched=patchBaseline(known.scene,known.hashes,index,templates,source);
    target.set(source,{version:state.version,scene:project(patched,current),warnings:known.warnings});sourceErrors.delete(source);
    // This result is coherent before the full archive is fetched in the background.
    setTimeout(()=>full().then(entry=>{const latest=remoteStatus.find(s=>s.id===source);if(!latest||latest.baseline_version!==entry.version||!allowedSources.has(source))return;
     sources.set(source,{version:latest.version,scene:project(entry.scene,latest),warnings:entry.warnings});assemble();syncLabel();
    }).catch(()=>{sourceErrors.set(source,'Atualização da base pendente');syncLabel();}),0);
    return;
   }catch{/* Keep the previous complete view until the full checked baseline is ready. */}
  }
  const entry=await full();if(isStructured&&entry.version!==state.baseline_version)throw Error('A base oficial mudou durante a leitura.');target.set(source,{version:state.version,scene:isStructured?project(entry.scene,current):entry.scene,warnings:entry.warnings});sourceErrors.delete(source);
 }catch(error){sourceErrors.set(source,error.message);}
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
    const label=sourceName(s.id)||s.name, loaded=sources.get(s.id), failed=s.status==='error'||sourceErrors.has(s.id);
    if(!loaded)return `${label}: ${sourceErrors.has(s.id)?'falha na leitura':'aguardando KMZ'}`;
    if(loaded.version!==s.version)return `${label}: atualização pendente · última versão válida mantida`;
    return `${label}: ${failed?'falha · última válida':'✓'} ${gdh(s.updated_at)}`;
  }).join(' | ')||'Nenhuma fonte configurada';
  $('sync-status').title=relevant.map(s=>`${s.name}: ${s.time_kind==='official'?'situação oficial efetivada':s.time_kind==='source'?'data informada pela fonte':'recebido pelo servidor'} ${gdh(s.updated_at)}; verificado ${gdh(s.checked_at)}${sources.get(s.id)?.warnings.length?' · '+sources.get(s.id).warnings.join('; '):''}`).join('\n');
}
function endSession(){
  mapCache.clear();
  clearTimeout(pollTimer);sources.clear();scene={version:2,nodes:[],features:[]};
  root.replaceChildren();renderTree();location.replace('/');
}
async function poll({initial=false}={}) {
  const started=performance.now();
  clearTimeout(pollTimer);
  try {
    const failed=()=>({ok:false,status:0}),sourceRequest=fetch('/api/sources').catch(failed),stateRequest=fetch('/api/map-state').catch(failed);
    const current=initial?{ok:true,json:async()=>session}:await fetch('/api/session');
    if(!current.ok){endSession();return;}
    const identity=await current.json();
    if(identity.csrf!==session.csrf||identity.user.party!==session.user.party||identity.user.login!==session.user.login){endSession();return;}
    $('configure-scenario').hidden = !identity.can_configure_scenario;
    const response=await sourceRequest;
    if(response.status===401){endSession();return;}
    if(!response.ok)throw Error('Servidor indisponível');
    remoteStatus=(await response.json()).sources.filter(s=>allowedSources.has(s.id));
    const renamed = session.scenario_name && remoteStatus.some(s => sourceNames[s.id] !== s.name);
    if (renamed) {
      for (const source of remoteStatus) sourceNames[source.id] = source.name;
      updatePartyTabs();
    }
    for(const key of sources.keys())if(!allowedSources.has(key))sources.delete(key);
    const before=[...sources.values()].map(s=>s.version).join();
    let structured=null;
    if(remoteStatus.some(s=>s.transport==='structured-v2')){
      const response=await stateRequest;if(!response.ok)throw Error('Estado oficial indisponível.');
      structured=await response.json();if(structured.schema!==2||structured.transport!=='structured-v2')throw Error('Formato oficial inválido.');
      remoteStatus=remoteStatus.map(s=>s.transport==='structured-v2'?{...s,...structured.sources.find(current=>current.id===s.id)}:s);
    }
    if(!structured)await stateRequest;
    const nextSources=structured?new Map(sources):sources;
    await Promise.all(remoteStatus.map(state=>loadSource(state,structured,nextSources)));
    if(structured&&remoteStatus.some(s=>s.transport==='structured-v2'&&nextSources.get(s.id)?.version!==s.version))throw Error('Conjunto oficial incompleto; última visualização preservada.');
    sources=nextSources;
    if(renamed || before!==[...sources.values()].map(s=>s.version).join()){
      assemble();if(!fitted&&scene.features.length){fitStartup();fitted=true;}
    }
    syncLabel();await situationUI?.refresh();
  } catch { $('sync-status').textContent='Sem conexão com o servidor · última visualização preservada';$('sync-status').classList.add('is-error'); }
  performance.clearMeasures('atlanticador-refresh');
  performance.measure('atlanticador-refresh',{start:started,end:performance.now()});
  pollTimer=setTimeout(poll,15000);
}
function fitNode(id) {
  const ids=new Set(nodeIdsBelow(scene,id));fitFeatures(scene.features.filter(f=>ids.has(f.layerId)));
}
function fitFeatures(features) {
  const points=features.flatMap(f=>verticesOf(f).map(v=>[v.coord[1],v.coord[0]]));
  const work=[document.querySelector('#confrontation-workspace .confrontation-panel'),document.querySelector('#effects-workspace .effects-panel')].find(n=>n&&n.getBoundingClientRect().width&&n.getBoundingClientRect().height),left=innerWidth>800?(work?Math.min(work.getBoundingClientRect().right+18,innerWidth-180):$('layers-panel').offsetWidth+32):24;
  if(points.length)map.fitBounds(L.latLngBounds(points),{paddingTopLeft:[left,65],paddingBottomRight:[30,120],maxZoom:12});
}
function fitStartup() {
  const view=displayScene(),lookup=new Map(view.nodes.map(n=>[n.id,n]));
  const operations=view.features.filter(f=>{const n=lookup.get(f.layerId);return ['azul','vermelho'].includes(n?.kmzParty)&&visibleNode(view,n);});
  if(operations.length)fitFeatures(operations);else fitAll();
  const features=operations.length?operations:view.features.filter(f=>visibleNode(view,lookup.get(f.layerId))),points=features.flatMap(f=>verticesOf(f).map(v=>[v.coord[1],v.coord[0]]));
  if(points.length){const bounds=L.latLngBounds(points);try{localStorage.setItem(startupViewKey,JSON.stringify([[bounds.getSouth(),bounds.getWest()],[bounds.getNorth(),bounds.getEast()]]));}catch{}}
}
function fitAll() {const view=displayScene();fitFeatures(view.features.filter(f=>visibleNode(view,view.nodes.find(n=>n.id===f.layerId))));}
function setPanel(open) {closeSpider();$('layers-panel').classList.toggle('is-open',open);$('toggle-layers').setAttribute('aria-expanded',String(open));$('layers-panel').classList.toggle('is-collapsed',!open);$('layers-panel').querySelector('.panel-body').inert=!open;}
$('toggle-layers').onclick=()=>setPanel(!$('layers-panel').classList.contains('is-open'));
$('close-layers').onclick=()=>setPanel(false);
dockBox($('layers-panel'),{kind:'layers',title:'Camadas',icon:$('toggle-layers'),close:$('close-layers'),onCollapse:value=>setPanel(!value),onClose:()=>setPanel(false)});
document.addEventListener('atl-layers',event=>setPanel(event.detail));
document.addEventListener('atl-confrontations-open',()=>{closeSpider();closeMenu();closeExportTools();});
$('search').oninput=()=>{closeSpider();renderTree();schedule();};
function selectPartyTab(tab){
  if(!allowedSources.has(tab.dataset.party)&&!draftInstitutions.some(item=>item.id===tab.dataset.party))return;
  closeSpider();activeParty=tab.dataset.party;selected.clear();
  if(effectsAdmin)document.dispatchEvent(new CustomEvent('atl-effects-party-view',{detail:activeParty==='direx'?null:activeParty}));
  document.querySelectorAll('[data-party]').forEach(t=>t.setAttribute('aria-selected',String(t===tab)));
  if(areaPreview)assemble();else{renderTree();schedule();}
  syncLabel();
}
document.getElementById('party-tabs').addEventListener('click',event=>{
 const tab=event.target.closest('[data-party]');if(tab)selectPartyTab(tab);
});
function selectionIds() {return [...selected].filter(id=>!scene.nodes.find(n=>n.id===id)?.branch);}
function stepSelection(direction) {
  mutate(s=>{
    const ids=selectionIds();
    if(!ids.length)throw Error('Selecione uma camada para mudar sua posição.');
    const before=[...s.nodes];
    for(const id of direction>0?[...ids].reverse():ids)stepNode(s,id,direction);
    if(before.every((node,index)=>node===s.nodes[index]))throw Error('A seleção já está no limite do grupo.');
  });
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
$('ungroup').onclick=()=>mutate(s=>{const ids=selectionIds();if(!ids.length)throw Error('Selecione um grupo na árvore Camadas para desagrupar.');ungroupLayers(s,ids);});
$('layer-up').onclick=()=>stepSelection(-1);$('layer-down').onclick=()=>stepSelection(1);
function closeMenu(){const menu=$('context-menu');if(menu.hidden)return;menu.classList.remove('is-open');menu.classList.add('is-closing');clearTimeout(menuTimer);menuTimer=setTimeout(()=>{menu.hidden=true;menu.classList.remove('is-closing');},190);}
function showMenu(id,x,y) {
  clearTimeout(menuTimer);
  const menu=$('context-menu');menu.replaceChildren();menu.hidden=false;menu.classList.remove('is-closing');menu.classList.add('is-open');
  const node=scene.nodes.find(n=>n.id===id),fixed=!node||!!node.branch;
  const actions=[['Subir seleção',()=>stepSelection(-1),fixed],['Descer seleção',()=>stepSelection(1),fixed],
    ['Renomear (F2)',()=>tree.rename(id),fixed],
    ['Agrupar',()=>{sceneBeforeIds=new Set(scene.nodes.map(n=>n.id));groupSelection();},fixed],
    ['Desagrupar',()=>mutate(s=>ungroupLayers(s,selectionIds())),fixed||node?.type!=='group'],
    ...(node?.cartographicLayerId?[['Excluir camada',()=>cartographicEditor?.deleteLayer(node.cartographicLayerId),false]]:[]),
    ['Ocultar camada/grupo',()=>mutate(s=>{for(const id of selectionIds())setLayerVisibility(s,id,false);}),fixed],
    ['Desfazer organização',()=>{const previous=undoStack.pop();if(previous){scene=previous;remember();renderTree();schedule();}},!undoStack.length]];
  for(const [name,action,disabled] of actions){const button=document.createElement('button');button.textContent=name;button.type='button';button.setAttribute('role','menuitem');blockUntil(button,disabled?(name==='Desfazer organização'?'Nenhuma alteração de organização para desfazer.':name==='Desagrupar'&&!fixed?'Selecione um grupo para desagrupar.':'Selecione uma camada dentro de uma instituição.'):'');button.onclick=()=>{closeMenu();action();};menu.append(button);}
  const bounds=document.querySelector('main').getBoundingClientRect();
  const rect=menu.getBoundingClientRect();menu.style.left=Math.max(6,Math.min(x-bounds.left,bounds.width-rect.width-6))+'px';
  menu.style.top=Math.max(6,Math.min(y-bounds.top,bounds.height-rect.height-65))+'px';
  menu.querySelector('button:not([aria-disabled=true])')?.focus({preventScroll:true});
}
$('layer-settings').onclick=()=>{const rect=$('layer-settings').getBoundingClientRect();showMenu([...selected][0],rect.left,rect.bottom+6);};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#context-menu')&&!e.target.closest('#layer-settings'))closeMenu();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeSpider();closeMenu();}});
let resizeStart;
function minimumLayerWidth(){
 const number=value=>parseFloat(value)||0,edges=node=>{const css=getComputedStyle(node);return number(css.paddingLeft)+number(css.paddingRight)+number(css.borderLeftWidth)+number(css.borderRightWidth);},canvas=document.createElement('canvas').getContext('2d');
 const textWidth=node=>{canvas.font=getComputedStyle(node).font;return canvas.measureText(node.textContent.trim()).width;};
 const panel=$('layers-panel'),body=panel.querySelector('.panel-body'),appearance=panel.querySelector('.layer-appearance-controls');
 const shell=Math.max(...[...appearance.children].map(node=>{const heading=node.querySelector('.feature-size-heading'),label=heading.querySelector('label'),button=heading.querySelector('button');return edges(node)+textWidth(label)+Math.max(39,button.getBoundingClientRect().width)+number(getComputedStyle(heading).gap);}));
 const toolbar=panel.querySelector('.tree-toolbar'),buttons=[...toolbar.children],toolbarWidth=buttons.reduce((sum,button)=>sum+(button.classList.contains('action')?textWidth(button)+edges(button):number(getComputedStyle(button).width)),0)+number(getComputedStyle(toolbar).gap)*(buttons.length-1);
 const tabs=panel.querySelector('.party-tabs'),tabButtons=[...tabs.children],tabsWidth=tabButtons.reduce((sum,button)=>sum+textWidth(button)+edges(button),0)+edges(tabs)+number(getComputedStyle(tabs).gap)*(tabButtons.length-1);
 return Math.ceil(Math.max(shell*2+number(getComputedStyle(appearance).gap),toolbarWidth,tabsWidth)+edges(body)+edges(panel)+2);
}
function applyWidth(width,save=true) {
  width=Math.max(Math.min(minimumLayerWidth(),innerWidth-20),Math.min(560,innerWidth-20,width));
  document.documentElement.style.setProperty('--layer-width',width+'px');
  if(save)writePreference('compact-width',width);
}
applyWidth(readPreference('compact-width',minimumLayerWidth()),false);
$('layer-resize').onpointerdown=e=>{
  resizeStart={x:e.clientX,width:$('layers-panel').getBoundingClientRect().width};
  $('layers-panel').classList.add('is-resizing');$('layer-resize').setPointerCapture(e.pointerId);e.preventDefault();
};
$('layer-resize').onpointermove=e=>{if(resizeStart)applyWidth(resizeStart.width+e.clientX-resizeStart.x,false);};
$('layer-resize').onpointerup=$('layer-resize').onpointercancel=()=>{
  if(resizeStart)writePreference('compact-width',$('layers-panel').getBoundingClientRect().width);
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
  featureOpacity=1-value/100;$('feature-opacity').value=value;$('feature-opacity-value').value=value+'%';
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
$('basemap').onchange=changeBase;if(!baseLayer)changeBase();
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
  if(effectMapMode)return;
  const keyboard=event.type==='keydown';
  if(keyboard&&!['Enter',' '].includes(event.key))return;
  const symbols=[...root.querySelectorAll('.point-symbol[data-calunga="true"]')].filter(n=>Number(n.dataset.pointOpacity)>0);
  const symbolKeys=new Set(symbols.map(n=>n.dataset.pointKey));
  const direct=event.target.closest('[data-point-key]');
  let key=direct&&root.contains(direct)?direct.dataset.pointKey:null;
  if(key&&!symbolKeys.has(key))return;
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
  schedule();notify(`${group.length} calungas dispersas. Clique no mapa para recolher.`,{spider:true});
}
function renderZoomBoundary() {
  if(frame){cancelAnimationFrame(frame);frame=null;}
  render();
}
panTransition=installPanTransition(map,[root,overlay],{redraw:renderZoomBoundary,beforePan:()=>{if(frame){cancelAnimationFrame(frame);frame=null;}},margin:192,enabled:()=>!effectMapMode&&!zoomTransition?.active});
zoomTransition=installZoomTransition(map,[root,overlay,grid],{beforeZoom:renderZoomBoundary,afterZoom:renderZoomBoundary});
map.getContainer().addEventListener('click',disperse,true);
root.addEventListener('keydown',disperse);
map.on('click movestart zoomstart rotate resize',closeSpider);
map.on('move zoom rotate resize',schedule);
map.on('move',()=>{if(!panTransition?.active)return;(gridMode==='geographic'?drawGeographicGrid:drawUtmGrid)(map,grid,{visibility:gridVisibility});gridLabels.replaceChildren(...grid.querySelectorAll('text'));grid.dataset.renderKey='';});
addEventListener('resize',()=>map.invalidateSize());
document.addEventListener('atl-effect-edit',event=>{
 const editKey=JSON.stringify({...event.detail,focus:false});if(editKey===liveEditKey&&!event.detail.focus)return;liveEditKey=editKey;
 liveEdit=event.detail;
 if(event.detail.focus){
  const ids=new Set(liveEdit.ids||[]),prefix=liveEdit.additionEffect?'draft-effect-'+liveEdit.additionEffect+'-add-':null,lookup=new Map(scene.nodes.map(n=>[n.id,n])),layers=new Set();
  for(const node of scene.nodes)if(ids.has(node.officialId)||prefix&&node.id.startsWith(prefix)){layers.add(node.id);let parent=node,seen=new Set();while(parent&&!seen.has(parent.id)){seen.add(parent.id);parent.visible=true;parent=lookup.get(parent.parent);}}
  if(layers.size){activeParty=['azul','vermelho'].includes(session.user.party)?session.user.party:'direx';for(const tab of document.querySelectorAll('[data-party]'))tab.setAttribute('aria-selected',String(tab.dataset.party===activeParty));renderTree();fitFeatures(displayScene().features.filter(f=>layers.has(f.layerId)));}
 }
 schedule();
});

function focusOfficialElement(element){if(!element)return;
  if(activeParty!=='direx'&&activeParty!==element.source){activeParty=['azul','vermelho'].includes(session.user.party)?session.user.party:'direx';document.querySelectorAll('[data-party]').forEach(t=>t.setAttribute('aria-selected',String(t.dataset.party===activeParty)));}
  const nodes=scene.nodes.filter(n=>n.officialId===element.id);for(const node of nodes){let n=node;const seen=new Set();while(n&&!seen.has(n.id)){seen.add(n.id);n.visible=true;n=scene.nodes.find(p=>p.id===n.parent);}}
  $('search').value='';renderTree();map.setView([element.anchor[1],element.anchor[0]],Math.max(8,map.getZoom()));schedule();
}
situationUI=installSituationUI({session,map,getCommandLayers:()=>cartographicLayers(effectiveCartographicDrawings()),onPreview:identity=>{activeParty=['azul','vermelho'].includes(session.user.party)?session.user.party:'direx';document.querySelectorAll('[data-party]').forEach(t=>t.setAttribute('aria-selected',String(t.dataset.party===activeParty)));const id='draft-effect-'+identity;for(const key of nodeIdsBelow(scene,id)){const node=scene.nodes.find(n=>n.id===key);if(node)node.visible=true;}let node=scene.nodes.find(n=>n.id===id);while(node){node.visible=true;node=scene.nodes.find(n=>n.id===node.parent);}renderTree();schedule();fitNode(id);},onMapMode:value=>{if(value)stopMeasurement();effectMapMode=value;closeSpider();},onWorkspace:(effects,catalog)=>{const next=effectPreviewSignature(effects);if(next!==effectWorkspaceKey){effectWorkspaceKey=next;effectWorkspace=structuredClone(effects.filter(e=>e.operations?.length||e.additions?.length));assemble();}},refreshSources:poll,focusElement:focusOfficialElement,onActor:(actor,functions)=>{effectsAdmin=actor.admin_demo===true;$('user-role').textContent=actor.party==='tutor'?'Tutor · acesso geral':['azul','vermelho'].includes(actor.party)?`Partido ${actor.party} · ${{adjunto:"Adjunto",chefe:"Chefe",comandante:"Comandante",leitor:"Consulta"}[actor.role]||"Consulta"} · ${actor.command||''}${actor.function==='leitor'?' · consulta':''}`:`${functions[actor.function]||'DIREx'}${actor.cell?' · '+actor.cell:''}`;}});
const confrontationUI=installConfrontations({session,map,onMapMode:value=>{if(value)stopMeasurement();effectMapMode=value;closeSpider();},refreshSources:poll,focusElement:focusOfficialElement});
map.getContainer().addEventListener('click',event=>{const badge=event.target.closest('[data-official-history]');if(badge){event.preventDefault();event.stopImmediatePropagation();situationUI.openHistory(badge.dataset.officialHistory);}},true);
map.getContainer().addEventListener('dblclick',event=>{
 if(effectMapMode)return;
 const hit=event.target.closest('[data-fid]'),feature=hit&&scene.features.find(f=>f.id===hit.dataset.fid);
 const layer=feature&&scene.nodes.find(n=>n.id===feature.layerId);
 if(layer?.cartographicId)return;
 let calunga=layer?.type==='point'&&renderer.isCalungaStyle(layer.style);
 if(!calunga){
  calunga=[...root.querySelectorAll('.point-symbol[data-calunga="true"],.scene-label[data-calunga="true"]')].some(node=>{
   const b=node.getBoundingClientRect();return event.clientX>=b.left&&event.clientX<=b.right&&event.clientY>=b.top&&event.clientY<=b.bottom;
  });
 }
 if(!calunga)return; // Leaflet handles ordinary background/feature double-click zoom.
 event.preventDefault();event.stopImmediatePropagation();
 const identity=layer?.officialId||event.target.closest('[data-official-id]')?.dataset.officialId;
 if(identity)situationUI.openHistory(identity);
},true);
root.addEventListener('keydown',event=>{const badge=event.target.closest('[data-official-history]');if(badge&&event.key==='Enter'){event.preventDefault();event.stopImmediatePropagation();situationUI.openHistory(badge.dataset.officialHistory);}},true);
installScenarioSetup({session, trigger:$('configure-scenario'), dialog:$('scenario-setup-dialog'), refresh:poll});
const operatorImport=installScenarioUsers(session);
const draftInstitutions=session.user.party==='direx'
 ? readPreference('draft-institutions',[]) : [];
for(const {id,name} of draftInstitutions)sourceNames[id]=name;
function addDraftTab(id,name){
 const tab=document.createElement('button');
 tab.type='button';tab.dataset.party=id;tab.setAttribute('role','tab');tab.setAttribute('aria-selected','false');
 tab.textContent=name;document.getElementById('party-tabs').append(tab);
}
for(const {id,name} of draftInstitutions)addDraftTab(id,name);
const areaDrawing=effectMapTools(map,{onMode:value=>{if(value)stopMeasurement();effectMapMode=value;closeSpider();}});
let stopVertexEdit=()=>{};
function stopAreaTools(){areaDrawing.stop();stopVertexEdit();stopVertexEdit=()=>{};}
function saveScenarioAreas(){
 scenarioAreaStore?.save([...scenarioAreas]).catch(()=>notify('As áreas desta sessão não puderam ser guardadas no navegador.'));
}
function addScenarioArea(area,style,replace=[]){
 areaPreview=null;
 for(const id of replace)scenarioAreas.delete(id);
 scenarioAreas.set(area.id,{area,style});saveScenarioAreas();assemble();
 document.getElementById('import-area-title')?.parentElement.dispatchEvent(new CustomEvent('atl-scenario-areas-changed',{detail:area.id}));
}
if(scenarioAreaStore){
 try{for(const [id,entry] of (await scenarioAreaStore.read())||[])scenarioAreas.set(id,entry);}
 catch{notify('Não foi possível recuperar as áreas guardadas no navegador.');}
}
const measurement=installMapMeasure({
 map,trigger:$('measure-map'),canCreateArea:!!scenarioAreaStore,
 canStart:()=>!effectMapMode&&!cropPicker&&!map.getContainer().classList.contains('scenario-vertex-editing'),
 onMode:value=>{effectMapMode=value;closeSpider();},
 createArea:(coords,circle)=>{
  const area={id:crypto.randomUUID(),name:'Área circular '+(scenarioAreas.size+1),circle,features:[{rings:[coords.map(coord=>({coord}))]}]};
  addScenarioArea(area,{color:'#d1a94f',fillOpacity:.25});
  notify('Área circular criada em Camadas.');
 },
});
const copyCoordinateButton=document.createElement('button');copyCoordinateButton.id='copy-coordinates';copyCoordinateButton.className='control';copyCoordinateButton.textContent='Copiar coordenadas';copyCoordinateButton.setAttribute('aria-pressed','false');$('coordinates').after(copyCoordinateButton);
const coordinateCopy=installCopyCoordinates({map,trigger:copyCoordinateButton,
 canStart:()=>{if(effectMapMode||cropPicker||map.getContainer().classList.contains('scenario-vertex-editing')){notify('Conclua a ferramenta ativa antes de copiar coordenadas.');return false;}return true;},
 beforeStart:()=>{measurement.stop();stopAreaTools();cartographicEditor?.stop();closeSpider();},onMode:value=>{effectMapMode=value;},
});
stopMeasurement=()=>{measurement.stop();coordinateCopy.stop();};
installMapImport({trigger:$('import-scenario'),sources:[...allowedSources],sourceName,
 militaryEnabled:true,canSaveInitial:!!session.scenario_name,csrf:session.csrf,operatorImport,
 onMixedPreview:features=>{
  document.querySelector('#party-tabs [data-party="direx"]')?.click();
  fitFeatures(features);
 },
 institutions:()=>draftInstitutions,
 addInstitution:value=>{
  const name=value.trim();
  if(!name)throw Error('Informe o nome da instituição.');
  if([...allowedSources,...draftInstitutions.map(item=>item.id)].some(id=>
   sourceName(id)?.toLocaleLowerCase('pt-BR')===name.toLocaleLowerCase('pt-BR')))throw Error('Essa instituição já existe.');
  const id='local-'+[...crypto.getRandomValues(new Uint32Array(4))].map(value=>value.toString(16).padStart(8,'0')).join('');
  draftInstitutions.push({id,name});sourceNames[id]=name;
  addDraftTab(id,name);
  writePreference('draft-institutions',draftInstitutions);assemble();
  return id;
 },
 removeInstitution:id=>{
  const index=draftInstitutions.findIndex(item=>item.id===id);
  if(index<0)return;
  if(localImports.some(entry=>entry.party===id)&&!confirm('Remover a instituição e os lotes locais que pertencem a ela?'))return false;
  draftInstitutions.splice(index,1);
  for(let i=localImports.length-1;i>=0;i--)if(localImports[i].party===id)localImports.splice(i,1);
  saveOnlineImports();
  document.querySelector(`#party-tabs [data-party="${id}"]`)?.remove();
  delete sourceNames[id];
  if(activeParty===id){
   activeParty='direx';
   document.querySelector('#party-tabs [data-party="direx"]').setAttribute('aria-selected','true');
  }
  writePreference('draft-institutions',draftInstitutions);assemble();
  return true;
 },
 areaTools:{
 current:()=>scenarioAreas,
 stop:stopAreaTools,
 draw:(style,onDone)=>{stopAreaTools();areaDrawing.begin('area',{drawStyle:style,onDone});},
 edit:(area,style,onDone)=>{
  stopMeasurement();stopAreaTools();
  stopVertexEdit=circleDefinition(area)?editScenarioCircle(map,area,style,onDone):editScenarioVertices(map,area,style,onDone);
 },
 preview:(area,style,focus)=>{
  if(!area&&!areaPreview)return;
  areaPreview=area?{area,style}:null;assemble();
  if(focus)fitFeatures(scene.features.filter(feature=>feature.layerId==='scenario-area-preview'));
 },
 add:addScenarioArea,
 remove:ids=>{stopAreaTools();for(const id of ids)scenarioAreas.delete(id);saveScenarioAreas();assemble();},
 },
 onPanelChange:open=>{
  document.querySelector('main').classList.toggle('import-box-open',open);
  $('import-scenario').setAttribute('aria-expanded',String(open));
 },
 onTroopsSaved:async(name,party)=>{
  const index=localImports.findIndex(entry=>entry.draftKey===party+'/'+name.toLowerCase());
  if(index>=0){localImports.splice(index,1);saveOnlineImports();assemble();}
  document.querySelector(`#party-tabs [data-party="${party}"]`)?.click();
  await poll();
 },
 onImport:(incoming,name,party,preset)=>{
 if(preset&&localImports.some(entry=>entry.preset===preset))throw Error('Esta base já está na montagem.');
 const military = incoming.features.every(feature =>
  typeof feature.militaryId === 'string' && /^[a-z0-9][a-z0-9_.-]{0,49}$/.test(feature.militaryId));
 const draftKey = military ? party + '/' + militaryBatchName(name).toLowerCase() : null;
 const previous = draftKey ? localImports.findIndex(entry => entry.draftKey === draftKey) : -1;
 if (military) {
  const existing = new Set(localImports.flatMap((entry, index) =>
   entry.party === party && index !== previous && entry.draftKey ? entry.features.map(feature => feature.militaryId) : []));
  for (const feature of incoming.features) {
   if (existing.has(feature.militaryId)) throw Error(`ID militar já presente neste partido: ${feature.militaryId}.`);
   existing.add(feature.militaryId);
  }
 }
 const prefix = previous >= 0 ? localImports[previous].prefix : 'local-import-' + (++localImportSequence);
 const ids=new Map(incoming.nodes.map(n=>[n.id,prefix+'-'+n.id])),nodes=incoming.nodes.map(n=>{const node={...n,id:ids.get(n.id),parent:n.parent?ids.get(n.parent):military?'troops-'+party:prefix,visible:n.visible!==false};for(const key of ['officialId','kmzParty','kmzPath','confirmedEnemy','partyReference','effectPreview','branch','effectLayer'])delete node[key];if(military)node.kmzParty=party;return node;});
 if(!military)nodes.unshift({id:prefix,type:'group',name:name+' · local',parent:'branch-'+party,visible:true});
 const entry = {party, draftKey, preset, prefix, nodes, features:incoming.features.map(f=>({...f,id:prefix+'-'+f.id,layerId:ids.get(f.layerId)}))};
 if (previous >= 0) localImports[previous] = entry;
 else localImports.push(entry);
 saveOnlineImports();
 assemble();
 if (military||preset||!SOURCE_ORDER.includes(party)) {
  document.querySelector(`#party-tabs [data-party="${party}"]`)?.click();
 }
 fitFeatures(entry.features);
 notify(previous >= 0 ? 'Rascunho militar substituído.' : 'Importação local adicionada.');
}});
cartographicEditor=await installCartographicEditor({map,session,trigger:$('edit-cartography'),
 onPreview:items=>{
  const updates=new Map(items.map(item=>[item.id,item]));
  cartographicDrawings=cartographicDrawings.map(item=>updates.get(item.id)||item);
  const draft={nodes:[],features:[]};appendCartographicDrafts(draft,items);
  const features=new Map(draft.features.map(feature=>[feature.id,feature]));
  scene={...scene,features:scene.features.map(feature=>features.get(feature.id)||feature)};
  // Keep unchanged feature identities so the renderer can reuse their cached layers.
  displayCache=null;schedule();
 },
 onChange:(items,layers)=>{const next=new Set(layers.map(l=>l.id));for(const layer of cartographicLayerDefinitions)if(!next.has(layer.id)){const id=layer.sceneNodeId||'cartography-layer-'+layer.id+'-'+layer.source;for(const key of nodeIdsBelow(scene,id))delete local[key];delete local[id];}writePreference('layers',local);cartographicDrawings=items;cartographicLayerDefinitions=layers;assemble();document.dispatchEvent(new CustomEvent('atl-private-layers-changed'));},onSelection:ids=>{cartographicSelected=new Set(ids);schedule();},onActiveLayer:layer=>{const id=layer.sceneNodeId||'cartography-layer-'+layer.id+'-'+layer.source;document.querySelector('#party-tabs [data-party="'+layer.source+'"]')?.click();selected=new Set([id]);let node=scene.nodes.find(n=>n.id===id);while(node){expanded.set(node.id,true);node.visible=true;node=scene.nodes.find(n=>n.id===node.parent);}setPanel(true);renderTree();schedule();},
 onMode:value=>{effectMapMode=value;closeSpider();},
 stopOther:()=>{stopMeasurement();stopAreaTools();},
 sendToEffect:items=>situationUI.addCartography(items),openCalungas:()=>situationUI.openCalungas(),getScene:()=>scene,
});
if(session.scenario_name)assemble();else{renderTree();schedule();}
installOnlineSave({session,flush:async()=>{await situationUI.flush();await confrontationUI.flush();},snapshot:()=>({imports:structuredClone(localImports),areas:structuredClone([...scenarioAreas]),cartography:{items:cartographicEditor.getDrawings(),layers:structuredClone(cartographicLayerDefinitions)}})});
poll({initial:true});
// Support diagnostics never include credentials, cookies or hashes.
window.atlanticador={getState:()=>structuredClone(scene),getFeatureScale:()=>featureScale,getFeatureOpacity:()=>featureOpacity,getSpiderCount:()=>spiderPositions.size,getZoom:()=>map.getZoom(),getBearing:()=>map.getBearing(),getGrid:()=>gridMode,getGridVisibility:()=>gridVisibility,
  getSources:()=>remoteStatus.map(s=>({...s})),getUser:()=>({...session.user}),refreshSources:poll,setView:(center,zoom)=>map.setView(center,zoom)};
