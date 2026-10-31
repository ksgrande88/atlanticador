// Apply absolute official state to an immutable imported baseline, never to the previous update.
export function applyOfficialState(baseline,states){
  const status=new Map(),bounds=new Map();
  const layers=new Map(baseline.nodes.map(node=>[node.id,node]));
  for(const state of states){
    if(status.has(state.id)||!Array.isArray(state.anchor)||state.anchor.length!==2||!state.anchor.every(Number.isFinite)||Math.abs(state.anchor[0])>180||Math.abs(state.anchor[1])>90||!Number.isInteger(state.revision)||state.revision<0||!Number.isInteger(state.damage)||state.damage<0||state.damage>100||!['operacional','degradado','recuperado','confirmado','neutralizado','bloqueado','destruido'].includes(state.condition))throw Error('Estado oficial invÃ¡lido.');
    status.set(state.id,state);
  }
  for(const feature of baseline.features){const id=layers.get(feature.layerId)?.officialId;if(!id)continue;const box=bounds.get(id)||[Infinity,Infinity,-Infinity,-Infinity];for(const vertex of feature.rings?feature.rings.flat():feature.vertices){const [x,y]=vertex.coord;box[0]=Math.min(box[0],x);box[1]=Math.min(box[1],y);box[2]=Math.max(box[2],x);box[3]=Math.max(box[3],y);}bounds.set(id,box);}
  for(const id of status.keys())if(!bounds.has(id))throw Error('Elemento oficial ausente na base importada.');
  const deltas=new Map([...status].map(([id,state])=>{const b=bounds.get(id);return [id,[state.anchor[0]-(b[0]+b[2])/2,state.anchor[1]-(b[1]+b[3])/2]];}));
  return {...baseline,nodes:baseline.nodes.map(node=>{const state=status.get(node.officialId);return state?{...node,officialState:{damage:state.damage,condition:state.condition,conditions:state.conditions||[],confirmed:!!state.confirmed,revision:state.revision,direxChanged:state.direxChanged},publicHistory:[...state.publicHistory]}:node;}),features:baseline.features.map(source=>{const delta=deltas.get(layers.get(source.layerId)?.officialId);if(!delta||!delta.some(Boolean))return source;const feature=structuredClone(source);for(const vertex of feature.rings?feature.rings.flat():feature.vertices)vertex.coord=vertex.coord.map((v,i)=>v+delta[i]);for(const [id,coord]of Object.entries(feature.badges||{}))feature.badges[id]=coord.map((v,i)=>v+delta[i]);return feature;})};
}
