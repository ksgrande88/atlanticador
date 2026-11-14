import './button-feedback.mjs';
import {showError} from './feedback.mjs';
import './colour-picker.mjs';
import { DEMO_FEATURES } from './demo.mjs';
import { availableFeatures } from './model.mjs';
import { clone, uid, vertex, verticesOf, initialScene, History, newLayer, addFeature, children, nodeIdsBelow, orderedLayers, visibleNode, writable, safeName, deleteVertex, deletePoint, translateFeature, moveNode, stepNode, groupNodes, toGeoJSON, styleDefaults } from './scene.mjs';
import { validCoords, addTwist, snapPoint, nearestOnSegment, insideBox, unionAreas, distance2 } from './geometry.mjs';
import { Renderer, svg, pixelSize } from './renderer.mjs';
import { readSymbol } from './assets.mjs';
import {LayerTree,moveLayers,setLayerVisibility,ungroupLayers,topSelection} from './layer-tree.mjs';
import { Modes } from './modes.mjs';
import { ensureRoots, branchOf, migrateFixtureIds } from './workflow.mjs';
import { geographyDraft, installGeographyPanel } from './geography-workspace.mjs';
import { installZoomTransition } from './zoom-transition.mjs';

const $=id=>document.getElementById(id), KEY='atlanticador.editor.v2.';
const mounting = new URLSearchParams(location.search).has('montar-cenario');
let mountingStore, mountingScene;
if (mounting) {
 const response = await fetch('/api/session');
 if (!response.ok) {
  location.replace('/');
  throw Error('Sessão encerrada.');
 }
 const {user} = await response.json();
 mountingStore = geographyDraft(user.login);
 try { mountingScene = await mountingStore.read(); } catch { /* A blank draft still opens. */ }
 document.title = 'ATLANTICADOR · Montagem do cenário';
 document.querySelector('.view-control').hidden = true;
 document.querySelector('.demo-badge span').textContent = 'Montagem de camadas · rascunho local';
}
let observer='direx',history,selection=new Map(),selectedNodes=new Set(),activeLayer=null,editId=null,activeVertex=null;
let tool='hand',vertexMode='move',draw=null,recipe=null,asset=null,pickerContext=null,contextReturn='hand',multiTouch=false;
let propertyPreview=null,propertyTarget=null,gesture=null,longTimer=null,noticeTimer=null,lastTap=null,draggedNode=null;
let modes=null,normalWorkspace=null,divineWorkspace=null,targetBranch='direx';
let layerTree=null;
const expanded=new Map(); let baseLayer,baseGeneration=0,frame=null,zoomTransition=null;
const masthead=document.querySelector('.masthead');masthead.insertBefore($('mode-bar'),document.querySelector('.institution'));masthead.insertBefore(document.querySelector('.view-control'),document.querySelector('.institution'));
const map=L.map('map',{rotate:true,bearing:0,rotateControl:false,touchRotate:false,shiftKeyRotate:false,compassBearing:false,zoomControl:false,boxZoom:false,doubleClickZoom:false,minZoom:3,maxZoom:19,zoomSnap:.25}).setView([-22.65,-43.05],10);
L.control.scale({imperial:false,position:'bottomright'}).addTo(map);
const root=svg('svg',{id:'vector-scene',class:'vector-scene','aria-label':'Feições do rascunho'}),handles=svg('svg',{id:'edit-overlay',class:'vector-scene edit-overlay','aria-label':'Controles de edição'});
map.getContainer().append(root,handles);
const renderer=new Renderer(map,root,handles);
const scene=()=>propertyPreview||history.scene;
const published=()=>ensureRoots(mounting?{version:2,nodes:[],features:[]}:initialScene(availableFeatures(DEMO_FEATURES,observer),observer),observer);
let baseline=null;
const feature=id=>scene().features.find(f=>f.id===id);
const layer=id=>scene().nodes.find(n=>n.id===id);
const project=renderer.project,unproject=renderer.unproject;
function element(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function button(text,action,attrs={}){const b=element('button',text);b.type='button';Object.assign(b,attrs);b.addEventListener('click',event=>attempt(()=>action(event)));return b;}
function notice(message){$('notice').textContent=message;$('notice').hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').hidden=true,6500);}
function attempt(action){try{return action();}catch(error){showError(error);return null;}}
function loadScene(){
 const original=()=>initialScene(availableFeatures(DEMO_FEATURES,observer),observer);
 try{const saved=mounting?mountingScene:JSON.parse(localStorage.getItem(KEY+observer));history=new History(saved?.version===2&&Array.isArray(saved.nodes)&&Array.isArray(saved.features)?saved:mounting?published():original());}
 catch{history=new History(original());notice('Não foi possível restaurar o rascunho local. O exemplo foi carregado.');}
 ensureRoots(history.scene,observer);baseline=clone(published());migrateFixtureIds(history.scene,baseline);for(const f of history.scene.features){const b=baseline.features.find(b=>b.id===f.id);if(!b)continue;const vs=verticesOf(f),bs=verticesOf(b);if(vs.length===bs.length){const vm=new Map(vs.map((v,i)=>[v.id,bs[i].id]));for(const v of vs)v.id=vm.get(v.id);f.badges=Object.fromEntries(Object.entries(f.badges||{}).map(([id,c])=>[vm.get(id)||id,c]));if(f.twist)f.twist=f.twist.map(id=>vm.get(id)||id);}}
 selection.clear();selectedNodes.clear();activeLayer=null;editId=null;activeVertex=null;propertyPreview=null;$('properties').hidden=true;
}
function save(){
 if(modes?.divineActive){modes.saveDivine();return;}
 const saved=()=>$('save-status').textContent='Rascunho salvo neste navegador';
 const failed=()=>{$('save-status').textContent='Sem armazenamento local · exporte o rascunho';notice('Não foi possível salvar no navegador. Exporte o rascunho para preservar o trabalho.');};
 if(mounting){mountingStore.save(history.scene).then(saved,failed);return;}
 try{localStorage.setItem(KEY+observer,JSON.stringify(history.scene));saved();}catch{failed();}
}
function commit(action){if(modes&&!modes.editable())throw Error('Volte ao modo Editar para alterar o rascunho.');history.change(s=>{action(s);ensureRoots(s,observer);for(const n of s.nodes.filter(n=>n.type!=='group'&&!n.source)){const b=branchOf(s,n.id)||targetBranch;n.source={party:b,kind:b==='direx'?'intervention':'position',nature:n.style.nature,echelon:n.style.echelon};}});save();refresh();}
function canEdit(id){if(modes&&!modes.editable())throw Error('Modo de visualização: edição suspensa.');return writable(scene(),id,observer);}
function destinationRoot(){const b=modes?.divineActive?targetBranch:observer;return history.scene.nodes.find(n=>n.branch===b)?.id||null;}
function revealInspectors(){for(const id of ['properties','symbol-picker','mode-panel'])$(id).classList.remove('inspector-covered');}
function cancelProperties(){revealInspectors();propertyPreview=null;propertyTarget=null;$('properties').hidden=true;render();}
function mutating(action){if(propertyPreview){notice('Aplique ou cancele as propriedades antes de editar a geometria.');return;}attempt(()=>commit(action));}
function render(){
 if(zoomTransition?.active)return;
 let preview=[];
 if(draw&&(!modes||modes.editable())){preview=draw.coords.map(project);if(draw.cursor)preview.push(project(draw.cursor));if(draw.type==='point'&&draw.anchor)preview=[project(draw.anchor),project(draw.cursor||draw.anchor)];}
 renderer.render(modes?.displayScene()||scene(),{observer,selection,editId,vertexMode,filter:$('search').value,activeVertex,preview,cullOffscreen:mounting&&modes?.mode!=='export',...modes?.renderOptions()});
 root.querySelectorAll('text').forEach(n=>{if(modes?.mode==='export')n.style.fontSize=`${(parseFloat(n.style.fontSize)||Number(n.getAttribute('font-size'))||11)*modes.settings.fonts}px`;});
 modes?.decorate();
 $('zoom-slider').value=map.getZoom();
 $('visible-count').textContent=`${renderer.bounds.size} feições · rascunho`;
 $('undo').disabled=!history.past.length||!!propertyPreview;$('redo').disabled=!history.future.length||!!propertyPreview;
 const bearing=Math.round(map.getBearing());$('bearing').value=bearing;$('bearing-label').value=`${bearing}°`;$('compass-arrow').style.transform=`rotate(${bearing}deg)`;
}
function refresh(){for(const id of selection.keys())if(!history.scene.features.some(f=>f.id===id))selection.delete(id);if(!feature(editId))editId=null;render();renderTree();updateTools();}
function schedule(){if(frame||zoomTransition?.active)return;frame=requestAnimationFrame(()=>{frame=null;render()});}
function changeBase(){
 const generation=++baseGeneration;if(baseLayer)map.removeLayer(baseLayer);if($('basemap').value==='none')return;
 const topo=$('basemap').value==='topo';
 baseLayer=L.tileLayer(topo?'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png':'https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxNativeZoom:topo?17:19,maxZoom:19,referrerPolicy:'strict-origin-when-cross-origin',attribution:topo?'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · SRTM | <a href="https://opentopomap.org/">OpenTopoMap</a> (CC-BY-SA)':'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
 let errors=0;baseLayer.on('tileerror',()=>{if(generation===baseGeneration&&++errors===4)notice('Mapa-base indisponível. Tente Ruas ou Sem base; o editor continua acessível.');});
}
function fit(){const points=[];for(const f of scene().features){const n=layer(f.layerId);if(visibleNode(scene(),n))for(const v of verticesOf(f))points.push([v.coord[1],v.coord[0]]);}
 if(points.length){map.setBearing(0);map.fitBounds(L.latLngBounds(points),{paddingTopLeft:[100,100],paddingBottomRight:[100,160],maxZoom:12});}}
function closeContext(){$('context-menu').hidden=true;}
function panelPosition(panel,p){if(panel.classList.contains('floating-panel')){panel.style.left='';panel.style.top='';return;}const m=document.querySelector('main').getBoundingClientRect(),r=map.getContainer().getBoundingClientRect(),w=panel.offsetWidth||280,h=panel.offsetHeight||200;panel.style.left=Math.max(6,Math.min(p.x+r.left-m.left+8,m.width-w-12))+'px';panel.style.top=Math.max(8,Math.min(p.y+r.top-m.top+8,m.height-h-35))+'px';}
function setTool(next,activate=true){
 if(propertyPreview){notice('Aplique ou cancele o painel Alterar antes de trocar de ferramenta.');return;}
 cancelDrawing(false);closeContext();tool=next;vertexMode='move';
 if(next!=='select'){editId=null;activeVertex=null;}
 if(next==='hand')map.dragging.enable();else map.dragging.disable();
 if(next==='point'&&activate)openSymbols();
 if(['line','area'].includes(next)&&activate)beginDrawing(next);
 updateTools();render();
}
function updateTools(){
 if(modes&&!modes.editable()){$('subtools').hidden=true;return;}
 for(const b of $('tools').querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(b.dataset.tool===tool));
 const names={hand:'Mão',select:'Seleção',point:'Símbolos / multiponto',line:'Linha',area:'Área'};
 $('tool-title').textContent=names[tool]+(multiTouch?' · seleção múltipla':'');
 $('tool-hint').textContent=draw?(draw.type==='point'?(draw.anchor?'Posicione o desenho. Esc cancela.':'Indique a posição.'): `${draw.coords.length} vértices · duplo clique/toque ou botão direito conclui.`):tool==='hand'?'Arraste para navegar. Clique numa feição para selecionar.':tool==='select'?'Clique para selecionar; Ctrl acrescenta. Arraste no vazio para enquadrar.': 'Use as subferramentas para inserir ou editar.';
 $('draw-actions').hidden=!draw;
 const sub=$('subtools');sub.replaceChildren();sub.hidden=tool==='hand';
 const toolButton=$('tools').querySelector(`[data-tool="${tool}"]`);sub.style.left=Math.min(toolButton.offsetLeft,Math.max(4,innerWidth-360))+'px';sub.style.top='42px';
 const add=(label,fn)=>sub.append(button(label,fn));
 if(tool==='point'){add('Escolher símbolo',()=>openSymbols());add('Adicionar pontos',()=>startAddPoints());add('Editar pontos',()=>activateEdit('move'));}
 if(tool==='line'||tool==='area'){
  add(tool==='line'?'Nova linha':'Nova área',()=>beginDrawing(tool));add('Mover vértices',()=>activateEdit('move'));add('+ Vértice',()=>activateEdit('add'));add('− Vértice',()=>activateEdit('delete'));
  if(tool==='line')add('Envolvimento vertical',()=>activateEdit('twist'));else add('Unir áreas',unite);
 }
 if(tool==='select'){add('Alterar',()=>openProperties());add('Editar vértices',()=>activateEdit('move'));add('Agrupar',groupSelection);}
 if(editId&&vertexMode!=='move')sub.append(element('span',`Modo: ${vertexMode==='twist'?'envolvimento':vertexMode==='add'?'incluir vértice':'excluir vértice'}`,'hint'));
 document.documentElement.style.setProperty('--layer-top',Math.max(40,sub.hidden?40:sub.offsetTop+sub.offsetHeight+4)+'px');
 map.getContainer().dataset.tool=tool;
}
function selectedFeature(){const id=[...selection.keys()][0];return feature(id);}
function activateEdit(mode){
 if(selection.size!==1)throw Error('Selecione somente uma feição para editar seus vértices.');
 const f=selectedFeature();if(!f)throw Error('Selecione uma feição primeiro.');const n=canEdit(f.layerId);
 cancelDrawing(false);editId=f.id;vertexMode=mode;activeLayer=f.layerId;
 if(mode==='twist'&&n.type!=='line')throw Error('Envolvimento vertical é exclusivo de linhas.');
 tool=n.type==='point'?'point':n.type;map.dragging.disable();updateTools();render();
}
function openSymbols(context=null){pickerContext=context;contextReturn=tool;asset=null;$('symbol-file').value='';$('symbol-file-status').textContent='SVG monocromático permite troca de cor.';$('symbol-picker').hidden=false;$('properties').classList.add('inspector-covered');modes?.panel.classList.add('inspector-covered');
 if(context)panelPosition($('symbol-picker'),context);else panelPosition($('symbol-picker'),{x:82,y:$('tools').querySelector('[data-tool="point"]').offsetTop+12});}
function cancelDrawing(message=true){draw=null;lastTap=null;gesture=null;map.touchZoom?.enable();if(message)notice('Desenho cancelado.');updateToolsSafe();}
function updateToolsSafe(){if(history)updateTools();}
function compatibleLayer(type){const n=layer(activeLayer);return n?.type===type&&(!n.protected||observer==='direx')?n:null;}
function beginDrawing(type){
 if(propertyPreview)throw Error('Conclua o painel Alterar primeiro.');closeContext();draw={type,coords:[],layerId:compatibleLayer(type)?.id||null,returnTool:null};
 tool=type;map.dragging.disable();map.touchZoom?.disable();updateTools();render();
}
function startAddPoints(onceAt=null){
 const n=canEdit(activeLayer);if(n.type!=='point')throw Error('Selecione uma camada de pontos.');
 const f=scene().features.find(f=>f.layerId===n.id);if(!f)throw Error('A camada precisa ter uma feição de pontos.');
 draw={type:'point',coords:[],layerId:n.id,featureId:f.id,recipe:clone(n.style),returnTool:onceAt?tool:null};
 tool='point';map.dragging.disable();map.touchZoom?.disable();
 if(onceAt)putPoint(onceAt);updateTools();render();
}
function snap(coord,layerId,exclude=[]){if(!layerId)return coord;return snapPoint(project(coord),scene().features.filter(f=>f.layerId===layerId).map(f=>({...f,pointsOnly:layer(layerId)?.type==='point'})),project,unproject,exclude);}
function putPoint(coord){
 const d=draw,s=d.recipe||recipe;if(!s)return;
 if(s.symbol==='calunga'&&!d.anchor){d.anchor=snap(coord,d.layerId);updateTools();render();return;}
 const anchor=s.symbol==='calunga'?d.anchor:snap(coord,d.layerId),visual=s.symbol==='calunga'?coord:null;
 commit(state=>{
  let n=state.nodes.find(n=>n.id===d.layerId);
  if(!n)n=newLayer(state,'point',s,destinationRoot(),s.name);
  let f=state.features.find(f=>f.id===d.featureId);
  if(!f)f=addFeature(state,n.id,[],s.name);
  const v=vertex(anchor);f.vertices.push(v);if(visual)f.badges[v.id]=visual;
  d.layerId=n.id;d.featureId=f.id;activeLayer=n.id;
 });
 d.anchor=null;
 if(d.returnTool){const previous=d.returnTool;draw=null;setTool(previous,false);}
 else if(s.symbol==='calunga'&&!s.multiple){d.layerId=null;d.featureId=null;}
 updateTools();render();
}
function addDrawCoordinate(coord){
 if(!draw)return;if(draw.type==='point'){putPoint(coord);return;}
 const p=snap(coord,draw.layerId),coords=draw.coords;
 if(draw.type==='area'&&coords.length>=3&&distance2(project(coords[0]),project(p))<100){finishDrawing();return;}
 if(!coords.length||distance2(project(coords.at(-1)),project(p))>4)coords.push(p);
 updateTools();render();
}
function finishDrawing(){
 if(!draw)return;
 lastTap=null;
 if(draw.type==='point'){cancelDrawing(false);updateTools();render();return;}
 const d=draw,coords=d.coords;validCoords(coords,d.type);
 commit(state=>{
  if(d.continueId){const f=state.features.find(f=>f.id===d.continueId),extra=coords.slice(1).map(vertex);if(d.reverse)f.vertices.unshift(...extra.reverse());else f.vertices.push(...extra);}
  else {let n=state.nodes.find(n=>n.id===d.layerId);if(!n)n=newLayer(state,d.type,{},destinationRoot());addFeature(state,n.id,coords);activeLayer=n.id;}
 });
 if(d.returnTool){draw=null;setTool(d.returnTool,false);return;}
 const next=d.type;draw={type:next,coords:[],layerId:activeLayer};updateTools();render();
}
function continueLine(f,id){
 const n=canEdit(f.layerId);if(n.type!=='line')throw Error('Somente linhas podem continuar.');
 const index=f.vertices.findIndex(v=>v.id===id);if(index!==0&&index!==f.vertices.length-1)throw Error('Escolha uma extremidade.');
 tool='line';draw={type:'line',coords:[[...f.vertices[index].coord]],layerId:n.id,continueId:f.id,reverse:index===0};map.dragging.disable();map.touchZoom?.disable();closeContext();updateTools();render();
}

function renderTree(){
 const options={scene:()=>modes?.mode==='export'?modes.layerScene():scene(),selected:()=>selectedNodes,expanded,scope:'scene',fixedRoots:true,query:$('search').value,
  select:(ids,id)=>{selectedNodes=ids;activeLayer=id;selection.clear();render();},
  visibility:(id,value)=>{if(modes?.mode==='export'){const s=modes.layerScene();setLayerVisibility(s,id,value);for(const n of s.nodes)modes.settings.visibility[n.id]=n.visible;modes.saveSettings();render();renderTree();}else mutating(s=>setLayerVisibility(s,id,value));},
  move:(ids,parent,before)=>attempt(()=>{const branches=new Set(ids.map(id=>branchOf(scene(),id)));if(parent)branches.add(branchOf(scene(),parent));if(branches.size>1)throw Error('Mova camadas dentro do mesmo ramo.');mutating(s=>moveLayers(s,ids,parent||destinationRoot(),before));}),
  activate:id=>attempt(()=>openProperties(null,id)),context:(id,e)=>showNodeMenu(layer(id),eventPoint(e)),features:true,
  feature:id=>{selectFeature({fid:id,part:'feature',vid:null},false);focusFeature(feature(id));}
 };
 if(layerTree){Object.assign(layerTree.o,options);layerTree.render();}else layerTree=new LayerTree($('layer-tree'),options);
}
function toggleLayerPanel(force){const open=force??$('layers-panel').hidden;$('layers-panel').hidden=!open;$('reopen-layers').hidden=open;$('toggle-layers').setAttribute('aria-expanded',String(open));}
function stepSelection(direction){const ids=topSelection(scene(),[...selectedNodes]);if(!ids.length)throw Error('Selecione camadas.');mutating(s=>{for(const id of direction>0?[...ids].reverse():ids)stepNode(s,id,direction);});}
function groupSelection(){const ids=selectedNodes.size?[...selectedNodes]:[...selection.keys()].map(id=>feature(id)?.layerId).filter(Boolean);if(ids.some(id=>layer(id)?.branch))throw Error('Os ramos dos países e da DIREx são fixos.');if(new Set(ids.map(id=>branchOf(scene(),id))).size>1)throw Error('Agrupe somente camadas do mesmo ramo.');mutating(s=>{const g=groupNodes(s,ids);selectedNodes=new Set([g.id]);activeLayer=g.id});}
function focusFeature(f){const pts=verticesOf(f).map(v=>[v.coord[1],v.coord[0]]);if(pts.length===1)map.panTo(pts[0]);else map.fitBounds(L.latLngBounds(pts),{padding:[100,100],maxZoom:12});}
function selectFeature(hit,additive=false){
 const f=feature(hit.fid);if(!f)return;
 if(!additive){if(selection.size===1&&selection.has(f.id)&&selection.get(f.id).part===hit.part){selection.clear();editId=null;activeVertex=null;render();renderTree();return;}selection.clear();}
 if(additive&&selection.has(f.id))selection.delete(f.id);else selection.set(f.id,{part:hit.part,vid:hit.vid});
 activeLayer=f.layerId;selectedNodes.clear();tool='select';map.dragging.disable();
 const n=layer(f.layerId);editId=n.type!=='point'&&selection.has(f.id)?f.id:null;activeVertex=hit.part==='vertex'?hit.vid:null;
 updateTools();render();renderTree();
}
function deleteSelection(){
 if([...selectedNodes].some(id=>layer(id)?.branch))throw Error('Os três ramos principais não podem ser excluídos.');
 if(!selection.size&&selectedNodes.size){const ids=[...selectedNodes].flatMap(id=>nodeIdsBelow(scene(),id));for(const n of scene().nodes.filter(n=>ids.includes(n.id)&&n.type!=='group'))canEdit(n.id);
  mutating(s=>{s.nodes=s.nodes.filter(n=>!ids.includes(n.id));s.features=s.features.filter(f=>!ids.includes(f.layerId));selectedNodes.clear();});return;}
 const ids=[...selection.keys()];for(const id of ids)canEdit(feature(id).layerId);
 mutating(s=>{s.features=s.features.filter(f=>!ids.includes(f.id));selection.clear();editId=null;activeVertex=null});
}
function removeVertex(f,id){canEdit(f.layerId);mutating(s=>{const target=s.features.find(x=>x.id===f.id),n=s.nodes.find(n=>n.id===target.layerId);
 if(n.type==='point'){if(target.vertices.length===1)s.features=s.features.filter(x=>x.id!==target.id);else deletePoint(target,id);}else deleteVertex(target,id);
 if(n.type==='area')validCoords(target.rings[0].map(v=>v.coord),'area');activeVertex=null;});}
function insertVertex(f,afterId,p){canEdit(f.layerId);mutating(s=>{const target=s.features.find(x=>x.id===f.id),ring=(target.rings||[target.vertices]).find(r=>r.some(v=>v.id===afterId));const i=ring.findIndex(v=>v.id===afterId);ring.splice(i+1,0,vertex(p));});}
function unite(){const fs=[...selection.keys()].map(feature).filter(Boolean);for(const f of fs)if(canEdit(f.layerId).type!=='area')throw Error('Selecione somente áreas.');
 mutating(s=>{const chosen=fs.map(f=>s.features.find(x=>x.id===f.id)),rings=unionAreas(chosen,polygonClipping.union);chosen[0].rings=rings;s.features=s.features.filter(f=>!chosen.slice(1).some(c=>c.id===f.id));selection=new Map([[chosen[0].id,{part:'feature'}]]);editId=chosen[0].id;});}
function field(label,key,value,type='text',options){
 const wrap=element('label',label);let input;
 if(options){input=document.createElement('select');for(const [v,t] of options)input.append(new Option(t,v));input.value=String(value);}
 else {input=document.createElement('input');input.type=type;if(type==='checkbox')input.checked=!!value;else input.value=value??'';}
 input.name=key;if(type==='number'){input.step='any';input.min=key==='rotation'?'-360':key==='width'?'1':'0';input.max=['opacity','fillOpacity'].includes(key)?'1':key==='width'?'100':key==='size'?'1000000':'360';}
 wrap.append(input);return {wrap,input};
}
function openProperties(fid=null,nid=null){
 closeContext();if(draw)cancelDrawing(false);
 const f=fid?feature(fid):nid?null:selectedFeature(),n=layer(nid||f?.layerId||activeLayer);
 if(!n)throw Error('Selecione uma feição ou camada.');if(n.type!=='group')canEdit(n.id);
 propertyPreview=clone(history.scene);propertyTarget={fid:f?.id||null,nid:n.id};$('properties').hidden=false;$('symbol-picker').classList.add('inspector-covered');modes?.panel.classList.add('inspector-covered');
 const fields=$('property-fields');fields.replaceChildren();
 const target=()=>propertyPreview.features.find(x=>x.id===f?.id),node=()=>propertyPreview.nodes.find(x=>x.id===n.id);
 const name=field(f?'Nome da feição':'Nome da camada','name',f?.name||n.name);fields.append(name.wrap);name.input.maxLength=120;
 name.input.addEventListener('input',()=>{(f?target():node()).name=name.input.value;});
 if(f){const description=field('Descrição','description',f.description);fields.append(description.wrap);description.input.addEventListener('input',()=>target().description=description.input.value);}
 if(n.type==='group')return;
 fields.append(element('p','A aparência é compartilhada por todas as feições desta camada.','hint'));
 const specs=[['Cor do contorno/símbolo','color','color'],['Opacidade do contorno (0 = transparente)','opacity','number']];
 if(n.type!=='point')specs.push(['Espessura','width','number'],['Tracejado','dash','text'],['Suavizar aparência','smooth','checkbox']);
 if(n.type==='area'||(n.type==='point'&&n.style.symbol==='calunga'))specs.push(['Cor de preenchimento','fill','color']);
 if(n.type==='area')specs.push(['Opacidade do preenchimento','fillOpacity','number']);
 if(n.type==='point')specs.push(['Rotação de cada símbolo (graus)','rotation','number'],['Escalão','echelon','text']);
 for(const [label,key,type] of specs){const {wrap,input}=field(label,key,n.style[key],type);fields.append(wrap);
  if(key==='color'&&n.type==='point'&&n.style.symbol==='image'&&!n.style.image?.monochrome)input.disabled=true;
  input.addEventListener('input',()=>{const val=type==='checkbox'?input.checked:type==='number'?Number(input.value):input.value;if(type==='number'&&!Number.isFinite(val))return;node().style[key]=val;node().style.custom=true;render();});}
 if(n.type==='line'){const {wrap,input}=field('Setas','arrows',n.style.arrows,'select',[['none','Nenhuma'],['start','Início'],['end','Fim'],['both','Ambas']]);fields.append(wrap);input.addEventListener('change',()=>{node().style.arrows=input.value;render()});}
 if(n.type==='point'){
  const kind=field('Representação','symbol',n.style.symbol,'select',[['calunga','Calunga'],['circle','Círculo'],['image','SVG/PNG']]);fields.append(kind.wrap);kind.input.addEventListener('change',()=>{node().style.symbol=kind.input.value;render()});
  const nature=field('Natureza','nature',n.style.nature,'select',[['Infantaria','Infantaria'],['Logística','Logística']]);fields.append(nature.wrap);nature.input.addEventListener('change',()=>{node().style.nature=nature.input.value;render()});
  const upload=field('Trocar SVG/PNG (aplica à camada)','asset',null,'file');upload.input.accept='.svg,.png';fields.append(upload.wrap);
  upload.input.addEventListener('change',async()=>{try{if(!upload.input.files[0])return;const image=await readSymbol(upload.input.files[0]);if(!propertyPreview)return;node().style.image=image;node().style.symbol='image';node().style.ratio=image.ratio;kind.input.value='image';fields.querySelector('[name=color]').disabled=!image.monochrome;render();}catch(e){showError(e)}});
  const size=field('Largura no terreno (alça no mapa também disponível)','size',n.style.size,'number');fields.append(size.wrap);size.input.addEventListener('input',()=>{node().style.size=Math.max(1,Number(size.input.value)||1);render()});
 }
}
function applyProperties(){
 if(!propertyPreview)return;const s=propertyPreview,n=s.nodes.find(n=>n.id===propertyTarget.nid),f=s.features.find(f=>f.id===propertyTarget.fid);
 if(n.type!=='group')writable(s,n.id,observer);(f||n).name=safeName((f||n).name);
 if(f&&s.features.some(other=>other.id!==f.id&&other.layerId===f.layerId&&other.name===f.name))throw Error('Já existe uma feição com esse nome na camada.');
 if(n.type==='point'&&n.style.symbol==='image'&&!n.style.image)throw Error('Escolha um SVG/PNG para este símbolo.');
 for(const key of ['opacity','fillOpacity'])if(n.style&&(n.style[key]<0||n.style[key]>1))throw Error('Opacidades devem ficar entre 0 e 1.');
 revealInspectors();const result=clone(propertyPreview);propertyPreview=null;propertyTarget=null;$('properties').hidden=true;commit(state=>Object.assign(state,result));
}
function menuAt(p,items){
 const menu=$('context-menu');menu.replaceChildren();menu.hidden=false;
 for(const item of items){if(!item)continue;const b=button(item.label,()=>{closeContext();item.action();});b.setAttribute('role','menuitem');b.disabled=!!item.disabled;menu.append(b);}
 panelPosition(menu,p);
}
function showNodeMenu(n,p){menuAt(p,[{label:'Subir seleção',action:()=>stepSelection(-1)},{label:'Descer seleção',action:()=>stepSelection(1)},{label:'Desagrupar',disabled:n.type!=='group'||!!n.branch,action:()=>mutating(s=>ungroupLayers(s,[...selectedNodes]))},{label:'Alterar / renomear',action:()=>openProperties(null,n.id)},{label:'Agrupar',action:groupSelection},{label:'Deletar camada/grupo',action:deleteSelection}]);}
function contextMenu(hit,p){
 if(draw){attempt(finishDrawing);return;}
 if(propertyPreview)return;
 if(!hit){menuAt(p,[{label:'Inserir símbolo',action:()=>openSymbols(p)},{label:'Adicionar ponto à camada ativa',disabled:layer(activeLayer)?.type!=='point',action:()=>startAddPoints(unproject(p))},{label:'Inserir linha',action:()=>{const old=tool;beginDrawing('line');draw.returnTool=old;addDrawCoordinate(unproject(p));}},{label:'Inserir área',action:()=>{const old=tool;beginDrawing('area');draw.returnTool=old;addDrawCoordinate(unproject(p));}}]);return;}
 const f=feature(hit.fid),n=layer(f?.layerId);if(!f||!n)return;
 activeLayer=n.id;
 if(!selection.has(f.id)){selection=new Map([[f.id,{part:hit.part,vid:hit.vid}]]);activeLayer=n.id;}
 const locked=n.protected&&observer!=='direx',items=[];
 if(hit.part==='vertex'){
  items.push({label:'Mover vértice',disabled:locked,action:()=>{activateEdit('move');activeVertex=hit.vid;render();}});
  if(n.type==='line'&&(f.vertices[0].id===hit.vid||f.vertices.at(-1).id===hit.vid))items.push({label:'Continuar linha',disabled:locked,action:()=>continueLine(f,hit.vid)});
  items.push({label:'Excluir vértice/ocorrência',disabled:locked,action:()=>removeVertex(f,hit.vid)});
 }
 items.push({label:'Mover',disabled:locked||selection.size>1,action:()=>{canEdit(n.id);tool='select';map.dragging.disable();updateTools();notice('Arraste o elemento selecionado.');}});
 if(n.type==='point'&&n.style.symbol==='calunga')items.push({label:'Selecionar tudo (esta calunga)',disabled:selection.get(f.id)?.part==='whole',action:()=>{selection.set(f.id,{part:'whole',vid:hit.vid});render();}});
 if(n.type!=='point')items.push({label:'Editar vértices',disabled:locked,action:()=>activateEdit('move')},{label:'Incluir vértice aqui',disabled:locked,action:()=>{const seg=nearestSegment(f,p);insertVertex(f,seg.vid,seg.coord);editId=f.id;render();}});
 if(n.type==='point')items.push({label:'Adicionar pontos',disabled:locked,action:()=>startAddPoints()},{label:'Editar pontos',disabled:locked,action:()=>activateEdit('move')});
 if(n.type==='line')items.push({label:f.twist?'Desfazer envolvimento vertical':'Envolvimento vertical',disabled:locked,action:()=>mutating(s=>{const target=s.features.find(x=>x.id===f.id);if(target.twist)target.twist=null;else addTwist(target,hit.vid||nearestVertex(f,p).id);})});
 if(n.type==='area')items.push({label:'Unir áreas selecionadas',disabled:locked||selection.size<2,action:unite});
 items.push({label:'Agrupar camadas selecionadas',action:groupSelection},{label:'Alterar',disabled:locked,action:()=>openProperties(f.id)},{label:'Deletar',disabled:locked,action:deleteSelection});
 menuAt(p,items);render();renderTree();
}
function nearestVertex(f,p){return verticesOf(f).reduce((best,v)=>!best||distance2(project(v.coord),p)<distance2(project(best.coord),p)?v:best,null);}
function nearestSegment(f,p){let best=null;for(const ring of f.rings||[f.vertices])for(let i=0;i<ring.length-(f.rings?0:1);i++){const a=ring[i],b=ring[(i+1)%ring.length],q=nearestOnSegment(p,project(a.coord),project(b.coord)),d=distance2(p,q);if(!best||d<best.distance)best={vid:a.id,coord:unproject(q),distance:d};}return best;}

function eventPoint(e){const r=map.getContainer().getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};}
function hitOf(target){const n=target.closest?.('[data-fid][data-hit]');return n?{fid:n.dataset.fid,part:n.dataset.hit,vid:n.dataset.vid||null}:null;}
function block(e){e.preventDefault();e.stopPropagation();}
function pointerDown(e){
 if(modes?.pointerDown(e))return;if(modes&&!modes.editable())return;
 if(e.button!==0||e.target.closest('.leaflet-control'))return;
 const p=eventPoint(e),hit=hitOf(e.target);closeContext();
 if(e.isPrimary===false){gesture=null;clearTimeout(longTimer);return;}
 gesture={start:p,last:p,hit,id:e.pointerId,moved:false,wasSelected:!!hit&&selection.has(hit.fid),tool,base:clone(history.scene),preview:null,ctrl:e.ctrlKey||e.metaKey};
 if(e.pointerType==='touch'&&!draw){longTimer=setTimeout(()=>{
  if(!gesture||gesture.moved)return;gesture.long=true;
  if(hit){multiTouch=true;if(!selection.has(hit.fid))selection.set(hit.fid,{part:hit.part,vid:hit.vid});tool='select';map.dragging.disable();activeLayer=feature(hit.fid)?.layerId;updateTools();render();}
  else contextMenu(null,p);
 },550);}
 if(tool!=='hand'||draw){block(e);map.getContainer().setPointerCapture?.(e.pointerId);}
}
function pointerMove(e){
 if(modes?.pointerMove(e))return;if(modes&&!modes.editable())return;if(!gesture&&!e.target.closest?.('#map'))return;
 const p=eventPoint(e),coord=unproject(p);$('coordinates').textContent=`${coord[1].toFixed(4)}°, ${coord[0].toFixed(4)}°`;
 if(draw){draw.cursor=coord;}
 if(!gesture){if(draw)schedule();return;}
 const g=gesture;if(e.pointerId!==g.id)return;
 g.last=p;if(distance2(g.start,p)>25){g.moved=true;clearTimeout(longTimer);}
 if(!g.moved)return;
 if(draw){
  block(e);
  if(draw.type!=='point'){
   if(!g.free){g.free=true;addDrawCoordinate(unproject(g.start));}
   if(!g.freeLast||distance2(g.freeLast,p)>25){addDrawCoordinate(coord);g.freeLast=p;}
  }else schedule();return;
 }
 if(tool==='hand')return;
 block(e);
 if(!g.hit){const x=Math.min(g.start.x,p.x),y=Math.min(g.start.y,p.y);g.box={x,y,w:Math.abs(p.x-g.start.x),h:Math.abs(p.y-g.start.y)};
  document.getElementById('box-selection')?.remove();handles.append(svg('rect',{id:'box-selection',x,y,width:g.box.w,height:g.box.h,fill:'#f0b94c22',stroke:'#f0b94c','stroke-dasharray':'5 4','pointer-events':'none'}));return;}
 const f=history.scene.features.find(x=>x.id===g.hit.fid),n=history.scene.nodes.find(x=>x.id===f?.layerId);
 if(!f||!n||propertyPreview||selection.size>1||(n.protected&&observer!=='direx'))return;
 if(!g.wasSelected&&!['vertex','resize'].includes(g.hit.part))return;
 if(n.type==='point'&&f.vertices.length>1&&g.hit.part==='feature')return;
 const tmp=clone(g.base),target=tmp.features.find(x=>x.id===f.id),node=tmp.nodes.find(x=>x.id===n.id),start=unproject(g.start),end=unproject(p),dx=end[0]-start[0],dy=end[1]-start[1];
 if(g.hit.part==='resize'){
  const v=f.vertices.find(v=>v.id===g.hit.vid)||f.vertices[0],center=project(f.badges[v.id]||v.coord),a=Math.sqrt(distance2(g.start,center))||1,b=Math.sqrt(distance2(p,center));node.style.size=Math.max(50,Math.min(1000000,n.style.size*b/a));
 }else if(g.hit.part==='vertex'){
  const v=verticesOf(target).find(v=>v.id===g.hit.vid);if(!v)return;
  const old=[...v.coord],next=snap(end,n.id,[v.id]);v.coord=next;
  if(target.badges[v.id])target.badges[v.id]=[target.badges[v.id][0]+next[0]-old[0],target.badges[v.id][1]+next[1]-old[1]];
 }else if(g.hit.part==='symbol'){
  const v=target.vertices.find(v=>v.id===g.hit.vid),original=f.badges[v.id]||v.coord;target.badges[v.id]=[original[0]+dx,original[1]+dy];
 }else translateFeature(target,dx,dy);
 g.preview=tmp;
 renderer.render(tmp,{observer,selection,editId,vertexMode,activeVertex});
}
function pointerUp(e){
 if(modes?.pointerUp(e))return;if(modes&&!modes.editable())return;
 clearTimeout(longTimer);const g=gesture;if(!g||g.id!==e.pointerId)return;gesture=null;
 if(g.long){block(e);return;}
 const p=eventPoint(e);
 if(draw){
  block(e);
  if(!g.free){
   const now=Date.now(),double=lastTap&&now-lastTap.time<330&&distance2(lastTap.p,p)<144;
   if(double&&(draw.type!=='point'||draw.recipe?.symbol!=='calunga')){lastTap=null;attempt(finishDrawing);return;}
   attempt(()=>addDrawCoordinate(unproject(p)));lastTap={time:now,p};
  }
  return;
 }
 if(g.preview){
  attempt(()=>{
   const f=g.preview.features.find(f=>f.id===g.hit.fid),n=g.preview.nodes.find(n=>n.id===f.layerId);
   if(n.type==='area')for(const r of f.rings)validCoords(r.map(v=>v.coord),'area');
   else if(n.type==='line')validCoords(f.vertices.map(v=>v.coord),'line');
   canEdit(f.layerId);commit(s=>Object.assign(s,g.preview));
  });render();return;
 }
 if(g.moved){
  if(g.box){selectedNodes.clear();if(!g.ctrl&&!multiTouch)selection.clear();for(const [id,points] of renderer.bounds)if(insideBox(points,g.box))selection.set(id,{part:'feature'});editId=null;render();renderTree();}
  return;
 }
 if(!g.hit){selection.clear();selectedNodes.clear();editId=null;activeVertex=null;multiTouch=false;updateTools();render();renderTree();return;}
 const f=feature(g.hit.fid),n=layer(f?.layerId);if(!f||!n)return;
 if(g.hit.part==='insert'){const ring=(f.rings||[f.vertices]).find(r=>r.some(v=>v.id===g.hit.vid)),i=ring.findIndex(v=>v.id===g.hit.vid),next=ring[(i+1)%ring.length];attempt(()=>insertVertex(f,g.hit.vid,[(ring[i].coord[0]+next.coord[0])/2,(ring[i].coord[1]+next.coord[1])/2]));return;}
 if(g.hit.part==='vertex'){
  activeVertex=g.hit.vid;
  if(vertexMode==='delete'){attempt(()=>removeVertex(f,g.hit.vid));return;}
  if(vertexMode==='twist'){attempt(()=>{canEdit(n.id);mutating(s=>addTwist(s.features.find(x=>x.id===f.id),g.hit.vid));vertexMode='move';updateTools();});return;}
  if(n.type==='line'&&(f.vertices[0].id===g.hit.vid||f.vertices.at(-1).id===g.hit.vid))contextMenu(g.hit,p);
  else {selection.set(f.id,{part:'feature',vid:g.hit.vid});render();}
  return;
 }
 if(editId===f.id&&vertexMode==='add'&&n.type!=='point'){const seg=nearestSegment(f,p);attempt(()=>insertVertex(f,seg.vid,seg.coord));return;}
 selectFeature(g.hit,g.ctrl||multiTouch);
}

map.getContainer().addEventListener('pointerdown',pointerDown,true);
window.addEventListener('pointermove',pointerMove,{passive:false});
window.addEventListener('pointerup',pointerUp,{passive:false});
window.addEventListener('pointercancel',()=>{clearTimeout(longTimer);gesture=null;render();});
map.getContainer().addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();if(modes&&!modes.editable())return;attempt(()=>contextMenu(hitOf(e.target),eventPoint(e)));},true);
map.getContainer().addEventListener('dblclick',e=>{if(draw&&(!modes||modes.editable())){block(e);attempt(finishDrawing);}},true);
root.addEventListener('keydown',e=>{if(e.key==='Enter'&&(!modes||modes.editable())){const hit=hitOf(e.target);if(hit){e.preventDefault();selectFeature(hit,e.ctrlKey||e.metaKey);}}});
if(mounting){
 zoomTransition=installZoomTransition(map,[root,handles],{
  beforeZoom:()=>{if(frame){cancelAnimationFrame(frame);frame=null;}},
  afterZoom:()=>{if(frame){cancelAnimationFrame(frame);frame=null;}render();},
 });
}
map.on('move zoom rotate resize',schedule);
map.on('moveend',()=>{const c=map.getCenter();$('coordinates').textContent=`${c.lat.toFixed(4)}°, ${c.lng.toFixed(4)}°`;});
window.addEventListener('resize',()=>{updateTools();map.invalidateSize();});
$('tools').querySelectorAll('[data-tool]').forEach(b=>b.addEventListener('click',()=>attempt(()=>setTool(b.dataset.tool))));
$('toggle-layers').addEventListener('click',()=>toggleLayerPanel());$('reopen-layers').addEventListener('click',()=>toggleLayerPanel(true));
$('close-layers').addEventListener('click',()=>toggleLayerPanel(false));
$('search').addEventListener('input',()=>{render();renderTree();});
$('group').addEventListener('click',()=>attempt(groupSelection));
$('ungroup').addEventListener('click',()=>mutating(s=>ungroupLayers(s,[...selectedNodes])));$('layer-up').addEventListener('click',()=>attempt(()=>stepSelection(-1)));$('layer-down').addEventListener('click',()=>attempt(()=>stepSelection(1)));$('layer-properties').addEventListener('click',()=>attempt(()=>openProperties(null,activeLayer)));
$('zoom-slider').addEventListener('input',()=>map.setZoom(Number($('zoom-slider').value)));
$('root-drop').addEventListener('dragover',e=>e.preventDefault());$('root-drop').addEventListener('drop',e=>{e.preventDefault();let ids;try{ids=JSON.parse(e.dataTransfer.getData('application/x-atlanticador-layers')).ids;}catch{ids=[e.dataTransfer.getData('text/plain')||draggedNode];}mutating(s=>moveLayers(s,ids,destinationRoot()));});
$('symbol-file').addEventListener('change',async()=>{try{if(!$('symbol-file').files[0])return;asset=await readSymbol($('symbol-file').files[0]);$('symbol-kind').value='image';$('symbol-file-status').textContent=asset.type==='svg'?(asset.monochrome?'SVG monocromático: cor editável.':'SVG multicolorido: cores preservadas.'):'PNG carregado: cores preservadas.';}catch(e){asset=null;showError(e);}});
$('symbol-form').addEventListener('submit',e=>{e.preventDefault();attempt(()=>{
 const symbol=$('symbol-kind').value;if(symbol==='image'&&!asset)throw Error('Escolha um SVG ou PNG.');
 const name=safeName($('symbol-name').value);recipe={...styleDefaults(),symbol,name,nature:$('symbol-nature').value,echelon:$('symbol-echelon').value,color:$('symbol-color').value,image:asset,ratio:asset?.ratio||1.03,multiple:$('symbol-multiple').checked,custom:true};
 const at=pickerContext,previous=contextReturn;draw={type:'point',coords:[],recipe:clone(recipe),layerId:null,returnTool:at?previous:null};tool='point';map.dragging.disable();map.touchZoom?.disable();$('symbol-picker').hidden=true;revealInspectors();pickerContext=null;
 if(at)putPoint(unproject(at));updateTools();render();
 });});
