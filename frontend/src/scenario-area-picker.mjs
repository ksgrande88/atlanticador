import {blockUntil,showWarning} from './feedback.mjs';
import {GEOGRAPHY_PRESETS, readGeographyPreset} from './geography-workspace.mjs';
import {circleDefinition} from './scenario-circle-editor.mjs';

let catalog;
function areas() {
  return catalog ??= Promise.all(GEOGRAPHY_PRESETS.map(readGeographyPreset)).then(([countries, states]) => {
    function entries({scene}, uf) {
      const shapes = new Map();
      for (const feature of scene.features) {
        if (!feature.rings) continue;
        if (!shapes.has(feature.layerId)) shapes.set(feature.layerId, []);
        shapes.get(feature.layerId).push(feature);
      }
      return scene.nodes.filter(node => shapes.has(node.id)).map(node => {
        const features = shapes.get(node.id);
        const code = features[0].description.match(/^SIGLA_UF:\s*([A-Z]{2})/m)?.[1];
        return {id: uf ? 'uf-'+code : 'pais-'+node.name, name: node.name,
          label: uf ? code+' — '+node.name : node.name, features};
      }).sort((a,b)=>a.label.localeCompare(b.label,'pt-BR'));
    }
    return {states: entries(states,true), countries: entries(countries,false)};
  }).catch(error => { catalog = null; throw error; });
}

function randomArea(countries) {
  const country = countries[Math.floor(Math.random()*countries.length)];
  const polygons = country.features.map(feature => feature.rings.map(ring => ring.map(vertex=>vertex.coord)));
  const points = polygons.flat(2);
  const xs=points.map(p=>p[0]), ys=points.map(p=>p[1]);
  const west=Math.min(...xs), east=Math.max(...xs), south=Math.min(...ys), north=Math.max(...ys);
  for(let attempt=0;attempt<40;attempt++){
    const x=west+Math.random()*(east-west), y=south+Math.random()*(north-south), radius=.35+Math.random()*.55;
    const ring=Array.from({length:7},(_,i)=>{
      const angle=i*Math.PI*2/7, length=radius*(.75+Math.random()*.25);
      return [x+Math.cos(angle)*length,y+Math.sin(angle)*length];
    });
    const parts=polygonClipping.intersection(polygons,[[ring]]);
    if(!parts.length)continue;
    return {id:'aleatoria-'+Date.now(),name:'Área aleatória · '+country.name,
      features:parts.map(part=>({rings:part.map(coords=>coords.slice(0,-1).map(coord=>({coord})))}))};
  }
  throw Error('O sorteio não encontrou uma área. Tente novamente.');
}

