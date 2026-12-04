import {commandLabelLines,commandAreaPresentation,paintAreaEchelon,paintCommandLine,pathLength,pathPosition,corridor} from './command-symbols.mjs';
import {simplifyScreen,intersectsViewport} from './render-geometry.mjs';
import {friendlyFrame,hostileFrame,friendlySymbol} from './hostile-symbol.mjs';
import {conditionLabels} from './unit-conditions.mjs';
import {hostileSymbol} from './hostile-symbol.mjs';
import {paintLayers} from './render-order.mjs';
import {featureHover} from './feature-hover.mjs';
import { orderedLayers, visibleNode, verticesOf } from './scene.mjs';
import { presentation } from './model.mjs';
import { symbolSVG } from './symbols.mjs';
import { pathD } from './geometry.mjs';
import { svgURL } from './assets.mjs';
const NS='http://www.w3.org/2000/svg';
export function svg(tag, attrs={}, text) {
  const n=document.createElementNS(NS,tag);
  for(const [k,v] of Object.entries(attrs))if(v!==undefined&&v!==null)n.setAttribute(k,v);
  if(text!==undefined)n.textContent=text;
  return n;
}
export function selectionFrame({class:className='selection-envelope',...geometry}){
 const group=svg('g',{class:className,'pointer-events':'none'});
 for(const [stroke,width]of [['#fff',6],['#000',2.5]])group.append(svg('rect',{...geometry,fill:'none',stroke,'stroke-width':width,'stroke-dasharray':'10 6','stroke-linecap':'round','stroke-linejoin':'round'}));
 return group;
}
export function pixelSize(coord, metres, map) {return Math.max(3,Math.min(4096,metres/(40075016.686*Math.cos(coord[1]*Math.PI/180)/(256*2**map.getZoom()))));}
export class Renderer {
  constructor(map,root,overlay,{onAssetReady=()=>{}}={}){this.map=map;this.root=root;this.overlay=overlay;this.bounds=new Map();this.assetCache=new WeakMap();this.hostileCache=new WeakMap();this.friendlyCache=new WeakMap();this.frameCache=new WeakMap();this.calungaCache=new WeakMap();this.onAssetReady=onAssetReady;this.geometryCache=new WeakMap();this.layerCache=new Map();}
  imageURL(asset,color){let cache=this.assetCache.get(asset);if(!cache||cache.color!==color){cache={color,url:asset.type==='svg'?svgURL(asset,color):asset.data};this.assetCache.set(asset,cache);}return cache.url;}
  displayImage(asset, affiliation) {
    if(!affiliation)return asset;
    const hostile=affiliation===true||affiliation==='vermelho';
    if(!hostile){let cached=this.friendlyCache.get(asset);if(!cached){cached={asset:null};this.friendlyCache.set(asset,cached);friendlySymbol(asset).then(result=>{cached.asset=result;this.onAssetReady();}).catch(()=>{});}return cached.asset||asset;}
    let cached=this.hostileCache.get(asset);
    if(!cached){
      cached={asset:null,status:'pending'};this.hostileCache.set(asset,cached);
      hostileSymbol(asset.hostile||asset).then(result=>{cached.asset=result;cached.status=result?'ready':'unsupported';this.onAssetReady();}).catch(()=>{cached.status='unavailable';});
    }
    return cached.asset||asset;
  }
  isCalungaStyle(style){
    if(style?.normPoint||style?.textContent!==undefined)return false;
    if(style?.symbol==='calunga'||style?.calunga===true)return true;
    const asset=style?.symbol==='image'&&style.image;
    if(!asset)return false;
    if(this.calungaCache.has(asset))return this.calungaCache.get(asset);
    this.calungaCache.set(asset,false);
    const image=new Image();image.onload=()=>{try{
      const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
      const context=canvas.getContext('2d');context.drawImage(image,0,0);
      const pixels=context.getImageData(0,0,canvas.width,canvas.height).data;
      const frame=friendlyFrame(pixels,canvas.width,canvas.height);
      this.calungaCache.set(asset,!!frame||!!hostileFrame(pixels,canvas.width,canvas.height));this.onAssetReady();
    }catch{this.calungaCache.set(asset,false);}};
    image.src=asset.type==='svg'?svgURL(asset):asset.data;
    return false;
  }
  frameBox(asset){
    if(!asset)return null;if(this.frameCache.has(asset))return this.frameCache.get(asset);this.frameCache.set(asset,null);const image=new Image();image.src=asset.type==='svg'?svgURL(asset):asset.data;image.onload=()=>{try{const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;const context=canvas.getContext('2d');context.drawImage(image,0,0);const data=context.getImageData(0,0,canvas.width,canvas.height).data;let left=canvas.width,top=canvas.height,right=0,bottom=0;for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){const i=(y*canvas.width+x)*4,r=data[i],g=data[i+1],b=data[i+2];if(data[i+3]>100&&Math.max(r,g,b)-Math.min(r,g,b)>50&&(b-r>35||r-g>35)){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}}if(right>left&&bottom>top)this.frameCache.set(asset,{left:left/canvas.width,top:top/canvas.height,right:(right+1)/canvas.width,bottom:(bottom+1)/canvas.height});else this.frameCache.set(asset,false);this.onAssetReady();}catch{this.frameCache.set(asset,false);this.onAssetReady();}};image.onerror=()=>{this.frameCache.set(asset,false);this.onAssetReady();};return null;
  }
  project=c=>{const p=this.map.latLngToContainerPoint([c[1],c[0]]);return {x:p.x,y:p.y};};
  unproject=p=>{const c=this.map.containerPointToLatLng([p.x,p.y]);return [c.lng,c.lat];};
  render(scene,{observer,selection,editId,vertexMode,filter='',activeVertex,preview=[],cullOffscreen=false,featureScale=1,featureOpacity=1,editingIds=new Set(),spiderPositions=new Map(),overscan=256,assetRevision=0}){
    this.bounds.clear();this.overlay.replaceChildren();const painted=[];
    const blueWidths=[];
    let sampled=0;for(const node of scene.nodes){if(node.kmzParty!=='azul'||node.type!=='point'||node.style?.symbol!=='image')continue;if(sampled++>=12)break;if(!this.isCalungaStyle(node.style))continue;const frame=this.frameBox(node.style.image);if(frame)blueWidths.push((node.style.screenSize??44.8)*(frame.right-frame.left));}
    blueWidths.sort((a,b)=>a-b);const standardRedFrame=blueWidths.length?blueWidths[Math.floor(blueWidths.length/2)]:44.8*.68;

    const defs=svg('defs');painted.push(defs);const viewport=this.map.getSize(),raised=[];
    const lookup=new Map(scene.nodes.map(n=>[n.id,n])),byParent=new Map(),visibility=new Map();
    for(const node of scene.nodes){const list=byParent.get(node.parent)||[];list.push(node);byParent.set(node.parent,list);}
    const visible=node=>{if(visibility.has(node.id))return visibility.get(node.id);const value=!!node.visible&&(!node.parent||!!lookup.get(node.parent)&&visible(lookup.get(node.parent)));visibility.set(node.id,value);return value;};
    const walk=parent=>(byParent.get(parent)||[]).flatMap(n=>n.type==='group'?walk(n.id):visible(n)?[n]:[]);
    const layers=walk(null);
    const featuresByLayer=new Map();for(const f of scene.features){if(!featuresByLayer.has(f.layerId))featuresByLayer.set(f.layerId,[]);featuresByLayer.get(f.layerId).push(f);}
    for(const layer of paintLayers(layers)) {
      const base=layer.source?presentation(layer.source,observer):null;
      const s={...layer.style,...(base&&!layer.style.custom?{color:base.color,fill:base.fill}: {})};
      const features=featuresByLayer.get(layer.id)||[],cacheable=!selection.size&&!editId&&!preview.length&&!spiderPositions.size&&!(base?.estimated&&layer.type==='area');
      const {image,...styleKey}=s,center=this.map.getCenter?.()||{lat:0,lng:0},signature=JSON.stringify([styleKey,layer.name,layer.officialState,layer.publicHistory,center.lat,center.lng,this.map.getZoom?.()??0,this.map.getBearing(),viewport.x,viewport.y,featureScale,featureOpacity,filter,assetRevision,standardRedFrame,editingIds.has(layer.officialId)]);
      const cached=this.layerCache.get(layer.id);
      if(cacheable&&cached?.signature===signature&&cached.image===image&&cached.features.length===features.length&&features.every((f,i)=>f===cached.features[i])){painted.push(cached.group);for(const [id,points]of cached.bounds)this.bounds.set(id,points);continue;}
      const group=svg('g',{'data-layer':layer.id,opacity:layer.type==='point'||editingIds.has(layer.officialId)?1:featureOpacity});painted.push(group);
      for(const f of features) {
        if(filter&&!`${f.name} ${layer.name}`.toLocaleLowerCase().includes(filter.toLocaleLowerCase()))continue;
        const selected=selection.get(f.id),points=[];
        const common={'data-fid':f.id,'data-official-id':layer.officialId,'data-hit':'feature',tabindex:0,role:'button','aria-label':f.name};
        const title=()=>svg('title',{},featureHover(f,layer));
        if(layer.type==='point') {
          for(const v of f.vertices) {
            const anchor=this.project(v.coord),naturalBadge=this.project(f.badges[v.id]||v.coord),pointKey=f.id+'/'+v.id,spider=spiderPositions.get(pointKey),badge=spider||naturalBadge;
            // Cull before decoding/converting assets: offscreen troops need no image work.
            const preliminaryMargin=Math.max(overscan,(s.screenSize??32)*(s.size??6000)/6000*featureScale*4);
            if(cullOffscreen&&(badge.x < -preliminaryMargin||badge.y < -preliminaryMargin||badge.x > viewport.x+preliminaryMargin||badge.y > viewport.y+preliminaryMargin))continue;
            const pointTarget=spider?svg('g',{class:'spider-expanded',opacity:1}):group;if(spider)raised.push(pointTarget);
            const imageAsset=s.symbol==='image'&&s.image?this.displayImage(s.image,s.symbolAffiliation):null;
            const naturalWidth=s.sizeMode==='screen'?(s.screenSize??32)*s.size/6000:pixelSize(v.coord,s.size,this.map);
            const redCalunga=(layer.kmzParty==='vermelho'||s.symbolAffiliation==='vermelho')&&this.isCalungaStyle(s);
            // Normalize the colored frame, since designation and echelon change the SVG bounds.
            const sizeFrame=imageAsset&&(s.groundFrame||redCalunga)?this.frameBox(imageAsset):null;
            const frameWidth=s.groundFrame?naturalWidth:standardRedFrame*(s.size/6000);
            const normalizedWidth=sizeFrame?frameWidth/Math.max(.05,sizeFrame.right-sizeFrame.left):naturalWidth;
            const baseWidth=(layer.kml&&!(s.symbol==='image'&&s.image)?Math.min(normalizedWidth,12):normalizedWidth)*featureScale,w=baseWidth*(spider?.scale??1)*(s.stretchX||1),h=baseWidth*(spider?.scale??1)*(s.stretchY||1)/(s.symbol==='image'&&s.image?imageAsset.ratio:s.symbol==='circle'?1:72/70);
            const margin=Math.max(w,h)/2+32+overscan;if(cullOffscreen&&(w<=0||badge.x < -margin||badge.y < -margin||badge.x > viewport.x+margin||badge.y > viewport.y+margin))continue;
            if(spider&&s.symbol!=='calunga'){
              const d=`M${anchor.x},${anchor.y}L${badge.x},${badge.y}`;
              pointTarget.append(svg('path',{d,class:'spider-leg-halo',stroke:'#fff','stroke-width':3,opacity:.85,fill:'none','pointer-events':'none'}),svg('path',{d,class:'spider-leg',stroke:'#24394d','stroke-width':1.25,fill:'none','pointer-events':'none'}),svg('circle',{cx:anchor.x,cy:anchor.y,r:2.5,fill:'#e3bc7e',stroke:'#24394d','stroke-width':1,'pointer-events':'none'}));
            }
            const angle=(Number(s.rotation)+this.map.getBearing())*Math.PI/180;
            const corner=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([x,y])=>({x:badge.x+x*Math.cos(angle)-y*Math.sin(angle),y:badge.y+x*Math.sin(angle)+y*Math.cos(angle)}));
            points.push(...corner,anchor);
            if(s.symbol==='calunga'||s.calunga) {
              const leader=svg('path',{d:`M${anchor.x},${anchor.y}L${badge.x},${badge.y}`,stroke:s.color,'stroke-width':1.5,opacity:s.opacity,fill:'none',...common,'data-hit':'whole','data-vid':v.id});pointTarget.append(leader);
              const hit=svg('path',{d:leader.getAttribute('d'),stroke:'transparent','stroke-width':14,fill:'none',...common,'data-hit':'whole','data-vid':v.id});pointTarget.append(hit);
              pointTarget.append(svg('circle',{cx:anchor.x,cy:anchor.y,r:12,fill:'transparent',...common,'data-hit':'whole','data-vid':v.id}));
              pointTarget.append(svg('circle',{cx:anchor.x,cy:anchor.y,r:4,fill:s.color,opacity:s.opacity,stroke:'#fff','stroke-width':1.5,...common,'data-hit':'whole','data-vid':v.id}));
            }
            const calunga=this.isCalungaStyle(s);
            const holder=svg('g',{class:'point-symbol','data-calunga':calunga?'true':'false','data-point-key':pointKey,'data-origin-x':naturalBadge.x,'data-origin-y':naturalBadge.y,'data-point-width':baseWidth,'data-point-height':baseWidth/(s.symbol==='image'&&s.image?imageAsset.ratio:1),'data-point-opacity':s.opacity,opacity:s.opacity,transform:`translate(${badge.x} ${badge.y-(s.normAnchor==='bottom'?h/2:0)}) rotate(${Number(s.rotation)+this.map.getBearing()})`,...common,'data-hit':s.symbol==='calunga'||s.calunga?'symbol':'feature','data-vid':v.id});
            holder.append(title());
            if(s.symbol==='image'&&s.image){
              const image=svg('image',{'data-affiliation-frame':imageAsset.affiliation,href:this.imageURL(imageAsset,s.color),x:-w/2,y:-h/2,width:w,height:h,'pointer-events':'visiblePainted'});
              if(s.image.data.startsWith('/api/icons/'))image.addEventListener('error',()=>{image.remove();holder.append(svg('path',{d:'M0-5 5 0 0 5-5 0Z',fill:'none',stroke:'#314c65','stroke-width':1.5}));holder.querySelector('title').textContent+=' · símbolo indisponível na origem';},{once:true});
              holder.append(image);
            }
            else if(s.symbol==='circle')holder.append(svg('circle',{r:w/2,fill:layer.kml?'none':s.color,stroke:layer.kml?'#314c65':'#fff','stroke-width':1.5}));
            else {
              const icon=svg('g',{transform:`translate(${-w/2} ${-h/2}) scale(${w/72} ${h/70})`});
              const source={id:f.id+'-'+v.id,party:layer.source?.party||observer,kind:layer.source?.kind||(observer==='direx'?'intervention':'position'),nature:s.nature,echelon:s.echelon};
              icon.innerHTML=symbolSVG(source,observer,{color:s.color,fill:base?.estimated?'#f3f3ee':s.fill});holder.append(icon);
            }
            pointTarget.append(holder);const frame=layer.officialState?.direxChanged||layer.officialState?.revision>0||layer.officialState?.damage||conditionLabels(layer.officialState||'')?this.frameBox(imageAsset):null;const fw=frame?w*(frame.right-frame.left):w,fh=frame?h*(frame.bottom-frame.top):h,fx=frame?badge.x-w/2+w*frame.right:badge.x+w/2,fy=frame?badge.y-h/2+h*frame.top:badge.y-h/2;if(!imageAsset||this.frameCache.get(imageAsset)!==null)this.conditionBadge(pointTarget,layer,fx+2,fy,featureScale,fw,fh,imageAsset?.affiliation==='hostile-ground');
            if(!s.normPoint&&!calunga&&s.labelScale!==0&&(spider||(w>22&&f.vertices.length===1)))pointTarget.append(svg('text',{x:badge.x,y:badge.y+h/2+12*(spider?1:featureScale),'text-anchor':'middle','data-point-key':pointKey,'data-calunga':this.isCalungaStyle(s)?'true':'false',class:'scene-label'+(spider?' spider-label':''),style:`font-size:${spider?Math.max(11,Math.min(16,10*(s.labelScale??1)*featureScale)):10*(s.labelScale??1)*featureScale}px;fill:${s.labelColor||'#162638'};opacity:${spider?1:s.labelOpacity??1}`},spider&&f.name.length>32?f.name.slice(0,31)+'…':f.name));
            if(s.normPoint&&s.cartographicLabel!==false){const p=s.labelPosition?this.project(s.labelPosition):{x:badge.x+w/2+4,y:badge.y},font=Math.max(8,Math.min(40,Number(s.labelFont)||13)),lines=[[s.normType,f.name].filter(Boolean).join(' '),...(s.normGDHStart?['GDH Ini '+s.normGDHStart]:[]),...(s.normGDHEnd?['GDH Fim '+s.normGDHEnd]:[])];for(let i=0;i<lines.length;i++)pointTarget.append(svg('text',{x:p.x+Number(s.labelX||0),y:p.y+Number(s.labelY||0)+i*(font+2),fill:s.color,'font-size':font,'pointer-events':'none',class:'cartographic-label'},lines[i]));}
            if(selected) this.overlay.append(svg('circle',{cx:badge.x,cy:badge.y,r:Math.max(w,h)/2+5,fill:'none',stroke:'#f3c879','stroke-width':1.5,'stroke-dasharray':'3 3','pointer-events':'none'}));
            if(editId===f.id&&vertexMode==='move')this.handle(anchor,f.id,v.id,'vertex');
          }
        } else {
          const rings=f.rings||[f.vertices];let geo=this.geometryCache.get(f);
          if(!geo){const box=[Infinity,Infinity,-Infinity,-Infinity];for(const ring of rings)for(const v of ring){box[0]=Math.min(box[0],v.coord[0]);box[1]=Math.min(box[1],v.coord[1]);box[2]=Math.max(box[2],v.coord[0]);box[3]=Math.max(box[3],v.coord[1]);}geo={box};this.geometryCache.set(f,geo);}
          const [left,bottom,right,top]=geo.box,corners=[[left,bottom],[right,bottom],[left,top],[right,top]].map(c=>this.project(c));
          const box=[Math.min(...corners.map(p=>p.x)),Math.min(...corners.map(p=>p.y)),Math.max(...corners.map(p=>p.x)),Math.max(...corners.map(p=>p.y))];
          if(cullOffscreen&&!intersectsViewport(box,viewport,overscan+32))continue;
          const screen=rings.map(r=>r.map(v=>this.project(v.coord))),tolerance=editId===f.id||selected||f.twist?0:this.map.getZoom()<9?1.25:this.map.getZoom()<12?.65:.25;
          const display=screen.map(r=>simplifyScreen(r,tolerance,layer.type==='area'));
          points.push(...screen.flat());
          let fill=layer.type==='area'&&s.fillEnabled!==false?s.fill:'none';
          if(s.normHatch&&layer.type==='area'){const pid='norm-hatch-'+f.id,pattern=svg('pattern',{id:pid,width:12,height:12,patternUnits:'userSpaceOnUse'});pattern.append(svg('path',{d:'M-3 3L3-3M0 12L12 0M9 15L15 9'+(s.normHatch==='cross'?'M-3 9L3 15M0 0L12 12M9-3L15 3':''),stroke:s.color,'stroke-width':2.6,fill:'none'}));defs.append(pattern);fill=`url(#${pid})`;}
          if(base?.estimated&&layer.type==='area'&&s.fillEnabled!==false){
            const pid='hatch-'+f.id,pattern=svg('pattern',{id:pid,width:9,height:9,patternUnits:'userSpaceOnUse'});
            pattern.append(svg('rect',{width:9,height:9,fill:'#f4f4f0'}),svg('path',{d:'M-2 2L7 11M7-2L11 2',stroke:s.color,'stroke-width':2}));defs.append(pattern);fill=`url(#${pid})`;
          }
          const path=svg('path',{d:display.map(p=>pathD(p,s.smooth,layer.type==='area')).join(' '),fill,'fill-opacity':s.fillOpacity,'fill-rule':'evenodd',stroke:s.outline===false||['axis','airborne'].includes(s.normStyle)?'none':s.color,'stroke-opacity':s.opacity,'stroke-width':s.width,'stroke-dasharray':s.dash,'stroke-linejoin':'round','stroke-linecap':'round',...common});path.append(title());group.append(path);
          // Wide transparent hit path without changing the visible style.
          if(layer.type==='line')group.append(svg('path',{d:path.getAttribute('d'),fill:'none',stroke:'transparent','stroke-width':Math.max(14,s.width+8),...common}));
          if(layer.type==='line'){
            if(!['axis','airborne'].includes(s.normStyle)&&(s.arrows==='start'||s.arrows==='both'))this.arrow(group,screen[0][1],screen[0][0],s);
            if(!['axis','airborne'].includes(s.normStyle)&&(s.arrows==='end'||s.arrows==='both'))this.arrow(group,screen[0].at(-2),screen[0].at(-1),s);
            paintCommandLine(svg,group,screen[0],s);if(['axis','airborne'].includes(s.normStyle))points.push(...corridor(screen[0],Number(s.normWidth)||28,s.normStyle==='airborne'));
            if(f.twist)this.twist(group,f,screen[0],s);
          }
          if(layer.type==='area')paintAreaEchelon(svg,group,screen[0],s,f.name);
          if(s.cartographicLabel&&screen[0]?.length){
            const path=screen[0],length=pathLength(path),center=layer.type==='line'?pathPosition(path,length/2):{x:path.reduce((v,p)=>v+p.x,0)/path.length,y:path.reduce((v,p)=>v+p.y,0)/path.length};
            const mode=s.labelPlacement|| (layer.type==='line'?'ends':'center'),positions=s.labelPosition?[this.project(s.labelPosition)]:mode==='repeat'&&layer.type==='line'?Array.from({length:Math.min(100,Math.max(1,Math.floor(length/Math.max(40,Number(s.labelSpacing)||160))))},(_,i)=>pathPosition(path,Math.min(length,(i+.5)*Math.max(40,Number(s.labelSpacing)||160)))):mode==='center'||layer.type==='area'?[center]:[path[0],path.at(-1)];
            const text=[commandAreaPresentation(s,f.name).type,f.name].filter(Boolean).join(' '),lines=commandLabelLines(s,f.name),font=Math.max(8,Math.min(40,Number(s.labelFont)||13));
            for(const p of positions)lines.forEach((line,index)=>group.append(svg('text',{x:p.x+Number(s.labelX??6),y:p.y+Number(s.labelY??-8)+index*(font+2),fill:s.color,'font-size':font,'font-weight':600,'pointer-events':'none',class:'cartographic-label'},line)));
            if(s.normStyle==='boundary'&&center){for(const [value,dy]of [[s.normSideA,-20],[s.normSideB,25]])if(value)group.append(svg('text',{x:center.x-Math.sin(center.angle||0)*dy,y:center.y+Math.cos(center.angle||0)*dy,'text-anchor':'middle',fill:s.color,'font-size':font,'pointer-events':'none',class:'cartographic-label'},value));}
          }
          if(screen[0]?.length){const p=screen[0][Math.floor(screen[0].length/2)];this.conditionBadge(group,layer,p.x,p.y-15,1);}
          if(editId===f.id){
            for(let r=0;r<rings.length;r++)for(let i=0;i<rings[r].length;i++) {
              const v=rings[r][i];this.handle(screen[r][i],f.id,v.id,'vertex',activeVertex===v.id);
              const j=(i+1)%rings[r].length;
              if(layer.type==='area'||i<rings[r].length-1){const a=screen[r][i],b=screen[r][j];
                if(vertexMode==='add')this.handle({x:(a.x+b.x)/2,y:(a.y+b.y)/2},f.id,v.id,'insert');}
            }
          }
        }
        if(!cullOffscreen||points.length)this.bounds.set(f.id,points);
      }
      if(cacheable)this.layerCache.set(layer.id,{signature,image,features,group,bounds:features.filter(f=>this.bounds.has(f.id)).map(f=>[f.id,this.bounds.get(f.id)])});else this.layerCache.delete(layer.id);
    }
    const wanted=new Set([...painted,...raised]);for(const child of [...this.root.childNodes])if(!wanted.has(child))child.remove();
    let previous=null;for(const child of wanted){const next=previous?previous.nextSibling:this.root.firstChild;if(next!==child)this.root.insertBefore(child,next);previous=child;}
    const layerIds=new Set(layers.map(layer=>layer.id));for(const key of this.layerCache.keys())if(!layerIds.has(key))this.layerCache.delete(key);
    if(selection.size){
      let points=[];
      for(const [id,sel] of selection){
        const f=scene.features.find(f=>f.id===id),layer=scene.nodes.find(n=>n.id===f?.layerId);
        if(!f||!this.bounds.has(id))continue;
        if(sel.part==='symbol'&&sel.vid&&layer.type==='point'){
          const v=f.vertices.find(v=>v.id===sel.vid),p=this.project(f.badges[v.id]||v.coord),w=pixelSize(v.coord,layer.style.size,this.map);
          points.push({x:p.x-w/2-5,y:p.y-w/2-5},{x:p.x+w/2+5,y:p.y+w/2+5});
        }else points.push(...this.bounds.get(id));
      }
      if(points.length){const x=Math.min(...points.map(p=>p.x))-8,y=Math.min(...points.map(p=>p.y))-8,w=Math.max(...points.map(p=>p.x))-x+8,h=Math.max(...points.map(p=>p.y))-y+8;
        this.overlay.prepend(selectionFrame({x,y,width:w,height:h}));
        if(selection.size===1){const [id,sel]=[...selection][0],f=scene.features.find(f=>f.id===id),layer=scene.nodes.find(n=>n.id===f?.layerId);
          if(layer?.type==='point')this.handle({x:x+w,y:y+h},id,sel.vid||f.vertices[0].id,'resize');}
      }
    }
    if(preview.length)this.overlay.append(svg('path',{d:pathD(preview),fill:'none',stroke:'#bf822c','stroke-width':2,'stroke-dasharray':'6 4','pointer-events':'none'}));
  }
  conditionBadge(parent,layer,x,y,scale=1,w=90,h=50,hostile=false){
    const state=layer.officialState;if(!state||(!state.direxChanged&&!state.revision&&!state.damage&&!conditionLabels(state)))return;
    const stateText=conditionLabels(state),labels=[],labelX=x+Math.max(3,w*.08),labelWidth=hostile?Math.max(w,h*1.5):w;if(state.damage)labels.push([`${Math.max(0,100-state.damage).toFixed(1).replace('.',',')}%`,y-h*.4]);if(state.direxChanged??state.revision>0)labels.push(['D',y+h*.22]);if(stateText)labels.push([stateText,y+h*1.12]);
    for(const [text,top]of labels){const damage=/^\d+(?:[.,]\d+)?%$/.test(text),textWidth=damage?100:Math.max(32,text.length*24);const badge=svg('g',{'data-official-history':layer.officialId,'data-official-id':layer.officialId,tabindex:0,role:'button','aria-label':text,class:'official-condition'}),label=svg('svg',{x:labelX,y:top,width:labelWidth*.8*textWidth/100,height:h*.52,viewBox:`0 0 ${textWidth} 40`,overflow:'visible',preserveAspectRatio:'none'});label.append(svg('text',{x:2,y:31,'font-size':32,'font-weight':800,fill:'#ffe144',stroke:'#000','stroke-width':7,'paint-order':'stroke','stroke-linejoin':'round','font-family':'Arial, sans-serif',textLength:damage?96:undefined,lengthAdjust:damage?'spacingAndGlyphs':undefined},text));badge.append(label);parent.append(badge);}
  }

  handle(p,fid,vid,hit,active=false){
    const h=svg('circle',{cx:p.x,cy:p.y,r:hit==='resize'?7:6,fill:active?'#f5b851':hit==='insert'?'#a8f0d0':'#fff',stroke:'#234460','stroke-width':2,'data-fid':fid,'data-vid':vid,'data-hit':hit,tabindex:0,role:'button','aria-label':hit==='resize'?'Redimensionar símbolo':hit==='insert'?'Adicionar vértice':'Editar vértice',class:'vertex-handle'});this.overlay.append(h);
  }
  arrow(group,a,b,s){if(!a||!b)return;const t=Math.atan2(b.y-a.y,b.x-a.x),size=10+s.width;group.append(svg('path',{d:`M${b.x},${b.y}L${b.x-size*Math.cos(t-.48)},${b.y-size*Math.sin(t-.48)}L${b.x-size*Math.cos(t+.48)},${b.y-size*Math.sin(t+.48)}Z`,fill:s.color,'pointer-events':'none'}));}
  twist(group,f,pts,s){
    const indexes=f.twist.map(id=>f.vertices.findIndex(v=>v.id===id));if(indexes.some(i=>i<0))return;
    const [a,b,c]=indexes.map(i=>pts[i]),edges=[[],[]];
    for(let i=0;i<=32;i++){
      const t=i/32,first=t<=.5,p=first?{x:a.x+(b.x-a.x)*t*2,y:a.y+(b.y-a.y)*t*2}:{x:b.x+(c.x-b.x)*(t-.5)*2,y:b.y+(c.y-b.y)*(t-.5)*2};
      const dx=first?b.x-a.x:c.x-b.x,dy=first?b.y-a.y:c.y-b.y,len=Math.hypot(dx,dy)||1,w=(s.width+7)*Math.cos(Math.PI*t);
      edges[0].push({x:p.x-dy/len*w,y:p.y+dx/len*w});edges[1].push({x:p.x+dy/len*w,y:p.y-dx/len*w});
    }
    group.append(svg('path',{d:pathD([...edges[0],...[...edges[1]].reverse()],false,true),fill:s.fill,'fill-opacity':.85,stroke:'none','pointer-events':'none'}));
    for(const edge of edges)group.append(svg('path',{d:pathD(edge),fill:'none',stroke:s.color,'stroke-width':Math.max(1,s.width/2),'pointer-events':'none',class:'vertical-envelopment'}));
  }
}

