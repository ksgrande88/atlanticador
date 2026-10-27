const form=document.getElementById('login-form'),status=document.getElementById('login-status');
fetch('/api/session').then(response=>{if(response.ok)location.replace('/mapa');}).catch(()=>{});
form.addEventListener('submit',async event=>{
 event.preventDefault();const button=form.querySelector('button[type=submit]');button.disabled=true;button.textContent='Entrando…';status.hidden=true;
 try{
  const response=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:form.elements.username.value.trim(),password:form.elements.password.value})});
  const result=await response.json();if(!response.ok)throw Error(result.error||'Não foi possível entrar.');
  form.elements.password.value='';location.replace('/mapa');
 }catch(error){status.textContent=error instanceof TypeError?'Não foi possível conectar ao servidor. Tente novamente.':error.message;status.hidden=false;form.elements.password.value='';form.elements.password.focus();}
 finally{button.disabled=false;button.textContent='Entrar';}
});
