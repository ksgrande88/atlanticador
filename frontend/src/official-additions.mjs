import {textStyle} from './cartographic-text.mjs';
import {commandPointStyle} from './command-symbols.mjs';
import {styleDefaults} from './scene.mjs';
import {sanitizeSVG} from './assets.mjs';
import {effectSymbolPreview} from './effect-symbol-preview.mjs';
import {applyOfficialState} from './official-scene.mjs';

function imageAsset(asset){
  if(!asset)return null;
  const result=asset.type==='svg'?sanitizeSVG(asset.data):asset.type==='png'&&(/^(data:image\/png;base64,[A-Za-z0-9+/=]+|\/api\/map-symbol\/[a-f0-9]{32})$/.test(asset.data))?{...asset}:null;
  if(!result)throw Error('Símbolo oficial inválido.');
  if(asset.hostile)result.hostile=imageAsset(asset.hostile);
  return result;
}
function additionTemplate(item){
  const type=item.kind==='arrow'?'line':item.kind;
  if(!['point','line','area'].includes(type))throw Error('Tipo de geometria oficial inválido.');
  const points=item.coordinates;
  if(!Array.isArray(points)||!points.length||!points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90))throw Error('Geometria oficial inválida.');
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const style={...styleDefaults(),...(item.style||{}),custom:true,symbol:'circle',arrows:item.kind==='arrow'?(item.arrows||'end'):'none',dash:item.style?.dash?'7 5':''};
  if(type==='point'&&item.norm_symbol)Object.assign(style,commandPointStyle(item.norm_symbol,style.color,style.normSize,style.normRotation));
  if(type==='point'&&item.style?.textContent!==undefined)Object.assign(style,textStyle(item));
  if(type==='point'&&!item.norm_symbol&&item.style?.textContent===undefined){
    const svg=effectSymbolPreview({...item,affiliation:item.source==='direx'?item.affiliation:'azul'});
    style.image=sanitizeSVG(new XMLSerializer().serializeToString(svg));
    if(item.hostile_symbol_svg)style.image.hostile=sanitizeSVG(item.hostile_symbol_svg);
    style.symbol='image';style.calunga=true;style.sizeMode='screen';style.screenSize=44.8;
  }
  return {id:item.id,name:item.name,anchor:[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2],visual:item.visual,parts:[{kind:type,geometry:type==='area'?[points,...item.holes||[]]:type==='point'?[points]:[points],style}]};
}
export function appendTemplate(scene,template,state,{parent,prefix,source,confirmed=false}){
  if(!template.parts?.length)throw Error('Feição oficial sem geometria.');
  const own={version:2,nodes:[],features:[]};
  template.parts.forEach((part,index)=>{
    if(!['point','line','area'].includes(part.kind)||!part.geometry?.length||!part.geometry.every(ring=>ring.length&&ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))))throw Error('Geometria confirmada inválida.');
    const id=prefix+'-'+template.id+'-'+index;
    const style={...styleDefaults(),...part.style};if(style.image)style.image=imageAsset(style.image);
    own.nodes.push({id,parent,type:part.kind,name:template.name,visible:true,kml:true,kmzParty:source,kmzPath:confirmed?'Posicoes inimigas confirmadas':'Efeitos DIREx',officialId:template.id,confirmedEnemy:confirmed,effectLayer:!confirmed,style});
    const geometry=part.kind==='point'?[part.geometry.flat()]:part.geometry;
    if(part.kind==='area'){
      const rings=geometry.map((ring,r)=>ring.map((coord,v)=>({id:`${id}-r${r}-v${v}`,coord:[...coord]})));
      own.features.push({id:id+'-feature',layerId:id,name:template.name,description:confirmed?'Posicao inimiga confirmada pela DIREx.':'',rings,badges:{},twist:null});
    }else geometry.forEach((line,lineIndex)=>{const vertices=line.map((coord,v)=>({id:`${id}-l${lineIndex}-v${v}`,coord:[...coord]})),badges={};if(part.kind==='point'&&template.visual)badges[vertices[0].id]=[...template.visual];own.features.push({id:id+'-f'+lineIndex,layerId:id,name:template.name,description:confirmed?'Posicao inimiga confirmada pela DIREx.':'',vertices,badges,twist:null});});
  });
  const projected=applyOfficialState(own,[state]);scene.nodes.push(...projected.nodes);scene.features.push(...projected.features);
}
export function appendOfficialDetails(input,payload){
  const scene={...input,nodes:[...input.nodes],features:[...input.features]},source=payload.id,root='official-effects-'+source;
  if(payload.additions?.length)scene.nodes.push({id:root,parent:'branch-'+source,type:'group',name:'Efeitos DIREx',visible:true,kmzParty:source,effectLayer:true});
  const groups=new Set();
  for(const addition of payload.additions||[]){
    const {item,state}=addition,trigger=root+'-trigger-'+addition.triggerName,effect=root+'-'+addition.effectId;
    for(const [id,parent,name]of[[trigger,root,addition.triggerName],[effect,trigger,addition.effectName]])if(!groups.has(id)){groups.add(id);scene.nodes.push({id,parent,name,type:'group',visible:true,kmzParty:source,effectLayer:true});}
    const sub=effect+'-layer-'+(item.layer||(item.kind==='layer'?item.name:'Adições'));
    if(!groups.has(sub)){groups.add(sub);scene.nodes.push({id:sub,parent:effect,name:item.layer||(item.kind==='layer'?item.name:'Adições'),type:'group',visible:true,kmzParty:source,effectLayer:true});}
    if(item.kind!=='layer')appendTemplate(scene,additionTemplate(item),state,{parent:sub,prefix:'official-addition-'+source,source});
  }
  if(payload.confirmed?.length){
    const parent='official-confirmed-'+source;scene.nodes.push({id:parent,parent:'branch-'+source,type:'group',name:'Posicoes inimigas confirmadas',visible:true,kmzParty:source});
    for(const item of payload.confirmed)appendTemplate(scene,item.template||additionTemplate(item.addition),item.state,{parent,prefix:parent,source,confirmed:true});
  }
  return scene;
}
