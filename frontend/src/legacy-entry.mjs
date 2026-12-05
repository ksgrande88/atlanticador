import {icon} from './viewer-icons.mjs';
for(const button of document.querySelectorAll('[data-icon]'))button.innerHTML=icon(button.dataset.icon);
const status=document.querySelector('#sync-status');status.textContent='Carregando o acervo AZUVER…';
document.querySelector('#user-name').textContent='Exploração · DIREx';
const map=L.map('map',{zoomControl:false,zoomSnap:.5,zoomDelta:.5}).setView([-15.7939,-47.8828],6);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map);
document.querySelector('#logout').onclick=()=>location.assign('/');
try{
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 const response=await fetch('/api/distribution/legacy',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
 const result=await response.json();if(!response.ok)throw Error(result.error||'Não foi possível carregar a AZUVER.');
 map.remove();history.replaceState(null,'',result.url);
 await import('./viewer.mjs');await import('./tutorial.mjs');await import('./about.mjs');
}catch(error){status.textContent=error.message;}
