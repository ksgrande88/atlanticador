// Delegation also covers buttons created later by dialogs and map tools.
const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href='/src/button-feedback.css';document.head.append(sheet);
document.addEventListener('click',event=>{
 const button=event.target.closest?.('button');if(!button||button.disabled||button.closest('[inert]'))return;
 button.getAnimations().filter(a=>a.animationName==='button-click-feedback').forEach(a=>a.cancel());
 button.classList.remove('is-clicked');void button.offsetWidth;button.classList.add('is-clicked');
 setTimeout(()=>button.classList.remove('is-clicked'),220);
},true);
