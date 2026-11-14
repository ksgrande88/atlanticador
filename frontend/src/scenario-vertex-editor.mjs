export function editScenarioVertices(map, area, style, apply) {
  const draft=structuredClone(area);
  const overlay=L.layerGroup().addTo(map);
  const polygons=draft.features.map(feature=>L.polygon(feature.rings.map(ring=>
    ring.map(({coord:[lng,lat]})=>[lat,lng])),{...style,fillColor:style.color,weight:3,interactive:false}).addTo(overlay));
  const hint=document.createElement('div');
  hint.className='effect-draw-hint metal';
  const status=document.createElement('span');status.setAttribute('role','status');
  status.textContent='Arraste um vértice para mover. Passe sobre o meio de uma aresta e clique em + para inserir.';
  const tools=document.createElement('div');
  hint.append(status,tools);map.getContainer().parentElement.append(hint);
  const container=map.getContainer();
  container.classList.add('scenario-vertex-editing');
  const handles=L.layerGroup().addTo(overlay);
  const midpoint=L.marker([0,0],{icon:L.divIcon({className:'scenario-edge-add',html:'+',iconSize:[20,20]}),
    title:'Inserir vértice',zIndexOffset:2000});
  const latlng=({coord:[lng,lat]})=>[lat,lng];
  const redraw=index=>polygons[index].setLatLngs(draft.features[index].rings.map(ring=>ring.map(latlng)));
  let edge, midpoints=[], dragging=false, closed=false;
  function refresh(){
    if(dragging)return;
    handles.clearLayers();midpoint.remove();edge=null;midpoints=[];
    const viewport=map.getSize(), occupied=new Set();
    const visible=p=>p.x>=0&&p.y>=0&&p.x<=viewport.x&&p.y<=viewport.y;
    draft.features.forEach((feature,index)=>feature.rings.forEach(ring=>{
      const points=ring.map(vertex=>map.latLngToContainerPoint(latlng(vertex)));
      ring.forEach((vertex,i)=>{
        const point=points[i],next=points[(i+1)%points.length];
        const center=point.add(next).divideBy(2);
        if(point.distanceTo(next)>=24&&visible(center))midpoints.push({ring,index,i,center});
        if(!visible(point))return;
        const cell=Math.floor(point.x/9)+':'+Math.floor(point.y/9);
        if(occupied.has(cell))return;
        occupied.add(cell);
        const marker=L.marker(latlng(vertex),{draggable:true,title:'Mover vértice',
          icon:L.divIcon({className:'scenario-vertex-handle',iconSize:[10,10]})}).addTo(handles);
        marker.on('dragstart',()=>{dragging=true;midpoint.remove();container.classList.add('scenario-vertex-dragging');});
        marker.on('drag',()=>{
          const {lng,lat}=marker.getLatLng();
          vertex.coord=[Math.max(-180,Math.min(180,lng)),Math.max(-85.051129,Math.min(85.051129,lat))];
          redraw(index);
        });
        marker.on('dragend',()=>{dragging=false;container.classList.remove('scenario-vertex-dragging');refresh();});
      });
    }));
  }
  function hover(event){
    if(dragging||event.target.closest('.scenario-edge-add'))return;
    const cursor=map.mouseEventToContainerPoint(event);
    let closest, distance=12;
    for(const candidate of midpoints){
      const gap=candidate.center.distanceTo(cursor);
      if(gap<distance){closest=candidate;distance=gap;}
    }
    if(closest===edge)return;
    edge=closest;
    if(edge)midpoint.setLatLng(map.containerPointToLatLng(edge.center)).addTo(overlay);
    else midpoint.remove();
  }
  midpoint.on('click',()=>{
    if(!edge)return;
    const {ring,i,index,center}=edge, {lng,lat}=map.containerPointToLatLng(center);
    ring.splice(i+1,0,{coord:[lng,lat]});redraw(index);refresh();
  });
  function cleanup(){
    if(closed)return;
    closed=true;
    container.removeEventListener('pointermove',hover);
    container.classList.remove('scenario-vertex-editing','scenario-vertex-dragging');
    map.off('moveend rotateend resize',refresh);
    document.removeEventListener('keydown',key);
    overlay.remove();hint.remove();
  }
  function key(event){if(event.key==='Escape')cleanup();}
  for(const [label,action] of [['Aplicar vértices',()=>{
    const rings=draft.features.map(feature=>feature.rings.map(ring=>ring.map(vertex=>vertex.coord)));
    try{
      const result=polygonClipping.union(rings);
      if(!result.length)throw Error();
      cleanup();apply(draft);
    }catch{status.textContent='Confira o contorno da área antes de aplicar.';}
  }],['Cancelar',cleanup]]){
    const button=document.createElement('button');button.type='button';button.className='control';
    button.textContent=label;button.onclick=action;tools.append(button);
  }
  container.addEventListener('pointermove',hover);
  map.on('moveend rotateend resize',refresh);
  refresh();
  document.addEventListener('keydown',key);
  return cleanup;
}
