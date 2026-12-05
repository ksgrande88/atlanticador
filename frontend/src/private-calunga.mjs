import {showWarning} from './feedback.mjs';
import {loadCalunga,generateCalunga} from './calunga-generator.mjs';
import {effectSymbolPreview} from './effect-symbol-preview.mjs';
import {superiorPicker} from './superior-picker.mjs';
import {calungaChoice} from './calunga-choice.mjs';
import {dockBox} from './box-dock.mjs';
const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
export function privateCalungaComposer({main,party,candidates,onPlace}){
 const panel=el('aside');panel.id='private-calunga-editor';panel.className='layers-panel is-open metal private-calunga-editor';panel.hidden=true;panel.setAttribute('aria-label','Calunga privada');const heading=el('div');heading.className='panel-heading';panel.append(heading);main.append(panel);const dock=dockBox(panel,{kind:'addition',title:'Calunga privada',onClose:()=>panel.hidden=true});const body=el('div');body.className='panel-body cartographic-body';panel.append(body);
 async function show(){panel.hidden=false;dock.setCollapsed(false);body.replaceChildren(el('p','Carregando motor de calungas…'));const cat=await loadCalunga();body.replaceChildren();
 const form={};function field(label,input){const wrapper=el('label');wrapper.append(el('span',label),input);body.append(wrapper);return input;}
 function select(label,rows){const input=el('select');for(const [code,text]of rows)input.append(new Option(text,code));form[label]=input;return field(label,input);}
 const set=select('Conjunto',cat.sets.map(x=>[x.code,x.label])),nature=select('Natureza',[]),echelon=select('Escalão',cat.echelons.map(x=>[x[0],x[1]])),designation=el('input');designation.value='1';designation.maxLength=30;field('Número / designação',designation);
 const transversal=select('Transversal',[]),mod1=select('Modificador 1',[]),mod2=select('Modificador 2',[]),ftpc=select('PC / força-tarefa',[['0','Unidade'],['1','Posto de comando'],['2','Força-tarefa'],['3','Posto de comando de força-tarefa']]);
 const name=el('output'),preview=el('div');preview.className='private-calunga-preview';body.prepend(name,preview);const message=el('p');message.setAttribute('role','status');let subordination='',generated=null;const refreshers=[];
 const spec=()=>({symbol_set:set.value,symbol_code:nature.value,echelon_code:echelon.value,designation:designation.value,subordination,transversal:transversal.value,modifier1:mod1.value,modifier2:mod2.value,ftpc:ftpc.value});
 function update(){try{generated=generateCalunga(cat,spec());name.textContent=generated.name;preview.replaceChildren(effectSymbolPreview({...generated,affiliation:party()}));message.textContent='';}catch(error){generated=null;message.textContent=error.message;}for(const refresh of refreshers)refresh();}
 const superior=superiorPicker({party,candidates,onSelect:item=>{subordination=item?.name.trim().match(/^\d{1,6}/)?.[0]||'';update();}});field('Subordinação · organização superior',superior.element);
 function options(input,rows){input.replaceChildren(...rows.map(row=>new Option(row.label,row.code)));}
 function updateSet(){const group=cat.sets.find(g=>g.code===set.value);options(nature,group.symbols);options(transversal,group.transversal);options(mod1,group.modifier1);options(mod2,group.modifier2);const unit=['10','11'].includes(set.value);echelon.disabled=ftpc.disabled=!unit;echelon.value=unit?'16':'00';ftpc.value='0';if(set.value==='10')nature.value='12110000';update();}
 set.value='10';set.onchange=updateSet;for(const input of [nature,echelon,designation,transversal,mod1,mod2,ftpc])input.addEventListener('input',update);updateSet();
 for(const [control,key,label]of [[transversal,'transversal','Transversal'],[mod1,'modifier1','Modificador 1'],[mod2,'modifier2','Modificador 2']])refreshers.push(calungaChoice(control,label,value=>effectSymbolPreview({...generateCalunga(cat,{...spec(),subordination:'',[key]:value},{showDesignation:false}),affiliation:party()})));
 for(const refresh of refreshers)refresh();const place=el('button','Posicionar na camada');place.type='button';place.className='control';place.onclick=()=>{update();if(!generated||!designation.value.trim()){message.textContent='Confira a designação e a composição.';showWarning(message.textContent);return;}if(!superior.selected()||!/^\d{1,6}$/.test(subordination)){message.textContent='Selecione a organização superior.';showWarning(message.textContent);return;}try{onPlace(structuredClone(generated));panel.hidden=true;}catch(error){message.textContent=error.message;showWarning(error.message);}};body.append(place,message);
 }
 return {show,hide:()=>panel.hidden=true};
}
