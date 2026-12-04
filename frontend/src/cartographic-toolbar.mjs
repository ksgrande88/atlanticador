const paths={
 select:'M4 3v16l4-5 4 8 3-2-4-7 7-1Z',
 palette:'M21 12a9 9 0 1 0-9 9h2a2 2 0 0 0 1-4l-1-1a1 1 0 0 1 1-2h3a3 3 0 0 0 3-2ZM7 8h.01M11 5h.01M16 7h.01M5 13h.01',
 draw:'m4 17-1 5 5-1L22 7l-4-4ZM15 6l4 4',
 line:'M4 19 20 5M4 19h.01M20 5h.01',
 arrow:'M3 19 21 5M12 5h9v9',
 area:'m4 18 2-13 14 4-3 12Z',
 rectangle:'M4 5h16v14H4ZM4 5h.01M20 19h.01',
 circle:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Z',
 radius:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 12h8M12 9v6M18 9l3 3-3 3',
 unit:'M3 5h18v14H3ZM3 5l18 14M21 5 3 19',
 norm:'M4 3h11l5 5v13H4ZM15 3v5h5M7 13h10M7 17h7',
 apply:'M4 4h9v9H4ZM10 10h10v10H10M13 16l2 2 4-5',
 vertices:'m4 18 6-13 10 12M2 16h4v4H2ZM8 3h4v4H8ZM18 15h4v4h-4Z',
 move:'M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4',
 curve:'M3 18C2 5 10 2 12 12S22 21 21 5',
 cut:'M8 8 21 21M8 16 21 3M9 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 trim:'M3 6h18M3 18h18M8 3v18M16 3v18M10 12h4',
 join:'M6 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM22 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM7 17c5 0 4-10 10-10M14 4l3 3-3 3',
 union:'M3 3h12v6h6v12H9v-6H3Z',
 subtract:'M3 3h12v6H9v6H3ZM14 17h8',
 intersect:'M3 3h12v12H3ZM9 9h12v12H9ZM9 9h6v6H9Z',
 transform:'M4 9a8 8 0 1 1 0 7M4 3v6h6M10 12h8M14 8l4 4-4 4',
 reverse:'M3 7h18M17 3l4 4-4 4M21 17H3M7 13l-4 4 4 4',
 duplicate:'M8 8h13v13H8ZM3 16V3h13',
 text:'M3 5h14M10 5v15M6 20h8M17 12l4 4-4 4M21 16h-7',
 trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',
 undo:'M8 5 2 10l6 5M2 10h10a8 8 0 0 1 8 8',
 redo:'m16 5 6 5-6 5M22 10H12a8 8 0 0 0-8 8',
 magnet:'M4 3v10a8 8 0 0 0 16 0V3h-5v10a3 3 0 0 1-6 0V3ZM4 7h5M15 7h5',
};
paths.width='M3 5h18M3 12h18M3 19h18';paths.transparency='M4 4h16v16H4ZM4 4l16 16M4 12l8 8M12 4l8 8';
const groups={width:['Espessura','width'],transparency:['Transparência','transparency'],appearance:['Cor e espessura','palette'],draw:['Desenhar','draw'],join:['Unir e combinar','join'],transform:['Transformar','transform']};
const actions={
 'Texto':['text',null,'Criar e editar texto independente na camada.'],
 'Selecionar':['select',null,'Selecionar e mover; bordas alongam, cantos escalam. Alt seleciona a feição abaixo; Ctrl e Shift combinam seleções.'],
 'Linha':['line','draw','Desenhar uma linha.'], 'Seta':['arrow','draw','Desenhar uma seta.'], 'Área':['area','draw','Desenhar um polígono.'],
 'Retângulo':['rectangle','draw','Marcar dois cantos opostos.'], 'Círculo':['circle','draw','Marcar centro e borda.'],
 'Calungas':['unit',null,'Abrir a adição de calungas no efeito.'],
 'Usar padrão na seleção':['apply','transform','Aplicar o padrão escolhido às feições selecionadas.'],
 'Editar geometria':['vertices',null,'Editar vértices das linhas e áreas, ou centro e raio dos círculos.'], 'Girar manualmente':['rotationInput',null,'Arrastar quatro alças de giro em torno de um centro móvel.'], 'Mover':['move',null,'Arrastar a seleção inteira.'],
 'Suavizar / cantos':['curve',null,'Ligar ou desligar a suavização; ao desligar, restaurar o traçado anterior.'],
 'Cortar':['cut',null,'Clique na linha ou curva para dividi-la em duas feições.'],
 'Unir linhas':['join','join','Conectar as duas linhas pelas extremidades mais próximas.'], 'Unir áreas':['union','join','Combinar as áreas selecionadas.'],
 'Subtrair áreas':['subtract','join','Retirar as demais áreas da primeira selecionada.'], 'Intersecção':['intersect','join','Manter somente a região em comum.'],
 'Inverter':['reverse','transform','Inverter o sentido dos traçados selecionados.'], 'Duplicar':['duplicate','transform','Criar cópias das feições selecionadas.'],
 'Aplicar transformação':['confirmTransform','transform','Aplicar o ângulo e o tamanho definidos neste menu.'],
 'Excluir':['trash',null,'Excluir as feições selecionadas.'], 'Desfazer':['undo',null,'Desfazer a última alteração.'], 'Refazer':['redo',null,'Refazer a alteração desfeita.'],
};
function glyph(key){
 const n=document.createElementNS('http://www.w3.org/2000/svg','svg');n.setAttribute('viewBox','0 0 24 24');n.setAttribute('aria-hidden','true');
 const drawings={
  text:'<path d="M2 15 6 3l4 12M3.5 11h5"/><path d="M13 3v10l3-3 3 5 2-1-3-5 4-1Z" fill="currentColor" fill-opacity=".2"/><path d="M3 20h16M6 17l-3 3 3 3M16 17l3 3-3 3"/>',
  rotationInput:'<path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 3a9 9 0 0 1 9 9" stroke-dasharray="1.6 2.5"/><path d="m19 16 2-4 2 4"/>',
  scaleInput:'<path d="M2 15h6v6H2Z"/><path d="M12 2h10v10H12Z" stroke-dasharray="2 2"/><path d="m8 15 6-6M10 9h4v4"/>',
  cut:'<path d="m9 16 9-14c1 5-1 9-5 12l3 3M15 16 6 2c-1 5 1 9 5 12l-3 3" fill="currentColor" fill-opacity=".25"/><ellipse cx="6.5" cy="19" rx="3.5" ry="3" transform="rotate(-30 6.5 19)"/><ellipse cx="17.5" cy="19" rx="3.5" ry="3" transform="rotate(30 17.5 19)"/><circle cx="12" cy="12" r="1.2" fill="#20334b"/>',
  trim:'<path d="M2 7h5M17 17h5" stroke-dasharray="2 2" opacity=".5"/><path d="M7 7h10v10H7ZM7 3v4M17 17v4"/><path d="m5 10 2-3 3-2M14 19l3-2 2-3"/>',
  join:'<path d="M1 23 4 20M20 4l3-3"/><path d="m8.5 15.5 1-1m2-2 1-1m2-2 1-1" stroke-width="2"/><circle cx="6" cy="18" r="2.8"/><circle cx="18" cy="6" r="2.8"/>',
  confirmTransform:'<path d="M4 10a8 8 0 0 1 14-5M18 2v4h-4M4 14a8 8 0 0 0 9 6"/><path d="m13 15 3 3 6-7" stroke-width="2.4"/>',
  transform:'<path d="M4 9a8 8 0 0 1 14-4M18 2v4h-4M20 15a8 8 0 0 1-14 4M6 22v-4h4"/><path d="m9 8 7 2-2 7-7-2Z" fill="currentColor" fill-opacity=".2"/>',
  reverse:'<path d="M3 6h17l-4-4M20 6l-4 4M21 18H4l4-4M4 18l4 4"/><path d="m10 9 4 6" stroke-dasharray="1 3" opacity=".55"/>',
  duplicate:'<rect x="3" y="3" width="12" height="12" rx="1.5" opacity=".55"/><rect x="9" y="9" width="12" height="12" rx="1.5" fill="#20334b"/><path d="M12 15h6M15 12v6"/>',
  radius:'<circle cx="11" cy="12" r="8.5"/><circle cx="11" cy="12" r="1" fill="currentColor"/><path d="M12 12h7M16 9l3 3-3 3M21 3l-3 3M19 2h3v3"/>',
  apply:'<path d="M3 3h10v10H3Z" stroke-dasharray="2 2"/><path d="M15 5h6v6M21 5l-7 7"/><path d="M8 16v5h13v-7"/><path d="m11 16 3 3 7-8" stroke-width="2.2"/>',
  union:'<path d="M3 4h11v6h7v10H10v-6H3Z" fill="currentColor" fill-opacity=".18"/><path d="M9 9h6M12 6v6"/>',
  subtract:'<path d="M3 4h12v6H9v10H3Z" fill="currentColor" fill-opacity=".18"/><path d="M13 16h8"/>',
  intersect:'<path d="M3 3h12v12H3ZM9 9h12v12H9Z" opacity=".5"/><path d="M9 9h6v6H9Z" fill="currentColor" fill-opacity=".55"/>',
 };
 n.innerHTML=drawings[key]?`<g fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${drawings[key]}</g>`:`<path d="${paths[key]||paths.draw}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`;
 if(key==='palette'){
  const id='edit-spectrum-'+(++glyph.sequence);
  n.innerHTML=`<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ff4545"/><stop offset=".22" stop-color="#ffe342"/><stop offset=".43" stop-color="#41e67c"/><stop offset=".64" stop-color="#32d9ef"/><stop offset=".82" stop-color="#6060ff"/><stop offset="1" stop-color="#f040ce"/></linearGradient></defs><rect x="3" y="3" width="18" height="18" rx="2" fill="url(#${id})" stroke="#edf1f7" stroke-width="1.4"/>`;
 }
 if(key==='width')n.innerHTML='<path d="M3 5h18" stroke="currentColor" stroke-width="1"/><path d="M3 12h18" stroke="currentColor" stroke-width="3"/><path d="M3 19h18" stroke="currentColor" stroke-width="5"/>';
 return n;
}
glyph.sequence=0;
export function installCartographicToolbar(main){
 const bar=document.createElement('div');bar.className='cartographic-toolbar metal';bar.hidden=true;bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','Ferramentas de edição');main.append(bar);
 const entries=new Map(),menus=new Map(),anchors=new Map(),pressedStates=new Map();let active=null;
 function closeMenus(){for(const menu of menus.values())menu.hidden=true;for(const button of anchors.values())button.setAttribute('aria-expanded','false');}
 function anchor(group){if(anchors.has(group))return anchors.get(group);const [name,icon]=groups[group],trigger=document.createElement('button'),menu=document.createElement('div');trigger.type='button';trigger.className='control edit-tool-group';trigger.append(glyph(icon));trigger.dataset.toolbarKey=group;trigger.setAttribute('aria-label',name);trigger.title=name;trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-haspopup','true');menu.className='cartographic-tool-menu metal';menu.hidden=true;menu.setAttribute('role','group');menu.setAttribute('aria-label',name);document.body.append(menu);bar.append(trigger);menus.set(group,menu);anchors.set(group,trigger);
  trigger.onclick=()=>{const show=menu.hidden;closeMenus();if(!show)return;menu.hidden=false;const r=trigger.getBoundingClientRect(),rail=bar.getBoundingClientRect();menu.style.left=rail.right+'px';menu.style.top=r.top+'px';trigger.setAttribute('aria-expanded','true');menu.querySelector('button:not(:disabled)')?.focus();};return trigger;
 }
 function add(button,name){const spec=actions[name];if(!spec)return false;const [icon,group,description]=spec;button.replaceChildren(glyph(icon));button.classList.add('edit-icon-tool');button.dataset.editAction=name;button.dataset.toolbarKey=name;button.setAttribute('aria-label',name);button.title=name+' — '+description;if(group){anchor(group);menus.get(group).append(button);}else bar.append(button);entries.set(name,{button,group});button.addEventListener('click',()=>{closeMenus();activate(name);});return true;}
 function activate(name){active=name;for(const[key,{button,group}]of entries){const pressed=pressedStates.has(key)?pressedStates.get(key):key===name&&!['Desfazer','Refazer','Excluir','Duplicar','Inverter','Aplicar transformação','Usar padrão na seleção'].includes(key);button.setAttribute('aria-pressed',String(pressed));if(group)anchors.get(group).classList.toggle('has-active-tool',[...entries].some(([label,e])=>e.group===group&&label===active));}}
 function toggle(input,name,description){const b=document.createElement('button');b.type='button';b.className='control edit-icon-tool edit-snap-toggle';b.append(glyph('magnet'));b.dataset.toolbarKey='magnet';b.setAttribute('aria-label',name);const sync=()=>{const enabled=input.checked;b.setAttribute('aria-pressed',String(enabled));b.dataset.enabled=String(enabled);b.title=name+' '+(enabled?'ligado — clique para desligar.':'desligado — clique para ligar.')+' '+description;};b.onclick=()=>{input.checked=!input.checked;input.dispatchEvent(new Event('change',{bubbles:true}));};input.addEventListener('change',sync);sync();bar.append(b);input.parentElement.hidden=true;input.parentElement.style.display='none';}

 document.addEventListener('pointerdown',e=>{if(!bar.contains(e.target)&&![...menus.values()].some(menu=>menu.contains(e.target)))closeMenus();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeMenus();return;}if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;const scope=e.target.closest('.cartographic-toolbar,.cartographic-tool-menu');if(!scope)return;const buttons=[...scope.querySelectorAll('button:not(:disabled)')],i=buttons.indexOf(document.activeElement);if(i<0)return;e.preventDefault();buttons[(i+(e.key==='ArrowLeft'||e.key==='ArrowUp'?buttons.length-1:1))%buttons.length]?.focus();});
 addEventListener('resize',closeMenus);let lastPosition='';new MutationObserver(()=>{const r=bar.getBoundingClientRect(),position=[r.x,r.y,r.width,r.height].join(',');if(lastPosition&&lastPosition!==position)closeMenus();lastPosition=position;}).observe(bar,{attributes:true,attributeFilter:['style']});
 return {add,toggle,activate,setPressed(name,value){pressedStates.set(name,value);entries.get(name)?.button.setAttribute('aria-pressed',String(value));},copyToGroup(name,group){const original=entries.get(name).button,copy=original.cloneNode(true);copy.onclick=()=>{original.click();closeMenus();};anchor(group);menus.get(group).append(copy);},external(group,parent){const trigger=anchor(group);trigger.replaceChildren(document.createTextNode(groups[group][0]));trigger.classList.add('norm-typography-trigger');parent.append(trigger);return trigger;},properties(group,fields){anchor(group);const menu=menus.get(group);menu.classList.add('has-properties');for(const field of fields){field.classList.add('edit-tool-property');const input=field.querySelector('input'),caption=field.querySelector('span');if(group==='transform'&&input&&caption){input.setAttribute('aria-label',caption.textContent);const icon=glyph(input.type==='number'&&input.min==='0.01'?'scaleInput':'rotationInput');icon.classList.add('edit-property-icon');icon.setAttribute('role','img');field.title=caption.textContent;caption.classList.add('visually-hidden');field.prepend(icon);field.classList.add('edit-tool-property-inline');}menu.append(field);}},show(value){const order=['Selecionar','draw','Texto','Calungas','Editar geometria','Mover','Girar manualmente','Suavizar / cantos','Cortar','join','transform','appearance','width','transparency','Excluir','Desfazer','Refazer','magnet'];bar.append(...[...bar.children].sort((a,b)=>order.indexOf(a.dataset.toolbarKey)-order.indexOf(b.dataset.toolbarKey)));bar.hidden=!value;main.classList.toggle('editing-toolbar-open',value);if(!value){closeMenus();activate(null);}},disable(){for(const b of [...bar.querySelectorAll('button'),...[...menus.values()].flatMap(m=>[...m.querySelectorAll('button,input,select')])])b.disabled=true;},bar};
}
