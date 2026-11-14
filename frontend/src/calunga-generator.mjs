let ready;
const scripts=new Map();
function script(src){
 if(scripts.has(src))return scripts.get(src);
 const pending=new Promise((resolve,reject)=>{const n=document.createElement('script');n.src=src;const finish=error=>{clearTimeout(timer);n.onload=n.onerror=null;if(error){n.remove();scripts.delete(src);reject(error);}else resolve();};const timer=setTimeout(()=>finish(Error('O carregamento do motor demorou demais. Tente novamente.')),15000);n.onload=()=>finish();n.onerror=()=>finish(Error('Não foi possível carregar o motor de calungas.'));document.head.append(n);});scripts.set(src,pending);return pending;
}
export function loadCalunga(){if(!ready)ready=(async()=>{const response=await fetch('/vendor/calunga/catalog.json',{signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('Catálogo de calungas indisponível.');const catalog=await response.json();await script('/vendor/calunga/dependencies.js');await script('/vendor/calunga/engine.js');if(!window.atlCalungaEngine||!window.atlCalungaMakeSIDC)throw Error('Não foi possível inicializar o motor de calungas.');return catalog;})().catch(e=>{ready=null;throw e;});return ready;}
const choice=(rows,code)=>rows.find(x=>x.code===code);
export function calungaIdentity(catalog,spec){
 const group=choice(catalog.sets,spec.symbol_set),symbol=choice(group.symbols,spec.symbol_code),echelon=catalog.echelons.find(x=>x[0]===spec.echelon_code),mods=['transversal','modifier1','modifier2'].map(key=>choice(group[key],spec[key]));
 const number=spec.designation.trim();let core=symbol.abbreviation,suffix=[...new Set(mods.map(x=>x.abbreviation).filter(Boolean))].join(' '),formation=echelon[2],gender=echelon[3],name;
 if(['10','11'].includes(group.code)){
  if(core.startsWith('Inf')){const inherent=core.slice(3).trim();if(inherent&&!suffix.split(' ').includes(inherent))suffix=[inherent,suffix].filter(Boolean).join(' ');if(['16','17'].includes(spec.echelon_code)){core=formation+'I';formation='';}else if(spec.echelon_code==='18'&&suffix==='L')core='';else core='Inf';}
  else if(core==='Art'&&spec.echelon_code==='16'){formation='GAC';core='';}
  else if(core==='Art'&&spec.echelon_code==='15'){formation='Bia';gender='ª';core='';}
  else if(core==='Cav'&&spec.echelon_code==='17'){formation='RC';core='';}
  else if(core==='Cav'&&spec.echelon_code==='15'){formation='Esqd';gender='º';core='';}
  if(['16','17'].includes(spec.echelon_code)&&['BI','RI'].includes(core)&&['Mec','Mtz','Bld'].includes(suffix)){core+=suffix;suffix='';}
  name=[/^\d+$/.test(number)?number+gender:number,formation,core,suffix].filter(Boolean).join(' ');
 }else name=[number,symbol.label,suffix].filter(Boolean).join(' ');
 if(['2','3'].includes(spec.ftpc))name='FT '+name;
 return {name,nature:symbol.label,echelon:echelon[1],designation:number,subordination:spec.subordination};
}
export function generateCalunga(catalog,spec,{showDesignation=true}={}){
 const identity=calungaIdentity(catalog,spec),engine=window.atlCalungaEngine;
 const svgFor=hostility=>{
  const sidc=window.atlCalungaMakeSIDC({symbolSet:spec.symbol_set,iconeCentral:spec.symbol_code,hostilidade:hostility,amplificador:spec.echelon_code,modificadorTransversal:Number(spec.transversal),modificador1:spec.modifier1,modificador2:spec.modifier2,ftpc:spec.ftpc});
  const symbol=new engine.Symbol(sidc,{size:100,infoSize:30,uniqueDesignation:showDesignation?spec.designation.trim():'',higherFormation:spec.subordination,outlineWidth:0});
  const doc=new DOMParser().parseFromString(symbol.asSVG(),'image/svg+xml'),root=doc.documentElement;
  if(root.textContent.includes('Invalido'))throw Error('Esta combinação não é reconhecida pelo motor.');
  if(spec.subordination){for(const text of root.querySelectorAll('text'))if(text.getAttribute('text-anchor')==='start'&&text.textContent===spec.subordination)text.setAttribute('font-weight','bold');}
  return {svg:new XMLSerializer().serializeToString(root),sidc};
 };
 const friendly=svgFor(3),hostile=svgFor(6);
 return {...identity,calunga:{...spec},sidc:friendly.sidc,hostile_sidc:hostile.sidc,symbol_svg:friendly.svg,hostile_symbol_svg:hostile.svg};
}
