import {clone,uid,History,children,nodeIdsBelow,visibleNode} from './scene.mjs';
import {ROOTS,ensureRoots,branchOf,nodePath,draftFile,diffScenes,freezeProposal,remapInto,matchImport} from './workflow.mjs';
import {readMapFile,downloadFile,downloadData} from './exchange.mjs';
import {Renderer,svg} from './renderer.mjs';
import {LayerTree,moveLayers,setLayerVisibility,ungroupLayers,topSelection} from './layer-tree.mjs';
import {groupNodes,stepNode} from './scene.mjs';
import {gridLines} from './cartography.mjs';
const $=id=>document.getElementById(id);
const defaults=()=>({symbols:1,fonts:1,source:'draft',grid:'none',legend:false,scale:false,north:false,title:false,visibility:{},crop:null});
export class Modes{
 constructor(api){
  this.api=api;this.mode='edit';this.settings=defaults();this.imported=null;this.rows=[];this.divine=null;this.divineBase=null;this.divineActive=false;this.justification='';this.capture=false;this.compareMaps=[];this.importSelection=new Set();this.importLane=null;this.importExpanded=new Map();this.layersWasOpen=true;
  $('mode-bar').querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>this.attempt(()=>this.switchTo(b.dataset.mode))));
  this.deco=svg('svg',{id:'composition',class:'vector-scene composition','aria-label':'Composição de exportação'});api.map.getContainer().append(this.deco);
  this.comparison=document.createElement('div');this.comparison.id='comparison';this.comparison.hidden=true;api.map.getContainer().append(this.comparison);
  this.panel=$('mode-panel');this.loadSettings();this.updateChrome();api.map.on('moveend rotate zoomend resize',()=>{if(this.mode==='import'&&this.importView==='side')this.updateComparison();});
 }
 attempt(action){try{const result=action();if(result?.catch)result.catch(e=>this.api.notice(e.message));return result;}catch(e){this.api.notice(e.message);}}
 editable(){return this.mode==='edit'||this.mode==='divine';}
 loadSettings(){try{this.settings={...defaults(),...JSON.parse(sessionStorage.getItem('atlanticador.export.'+this.api.observer()))};}catch{this.settings=defaults();}}
 saveSettings(){sessionStorage.setItem('atlanticador.export.'+this.api.observer(),JSON.stringify(this.settings));}
 layerScene(){const out=clone(this.sourceScene());for(const n of out.nodes)if(Object.hasOwn(this.settings.visibility,n.id))n.visible=this.settings.visibility[n.id];return out;}
 resetPerspective(){if(this.imported&&!confirm('Descartar a desconflitação incompleta antes de trocar de perspectiva?'))return false;this.imported=null;this.rows=[];this.switchTo('edit',true);return true;}
 afterPerspective(){this.loadSettings();this.updateChrome();}
 sourceScene(){return this.mode==='export'&&this.settings.source==='published'?this.api.published():this.api.scene();}
 displayScene(){
  if(this.mode==='import'&&this.imported){const compare=$('import-view')?.value||'overlay';if(compare==='before'||compare==='side')return this.api.scene();const incoming=this.previewIncoming();if(compare==='after')return incoming;const base=clone(this.api.scene());base.nodes.push(...incoming.nodes);base.features.push(...incoming.features);return base;}
  if(this.mode!=='export')return this.api.scene();const out=clone(this.sourceScene());for(const n of out.nodes){if(Object.hasOwn(this.settings.visibility,n.id))n.visible=this.settings.visibility[n.id];if(n.style)n.style.size*=this.settings.symbols;}return out;
 }
 renderOptions(){return this.editable()?{}:{selection:new Map(),editId:null,activeVertex:null,preview:[],filter:''};}
 async switchTo(next,force=false){
  if(next===this.mode)return;
  if(next==='divine'&&this.api.observer()!=='direx')throw Error('Mão Divina disponível apenas à perspectiva DIREx. Demonstração sem autenticação.');
  if(!force&&this.mode==='import'&&this.imported&&!confirm('Sair descarta a desconflitação incompleta. Continuar?'))return;
  if(next==='import')this.layersWasOpen=!$('layers-panel').hidden;
  if(this.mode==='import'){ $('layers-panel').hidden=!this.layersWasOpen;$('reopen-layers').hidden=this.layersWasOpen;this.imported=null;this.rows=[];this.destroyComparison();}
  if(this.mode==='divine')this.saveDivine();
  if(this.divineActive&&['edit','import'].includes(next)){this.saveDivine();this.api.suspendDivine();this.divineActive=false;}
  this.api.closeContext();
  if(next==='divine'&&!this.divineActive){
   if(!this.divine){try{const saved=JSON.parse(localStorage.getItem('atlanticador.divine.v1'));if(saved){const {checkedScene}=await import('./exchange.mjs');this.divine=new History(await checkedScene(saved.scene));this.divineBase=await checkedScene(saved.base);this.justification=String(saved.justification||'');}}catch{this.api.notice('Rascunho de intervenção inválido; iniciado a partir do quadro atual.');}}
   if(!this.divine){this.divineBase=clone(this.api.scene());this.divine=new History(this.divineBase);}
   this.api.resumeDivine(this.divine);this.divineActive=true;
  }
  this.mode=next;this.capture=false;this.updateChrome();this.api.refresh();
 }
 saveDivine(){if(this.divine)try{localStorage.setItem('atlanticador.divine.v1',JSON.stringify(draftFile(this.divine.scene,this.divineBase,{divine:true,justification:this.justification,perspective:'direx'})));}catch{this.api.notice('Sem espaço para o rascunho Mão Divina. Baixe o arquivo.');}}
 updateChrome(){
  document.body.dataset.mode=this.mode;
  for(const b of $('mode-bar').querySelectorAll('[data-mode]')){b.setAttribute('aria-pressed',String(b.dataset.mode===this.mode));b.disabled=b.dataset.mode==='divine'&&this.api.observer()!=='direx';}
  $('mode-warning').hidden=this.mode!=='divine';
  for(const id of ['tools','subtools','help'])$(id).hidden=!this.editable()||(id==='subtools'&&this.api.tool()==='hand');
  for(const id of ['properties','symbol-picker']){const el=$(id);if(!this.editable()){if(!el.hidden)el.dataset.suspended='true';el.hidden=true;}else if(el.dataset.suspended){el.hidden=false;delete el.dataset.suspended;}}
  $('mode-tools').hidden=this.editable();
  if(this.mode==='import'){$('layers-panel').hidden=true;$('reopen-layers').hidden=true;}
  if(!this.editable()){this.api.map.dragging.enable();this.api.map.touchZoom?.enable();}
  else this.api.restoreInteraction();
  this.panel.classList.remove('inspector-covered');this.panel.classList.toggle('import-active',this.mode==='import');this.panel.hidden=false;this.panel.replaceChildren();
  if(this.mode==='export')this.exportPanel();else if(this.mode==='import')this.importPanel();else if(this.mode==='divine')this.divinePanel();else this.editPanel();
  this.modeRail();
 }
 modeRail(){const rail=$('mode-tools');rail.replaceChildren();const add=(label,fn)=>rail.append(this.button(label,fn));add('☷',()=>this.panel.hidden=!this.panel.hidden);if(this.mode==='import'){add('＋',()=>$('map-file').click());add('✓',()=>this.applyImport());add('×',()=>this.clearImport());}if(this.mode==='export'){add('▣',()=>this.beginCrop());add('PNG',()=>this.captureImage('png'));add('PDF',()=>this.captureImage('pdf'));}}
 button(label,action){const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',()=>this.attempt(action));return b;}
 heading(title){const h=document.createElement('div');h.className='panel-heading';const t=document.createElement('h2');t.textContent=title;h.append(t,this.button('×',()=>this.panel.hidden=true));this.panel.append(h);}
 hint(text){const p=document.createElement('p');p.className='hint';p.textContent=text;this.panel.append(p);return p;}
 field(label,type,value,change,choices=[]){const l=document.createElement('label');l.textContent=label;let input;if(type==='select'){input=document.createElement('select');for(const [v,text] of choices)input.append(new Option(text,v));input.value=value;}else{input=document.createElement(type==='textarea'?'textarea':'input');if(type!=='textarea')input.type=type;if(type==='checkbox'){input.checked=value;l.className='check-label';}else input.value=value;}input.setAttribute('aria-label',label);input.addEventListener(type==='textarea'?'input':'change',()=>this.attempt(()=>change(type==='checkbox'?input.checked:input.value)));l.append(input);this.panel.append(l);return input;}
 saveDraft(){const divine=this.divineActive;downloadFile(JSON.stringify(draftFile(this.api.scene(),divine?this.divineBase:this.api.base(),{perspective:this.api.observer(),divine,justification:divine?this.justification:''}),null,2),`ATLANTICADOR-${divine?'intervencao':'rascunho'}-${this.api.observer()}.atlanticador.json`);}
 editPanel(){this.heading('Trabalho local');this.hint('Rascunho de teste. Exportar e salvar não encaminham nem publicam.');this.panel.append(this.button('Salvar rascunho importável',()=>this.saveDraft()),this.button('Revisar proposta local',()=>this.review()));this.panel.hidden=true;}
 divinePanel(){this.heading('Mão Divina · rascunho');this.hint('Intervenção de demonstração. Não há autenticação ou publicação.');this.field('Partido / ramo afetado','select',this.api.target(),v=>this.api.setTarget(v),Object.entries(ROOTS));this.field('Justificativa do conjunto','textarea',this.justification,v=>{this.justification=v;this.saveDivine();});this.panel.append(this.button('Salvar intervenção',()=>{this.saveDivine();this.saveDraft();}),this.button('Revisar intervenção',()=>this.review()));}
 review(){
  this.panel.hidden=false;this.panel.replaceChildren();this.heading(this.mode==='divine'?'Revisar intervenção':'Revisar proposta local');const base=this.mode==='divine'?this.divineBase:this.api.base(),current=this.api.scene(),rows=diffScenes(base,current),selected=new Set(rows.map(r=>r.id));
  this.hint('Selecione inclusões, alterações e exclusões. A versão gerada fica congelada em arquivo; você pode continuar editando. Não é enviada a um aprovador.');
  for(const row of rows){const box=document.createElement('details'),summary=document.createElement('summary'),label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=true;check.addEventListener('click',e=>e.stopPropagation());check.addEventListener('change',()=>check.checked?selected.add(row.id):selected.delete(row.id));label.append(check,document.createTextNode(`${row.type} · ${row.name}`));summary.append(label);box.append(summary);const compare=document.createElement('div');compare.className='review-pair';for(const [title,value] of [['Antes',row.before],['Depois',row.after]]){const col=document.createElement('div'),h=document.createElement('strong'),pre=document.createElement('pre');h.textContent=title;pre.textContent=value?JSON.stringify({name:value.feature.name,path:value.path,geometry:value.feature.vertices||value.feature.rings,style:value.layer.style},null,2):'Ausente';col.append(h,pre);compare.append(col);}box.append(compare);this.panel.append(box);}
  this.panel.append(this.button('Selecionar todos',()=>{for(const c of this.panel.querySelectorAll('summary input')){c.checked=true;c.dispatchEvent(new Event('change'));}}),this.button('Limpar seleção',()=>{for(const c of this.panel.querySelectorAll('summary input')){c.checked=false;c.dispatchEvent(new Event('change'));}}),this.button('Gerar proposta local congelada',()=>{const proposal=freezeProposal(base,current,[...selected],this.justification,this.mode==='divine');downloadFile(JSON.stringify(proposal,null,2),`ATLANTICADOR-proposta-${proposal.id}.json`);this.api.notice('Proposta local gerada. Sem envio ou publicação; o rascunho permanece editável.');}));
 }
 exportPanel(){
  this.heading('Exportar · captura rápida');this.hint('Composição independente por perspectiva. Rascunhos levam identificação.');
  this.field('Conteúdo','select',this.settings.source,v=>{this.settings.source=v;this.persistRender();this.updateChrome();},[['draft',this.divineActive?'Rascunho da intervenção':'Rascunho atual'],['published','Quadro publicado · exemplo']]);
  for(const [key,title] of [['symbols','Símbolos'],['fonts','Fontes']]){const row=document.createElement('div');row.className='size-adjust';const output=document.createElement('span');output.textContent=`${title}: ${Math.round(this.settings[key]*100)}%`;const adjust=d=>{this.settings[key]=Math.max(.25,Math.min(4,Math.round((this.settings[key]+d)*100)/100));output.textContent=`${title}: ${Math.round(this.settings[key]*100)}%`;this.persistRender();};row.append(output,this.button('−',()=>adjust(-.1)),this.button('+',()=>adjust(.1)));this.panel.append(row);}
  this.field('Grade','select',this.settings.grid,v=>{this.settings.grid=v;this.persistRender();},[['none','Sem grade'],['latlon','Latitude / longitude'],['utm','UTM · WGS84']]);
  for(const [k,l] of [['legend','Legenda'],['scale','Escala'],['north','Norte'],['title','Identificação do exercício']])this.field(l,'checkbox',this.settings[k],v=>{this.settings[k]=v;this.persistRender();});
  this.panel.append(this.button('Recortar retângulo',()=>this.beginCrop()),this.button('Enquadramento inteiro',()=>{this.settings.crop=null;this.persistRender();}),this.button('Restaurar padrão',()=>{this.settings=defaults();this.persistRender();this.updateChrome();}));
  const downloads=document.createElement('div');downloads.className='form-actions';for(const f of ['png','pdf','kmz','geojson'])downloads.append(this.button(f.toUpperCase(),()=>['png','pdf'].includes(f)?this.captureImage(f):downloadData(this.dataScene(),f,this.api.observer())));this.panel.append(downloads);
  this.panel.append(this.button('Salvar rascunho importável',()=>this.saveDraft()));
  const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Camadas da composição';details.append(summary);const source=this.sourceScene();
  for(const n of source.nodes){const l=document.createElement('label');l.className='check-label export-layer';const c=document.createElement('input');c.type='checkbox';c.checked=this.settings.visibility[n.id]??n.visible;c.addEventListener('change',()=>{this.settings.visibility[n.id]=c.checked;this.persistRender();});l.append(c,document.createTextNode(n.name));details.append(l);}this.panel.append(details);
 }
 persistRender(){this.saveSettings();this.api.render();}
 dataScene(){const out=clone(this.sourceScene());for(const n of out.nodes)if(Object.hasOwn(this.settings.visibility,n.id))n.visible=this.settings.visibility[n.id];const kept=new Set(out.nodes.filter(n=>visibleNode(out,n)).map(n=>n.id));out.nodes=out.nodes.filter(n=>kept.has(n.id));out.features=out.features.filter(f=>kept.has(f.layerId));return out;}
 beginCrop(){this.capture=true;this.api.map.dragging.disable();this.panel.hidden=true;this.api.notice('Arraste um retângulo no mapa. Esc cancela o recorte.');}
 pointerDown(e){if(this.mode!=='export'||!this.capture||e.button!==0)return false;e.preventDefault();e.stopPropagation();const r=this.api.map.getContainer().getBoundingClientRect();this.cropStart={x:e.clientX-r.x,y:e.clientY-r.y};this.api.map.getContainer().setPointerCapture(e.pointerId);return true;}
 pointerMove(e){if(!this.cropStart)return false;const r=this.api.map.getContainer().getBoundingClientRect(),p={x:Math.max(0,Math.min(r.width,e.clientX-r.x)),y:Math.max(0,Math.min(r.height,e.clientY-r.y))};this.settings.crop={x:Math.min(p.x,this.cropStart.x),y:Math.min(p.y,this.cropStart.y),width:Math.abs(p.x-this.cropStart.x),height:Math.abs(p.y-this.cropStart.y)};this.api.render();return true;}
 pointerUp(){if(!this.cropStart)return false;this.cropStart=null;this.capture=false;this.api.map.dragging.enable();if(this.settings.crop.width<20||this.settings.crop.height<20){this.settings.crop=null;this.api.notice('Recorte muito pequeno. Mantido o enquadramento inteiro.');}this.persistRender();return true;}
 decorate(){
  this.deco.replaceChildren();this.deco.style.fontSize=`${12*this.settings.fonts}px`;if(this.mode!=='export'){this.comparison.hidden=this.mode!=='import'||$('import-view')?.value!=='side';return;}
  this.comparison.hidden=true;const map=this.api.map,{x:w,y:h}=map.getSize(),crop=this.settings.crop,b=crop?{x:Math.min(crop.x,w-20),y:Math.min(crop.y,h-20),width:Math.min(crop.width,w-crop.x),height:Math.min(crop.height,h-crop.y)}:{x:0,y:0,width:w,height:h};
  const text=(x,y,t,size=12)=>this.deco.append(svg('text',{x,y,fill:'#14263b','font-size':size*this.settings.fonts,'paint-order':'stroke',stroke:'#fff','stroke-width':3,'stroke-linejoin':'round'},t));
  if(this.settings.grid!=='none')try{const lines=gridLines(map,this.settings.grid);for(const line of lines){const pts=line.coords.map(this.api.project);this.deco.append(svg('path',{d:pts.map((p,i)=>(i?'L':'M')+p.x+','+p.y).join(''),stroke:'#243954','stroke-width':.7,opacity:.55,fill:'none'}));const p=pts[Math.floor(pts.length/2)];text(Math.max(b.x+10,Math.min(b.x+b.width-120,p.x+3)),Math.max(b.y+45,Math.min(b.y+b.height-55,p.y-3)),line.label,10);}if(lines.zone)text(b.x+12,b.y+b.height-62,lines.zone,10);this.gridError=null;}catch(e){text(b.x+12,b.y+65,e.message,10);this.gridError=e.message;}
  text(b.x+12,b.y+22,this.settings.source==='draft'?'RASCUNHO — NÃO PUBLICADO':'EXEMPLO FICTÍCIO · QUADRO DE REFERÊNCIA',12);
  if(this.settings.title)text(b.x+12,b.y+43,'ATLANTICADOR · Exercício demonstrativo',12);
  if(this.settings.north){const x=b.x+b.width-30,y=b.y+50;this.deco.append(svg('path',{d:`M0 20L0-15M-6-5L0-15L6-5`,transform:`translate(${x} ${y}) rotate(${map.getBearing()})`,stroke:'#162b42','stroke-width':2,fill:'none'}));text(x-5,y-24,'N');}
  if(this.settings.scale){const a=map.containerPointToLatLng([b.x+12,b.y+b.height-30]),z=map.containerPointToLatLng([b.x+112,b.y+b.height-30]),metres=map.distance(a,z);this.deco.append(svg('path',{d:`M${b.x+12} ${b.y+b.height-30}v6h100v-6`,stroke:'#14263b','stroke-width':2,fill:'none'}));text(b.x+12,b.y+b.height-10,metres>=1000?(metres/1000).toFixed(1)+' km':Math.round(metres)+' m',10);}
  if(this.settings.legend){const layers=this.dataScene().nodes.filter(n=>n.type!=='group'),max=Math.floor((b.height-100)/18);layers.slice(0,Math.max(1,max)).forEach((n,i)=>{this.deco.append(svg('rect',{x:b.x+b.width-190,y:b.y+b.height-30-i*18-9,width:12,height:8,fill:n.style.color}));text(b.x+b.width-173,b.y+b.height-30-i*18,(n.name.length>23?n.name.slice(0,22)+'…':n.name),10);});if(layers.length>max)text(b.x+b.width-190,b.y+75,`+ ${layers.length-Math.max(1,max)} camadas`,10);}
  // Attribution is always inside the exported rectangle.
  text(b.x+12,b.y+b.height-43,this.api.attribution(),8);
  if(crop&&!this.capturing)this.deco.append(svg('rect',{x:b.x,y:b.y,width:b.width,height:b.height,fill:'none',stroke:'#d28a16','stroke-width':2,'stroke-dasharray':'7 4'}));
 }
 async captureImage(format){
  if(this.capturing)return;if(this.cropStart)throw Error('Conclua o recorte antes de exportar.');if(this.gridError)throw Error(this.gridError);
  const tiles=[...this.api.map.getContainer().querySelectorAll('.leaflet-tile')];if(tiles.some(i=>!i.complete||!i.naturalWidth))throw Error('O mapa-base não terminou de carregar. Aguarde ou escolha Sem base.');
  this.capturing=true;this.decorate();this.api.notice('Preparando '+format.toUpperCase()+'…');
  try{
   const full=await htmlToImage.toCanvas(this.api.map.getContainer(),{pixelRatio:2,backgroundColor:'#e4e9ed',skipFonts:true,filter:n=>!n.classList?.contains('leaflet-control-container')&&n.id!=='edit-overlay'&&n.id!=='comparison'}),c=this.settings.crop,canvas=document.createElement('canvas');
   const scale=full.width/this.api.map.getSize().x,x=c?Math.max(0,c.x):0,y=c?Math.max(0,c.y):0,w=c?Math.min(c.width,full.width/scale-x):full.width/scale,h=c?Math.min(c.height,full.height/scale-y):full.height/scale;
   canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);canvas.getContext('2d').drawImage(full,x*scale,y*scale,w*scale,h*scale,0,0,canvas.width,canvas.height);
   const name=`ATLANTICADOR-${this.settings.source==='draft'?'rascunho':'publicado'}-${this.api.observer()}`;
   if(format==='png'){const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));if(!blob)throw Error('Não foi possível produzir PNG.');downloadFile(blob,name+'.png','image/png');}
   else{const {jsPDF}=window.jspdf,pdf=new jsPDF({orientation:w>h?'landscape':'portrait',unit:'px',format:[w,h],hotfixes:['px_scaling']});pdf.addImage(canvas.toDataURL('image/png'),'PNG',0,0,w,h);pdf.save(name+'.pdf');}
   this.api.notice('Exportação concluída; o mapa de trabalho foi preservado.');
  }finally{this.capturing=false;this.decorate();}
 }
 importPanel(){
  const host=this.panel;host.classList.add('import-active');this.heading('Importar · camadas');
  const config=document.createElement('details');config.className='import-config';config.open=!this.imported;const summary=document.createElement('summary');summary.textContent=this.imported?this.importName:'Escolher arquivo e destino';config.append(summary);const body=document.createElement('div');body.className='import-settings';config.append(body);host.append(config);this.panel=body;
  const file=this.field('Arquivo','file','',()=>{});file.id='map-file';file.accept='.kmz,.kml,.geojson,.json';file.addEventListener('change',()=>this.attempt(async()=>{if(!file.files[0])return;if(this.imported&&!confirm('Substituir e descartar a desconflitação atual?'))return;const imported=await readMapFile(file.files[0]);this.imported=imported;this.importName=file.files[0].name;this.importBranch=this.api.observer()==='direx'?'direx':this.api.observer();this.importSelection.clear();this.importExpanded.clear();this.prepareImport();}));
  if(!this.imported){this.hint('KMZ/KML, GeoJSON ou rascunho. Um arquivo por vez; prévia antes de aplicar.');this.panel=host;return;}
  if(this.api.observer()==='direx')this.field('Ramo de entrada','select',this.importBranch,v=>{this.importBranch=v;this.prepareImport();},Object.entries(ROOTS));
  const destinations=[['new','Novo grupo · preservar estrutura'],...this.api.scene().nodes.filter(n=>n.type!=='group'&&branchOf(this.api.scene(),n.id)===this.importBranch).map(n=>[n.id,nodePath(this.api.scene(),n.id).join(' / ')])];
  this.field('Destino do aproveitamento','select',this.importDestination||'new',v=>this.importDestination=v,destinations);for(const w of this.imported.warnings)this.hint(w);this.panel=host;
  const controls=document.createElement('div');controls.className='import-controls';host.append(controls);this.panel=controls;
  const view=this.field('Comparar','select',this.importView||'overlay',v=>{this.importView=v;this.updateComparison();this.api.render();},[['overlay','Sobrepor'],['before','Antes'],['after','Importação'],['side','Lado a lado']]);view.id='import-view';this.panel=host;
  const toolbar=document.createElement('div');toolbar.className='tree-toolbar import-transfers';toolbar.setAttribute('aria-label','Mover seleção para decisão');for(const [action,title] of [['pending','Pendente'],['keep','Manter'],['accept','Importar']])toolbar.append(this.button('→ '+title,()=>this.transferImport(action)));host.append(toolbar);
  const ops=document.createElement('div');ops.className='tree-toolbar';ops.append(this.button('Agrupar',()=>this.organizeImport('group')),this.button('Desagrupar',()=>this.organizeImport('ungroup')),this.button('↑',()=>this.organizeImport('up')),this.button('↓',()=>this.organizeImport('down')));host.append(ops);
  this.board=document.createElement('div');this.board.className='import-board';host.append(this.board);this.renderImportBoard();
  const footer=document.createElement('div');footer.className='import-footer';footer.append(this.button('Aplicar resolvidas ao rascunho',()=>this.applyImport()),this.button('Descartar',()=>this.clearImport()));host.append(footer);
 }
 renderImportBoard(){
  if(!this.board||!this.imported)return;this.board.replaceChildren();const scene=this.imported.scene;
  for(const [action,title] of [['pending','Pendente'],['keep','Manter'],['accept','Importar']]){
   const rows=this.rows.filter(r=>r.action===action),eligible=new Set();for(const row of rows){let n=scene.nodes.find(n=>n.id===row.incoming.layerId);while(n){eligible.add(n.id);n=scene.nodes.find(x=>x.id===n.parent);}}
   const section=document.createElement('section');section.className='decision-pane';section.dataset.decision=action;section.setAttribute('aria-label',title);const heading=document.createElement('div');heading.className='decision-heading';const name=document.createElement('strong');name.textContent=title;const count=document.createElement('span');count.textContent=String(new Set(rows.map(r=>r.incoming.layerId)).size);heading.append(name,count);section.append(heading);
   const tree=document.createElement('div');tree.className='decision-tree';section.append(tree);this.board.append(section);
   const expanded=this.importExpanded.get(action)||new Map();this.importExpanded.set(action,expanded);
   new LayerTree(tree,{scene:()=>scene,scope:'import-'+action,expanded,fixedRoots:false,include:n=>eligible.has(n.id),selected:()=>this.importLane===action?this.importSelection:new Set(),select:(ids,id)=>{this.importLane=action;this.importSelection=ids;for(const other of this.board.querySelectorAll('.node-selected'))if(!other.closest(`[data-decision="${action}"]`)){other.classList.remove('node-selected');other.setAttribute('aria-selected','false');}},visibility:(id,v)=>{setLayerVisibility(scene,id,v);this.renderImportBoard();this.updateComparison();this.api.render();},
    activate:()=>{},context:(id,e)=>{e.preventDefault();this.importLane=action;this.importSelection=new Set([id]);this.api.notice('Use → Pendente / Manter / Importar para transferir a seleção.');},
    move:(ids,parent,before)=>{this.attempt(()=>moveLayers(scene,ids,parent,before));this.renderImportBoard();this.updateComparison();this.api.render();},foreignDrop:p=>this.transferImport(action,p.ids,p.scope.replace('import-',''))});
   section.addEventListener('dragover',e=>{e.preventDefault();});section.addEventListener('drop',e=>{e.preventDefault();let p;try{p=JSON.parse(e.dataTransfer.getData('application/x-atlanticador-layers'));}catch{return;}if(p.scope?.startsWith('import-'))this.transferImport(action,p.ids,p.scope.replace('import-',''));});
  }
 }
 transferImport(action,ids=[...this.importSelection],from=this.importLane){
  if(!ids.length)throw Error('Selecione camadas ou grupos para transferir.');const scene=this.imported.scene,below=new Set(ids.flatMap(id=>nodeIdsBelow(scene,id)));for(const row of this.rows)if(row.action===from&&below.has(row.incoming.layerId))row.action=action;
  this.importLane=action;this.importSelection=new Set(ids);this.renderImportBoard();this.api.render();
 }
 organizeImport(operation){
  if(!this.importSelection.size)throw Error('Selecione camadas ou grupos.');const s=this.imported.scene,ids=topSelection(s,[...this.importSelection]);if(operation==='group'){const g=groupNodes(s,ids);this.importSelection=new Set([g.id]);this.importExpanded.get(this.importLane)?.set(g.id,true);}
  else if(operation==='ungroup'){ungroupLayers(s,ids);this.importSelection.clear();}else for(const id of operation==='down'?[...ids].reverse():ids)stepNode(s,id,operation==='up'?-1:1);
  this.renderImportBoard();this.updateComparison();this.api.render();
 }
 prepareImport(){this.rows=matchImport(this.api.scene(),this.imported.scene,this.importBranch);this.importDestination='new';this.importPanelRefresh();}
 importPanelRefresh(){this.panel.replaceChildren();this.importPanel();this.updateComparison();this.api.render();}
 previewIncoming(){const out=clone(this.imported.scene),ids=new Map(out.nodes.map(n=>[n.id,'preview-'+n.id]));for(const n of out.nodes){n.id=ids.get(n.id);n.parent=ids.get(n.parent)||null;}for(const f of out.features){f.id='preview-'+f.id;f.layerId=ids.get(f.layerId);}return out;}
 clearImport(){if(this.imported&&!confirm('Descartar a desconflitação incompleta?'))return;this.imported=null;this.rows=[];this.destroyComparison();this.importPanelRefresh();}
 applyImport(){
  if(!this.imported)throw Error('Escolha um arquivo.');const accepted=this.rows.filter(r=>r.action==='accept');if(!accepted.length)throw Error('Nenhuma feição aceita.');
  const target=this.importDestination||'new',incoming=this.imported.scene;
  for(const row of accepted){if(row.targetId){const old=this.api.scene().features.find(f=>f.id===row.targetId),oldLayer=this.api.scene().nodes.find(n=>n.id===old.layerId),src=incoming.nodes.find(n=>n.id===row.incoming.layerId);if(oldLayer.type!==src.type)throw Error('Correspondência com tipo diferente: escolha novo nome antes de aproveitar.');if(oldLayer.protected&&this.api.observer()!=='direx')throw Error('Camada protegida da DIREx.');}}
  if(target==='new'&&accepted.some(r=>r.ambiguous))throw Error('Correspondência ambígua: renomeie ou escolha uma camada de destino explícita.');
  if(target!=='new'){const dest=this.api.scene().nodes.find(n=>n.id===target);for(const row of accepted){const src=incoming.nodes.find(n=>n.id===row.incoming.layerId);if(src.type!==dest.type)throw Error('A camada de destino precisa ter o mesmo tipo de todas as feições aceitas.');}if(dest.protected&&this.api.observer()!=='direx')throw Error('Camada protegida da DIREx.');if(dest.type==='point'&&accepted.length>1)throw Error('Combine multipontos no editor; importe uma feição por vez para destino existente.');}
  if(this.rows.some(r=>r.action==='pending')&&!confirm('Aplicar somente as resolvidas? As pendências ficarão fora e a prévia será encerrada.'))return;
  this.api.change(s=>{
   const part=clone(incoming);part.features=part.features.filter(f=>accepted.some(r=>r.id===f.id));const required=new Set();for(const f of part.features){let n=part.nodes.find(n=>n.id===f.layerId);while(n){required.add(n.id);n=part.nodes.find(x=>x.id===n.parent);}}part.nodes=part.nodes.filter(n=>required.has(n.id));
   const wrapper=remapInto(s,part,this.importBranch,this.importName),importedIds=new Set(nodeIdsBelow(s,wrapper)),added=s.features.filter(f=>importedIds.has(f.layerId));
   accepted.forEach((row,index)=>{const newFeature=added[index],old=row.targetId&&s.features.find(f=>f.id===row.targetId);if(old){s.features=s.features.filter(f=>f.id!==old.id);newFeature.id=old.id;newFeature.layerId=target==='new'?old.layerId:target;}else if(target!=='new')newFeature.layerId=target;});
   for(const node of s.nodes.filter(n=>importedIds.has(n.id)&&n.type!=='group')){if(!s.features.some(f=>f.layerId===node.id))s.nodes=s.nodes.filter(n=>n.id!==node.id);}
   if(accepted.every(r=>r.targetId||target!=='new'))s.nodes=s.nodes.filter(n=>!importedIds.has(n.id));
   // Existing point layers are single MultiPoint features; merge occurrences explicitly.
   if(target!=='new'&&s.nodes.find(n=>n.id===target).type==='point'){const fs=s.features.filter(f=>f.layerId===target);if(fs.length>1){const first=fs[0];for(const extra of fs.slice(1)){first.vertices.push(...extra.vertices);Object.assign(first.badges,extra.badges);}s.features=s.features.filter(f=>!fs.slice(1).includes(f));}}
  });
  this.imported=null;this.rows=[];this.destroyComparison();this.api.notice('Feições resolvidas aplicadas ao rascunho. Nada foi publicado.');this.switchTo('edit',true);
 }
 destroyComparison(){for(const m of this.compareMaps)m.remove();this.compareMaps=[];this.comparison.replaceChildren();this.comparison.hidden=true;}
 updateComparison(){
  this.destroyComparison();if(!this.imported||this.importView!=='side')return;this.comparison.hidden=false;this.comparison.style.pointerEvents='none';
  for(const [name,scene] of [['Antes',this.api.scene()],['Importação',this.imported.scene]]){
   const pane=document.createElement('div'),label=document.createElement('strong');pane.className='compare-pane';label.textContent=name;pane.append(label);const host=document.createElement('div');host.className='compare-map';pane.append(host);this.comparison.append(pane);
   const map=L.map(host,{rotate:true,bearing:this.api.map.getBearing(),rotateControl:false,zoomControl:false,attributionControl:false,dragging:false,scrollWheelZoom:false,doubleClickZoom:false,touchZoom:false,keyboard:false}).setView(this.api.map.getCenter(),this.api.map.getZoom()-1),root=svg('svg',{class:'vector-scene'}),overlay=svg('svg',{class:'vector-scene'});host.append(root,overlay);const r=new Renderer(map,root,overlay);r.render(scene,{observer:this.api.observer(),selection:new Map()});this.compareMaps.push(map);
  }
 }
}

