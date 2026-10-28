// Keep editor stacking, but paint paired KML white casings below their actual line.
export function paintLayers(layers) {
  const reversed=[...layers].reverse();
  const result=[...reversed.filter(n=>n.kmzParty==='direx'),...reversed.filter(n=>n.kmzParty!=='direx')];
  const pairingKey=(n,name)=>JSON.stringify([n.parent,n.type,name]);
  const byName=new Map(layers.map(n=>[pairingKey(n,n.name),n]));
  for(const halo of layers) {
    if(!halo.kml||!['line','area'].includes(halo.type)||halo.style?.color?.toLowerCase()!=='#ffffff')continue;
    const name=String(halo.name).replace(/\s*\(contorno\)(?=\s*(?:·|$))/i,'');
    if(name===halo.name)continue;
    const core=byName.get(pairingKey(halo,name));
    if(!core?.kml||core.style?.color?.toLowerCase()==='#ffffff'||!(halo.style.width>core.style?.width))continue;
    const haloIndex=result.indexOf(halo),coreIndex=result.indexOf(core);
    if(haloIndex>coreIndex){result.splice(haloIndex,1);result.splice(result.indexOf(core),0,halo);}
  }
  return result;
}
