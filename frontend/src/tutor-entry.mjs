const dialog=document.getElementById('tutor-entry-dialog');
const close=()=>{dialog.close();document.getElementById('login').focus();};
document.getElementById('tutor-entry-ready').addEventListener('click',close);
document.getElementById('tutor-instructions').addEventListener('click',()=>dialog.showModal());
dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
document.addEventListener('atl-password-change',()=>{if(dialog.open)dialog.close();});
fetch('/api/session').then(response=>{if(!response.ok)dialog.showModal();}).catch(()=>dialog.showModal());
