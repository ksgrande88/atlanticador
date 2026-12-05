// One visible message, including above native modal dialogs. No focus changes.
let box,timer,currentKind;
function host(){
 if(box?.isConnected)return box;
 if(!document.querySelector('link[data-app-feedback]')){const css=document.createElement('link');css.rel='stylesheet';css.href='/src/feedback.css';css.dataset.appFeedback='';document.head.append(css);}
 box=document.createElement('div');box.id='app-feedback';box.setAttribute('popover','manual');box.setAttribute('role','alert');box.setAttribute('aria-live','assertive');document.body.append(box);return box;
}
export function showNotice(message,{kind='info'}={}){
 if(typeof document==='undefined')return;
 if(currentKind==='error'&&kind==='info'&&box?.matches(':popover-open'))return;
 const n=host();clearTimeout(timer);if(n.matches(':popover-open'))n.hidePopover();
 n.textContent=String(message);n.dataset.kind=kind;currentKind=kind;
 const scale=document.getElementById('graphic-scale')?.getBoundingClientRect();
 n.style.bottom=(scale&&scale.height?Math.max(16,innerHeight-scale.top+10):24)+'px';
 n.showPopover();n.getAnimations().forEach(a=>a.cancel());n.animate([{opacity:0,clipPath:'inset(100% 100% 0 0)'},{opacity:1,clipPath:'inset(0 0 0 0)'}],{duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:200,easing:'ease-out'});
 timer=setTimeout(()=>{if(n.matches(':popover-open'))n.hidePopover();currentKind=null;},5000);
}
export function showError(error){showNotice(error?.message||String(error),{kind:'error'});}
export function showWarning(message){showNotice(message,{kind:'warning'});}

/** Keep prerequisite help reachable by mouse, touch and keyboard. */
export function blockUntil(button, reason) {
 if(reason){
  button.dataset.blockedReason=reason;
  button.setAttribute('aria-disabled','true');
 }else{
  delete button.dataset.blockedReason;
  button.removeAttribute('aria-disabled');
 }
}
