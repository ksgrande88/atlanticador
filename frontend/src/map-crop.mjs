// Temporary screen rectangle. The map projection is not changed while picking it.
export function pickMapArea(map,{onComplete,onCancel,hintHost}) {
  const container=map.getContainer(),overlay=document.createElement('div'),rect=document.createElement('div'),hint=document.createElement('div'),message=document.createElement('span'),cancel=document.createElement('button');
  overlay.id='export-crop-overlay';overlay.setAttribute('aria-label','Desenhar área para exportação');rect.className='export-crop-rectangle';rect.hidden=true;hint.className='export-crop-hint';message.textContent='Arraste para selecionar a área da imagem. Esc cancela.';
  cancel.type='button';cancel.className='control';cancel.textContent='Cancelar recorte';hint.append(message,cancel);overlay.append(rect);(hintHost||overlay).append(hint);container.append(overlay);document.body.classList.add('is-export-cropping');
  const handlers=['dragging','scrollWheelZoom','doubleClickZoom','boxZoom','keyboard','touchZoom'].filter(name=>map[name]?.enabled());
  handlers.forEach(name=>map[name].disable());let start=null,pointer=null,done=false;
  const location=e=>{const bounds=container.getBoundingClientRect(),size=map.getSize();return {x:Math.round(Math.max(0,Math.min(size.x,e.clientX-bounds.left))),y:Math.round(Math.max(0,Math.min(size.y,e.clientY-bounds.top)))};};
  const region=(a,b)=>({x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(a.x-b.x),height:Math.abs(a.y-b.y)});
  function cleanup(){if(done)return;done=true;overlay.remove();hint.remove();document.body.classList.remove('is-export-cropping');handlers.forEach(name=>map[name].enable());document.removeEventListener('keydown',key,true);}
  function finish(value){cleanup();if(value)onComplete(value);else onCancel();}
  function key(e){if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();finish(null);}}
  document.addEventListener('keydown',key,true);cancel.onclick=()=>finish(null);
  overlay.onpointerdown=e=>{if(e.target.closest('button')||start||e.button!==0)return;e.preventDefault();e.stopPropagation();start=location(e);pointer=e.pointerId;overlay.setPointerCapture(pointer);rect.hidden=false;Object.assign(rect.style,{left:start.x+'px',top:start.y+'px',width:'0px',height:'0px'});};
  overlay.onpointermove=e=>{if(!start||pointer!==e.pointerId)return;e.preventDefault();const box=region(start,location(e));Object.assign(rect.style,{left:box.x+'px',top:box.y+'px',width:box.width+'px',height:box.height+'px'});};
  overlay.onpointerup=e=>{if(!start||pointer!==e.pointerId)return;e.preventDefault();e.stopPropagation();const box=region(start,location(e));start=null;pointer=null;if(box.width<80||box.height<60){rect.hidden=true;message.textContent='Selecione uma área maior (mínimo de 80 × 60 px).';return;}finish(box);};
  overlay.onpointercancel=()=>{start=null;pointer=null;rect.hidden=true;};
  return ()=>finish(null);
}
