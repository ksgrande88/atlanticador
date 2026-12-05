import {icon} from './viewer-icons.mjs';
import {showLegacyPreview} from './legacy-startup-map.mjs';
for(const button of document.querySelectorAll('[data-icon]'))button.innerHTML=icon(button.dataset.icon);
const status=document.querySelector('#sync-status');status.textContent='Carregando o acervo AZUVER…';
document.querySelector('#user-name').textContent='Exploração · DIREx';
document.querySelector('.viewer-release span').textContent='Versão 3.0';
showLegacyPreview();
document.querySelector('#logout').onclick=()=>location.assign('/');
try{
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 const response=await fetch('/api/distribution/legacy',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
 const result=await response.json();if(!response.ok)throw Error(result.error||'Não foi possível carregar a AZUVER.');
 const workspace=document.createElement('meta');
 workspace.name='atlanticador-workspace';
 workspace.content=result.workspace;
 document.head.append(workspace);
 history.replaceState(null,'',result.url);
 await import('./viewer.mjs');await import('./tutorial.mjs');await import('./about.mjs');
}catch(error){status.textContent=error.message;}
