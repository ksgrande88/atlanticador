import {commandAreaPresentation,paintAreaEchelon,commandPointAsset,paintCommandLine} from './command-symbols.mjs';
const groups=[['Manobra',['objective','ripi']],['Linhas',['generic-line','control-line','departure','contact']],['Pontos',[]],['Eixos',['axis','main-attack','attack','airborne']],['Coor Fogos',['lsaa','lcaf','afl','lrf','arf','afp','qia','qiv','qip']],['Mobilidade',['barrier','ditch','restrictive','impassable']]];
const tones={'Linhas':'#354c65','Eixos':'#61543e','Pontos':'#514865','Coor Fogos':'#65434c','Mobilidade':'#3c594b','Manobra':'#4d5665'};
let thumbnailSequence=0;
const svg=(tag,attrs={},text)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,v);if(text)n.textContent=text;return n;};
export function installNormCarousel(main,presets,onChoose){
 const panel=document.createElement('aside');panel.className='norm-carousel metal';panel.hidden=true;panel.setAttribute('aria-label','Catálogo de normas');main.append(panel);
 const controls=document.createElement('div');controls.className='norm-categories';controls.setAttribute('role','group');controls.setAttribute('aria-label','Grupos de normas');
 const ordered=groups.flatMap(([group,ids])=>presets.filter(p=>group==='Pontos'?p.pointId&&p.group!=='Mobilidade':ids.includes(p.id)||p.group===group).map(p=>({...p,group})));
 let top=0,chosen=null,activeGroup='Manobra',available=ordered;const head=document.createElement('div');head.className='norm-carousel-heading';const title=document.createElement('strong');title.textContent='Normas';const close=document.createElement('button');close.type='button';close.className='control';close.textContent='×';close.setAttribute('aria-label','Recolher catálogo de normas');close.onclick=()=>panel.hidden=true;head.append(title,close);
 const list=document.createElement('div');list.className='norm-carousel-items';list.setAttribute('role','group');list.setAttribute('aria-label','Normas disponíveis');
 const search=document.createElement('input');
 search.type='search';
 search.className='norm-carousel-search';
 search.placeholder='Buscar norma';
 search.setAttribute('aria-label','Buscar norma');
 const normalize=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');
 function updateSearch(){
  const query=normalize(search.value.trim());
  available=query?ordered.filter(p=>normalize(p.label).includes(query)):ordered;
  top=query?0:Math.max(0,ordered.findIndex(p=>p.group===activeGroup));
  title.textContent=query?'Busca':activeGroup;
  render();
 }
 search.addEventListener('input',updateSearch);
 function advance(delta){
  if(available.length<2)return;
  top=(top+delta+available.length)%available.length;
  render();
 }
 function arrow(label,text,delta){
  const button=document.createElement('button');
  button.type='button';button.className='control norm-carousel-arrow';button.textContent=text;
  button.setAttribute('aria-label',label);
  button.onclick=()=>advance(delta);
  return button;
 }
 const previous=arrow('Norma anterior','▲',-1),next=arrow('Próxima norma','▼',1);
 panel.append(head,previous,search,list,next);
 let wheelDelta=0,wheelTime=0;
 panel.addEventListener('wheel',event=>{
  event.preventDefault();event.stopPropagation();
  const now=performance.now();
  if(now-wheelTime>180)wheelDelta=0;
  wheelTime=now;
  wheelDelta+=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?list.clientHeight:1);
  if(Math.abs(wheelDelta)<35)return;
  advance(wheelDelta>0?1:-1);
  wheelDelta=0;
 },{passive:false});

 function thumbnail(p){const color=p.style?.color||'#235ca8';if(p.pointId){const img=document.createElement('img');img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(commandPointAsset(p.pointId,color).data);img.alt='';return img;}
 const image=svg('svg',{viewBox:'0 0 100 48','aria-hidden':'true'}),style={color,width:2,...p.style};
 if(p.id==='barrier'||p.id==='ditch'){
  const rail=svg('g',{transform:'translate(50 24) rotate(-9)','stroke-linejoin':'round','stroke-linecap':'round'});rail.append(svg('path',{d:'M-43 0H43',fill:'none',stroke:color,'stroke-width':2.2}));
  for(const x of [-25,0,25])rail.append(svg('path',p.id==='barrier'?{d:`M${x-7} 0 ${x} -8 ${x+7} 0 ${x} 8Z`,fill:'#f6f7ee',stroke:color,'stroke-width':2.2}:{d:`M${x-8} 0 ${x} 11 ${x+8} 0Z`,fill:color,stroke:color,'stroke-width':1.5}));image.append(rail);
 }
 else if(p.id==='restrictive'||p.id==='impassable'){
  const outline='M10 37 22 11 90 11 78 37Z',clip='norm-thumbnail-'+(++thumbnailSequence),defs=svg('defs'),clipPath=svg('clipPath',{id:clip});clipPath.append(svg('path',{d:outline}));defs.append(clipPath);image.append(defs,svg('path',{d:outline,fill:color,'fill-opacity':.08}));
  const hatch=svg('g',{'clip-path':`url(#${clip})`,stroke:color,'stroke-width':2.2,'stroke-linecap':'butt'});for(let x=-12;x<115;x+=10){hatch.append(svg('path',{d:`M${x} 6l-16 36`}));if(p.id==='impassable')hatch.append(svg('path',{d:`M${x} 6l16 36`}));}image.append(hatch,svg('path',{d:outline,fill:'none',stroke:color,'stroke-width':2.2,'stroke-linejoin':'round'}));
 }
 else if(p.id==='objective'||p.shape==='ellipse'){image.append(svg('ellipse',{cx:50,cy:style.normArea==='nucleus'?33:24,rx:38,ry:style.normArea==='nucleus'?11:17,fill:'none',stroke:color,'stroke-width':2,'stroke-dasharray':p.style?.dash?'6 4':''}));}
 else if(p.group==='Coor Fogos'&&p.kind==='area'){const square=p.shape==='rectangle',d=square?'M16 7H84V41H16Z':'M12 33Q8 8 35 8H68Q94 10 88 33Q80 43 50 39Q22 44 12 33Z';image.append(svg('path',{d,fill:'none',stroke:color,'stroke-width':2}));if(style.normHatch)for(let x=22;x<80;x+=10)image.append(svg('path',{d:`M${x} 10l-5 28`,stroke:color,'stroke-width':1.8}));image.append(svg('rect',{x:34,y:17,width:32,height:14,fill:'#f6f7ee'}),svg('text',{x:50,y:27,'text-anchor':'middle',fill:color,'font-size':10,'font-weight':700},p.abbreviation||p.id.toUpperCase()));}
 else if(p.kind==='area'){image.append(svg('path',{d:'M8 37 18 9 89 15 80 39Z',fill:color,'fill-opacity':.18,stroke:color,'stroke-width':2}));if(style.normHatch)for(let x=20;x<80;x+=9){image.append(svg('path',{d:`M${x} 14l-6 20` ,stroke:color,'stroke-width':2.8}));if(style.normHatch==='cross')image.append(svg('path',{d:`M${x-6} 14l6 20`,stroke:color,'stroke-width':2.8}));}}
 else{const points=[{x:8,y:33},{x:48,y:23},{x:90,y:17}];if(!['axis','airborne'].includes(style.normStyle))image.append(svg('path',{d:'M8 33 48 23 90 17',fill:'none',stroke:color,'stroke-width':p.id==='main-attack'?4:2,'stroke-dasharray':style.dash?'6 4':''}));paintCommandLine(svg,image,points,{...style,normWidth:12});if(p.kind==='arrow'&&!['axis','airborne'].includes(style.normStyle))image.append(svg('path',{d:'m80 12 10 5-7 9',fill:'none',stroke:color,'stroke-width':2}));}
 if(style.normArea==='nucleus')paintAreaEchelon(svg,image,[{x:12,y:24},{x:88,y:48}],style,p.label);
 if((!style.normFire||p.kind==='line')&&commandAreaPresentation(style,p.label).type)image.append(svg('text',{x:50,y:12,'text-anchor':'middle',fill:color,'font-size':9},commandAreaPresentation(style,p.label).type));return image;}
 function render(){list.replaceChildren();previous.disabled=next.disabled=available.length<2;if(!available.length){const empty=document.createElement('p');empty.className='norm-carousel-empty';empty.setAttribute('role','status');empty.textContent='Nenhuma norma encontrada.';list.append(empty);return;}const count=Math.max(1,Math.floor(list.clientHeight/(innerHeight<=800?79:85)));for(let i=0;i<Math.min(count,available.length);i++){const p=available[(top+i)%available.length],b=document.createElement('button');b.type='button';b.className='norm-card';b.style.setProperty('--norm-tone',tones[p.group]);b.style.height=b.style.flexBasis=(list.clientHeight/count)+'px';b.setAttribute('aria-label',p.label);b.setAttribute('aria-pressed',String(chosen===p.id));b.title=p.manual?`${p.group} · ${p.manual} · ${p.edition||2021} · p. ${p.page} · ${p.code}`+(p.sizeMeters?` · Frente ${p.sizeMeters[0]} m × profundidade ${p.sizeMeters[1]} m · média ajustável`:''):p.group;const name=document.createElement('span');name.className='norm-card-caption';const block=document.createElement('small');block.className='norm-block-tag';block.textContent=p.group;const label=document.createElement('span');label.textContent=p.label;name.append(block,label);b.append(thumbnail(p),name);b.onclick=()=>{chosen=p.id;render();onChoose(p);};list.append(b);}}
 for(const [group]of groups){const b=document.createElement('button');b.type='button';b.className='control';b.textContent=group;b.style.setProperty('--norm-tone',tones[group]);b.onclick=()=>{activeGroup=group;search.value='';for(const control of controls.children)control.setAttribute('aria-pressed',String(control===b));panel.hidden=false;updateSearch();requestAnimationFrame(render);};controls.append(b);}
 new ResizeObserver(()=>{if(!panel.hidden)render();}).observe(list);
 return {controls,panel,hide:()=>panel.hidden=true};
}
