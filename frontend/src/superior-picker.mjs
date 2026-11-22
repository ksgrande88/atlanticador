export function superiorPicker({party, candidates, onSelect}) {
  const host=document.createElement('div');
  host.className='superior-picker';
  const search=document.createElement('input');
  search.type='search';search.placeholder='Buscar organização superior';
  search.setAttribute('aria-label','Buscar organização superior');
  const list=document.createElement('select');
  list.size=6;list.required=true;
  list.setAttribute('aria-label','Organizações superiores');
  const status=document.createElement('small');
  status.setAttribute('role','status');
  const normalize=text=>String(text).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
  let selected=null;
  function available(){
    return candidates().filter(item=>item.source===party()&&item.kind==='point');
  }
  function refresh(){
    const words=normalize(search.value).trim().split(/\s+/).filter(Boolean);
    const rows=available().filter(item=>words.every(word=>normalize(item.name).includes(word)));
    list.replaceChildren();
    for(const item of rows){
      const option=new Option(item.name,item.id);
      option.disabled=!/^\d{1,6}(?!\d)/.test(item.name.trim());
      if(option.disabled)option.text+=' — sem número identificador';
      list.append(option);
    }
    list.value=selected?.id||'';
    status.textContent=rows.length?rows.length+' organizações · '+(selected?'Superior selecionado: '+selected.name:'Selecione o superior na lista.'):'Nenhuma organização encontrada neste partido.';
  }
  search.addEventListener('input',()=>{selected=null;onSelect(null);refresh();});
  list.addEventListener('change',()=>{
    selected=available().find(item=>item.id===list.value)||null;
    onSelect(selected);
    status.textContent=selected?'Superior selecionado: '+selected.name:'Selecione o superior na lista.';
  });
  host.append(search,list,status);refresh();
  return {element:host,reset(){selected=null;search.value='';onSelect(null);refresh();},selected:()=>selected};
}

