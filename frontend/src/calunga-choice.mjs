export function calungaChoice(select, label, preview) {
  const host=document.createElement('span');
  host.className='calunga-choice';
  const trigger=document.createElement('button');
  trigger.type='button';trigger.setAttribute('aria-haspopup','listbox');
  const list=document.createElement('div');
  list.className='calunga-choice-list';list.popover='auto';
  list.setAttribute('role','listbox');list.setAttribute('aria-label',label);
  select.hidden=true;
  select.after(host);host.append(trigger,list);
  function contents(option) {
    const text=document.createElement('span');text.textContent=option.text;
    const fragment=document.createDocumentFragment();
    try{
      const icon=preview(option.value);
      icon.setAttribute('aria-hidden','true');fragment.append(icon);
    }catch{}
    fragment.append(text);return fragment;
  }
  function refresh(){
    const option=select.selectedOptions[0];
    if(!option)return;
    trigger.replaceChildren(contents(option));
    trigger.setAttribute('aria-label',label+' · '+option.text);
    trigger.disabled=select.disabled;
  }
  function close(){list.hidePopover();trigger.focus();}
  trigger.onclick=()=>{
    if(list.matches(':popover-open')){list.hidePopover();return;}
    list.replaceChildren();
    for(const option of select.options){
      const row=document.createElement('button');row.type='button';
      row.setAttribute('role','option');row.setAttribute('aria-selected',String(option.selected));
      row.append(contents(option));
      row.onclick=()=>{
        select.value=option.value;select.dispatchEvent(new Event('input',{bubbles:true}));
        refresh();close();
      };
      list.append(row);
    }
    list.showPopover();
    const bounds=trigger.getBoundingClientRect();
    list.style.width=Math.max(160,Math.min(bounds.width,260,innerWidth-16))+'px';
    list.style.left=Math.max(8,Math.min(bounds.left,innerWidth-list.offsetWidth-8))+'px';
    const below=innerHeight-bounds.bottom-8,above=bounds.top-8;
    list.style.maxHeight=Math.min(360,Math.max(below,above))+'px';
    list.style.top=(below>=Math.min(240,above)?bounds.bottom:Math.max(8,bounds.top-list.offsetHeight))+'px';
    list.querySelector('[aria-selected=true]')?.focus();
  };
  list.addEventListener('keydown',event=>{
    const rows=[...list.children],index=rows.indexOf(document.activeElement);
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){
      event.preventDefault();rows[(index+(event.key==='ArrowDown'?1:rows.length-1))%rows.length]?.focus();
    }
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}
  });
  select.addEventListener('input',refresh);
  return refresh;
}

