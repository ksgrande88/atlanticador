export function installBoxSelection({map,enabled,complete}){
 const container=map.getContainer();let start=null,rectangle=null,dragged=false,restoreDrag=false,suppress=false;
 function down(event){if(!enabled()||event.button!==0||event.target.closest('.leaflet-marker-icon'))return;const p=map.mouseEventToContainerPoint(event);start={x:p.x,y:p.y,ctrl:event.ctrlKey||event.metaKey,shift:event.shiftKey};restoreDrag=map.dragging.enabled();map.dragging.disable();dragged=false;}
 function move(event){if(!start)return;const p=map.mouseEventToContainerPoint(event);if(!dragged&&Math.hypot(p.x-start.x,p.y-start.y)<5)return;dragged=true;event.preventDefault();if(!rectangle){rectangle=document.createElement('div');rectangle.className='cartographic-marquee';container.append(rectangle);}Object.assign(rectangle.style,{left:Math.min(start.x,p.x)+'px',top:Math.min(start.y,p.y)+'px',width:Math.abs(p.x-start.x)+'px',height:Math.abs(p.y-start.y)+'px'});}
 function cancel(){rectangle?.remove();rectangle=null;start=null;if(restoreDrag)map.dragging.enable();restoreDrag=false;}
 function up(event){if(!start)return;const p=map.mouseEventToContainerPoint(event),from=start;if(dragged){suppress=true;setTimeout(()=>{suppress=false;},0);complete([Math.min(from.x,p.x),Math.min(from.y,p.y),Math.max(from.x,p.x),Math.max(from.y,p.y)],from.ctrl?'toggle':from.shift?'add':'replace');}cancel();}
 container.addEventListener('mousedown',down,true);document.addEventListener('mousemove',move);document.addEventListener('mouseup',up);window.addEventListener('blur',cancel);
 return {cancel,suppressClick:()=>suppress};
}
