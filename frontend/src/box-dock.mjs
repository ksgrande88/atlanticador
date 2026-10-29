const NS='http://www.w3.org/2000/svg';
export function boxIcon(kind){
 const svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 32 32');svg.setAttribute('aria-hidden','true');
 const paths={effects:'<path d="m20 3 3 7 7 .5-5.5 5 1.8 7.5-6.3-4-6.3 4 1.8-7.5-5.5-5 7-.5Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2"/><path d="m11 6 3.1 7.2 7.9.7-6 5.2 1.8 7.7-6.8-4-6.8 4L6 19.1 0 13.9l7.9-.7Z" fill="currentColor"/>',addition:'<path d="M16 6v20M6 16h20" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>',movement:'<rect x="13" y="3" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 2"/><rect x="3" y="13" width="16" height="16" rx="1" fill="currentColor"/>',damage:'<path d="M6 16h20" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>',condition:'<path d="M16 5 29 27H3Z" fill="currentColor"/>'};
 svg.innerHTML=paths[kind]||'';return svg;
}
export function dockBox(box,{kind,title,onClose,onCollapse=()=>{},icon:existing,close:oldClose}={}){
 const heading=box.querySelector('.panel-heading'),icon=existing||document.createElement('button'),name=document.createElement('h2'),collapse=document.createElement('button'),close=oldClose||document.createElement('button');
 heading.classList.add('dock-heading');icon.type=collapse.type=close.type='button';icon.classList.add('control','dock-icon');if(!existing)icon.append(boxIcon(kind));icon.setAttribute('aria-label',title);icon.title='Abrir / recolher '+title;name.textContent=title;collapse.className='control dock-collapse';collapse.textContent='≪';collapse.setAttribute('aria-label','Recolher '+title);collapse.title='Recolher '+title;close.classList.add('control','dock-close');close.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6 18 18M18 6 6 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';close.setAttribute('aria-label','Fechar '+title);close.title='Fechar '+title;
 function setCollapsed(value){box.classList.toggle('is-collapsed',value);icon.setAttribute('aria-expanded',String(!value));onCollapse(value);}
 icon.onclick=()=>setCollapsed(!box.classList.contains('is-collapsed'));collapse.onclick=()=>setCollapsed(true);close.onclick=onClose||(()=>setCollapsed(true));heading.replaceChildren(icon,name,collapse,close);return {setCollapsed};
}