export function createAreaPicker({preview,add,remove,current,draw,edit}) {
  const box=document.createElement('section');box.className='import-section';box.setAttribute('aria-labelledby','import-area-title');
  const legend=document.createElement('h3');legend.className='panel-heading';legend.id='import-area-title';legend.textContent='Criar cenário';
  const label=document.createElement('label');label.className='confrontation-field';label.append('Escolher área');
  const search=document.createElement('input');search.type='search';search.placeholder='Buscar sigla, estado ou país';label.append(search);
  const list=document.createElement('div');list.className='area-options';list.hidden=true;
  const color=document.createElement('input');color.type='color';color.value='#6fa8dc';
  const opacity=document.createElement('input');opacity.type='range';opacity.min='0';opacity.max='100';opacity.value='42';
  const colorLabel=document.createElement('label');colorLabel.append('Cor ',color);
  const opacityLabel=document.createElement('label');opacityLabel.append('Transparência ',opacity);
  const status=document.createElement('p');status.setAttribute('role','status');
  const button=document.createElement('button');button.type='button';button.className='control';button.textContent='Adicionar';blockUntil(button,'Escolha uma área nas sugestões para adicionar.');
  const included=document.createElement('select');included.multiple=true;included.size=4;
  const includedLabel=document.createElement('label');includedLabel.className='confrontation-field';includedLabel.append('Áreas incluídas',included);
  const actions=document.createElement('div'), tools=document.createElement('div');
  function control(parent,text,action){
    const item=document.createElement('button');item.type='button';item.className='control';item.textContent=text;
    item.onclick=()=>{try{action();}catch(error){status.textContent=error.message;showWarning(error.message);}};parent.append(item);return item;
  }
  actions.append(button);
  const chosen=()=>[...included.selectedOptions].map(option=>option.value);
  const selectedForRemoval=()=>chosen().length?chosen():selected&&current().has(selected.id)?[selected.id]:[];
  const removeButton=control(actions,'Remover',()=>{
    remove(selectedForRemoval());preview(null);selected=null;search.value='';blockUntil(button,'Escolha uma área nas sugestões para adicionar.');refresh();status.textContent='Áreas removidas.';
  });
  function applyGeometry(operator,label){
    const ids=chosen(),entries=ids.map(id=>current().get(id));
    const geometries=entries.map(({area})=>area.features.map(feature=>feature.rings.map(ring=>ring.map(vertex=>vertex.coord))));
    const result=polygonClipping[operator](...geometries);
    if(!result.length)throw Error('A operação não deixou uma área. A seleção foi preservada.');
    const area={id:crypto.randomUUID(),name:label+' · '+entries[0].area.name,
      features:result.map(part=>({rings:part.map(ring=>ring.slice(0,-1).map(coord=>({coord})))}))};
    add(area,entries[0].style,ids);preview(null);refresh(area.id);status.textContent='Área resultante adicionada.';
  }
  const combinations=[control(tools,'Unir',()=>applyGeometry('union','União')),
    control(tools,'Subtrair',()=>applyGeometry('difference','Subtração')),
    control(tools,'Intersecção',()=>applyGeometry('intersection','Intersecção'))];
  combinations[1].title='Subtrai as demais áreas selecionadas da primeira na lista.';
  const editButton=control(tools,'Editar',()=>{
    const id=chosen()[0],entry=current().get(id);
    edit(entry.area,entry.style,(area,appearance)=>{add(area,appearance||entry.style);refresh(id);status.textContent='Área atualizada.';});
  });
  const convertButton=control(tools,'Converter em polígono',()=>{
    const id=chosen()[0],entry=current().get(id),area=structuredClone(entry.area);
    delete area.circle;
    if(area.name.startsWith('Área circular'))area.name=area.name.replace('Área circular','Polígono');
    add(area,entry.style);refresh(id);status.textContent='Convertido em polígono. Use Editar para ajustar os vértices.';
  });
  control(tools,'Criar',()=>{
    draw(style(),coords=>{
      const area={id:crypto.randomUUID(),name:'Área desenhada '+(current().size+1),
        features:[{rings:[coords.map(coord=>({coord}))]}]};
      add(area,style());refresh(area.id);status.textContent=area.name+' adicionada.';
    });
  });
  function updateButtons(){
    blockUntil(removeButton,selectedForRemoval().length?'':'Selecione uma área incluída para remover.');
    blockUntil(editButton,chosen().length===1?'':'Selecione uma única área incluída para editar.');
    convertButton.hidden=chosen().length!==1||!circleDefinition(current().get(chosen()[0]).area);
    for(const item of combinations)blockUntil(item,chosen().length>=2?'':'Selecione pelo menos duas áreas incluídas.');
  }
  function refresh(id){
    included.replaceChildren(...[...current()].map(([key,{area}])=>new Option(area.name,key)));
    if(id)included.value=id;
    updateButtons();
  }
  included.onchange=updateButtons;
  const style=()=>({color:color.value,fillOpacity:1-Number(opacity.value)/100});
  let selected, revision=0;
  async function suggestions(){
    const request=++revision;
    list.hidden=false;list.textContent='Carregando áreas…';
    try{
      const {states,countries}=await areas();
      if(request!==revision)return;
      const normalize=text=>text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'');
      const query=normalize(search.value.trim());
      list.replaceChildren();
      for(const entry of [{label:'Aleatório'},...states,...countries].filter(item=>normalize(item.label).includes(query))){
        const item=document.createElement('button');item.type='button';item.textContent=entry.label;
        item.onclick=()=>{
          try{
            selected=entry.id?entry:randomArea(countries);
            search.value=entry.label;list.hidden=true;blockUntil(button,'');included.selectedIndex=-1;updateButtons();
            preview(selected,style(),true);status.textContent=selected.name;
          }catch(error){status.textContent=error.message;showWarning(error.message);}
        };
        list.append(item);
      }
      if(!list.childElementCount)list.textContent='Nenhuma área encontrada.';
    }catch(error){if(request===revision)list.textContent=error.message;}
  }
  search.onfocus=()=>{if(selected)search.select();suggestions();};
  search.oninput=()=>{selected=null;blockUntil(button,'Escolha uma área nas sugestões para adicionar.');included.selectedIndex=-1;updateButtons();preview(null);suggestions();};
  search.onkeydown=event=>{
    if(event.key==='ArrowDown'&&!list.hidden){event.preventDefault();list.querySelector('button')?.focus();}
    if(event.key==='Escape'&&!list.hidden){event.preventDefault();event.stopPropagation();list.hidden=true;++revision;}
  };
  box.addEventListener('focusout',event=>{
    if(!box.contains(event.relatedTarget)){list.hidden=true;++revision;}
  });
  color.oninput=opacity.oninput=()=>{if(selected)preview(selected,style());};
  button.onclick=()=>{
    if(!selected)return;
    add(selected,style());preview(null);status.textContent=selected.name+' adicionado às instituições.';refresh(selected.id);
    selected=null;search.value='';blockUntil(button,'Escolha uma área nas sugestões para adicionar.');
  };
  refresh();
  box.addEventListener('atl-scenario-areas-changed',event=>{
    if(box.isConnected)refresh(event.detail);
  });
  const appearance=document.createElement('div');appearance.className='scenario-area-appearance';appearance.append(colorLabel,opacityLabel);
  actions.className=tools.className='scenario-area-actions';
  box.append(legend,label,list,actions,includedLabel,tools,appearance,status);
  return box;
}
