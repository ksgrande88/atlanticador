import {showError} from './feedback.mjs';
import {readMapFile} from './exchange.mjs';

// Local cartographic imports never write to the official situation.
export function installMapImport({trigger,sources,onImport}){
 let dialog;
 async function open(){
  const response=await fetch('/api/control/status');
  if(!response.ok||!(await response.json()).can_import)return;
  dialog?.close();dialog?.remove();dialog=document.createElement('dialog');
  dialog.className='confrontation-dialog confrontation-import metal';dialog.setAttribute('aria-label','Importar');
  const heading=document.createElement('header');heading.className='panel-heading dock-heading';
  const title=document.createElement('h2');title.textContent='Importar';
  const close=document.createElement('button');close.type='button';close.className='control dock-close';close.setAttribute('aria-label','Fechar Importar');
  close.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6 18 18M18 6 6 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';close.onclick=()=>dialog.close();heading.append(title,close);
  const file=document.createElement('input');file.type='file';file.accept='.kmz,.kml,.geojson,.json';file.setAttribute('aria-label','Arquivo para importar');
  const party=document.createElement('select');party.setAttribute('aria-label','Camada de destino');for(const source of sources)party.add(new Option(source==='direx'?'DIREx':source==='azul'?'Azul':'Vermelho',source));
  const status=document.createElement('p');status.setAttribute('role','status');status.textContent='Rascunho local · sem publicação';
  const add=document.createElement('button');add.type='button';add.className='control';add.textContent='Adicionar ao mapa';add.disabled=true;let incoming=null,busy=false;
  file.onchange=async()=>{incoming=null;add.disabled=true;if(!file.files[0])return;busy=true;status.textContent='Lendo arquivo…';try{incoming=await readMapFile(file.files[0],{background:true});status.textContent=`${incoming.scene.features.length} feições · ${incoming.warnings.length} avisos`;add.disabled=!incoming.scene.features.length;}catch(error){showError(error);status.textContent='';}finally{busy=false;}};
  add.onclick=()=>{if(!incoming||busy)return;onImport(incoming.scene,file.files[0].name,party.value);dialog.close();};
  const fileLabel=document.createElement('label'),partyLabel=document.createElement('label');fileLabel.className=partyLabel.className='confrontation-field';fileLabel.append('Arquivo',file);partyLabel.append('Destino',party);dialog.append(heading,fileLabel,partyLabel,status,add);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
 }
 trigger.onclick=()=>open().catch(()=>{});
 if(new URLSearchParams(location.search).has('importar'))open().catch(()=>{});
}
