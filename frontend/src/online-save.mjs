import {geographyDraft} from './geography-workspace.mjs';
import {trackWorkspaceWrites,flushWorkspaceWrites} from './workspace-fetch.mjs';

const prefix=session=>`atlanticador.viewer.${session.user.login}.${session.user.party}.`;
const draftKey=(kind,session)=>JSON.stringify([kind,session.user.login,session.scenario_name||'AZUVER']);

// Restore once, before the viewer/editor read their per-visitor stores.
export async function restoreOnlineState(session){
 if(!session.exploration_only)return null;
 trackWorkspaceWrites();
 const marker=prefix(session)+'online-restored';
 const importsStore=geographyDraft(draftKey('online-imports',session));
 if(localStorage.getItem(marker))return {imports:await importsStore.read()||[]};
 const response=await fetch('/api/online/browser');
 if(!response.ok)throw Error('Não foi possível recuperar o trabalho salvo. Reabra o arquivo.');
 const saved=await response.json();
 if(saved){
  for(const [key,value] of Object.entries(saved.preferences))localStorage.setItem(prefix(session)+key,JSON.stringify(value));
  if(typeof saved.cartographyTitle==='string')localStorage.setItem(draftKey('cartography-title',session),saved.cartographyTitle);
  await geographyDraft(draftKey('cartography',session)).save(saved.cartography);
  await geographyDraft(draftKey('scenario-areas',session)).save(saved.areas);
  await importsStore.save(saved.imports);
 }
 localStorage.setItem(marker,'1');
 return saved;
}

export function persistOnlineImports(session,imports){
 if(!session.exploration_only)return;
 return geographyDraft(draftKey('online-imports',session)).save(structuredClone(imports));
}

export function installOnlineSave({session,snapshot,flush}){
 if(!session.exploration_only)return;
 const button=document.createElement('button');button.type='button';button.id='save-online';button.className='control metal';
 button.title='Baixar um arquivo para continuar este trabalho depois';
 button.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 2h13l4 4v16H3V2Z"/><path d="M7 2v7h10V2M7 22V14h10v8M14 4v3"/></svg><span>Salvar</span>';
 button.style.cssText='display:inline-flex;align-items:center;gap:6px;white-space:nowrap;min-height:36px;flex-shrink:0';
 const status=document.createElement('span');status.className='visually-hidden';status.setAttribute('role','status');
 // Explicit visually-hidden style avoids depending on a shared CSS class.
 status.style.cssText='position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)';
 document.querySelector('.game-clock').after(button,status);
 button.onclick=async()=>{
  button.disabled=true;button.setAttribute('aria-busy','true');button.querySelector('span').textContent='Salvando…';
  try{
   // Blur commits current text fields. Pending API writes are tracked by bindWorkspace.
   document.activeElement?.blur();
   await new Promise(resolve=>setTimeout(resolve,0));
   await flushWorkspaceWrites();
   await flush();
   await flushWorkspaceWrites();
   const preferences={};
   for(let i=0;i<localStorage.length;i++){
    const key=localStorage.key(i);if(!key.startsWith(prefix(session)))continue;
    const suffix=key.slice(prefix(session).length);if(suffix==='online-restored')continue;
    try{preferences[suffix]=JSON.parse(localStorage.getItem(key));}catch{}
   }
   const body={version:1,preferences,cartographyTitle:localStorage.getItem(draftKey('cartography-title',session)),...snapshot()};
   const response=await fetch('/api/online/save',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':session.csrf},body:JSON.stringify(body)});
   if(!response.ok){const result=await response.json();throw Error(result.error||'Não foi possível salvar.');}
   const url=URL.createObjectURL(await response.blob()),link=document.createElement('a');
   link.href=url;link.download=/filename="([^"]+)"/.exec(response.headers.get('Content-Disposition')||'')?.[1]||'Atlanticador.atlanticador.zip';
   document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
   status.textContent='Arquivo enviado para download. Guarde-o para continuar depois.';
   button.querySelector('span').textContent='Salvo ✓';
  }catch(error){status.textContent=error.message;alert(error.message);button.querySelector('span').textContent='Tentar salvar';}
  finally{button.disabled=false;button.removeAttribute('aria-busy');setTimeout(()=>{if(!button.disabled)button.querySelector('span').textContent='Salvar';},2500);}
 };
}