$('symbol-kind').addEventListener('change',()=>{if($('symbol-name').value==='Nova calunga'&&$('symbol-kind').value!=='calunga')$('symbol-name').value='Novo multiponto';});
$('symbol-picker').querySelector('[data-close]').addEventListener('click',()=>{$('symbol-picker').hidden=true;revealInspectors();pickerContext=null;});
$('properties-form').addEventListener('submit',e=>{e.preventDefault();attempt(applyProperties);});
$('cancel-properties').addEventListener('click',cancelProperties);$('cancel-properties-x').addEventListener('click',cancelProperties);
$('finish').addEventListener('click',()=>attempt(finishDrawing));
$('undo-point').addEventListener('click',()=>{if(!draw)return;if(draw.anchor)draw.anchor=null;else if(draw.type==='point'){history.undo();save();refresh();}else draw.coords.pop();updateTools();render();});
$('cancel-draw').addEventListener('click',()=>{cancelDrawing();render();});
function undo(redo=false){if(propertyPreview){notice('Aplique ou cancele o painel primeiro.');return;}cancelDrawing(false);if(redo)history.redo();else history.undo();save();refresh();}
$('undo').addEventListener('click',()=>undo());$('redo').addEventListener('click',()=>undo(true));
$('export').addEventListener('click',()=>{const blob=new Blob([JSON.stringify(toGeoJSON(history.scene),null,2)],{type:'application/geo+json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`ATLANTICADOR-rascunho-${observer}.geojson`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
$('perspective').addEventListener('change',()=>{if(modes&&!modes.resetPerspective()){$('perspective').value=observer;return;}if(propertyPreview){$('perspective').value=observer;notice('Aplique ou cancele as propriedades primeiro.');return;}cancelDrawing(false);observer=$('perspective').value;loadScene();setTool('hand',false);refresh();modes?.afterPerspective();});
$('basemap').addEventListener('change',changeBase);
$('north').addEventListener('click',()=>map.setBearing(0));$('rotate-left').addEventListener('click',()=>map.setBearing(map.getBearing()-15));$('rotate-right').addEventListener('click',()=>map.setBearing(map.getBearing()+15));$('bearing').addEventListener('input',()=>map.setBearing(Number($('bearing').value)));
$('zoom-in').addEventListener('click',()=>map.zoomIn());$('zoom-out').addEventListener('click',()=>map.zoomOut());$('fit').addEventListener('click',fit);
window.addEventListener('pointerdown',e=>{if(!e.target.closest('#context-menu'))closeContext();},true);
document.addEventListener('keydown',e=>{
 if(modes&&!modes.editable()){if(e.key==='Escape'){modes.capture=false;modes.cropStart=null;map.dragging.enable();render();}return;}
 if(e.key==='Escape'){
  if(propertyPreview){cancelProperties();return;}if(!$('symbol-picker').hidden){$('symbol-picker').hidden=true;revealInspectors();return;}
  if(draw){cancelDrawing();render();return;}closeContext();selection.clear();selectedNodes.clear();editId=null;multiTouch=false;updateTools();render();return;
 }
 if(e.target.closest('input,textarea,select,[contenteditable=true]'))return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo(e.shiftKey);return;}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();undo(true);return;}
 if(e.key==='Delete'){e.preventDefault();attempt(()=>{if(activeVertex&&editId)removeVertex(feature(editId),activeVertex);else deleteSelection();});}
 if(e.key==='Enter'&&draw){e.preventDefault();attempt(finishDrawing);}
});
loadScene();refresh();changeBase();fit();setTool('hand',false);
function takeWorkspace(){const propertyFields=document.createDocumentFragment();propertyFields.append(...$('property-fields').childNodes);return {history,selection,selectedNodes,activeLayer,editId,activeVertex,tool,vertexMode,draw,recipe,asset,pickerContext,contextReturn,multiTouch,propertyPreview,propertyTarget,propertyFields,propertiesOpen:!$('properties').hidden||!!$('properties').dataset.suspended,symbolsOpen:!$('symbol-picker').hidden||!!$('symbol-picker').dataset.suspended};}
function putWorkspace(w){({history,selection,selectedNodes,activeLayer,editId,activeVertex,tool,vertexMode,draw,recipe,asset,pickerContext,contextReturn,multiTouch,propertyPreview,propertyTarget}=w);$('property-fields').replaceChildren(w.propertyFields);for(const [id,open] of [['properties',w.propertiesOpen],['symbol-picker',w.symbolsOpen]]){$(id).hidden=!open;delete $(id).dataset.suspended;}gesture=null;}
modes=new Modes({map,observer:()=>observer,scene,base:()=>baseline,published:()=>clone(baseline),tool:()=>tool,target:()=>targetBranch,setTarget:v=>{targetBranch=v;activeLayer=null;},notice,render,refresh,change:action=>{if(propertyPreview)throw Error('Volte a Editar e aplique ou cancele as propriedades antes de aplicar a importação. A prévia continua disponível.');history.change(action);save();refresh();},project,closeContext,
 attribution:()=>$('basemap').value==='none'?'Sem mapa-base':$('basemap').value==='topo'?'© OpenStreetMap · SRTM | OpenTopoMap (CC-BY-SA)':'© OpenStreetMap',
 suspendDivine:()=>{divineWorkspace=takeWorkspace();putWorkspace(normalWorkspace);},
 resumeDivine:h=>{normalWorkspace=takeWorkspace();if(divineWorkspace)putWorkspace(divineWorkspace);else{history=h;selection=new Map();selectedNodes=new Set();activeLayer=null;editId=null;activeVertex=null;tool='hand';draw=null;propertyPreview=null;propertyTarget=null;$('properties').hidden=true;$('symbol-picker').hidden=true;delete $('properties').dataset.suspended;delete $('symbol-picker').dataset.suspended;}},
 restoreInteraction:()=>{if(tool==='hand')map.dragging.enable();else map.dragging.disable();if(draw)map.touchZoom?.disable();else map.touchZoom?.enable();updateTools();}
});
$('work-panel').addEventListener('click',()=>{modes.panel.hidden=!modes.panel.hidden;if(!modes.panel.hidden){modes.panel.replaceChildren();modes.mode==='divine'?modes.divinePanel():modes.editPanel();modes.panel.hidden=false;}});
render();
toggleLayerPanel(true);
if(mounting) installGeographyPanel({tree:$('layer-tree'),currentScene:scene,change:commit,fit});
// Persist only panel width, not credentials or map data.
let resizeStart=null;const applyWidth=w=>{w=Math.max(230,Math.min(innerWidth-70,560,w));document.documentElement.style.setProperty('--layer-width',w+'px');try{localStorage.setItem('atlanticador.layer-width',String(w));}catch{}};
try{const w=Number(localStorage.getItem('atlanticador.layer-width'));if(w)applyWidth(w);}catch{}
$('layer-resize').addEventListener('pointerdown',e=>{resizeStart=e.clientX;$('layer-resize').setPointerCapture(e.pointerId);e.preventDefault();});$('layer-resize').addEventListener('pointermove',e=>{if(resizeStart!==null)applyWidth(e.clientX);});$('layer-resize').addEventListener('pointerup',()=>resizeStart=null);$('layer-resize').addEventListener('pointercancel',()=>resizeStart=null);$('layer-resize').addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();applyWidth($('layers-panel').offsetWidth+(e.key==='ArrowLeft'?-20:20));}});
// Explicit diagnostics are read-only and useful for support/automated verification.
window.atlanticador={getState:()=>clone(history.scene),getSelection:()=>[...selection].map(clone),getTool:()=>tool,getBearing:()=>map.getBearing(),getPitch:()=>0,getMode:()=>modes.mode,getDrawing:()=>clone(draw),getExportSettings:()=>clone(modes.settings),project,unproject};


// Existing local import workflow; no official publication is added here.
if(location.pathname==='/importar')await modes.switchTo('import');
