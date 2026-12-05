import {icon} from './viewer-icons.mjs';
const config=JSON.parse(document.querySelector('#scenario-entry-config').textContent);
document.body.classList.add('scenario-entry');
document.querySelectorAll('body > :not(header):not(main):not(script):not(link)').forEach(node=>node.hidden=true);
const map=L.map('map',{zoomControl:false,zoomSnap:.5,zoomDelta:.5,wheelPxPerZoomLevel:120}).setView([-15.7939,-47.8828],10);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map);
L.control.scale({position:'bottomright',imperial:false}).addTo(map);
for(const button of document.querySelectorAll('[data-icon]'))button.innerHTML=icon(button.dataset.icon);
document.querySelector('#user-name').textContent='Entre para acessar';
document.querySelector('#logout').textContent='Entrar';
document.querySelector('#sync-status').textContent='';
document.querySelector('#basemap').value='streets';
const dialog=document.createElement('dialog');dialog.className='scenario-entry-dialog export-dialog metal';dialog.setAttribute('aria-labelledby','entry-title');
const setup=!config.name;
dialog.innerHTML=`<header class="panel-heading"><h2 id="entry-title">${setup?'Administrador geral':'Entrar no exercício'}</h2></header><p>${config.demo?'Demonstração: cadastro e alterações valem somente nesta sessão.':setup?'Cadastre o primeiro administrador para começar seu cenário.':'Entre com sua conta.'}</p><form>
${setup?'<label>Nome do cenário<input name="name" required maxlength="100" value="Novo exercício"></label>':''}
<label>Login<input name="username" required autocomplete="username" placeholder="sgtciclano ou capbeltrano" maxlength="40"></label>
<label>Senha<input name="password" type="password" required autocomplete="${setup?'new-password':'current-password'}" ${setup?'minlength="12"':''} maxlength="128"></label>
${setup?'<label>Confirmar senha<input name="confirmation" type="password" required autocomplete="new-password" minlength="12" maxlength="128"></label><small>Use uma senha de pelo menos 12 caracteres.</small>':''}
<p role="alert"></p><div class="entry-buttons"><button class="control" type="button" data-back>Voltar</button><button class="control" type="submit">Entrar</button></div></form>`;
document.body.append(dialog);dialog.showModal();
dialog.addEventListener('cancel',event=>{event.preventDefault();location.assign('/inicio');});
dialog.querySelector('[data-back]').onclick=()=>location.assign('/inicio');
const form=dialog.querySelector('form'),message=dialog.querySelector('[role=alert]'),submit=form.querySelector('[type=submit]');
let csrf='';
async function post(path,data){const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json',...(csrf?{'X-CSRF-Token':csrf}:{})},body:JSON.stringify(data)});const result=await response.json();if(!response.ok)throw Error(result.error||'Não foi possível entrar.');return result;}
form.onsubmit=async event=>{
 event.preventDefault();message.textContent='';
 const values=Object.fromEntries(new FormData(form));
 if(setup&&values.password!==values.confirmation){message.textContent='As senhas precisam ser iguais.';form.elements.confirmation.focus();return;}
 submit.disabled=true;
 try{
  if(config.demo){await post('/api/demo/setup',values);location.replace('/mapa?importar=1&operadores=1');return;}
  if(csrf){await post('/api/password/change',{password:values.password});location.replace('/mapa');return;}
  if(setup)await post('/api/scenario/setup',{name:values.name,username:values.username,password:values.password});
  const result=await post('/api/login',{username:values.username,password:values.password});
  if(result.password_change_required){csrf=result.csrf;form.elements.username.disabled=true;form.elements.username.closest('label').hidden=true;form.elements.password.value='';form.elements.password.autocomplete='new-password';message.textContent='Defina sua nova senha para continuar.';submit.disabled=false;return;}
  location.replace(setup?'/mapa?importar=1&operadores=1':'/mapa');
 }catch(error){message.textContent=error.message;submit.disabled=false;}
};
window.atlanticadorEntry={getCenter:()=>map.getCenter(),getZoom:()=>map.getZoom()};
