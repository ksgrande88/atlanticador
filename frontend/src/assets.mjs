// SVGs are converted to passive images after a strict primitive-only sanitization.
const tags = new Set(['svg','g','path','rect','circle','ellipse','line','polyline','polygon','title','desc','text','tspan']);
const attributes = new Set(['viewBox','xmlns','width','height','d','x','y','x1','x2','y1','y2','cx','cy','r','rx','ry','points','transform','fill','fill-rule','fill-opacity','stroke','stroke-width','stroke-linecap','stroke-linejoin','stroke-opacity','opacity','font-family','font-size','font-weight','font-style','text-anchor','paint-order','dominant-baseline','dx','dy','stroke-miterlimit','stroke-dasharray']);
export function sanitizeSVG(text) {
  const doc = new DOMParser().parseFromString(text,'image/svg+xml');
  if(doc.querySelector('parsererror') || doc.documentElement.localName!=='svg')throw Error('SVG inválido.');
  const clean = node => {
    for(const child of [...node.children]) {if(!tags.has(child.localName))child.remove();else clean(child);}
    for(const a of [...node.attributes])if(!attributes.has(a.name)||/url\s*\(|javascript:|data:|https?:|[<>]/i.test(a.value))node.removeAttribute(a.name);
  };
  clean(doc.documentElement);
  const root=doc.documentElement;
  root.setAttribute('xmlns','http://www.w3.org/2000/svg');
  if(!root.querySelector('path,rect,circle,ellipse,line,polyline,polygon'))throw Error('SVG precisa conter formas vetoriais simples.');
  const vb=(root.getAttribute('viewBox')||'').split(/[ ,]+/).map(Number);
  const w=vb.length===4?vb[2]:parseFloat(root.getAttribute('width'))||72,h=vb.length===4?vb[3]:parseFloat(root.getAttribute('height'))||70;
  if(!(w>0&&h>0&&w/h<100&&h/w<100))throw Error('Proporções inválidas no SVG.');
  if(vb.length!==4)root.setAttribute('viewBox',`0 0 ${w} ${h}`);
  const colors=new Set([...root.querySelectorAll('*'),root].flatMap(n=>['fill','stroke'].map(k=>n.getAttribute(k))).filter(c=>c&&!['none','transparent','currentColor'].includes(c)));
  return {type:'svg',data:new XMLSerializer().serializeToString(root),ratio:w/h,monochrome:colors.size<=1};
}
export function svgURL(asset, color) {
  let text=asset.data;
  if(asset.monochrome) {
    const doc=new DOMParser().parseFromString(text,'image/svg+xml');
    for(const n of [doc.documentElement,...doc.querySelectorAll('*')]) {
      for(const key of ['fill','stroke'])if(n.hasAttribute(key)&&!['none','transparent'].includes(n.getAttribute(key)))n.setAttribute(key,color);
    }
    doc.documentElement.setAttribute('fill',color);
    text=new XMLSerializer().serializeToString(doc.documentElement);
  }
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(text);
}
export async function readSymbol(file) {
  if(file.size>2*1024*1024)throw Error('O símbolo deve ter até 2 MB.');
  if(file.name.toLowerCase().endsWith('.svg'))return sanitizeSVG(await file.text());
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(bytes.slice(0,8).join(',')!=='137,80,78,71,13,10,26,10')throw Error('Escolha um PNG ou SVG.');
  if(bytes.length<24)throw Error('PNG incompleto.');
  const header=new DataView(bytes.buffer),width=header.getUint32(16),height=header.getUint32(20);
  if(!width||!height||width*height>16000000)throw Error('PNG deve ter no máximo 16 milhões de pixels.');
  const url=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});
  const img=new Image();img.src=url;await img.decode();
  if(img.width*img.height>16000000)throw Error('PNG deve ter no máximo 16 milhões de pixels.');
  return {type:'png',data:url,ratio:img.width/img.height,monochrome:false};
}
