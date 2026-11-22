// A shared row for map tools. Folding never discards a tool's form or map state.
const entries=[];
let pending=false,clock=0,observer;
const folded=entry=>entry.box.classList.contains('is-collapsed')||entry.box.matches('.layers-panel:not(.is-open)');
export function scheduleDockLayout(){
 if(pending)return;pending=true;
 requestAnimationFrame(()=>{pending=false;layout();});
}
export function registerDock(box,collapse){
 const entry={box,collapse,used:++clock,visible:false};entries.push(entry);
 box.classList.add('managed-dock');
 if(!observer){
  observer=new MutationObserver(scheduleDockLayout);
  observer.observe(document.querySelector('main')||document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden']});
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['style']});
  addEventListener('resize',scheduleDockLayout);
 }
 scheduleDockLayout();
 return ()=>{entry.used=++clock;scheduleDockLayout();};
}
function layout(){
 const main=document.querySelector('main');if(!main)return;
 const visible=entries.filter(entry=>{
  const shown=entry.box.isConnected&&!entry.box.closest('[hidden]');
  if(shown&&!entry.visible)entry.used=++clock;entry.visible=shown;
  return shown;
 });
 if(!visible.length)return;
 const width=main.clientWidth-20,gap=8,icon=44;
 const preferred=entry=>entry.box.matches('.measure-panel')?230:parseFloat(getComputedStyle(main).getPropertyValue('--layer-width'))||330;
 let expanded=visible.filter(entry=>!folded(entry));
 const total=()=>visible.reduce((sum,entry)=>sum+(folded(entry)?icon:preferred(entry)),0)+gap*(visible.length-1);
 const newest=expanded.reduce((a,b)=>!a||b.used>a.used?b:a,null);
 while(expanded.length>3||(expanded.length>1&&total()>width)){
  const oldest=expanded.filter(entry=>entry!==newest).sort((a,b)=>a.used-b.used)[0];
  oldest.collapse(true);expanded=expanded.filter(entry=>entry!==oldest);
 }
 const compact=total()>width;
 // Camadas always occupies the first position, including when folded.
 visible.sort((a,b)=>(a.box.id==='layers-panel'?-1:b.box.id==='layers-panel'?1:entries.indexOf(a)-entries.indexOf(b)));
 let x=10,railY=10;
 for(const entry of visible){
  const {box}=entry,closed=folded(entry);
  if(box.parentElement!==main&&!box.parentElement.classList.contains('managed-dock-workspace'))box.parentElement.classList.add('managed-dock-workspace');
  let w=closed?icon:preferred(entry),top=10;
  if(compact){
   if(closed){if(x+icon>main.clientWidth-10){x=10;railY+=icon+gap;}top=railY;}
   else{continue;}
  }
  place(box,x,top,w,closed);x+=w+gap;
 }
 if(compact)for(const entry of expanded)place(entry.box,10,railY+icon+gap,width,false);
}
function place(box,left,top,width,closed){
 box.style.position='absolute';box.style.left=left+'px';box.style.top=top+'px';box.style.width=width+'px';
 box.style.maxWidth=width+'px';box.style.minWidth='0';
 box.style.height=closed?'44px':box.matches('.measure-panel')?'auto':`calc(100% - ${top+8}px - var(--footer-height))`;
 box.style.maxHeight=`calc(100% - ${top+8}px - var(--footer-height))`;
}
