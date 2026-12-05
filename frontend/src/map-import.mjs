import {blockUntil,showWarning} from './feedback.mjs';
import {readMapFile} from './exchange.mjs';
import {MILITARY_MODEL, readMilitaryFile} from './military-import.mjs';
import {draftFile} from './workflow.mjs';
import {createAreaPicker} from './scenario-area-picker.mjs';
import {dockBox} from './box-dock.mjs';
import {icon} from './viewer-icons.mjs';

function download(name, text, type) {
 const url=URL.createObjectURL(new Blob([text],{type}));
 const link=document.createElement('a');
 link.href=url;link.download=name;link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function militaryBatchName(filename) {
 return filename.replace(/(?:\.csv|-rascunho\.json)$/i,'').trim();
}

async function readShapefile(file, csrf) {
 const response=await fetch('/api/control/scenario/shapefile/preview',{
  method:'POST',headers:{'Content-Type':'application/zip','X-CSRF-Token':csrf},body:file,
 });
 if(!response.ok){
  const result=await response.json();
  throw Error(result.error||'Não foi possível abrir o Shapefile.');
 }
 const info=JSON.parse(response.headers.get('X-Shapefile-Preview'));
 const kmz=new File([await response.blob()],file.name.replace(/\.zip$/i,'.kmz'));
 const preview=await readMapFile(kmz,{background:true});
 return {...preview,shapefile:info};
}

export function installMapImport({trigger,sources,sourceName,militaryEnabled=false,onImport,csrf,onTroopsSaved,
 institutions=()=>[],addInstitution,removeInstitution,onPanelChange,areaTools,onMixedPreview,operatorImport,canSaveInitial=false}){
 let dialog;
 async function open(){
  if(dialog?.isConnected){dialog.querySelector('.dock-close').click();return;}
  const response=await fetch('/api/control/status');
  if(!response.ok)return;
  const control=await response.json();
  if(!control.can_import)return;
  const canSaveTroops=canSaveInitial&&militaryEnabled&&csrf&&!control.closed&&control.actor?.function==='ch_direx';
  if(dialog?.isConnected)return;
  const panel=document.createElement('aside');
  dialog=panel;
  panel.className='layers-panel import-box metal is-open';panel.setAttribute('aria-label','Importar');
  const close=()=>{panel.remove();areaTools?.stop();areaTools?.preview(null);onPanelChange?.(false);trigger.focus();};
  const heading=document.createElement('header');heading.className='panel-heading';
  const dockIcon=document.createElement('button');dockIcon.innerHTML=icon('import');
  panel.append(heading);
  const body=document.createElement('div');body.className='panel-body import-box-body';
  dockBox(panel,{title:'Importar',icon:dockIcon,onClose:close,onCollapse:collapsed=>{
   panel.classList.toggle('is-open',!collapsed);body.inert=collapsed;
  }});
  panel.addEventListener('keydown',event=>{if(event.key==='Escape'&&!event.defaultPrevented)close();});
  const file=document.createElement('input');file.type='file';file.accept='.kmz,.kml,.geojson,.json'+(militaryEnabled?',.csv,.zip':'');file.setAttribute('aria-label','Arquivo para importar');
  const party=document.createElement('select');
  const available=()=>[...sources,...institutions().map(item=>item.id)];
  const refreshDestinations=()=>{
   const current=party.value;
   party.replaceChildren(...available().map(id=>new Option(sourceName?.(id)||id,id)));
   if(available().includes(current))party.value=current;
  };
  refreshDestinations();
  const status=document.createElement('p');status.setAttribute('role','status');status.textContent='Rascunho local · sem publicação';
  const add=document.createElement('button');add.type='button';add.className='control';add.textContent='Adicionar ao mapa';blockUntil(add,'Escolha um arquivo para importar.');
  const model=document.createElement('button');model.type='button';model.className='control';model.textContent='Baixar modelo militar CSV';
  model.onclick=()=>download('modelo-tropas.csv','\ufeff'+MILITARY_MODEL,'text/csv;charset=utf-8');
  const filePicker=document.createElement('span');filePicker.className='map-import-file';
  const fileButton=document.createElement('span');fileButton.className='control';fileButton.textContent='Escolher arquivo';
  const fileName=document.createElement('span');fileName.className='map-import-filename';fileName.setAttribute('aria-live','polite');
  fileName.textContent='Nenhum arquivo selecionado';
  filePicker.append(file,fileButton,fileName);
  const save=document.createElement('button');save.type='button';save.className='control';save.textContent='Baixar rascunho';save.hidden=true;
  const persist=document.createElement('button');persist.type='button';persist.className='control';persist.textContent='Salvar na base do cenário';persist.hidden=true;
  const details=document.createElement('ul');
  let incoming=null,busy=false,isMilitary=false;
  async function read(){
   incoming=null;blockUntil(add,'Escolha um arquivo para importar.');add.hidden=false;add.textContent='Adicionar ao mapa';save.hidden=persist.hidden=true;details.replaceChildren();
   const selected=file.files[0];
   fileName.textContent=selected?.name||'Nenhum arquivo selecionado';
   fileName.title=selected?.name||'';
   if(!selected)return;
   isMilitary=militaryEnabled&&/\.csv$/i.test(selected.name);
   let fixedDestination=false;
   busy=true;file.disabled=party.disabled=true;blockUntil(add,'Aguarde a leitura do arquivo.');status.textContent='Lendo arquivo…';
   try{
    if(isMilitary)incoming=await readMilitaryFile(selected,party.value,Object.fromEntries(available().map(id=>[id,sourceName?.(id)||id])));
    else if(militaryEnabled&&/\.zip$/i.test(selected.name))incoming=await readShapefile(selected,csrf);
    else incoming=await readMapFile(selected,{background:true});
    const {scene,warnings}=incoming;
    if(militaryEnabled&&!isMilitary&&scene.features.length&&scene.features.every(feature=>feature.militaryId)){
     const destinations=new Set(scene.features.map(feature=>feature.militaryParty||incoming.metadata?.perspective));
     if([...destinations].some(id=>!available().includes(id)))throw Error('O partido deste rascunho não está disponível.');
     if(destinations.size===1)party.value=[...destinations][0];
     fixedDestination=true;
    }
    status.textContent=isMilitary?`${scene.features.length} unidades válidas · ${warnings.length} erros · rascunho local`:
     `${scene.features.length} feições · ${warnings.length} avisos`;
    if(incoming.shapefile){
     const info=incoming.shapefile;
     status.textContent=`${info.records} registros · ${info.crs} → WGS84 · ${info.after.toLocaleString('pt-BR')} vértices na prévia`;
    }
    if(isMilitary){
     for(const text of warnings.length?warnings:scene.features.map(feature=>`${sourceName?.(feature.militaryParty)||feature.militaryParty} · ${feature.name}`)){
      const row=document.createElement('li');row.textContent=text;details.append(row);
     }
    }
    if(scene.features.length&&scene.features.every(feature=>feature.militaryId))add.textContent='Visualizar no mapa (temporário)';
    blockUntil(add,isMilitary&&warnings.length?'Corrija os erros na prévia do CSV e selecione o arquivo novamente.':!scene.features.length?'O arquivo não contém feições que possam ser adicionadas.':'');
    save.hidden=!isMilitary||add.dataset.blockedReason;
    const layers=new Map(scene.nodes.map(node=>[node.id,node]));
    persist.hidden=!canSaveTroops||add.dataset.blockedReason||!scene.features.every(feature=>sources.includes(feature.militaryParty||party.value)&&
     feature.militaryId&&feature.calunga&&feature.vertices?.length===1&&layers.get(feature.layerId)?.style?.image?.type==='svg');
   }catch(error){status.textContent=error.message;blockUntil(add,error.message);showWarning(error.message);}finally{busy=false;file.disabled=false;party.disabled=fixedDestination;}
  }
  file.onchange=read;
  party.onchange=()=>{if(isMilitary)read();};
  function groups(scene){
   const result=new Map(), layers=new Map(scene.nodes.map(node=>[node.id,node]));
   for(const feature of scene.features){
    const destination=feature.militaryParty||party.value;
    if(!result.has(destination))result.set(destination,{version:2,nodes:[],features:[]});
    const group=result.get(destination);
    group.nodes.push(layers.get(feature.layerId));group.features.push(feature);
   }
   return result;
  }
  save.onclick=()=>{
   if(!incoming||busy)return;
   const draft=draftFile(incoming.scene,{version:2,nodes:[],features:[]},{perspective:party.value});
   download(file.files[0].name.replace(/\.csv$/i,'')+'-rascunho.json',JSON.stringify(draft),'application/json');
  };
  persist.onclick=async()=>{
   if(!incoming||busy||persist.hidden)return;
   const wasDisabled=party.disabled;
   const name=militaryBatchName(file.files[0].name);
   busy=true;file.disabled=party.disabled=persist.disabled=add.disabled=true;
   status.textContent='Gravando tropas na base inicial…';
   const saved=[];
   try{
    let total=0;
    for(const [destination,scene] of groups(incoming.scene)){
    const units=scene.features.map((feature,index)=>{
     const {style}=scene.nodes[index],vertex=feature.vertices[0];
     return {id:feature.militaryId,name:feature.name,calunga:feature.calunga,svg:style.image.data,
      hostile_svg:style.image.hostile?.data,position:vertex.coord,visual:feature.badges[vertex.id],rotation:style.rotation,size:style.screenSize};
    });
    const response=await fetch('/api/control/scenario/troops/'+destination,{
     method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},
     body:JSON.stringify({name,units}),
    });
    const result=await response.json();
    if(!response.ok)throw Error(result.error||'Não foi possível gravar o lote.');
    total+=result.units;saved.push(sourceName?.(destination)||destination);
    await onTroopsSaved?.(name,destination);
    }
    status.textContent=`${total} tropas gravadas na base inicial.`;
    add.hidden=persist.hidden=true;
   }catch(error){status.textContent=(saved.length?'Já gravado: '+saved.join(', ')+'. ':'')+error.message;}
   finally{busy=false;file.disabled=persist.disabled=add.disabled=false;party.disabled=wasDisabled;}
  };
  add.onclick=()=>{
   if(!incoming||busy||add.dataset.blockedReason)return;
   try{
    if(incoming.scene.features.every(feature=>feature.militaryId)){
     const batches=groups(incoming.scene);
     for(const [destination,scene] of batches)onImport(scene,file.files[0].name,destination);
     if(batches.size>1)onMixedPreview?.(incoming.scene.features);
    }else onImport(incoming.scene,file.files[0].name,party.value);
    close();
   }catch(error){status.textContent=error.message;}
  };
  const fileLabel=document.createElement('label'),partyLabel=document.createElement('label');fileLabel.className=partyLabel.className='confrontation-field';fileLabel.append(militaryEnabled?'Importar lote':'Arquivo',filePicker);partyLabel.append('Aba de destino',party);
  if(militaryEnabled){
   const form=document.createElement('form');
   const fieldset=document.createElement('section');fieldset.className='import-section';fieldset.setAttribute('aria-labelledby','import-institutions-title');
   const legend=document.createElement('h3');legend.className='panel-heading';legend.id='import-institutions-title';legend.textContent='Criar Instituições';
   const list=document.createElement('select');list.size=4;
   const listLabel=document.createElement('label');listLabel.className='confrontation-field';
   listLabel.append('Instituições incluídas',list);
   const suggestions=document.createElement('datalist');suggestions.id='institution-suggestions';
   const input=document.createElement('input');input.required=true;input.maxLength=60;
   input.setAttribute('list',suggestions.id);
   const label=document.createElement('label');label.className='confrontation-field';label.append('Nome da instituição',input);
   const include=document.createElement('button');include.className='control';include.textContent='Adicionar';
   const remove=document.createElement('button');remove.type='button';remove.className='control';remove.textContent='Remover';
   const actions=document.createElement('div');actions.append(include,remove);
   const result=document.createElement('p');result.setAttribute('role','status');
   const nameOf=id=>sourceName?.(id)||id;
   const typedInstitution=()=>available().find(id=>nameOf(id).toLocaleLowerCase('pt-BR')===input.value.trim().toLocaleLowerCase('pt-BR'));
   const updateActions=()=>{
    const id=input.value.trim()?typedInstitution():list.value;
    blockUntil(remove,!id?'Selecione uma instituição da lista para remover.':sources.includes(id)?'Esta instituição faz parte da estrutura inicial.':'');
    remove.title=sources.includes(id)?'Instituição vinculada à base do exercício':'Remover da montagem';
   };
   const refreshInstitutions=(id='')=>{
    list.replaceChildren(...available().map(key=>new Option(nameOf(key),key)));
    suggestions.replaceChildren(...available().map(key=>new Option(nameOf(key),nameOf(key))));
    list.value=id;updateActions();
   };
   refreshInstitutions();
   input.oninput=()=>{list.value=typedInstitution()||'';updateActions();};
   list.onchange=()=>{input.value=list.value?nameOf(list.value):'';updateActions();};
   remove.onclick=()=>{
    if(busy)return;
    const id=input.value.trim()?typedInstitution():list.value;
    if(!id||sources.includes(id))return;
    const reload=isMilitary&&party.value===id;
    if(!removeInstitution(id))return;
    input.value='';refreshInstitutions();refreshDestinations();
    if(reload)read();
    result.textContent='Instituição removida da montagem.';
   };
   form.onsubmit=event=>{
    event.preventDefault();
    if(busy||party.disabled)return;
    try{
     const id=addInstitution(input.value);
     input.value='';refreshInstitutions(id);refreshDestinations();party.value=id;
     if(isMilitary)read();
     result.textContent='Instituição adicionada à montagem local.';
    }catch(error){result.textContent=error.message;}
   };
   fieldset.append(legend,label,suggestions,actions,listLabel,result);form.append(fieldset);
   body.append(form,createAreaPicker(areaTools));
   const units=document.createElement('section');units.className='import-section';units.setAttribute('aria-labelledby','import-units-title');
   const unitsTitle=document.createElement('h3');unitsTitle.className='panel-heading';unitsTitle.id='import-units-title';unitsTitle.textContent='Criar unidades';
   const help=document.createElement('p');help.textContent='Baixe o CSV modelo e informe partido e localização. Em unidade, use nome ou sigla, como 18 BECmb, F41 Fragata ou ETA. Para tropas terrestres, também é possível preencher número, escalão, função e natureza separadamente.';
   model.textContent='CSV modelo';
   units.append(unitsTitle,help,model,partyLabel,fileLabel,status,details,add,save,persist);
   body.append(units);
   if(operatorImport)body.append(operatorImport);
  }else body.append(partyLabel,fileLabel,status,details,add,save,persist);
  dialog.append(body);
  document.querySelector('main').append(dialog);
  onPanelChange?.(true);
  if(operatorImport&&canSaveInitial&&new URLSearchParams(location.search).has('operadores')){
   requestAnimationFrame(()=>operatorImport.scrollIntoView({block:'start'}));
   const url=new URL(location.href);url.searchParams.delete('operadores');url.searchParams.delete('importar');history.replaceState(null,'',url);
  }
 }
 trigger.onclick=()=>open().catch(()=>{});
 if(new URLSearchParams(location.search).has('importar'))open().catch(()=>{});
}
