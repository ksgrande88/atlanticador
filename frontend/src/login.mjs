const form=document.getElementById('login-form'),status=document.getElementById('login-status');
let loginSession=null;
const landing=user=>['direx','tutor'].includes(user?.party)?'/direx':'/mapa';
fetch('/api/session').then(async response=>{if(response.ok)await enter(await response.json());}).catch(()=>{});
form.addEventListener('submit',async event=>{
 event.preventDefault();const button=form.querySelector('button[type=submit]');button.disabled=true;button.textContent='Entrando…';status.hidden=true;
 try{
  const response=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:form.elements.username.value.trim(),password:form.elements.password.value})});
  const result=await response.json();if(!response.ok)throw Error(result.error||'Não foi possível entrar.');
  form.elements.password.value='';await enter(result);
 }catch(error){status.textContent=error instanceof TypeError?'Não foi possível conectar ao servidor. Tente novamente.':error.message;status.hidden=false;form.elements.password.value='';form.elements.password.focus();}
 finally{button.disabled=false;button.textContent='Entrar';}
});

async function enter(result){
 if(!result.password_change_required){location.replace(landing(result.user));return;}
 loginSession=result;document.dispatchEvent(new Event('atl-password-change'));
 let dialog=document.getElementById('password-change-dialog');
 if(!dialog){
  const style=document.createElement('link');style.rel='stylesheet';style.href='/src/party-entry.css';document.head.append(style);
  dialog=document.createElement('dialog');dialog.id='password-change-dialog';dialog.setAttribute('aria-labelledby','password-change-title');
  dialog.innerHTML='<h2 id="password-change-title">TROCA DE SENHA OBRIGATÓRIA</h2><p>Escolha uma senha pessoal de 8 a 128 caracteres, diferente da atual. O acesso ao mapa será liberado após a troca.</p><form id="password-change-form"><label for="new-password">Nova senha</label><input id="new-password" type="password" name="password" autocomplete="new-password" minlength="8" maxlength="128" required><label for="repeat-password">Repita a nova senha</label><input id="repeat-password" type="password" name="confirmation" autocomplete="new-password" minlength="8" maxlength="128" required><p id="password-change-status" role="alert"></p><div class="password-change-actions"><button type="button" id="password-change-exit">Sair</button><button type="submit">Salvar nova senha</button></div></form>';
  document.body.append(dialog);dialog.addEventListener('cancel',e=>e.preventDefault());
  document.getElementById('password-change-exit').onclick=async()=>{await fetch('/api/logout',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':loginSession.csrf},body:'{}'});location.reload();};
  document.getElementById('password-change-form').onsubmit=async event=>{
   event.preventDefault();const change=event.currentTarget,message=document.getElementById('password-change-status'),submit=change.querySelector('[type=submit]');message.textContent='';
   if(change.elements.password.value!==change.elements.confirmation.value){message.textContent='As senhas não coincidem.';return;}
   submit.disabled=true;submit.textContent='Salvando…';try{
    const response=await fetch('/api/password/change',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':loginSession.csrf},body:JSON.stringify({password:change.elements.password.value})});
    const result=await response.json();if(!response.ok)throw Error(result.error||'Não foi possível trocar a senha.');change.reset();location.replace(landing(result.user));
   }catch(e){message.textContent=e.message;}finally{submit.disabled=false;submit.textContent='Salvar nova senha';}
  };
 }
 if(!dialog.open)dialog.showModal();
}
