// A shared row for map tools. Folding never discards a tool's form or map state.
const entries=[];
let pending=false,clock=0,observer,drawingActive=false;
const folded=entry=>entry.box.classList.contains('is-collapsed')||entry.box.matches('.layers-panel:not(.is-open)');
export function foldDocksForMap(){
 for(const entry of entries)if(entry.box.isConnected&&!entry.box.closest('[hidden]'))entry.collapse(true);
 scheduleDockLayout();
}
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
 const drawing=Boolean(main.querySelector('.effect-map-drawing'));
 if(drawing&&!drawingActive)entries.find(entry=>entry.box.id==='layers-panel')?.collapse(true);
 drawingActive=drawing;
 const visible=entries.filter(entry=>{
  const shown=entry.box.isConnected&&!entry.box.closest('[hidden]');
  if(shown&&!entry.visible)entry.used=++clock;entry.visible=shown;
  return shown;
 });
 if(!visible.length){positionDrawHints(main);return;}
 const width=main.clientWidth-20,gap=8,icon=44,toolbar=main.querySelector('.cartographic-toolbar:not([hidden])'),catalogue=main.querySelector('.norm-carousel:not([hidden])'),catalogueWidth=toolbar&&catalogue?137:0,rail=toolbar?62+catalogueWidth:0;
 const attached=entry=>entry.box.id==='cartographic-editor'?rail:0;
 const preferred=entry=>entry.box.id==='cartographic-text'?196:entry.box.matches('.measure-panel')?230:parseFloat(getComputedStyle(main).getPropertyValue('--layer-width'))||330;
 let expanded=visible.filter(entry=>!folded(entry));
 const total=()=>visible.reduce((sum,entry)=>sum+(folded(entry)?icon:preferred(entry))+attached(entry),0)+gap*(visible.length-1);
 const newest=expanded.reduce((a,b)=>!a||b.used>a.used?b:a,null);
 while(expanded.length>3||(expanded.length>1&&total()>width)){
  const oldest=expanded.filter(entry=>entry!==newest).sort((a,b)=>a.used-b.used)[0];
  oldest.collapse(true);expanded=expanded.filter(entry=>entry!==oldest);
 }
 const compact=total()>width;
 // Camadas always occupies the first position, including when folded.
 visible.sort((a,b)=>(a.box.id==='layers-panel'?-1:b.box.id==='layers-panel'?1:entries.indexOf(a)-entries.indexOf(b)));
 let x=10,railY=10;
 function dock(entry,left,top,w,closed){const extra=attached(entry);if(extra&&catalogue)Object.assign(catalogue.style,{left:(left+w)+'px',top:top+'px',height:`calc(100% - ${top+8}px - var(--footer-height))`});place(entry.box,left,top,w,closed);if(extra){Object.assign(toolbar.style,{left:(left+w+catalogueWidth)+'px',top:top+'px',width:'62px',height:`calc(100% - ${top+8}px - var(--footer-height))`,maxHeight:`calc(100% - ${top+8}px - var(--footer-height))`,transform:'none'});}}
 for(const entry of visible){
  const {box}=entry,closed=folded(entry);
  if(box.parentElement!==main&&!box.parentElement.classList.contains('managed-dock-workspace'))box.parentElement.classList.add('managed-dock-workspace');
  let w=closed?icon:preferred(entry),top=10;
  if(compact){
   if(closed){if(x+icon+attached(entry)>main.clientWidth-10){x=10;railY+=icon+gap;}top=railY;}
   else{continue;}
  }
  dock(entry,x,top,w,closed);x+=w+attached(entry)+gap;
 }
 if(compact)for(const entry of expanded)dock(entry,10,railY+icon+gap,width-attached(entry),false); positionDrawHints(main);
}
function place(box,left,top,width,closed){
 box.style.position='absolute';box.style.left=left+'px';box.style.top=top+'px';box.style.width=width+'px';
 box.style.maxWidth=width+'px';box.style.minWidth='0';
 box.style.height=closed?'44px':box.matches('.measure-panel')?'auto':`calc(100% - ${top+8}px - var(--footer-height))`;
 box.style.maxHeight=`calc(100% - ${top+8}px - var(--footer-height))`;
}

// Drawing controls share the free map space to the right of the docked tools.
function positionDrawHints(main){
 const bounds=main.getBoundingClientRect(),margin=10,gap=8;
 const blockers=[...main.querySelectorAll('.managed-dock,.cartographic-toolbar,.norm-carousel')].filter(box=>!box.closest('[hidden]')&&getComputedStyle(box).visibility!=='hidden');
 const right=blockers.reduce((value,box)=>Math.max(value,box.getBoundingClientRect().right-bounds.left),0);
 for(const hint of main.querySelectorAll('.effect-draw-hint')){
  const free=main.clientWidth-right-gap-margin,beside=free>=220;
  Object.assign(hint.style,{boxSizing:'border-box',width:'max-content',maxWidth:Math.max(0,Math.min(620,beside?free:main.clientWidth-2*margin))+'px',transform:'none'});
  const width=hint.getBoundingClientRect().width;
  const left=Math.max(margin,Math.min(main.clientWidth-width-margin,Math.max((main.clientWidth-width)/2,beside?right+gap:margin)));
  hint.style.left=left+'px';
  // On narrow screens keep the controls below the folded dock headers.
  hint.style.top=beside||!blockers.length?'10px':'62px';
 }
}
