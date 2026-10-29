// Display-only movements. Never mutate the source scene or its official geometry.
export function liveEditingScene(scene,{ids=[],movements=[],states=[]}={}){
 const status=new Map(states.map(s=>[s.id,s]));if(status.size)scene={...scene,nodes:scene.nodes.map(n=>status.has(n.officialId)?{...n,officialState:{...n.officialState,...status.get(n.officialId)}}:n)};
 const selected=new Set(ids),layers=new Map(scene.nodes.map(n=>[n.id,n])),deltas=new Map();
 for(const op of movements){
  if(!selected.has(op.element_id)||!Array.isArray(op.destination)||!op.destination.every(Number.isFinite))continue;
  const points=scene.features.filter(f=>layers.get(f.layerId)?.officialId===op.element_id).flatMap(f=>(f.rings?f.rings.flat():f.vertices).map(v=>v.coord));if(!points.length)continue;
  const anchor=[(Math.min(...points.map(p=>p[0]))+Math.max(...points.map(p=>p[0])))/2,(Math.min(...points.map(p=>p[1]))+Math.max(...points.map(p=>p[1])))/2];deltas.set(op.element_id,op.destination.map((v,i)=>v-anchor[i]));
 }
 if(!deltas.size)return scene;
 return {...scene,features:scene.features.map(source=>{const delta=deltas.get(layers.get(source.layerId)?.officialId);if(!delta)return source;const f=structuredClone(source);for(const vertex of f.rings?f.rings.flat():f.vertices)vertex.coord=vertex.coord.map((v,i)=>v+delta[i]);for(const [id,coord]of Object.entries(f.badges||{}))f.badges[id]=coord.map((v,i)=>v+delta[i]);return f;})};
}
