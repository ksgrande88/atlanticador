// Retain the SVG during a drag. Rebase only when the overscan is exhausted.
export function installPanTransition(map,layers,{redraw,margin=192,enabled=()=>true,beforePan=()=>{}}={}){
 let active=false,origin=null;
 const clear=()=>{for(const layer of layers)layer.style.transform='';};
 function begin(){if(!enabled())return;beforePan();active=true;origin=map.getCenter();}
 function move(){
  if(!active)return;
  const p=map.latLngToContainerPoint(origin),size=map.getSize(),x=p.x-size.x/2,y=p.y-size.y/2;
  if(Math.max(Math.abs(x),Math.abs(y))>margin){clear();redraw();origin=map.getCenter();return;}
  for(const layer of layers)layer.style.transform=`translate(${x}px,${y}px)`;
 }
 function finish(){if(!active)return;active=false;clear();redraw();}
 map.on('dragstart',begin);map.on('move',move);map.on('moveend',finish);
 map.on('zoomstart rotate resize',finish);
 return {get active(){return active;},finish};
}
