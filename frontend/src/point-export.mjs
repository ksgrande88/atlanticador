import {latLonToUtm,isUtmLatitudeSupported} from './utm.mjs';
import {SOURCE_LABELS} from './source-view.mjs';

// Input is the current display scene: party, search and layer flags are already applied.
// Always export anchors, never the temporary positions of dispersed symbols.
export function visiblePoints(scene,{include=()=>true,opacity=1}={}) {
  if(opacity<=0)return [];
  const nodes=new Map(scene.nodes.map(n=>[n.id,n])),visibility=new Map();
  function visible(node,seen=new Set()) {
    if(!node||seen.has(node.id))return false;
    if(visibility.has(node.id))return visibility.get(node.id);
    seen.add(node.id);
    const value=node.visible!==false&&(!node.parent||visible(nodes.get(node.parent),seen));
    visibility.set(node.id,value);return value;
  }
  const records=[];
  for(const feature of scene.features){
    const layer=nodes.get(feature.layerId);
    if(layer?.type!=='point'||!visible(layer)||layer.style?.opacity<=0)continue;
    const parents=[],seen=new Set([layer.id]);let parent=nodes.get(layer.parent),source=layer.kmzParty;
    while(parent&&!seen.has(parent.id)){
      seen.add(parent.id);source||=parent.kmzParty||parent.branch;
      if(!parent.branch)parents.unshift(parent.name);parent=nodes.get(parent.parent);
    }
    for(const [index,vertex] of (feature.vertices||[]).entries()){
      const [longitude,latitude]=vertex.coord||[];
      if(!Number.isFinite(longitude)||!Number.isFinite(latitude)||Math.abs(longitude)>180||Math.abs(latitude)>90||!include(vertex.coord))continue;
      const utm=isUtmLatitudeSupported(latitude)?latLonToUtm(latitude,longitude):null;
      records.push({source:SOURCE_LABELS[source]||source||'',name:feature.name||layer.name||'',path:parents.join(' / '),point:index+1,latitude,longitude,
        zone:utm?.zone??'',hemisphere:utm?.hemisphere??'',easting:utm?.easting??null,northing:utm?.northing??null});
    }
  }
  return records;
}

const textCell=value=>{
  let text=String(value??'');
  // Names and folder paths come from KMZ files. Quoting alone doesn't stop Excel formulas.
  if(/^[\s\u0000-\u001f]*[=+\-@]/u.test(text))text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
};
const numberCell=(value,digits)=>value==null?'':Number(value).toFixed(digits).replace('.',',');
export function pointsCSV(records) {
  const header=['Fonte','Nome','Camada','Ponto','Latitude (WGS84)','Longitude (WGS84)','Fuso UTM','Hemisfério UTM','Leste UTM (m)','Norte UTM (m)'];
  const rows=records.map(r=>[textCell(r.source),textCell(r.name),textCell(r.path),r.point,numberCell(r.latitude,6),numberCell(r.longitude,6),r.zone,textCell(r.hemisphere),numberCell(r.easting,2),numberCell(r.northing,2)].join(';'));
  return '\uFEFF'+[header.map(textCell).join(';'),...rows].join('\r\n')+'\r\n';
}
