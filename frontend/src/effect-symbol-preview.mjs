const NS='http://www.w3.org/2000/svg';
export function effectSymbolPreview({name,designation,subordination,nature,echelon,affiliation}){
 if(arguments[0].symbol_svg){const item=arguments[0],doc=new DOMParser().parseFromString(item.affiliation==='vermelho'?item.hostile_symbol_svg:item.symbol_svg,'image/svg+xml'),root=doc.documentElement;root.setAttribute('aria-label','Prévia da calunga');root.setAttribute('role','img');return document.importNode(root,true);}
 const root=document.createElementNS(NS,'svg');root.setAttribute('viewBox','0 0 128 140');root.setAttribute('aria-label','Prévia da calunga');root.setAttribute('role','img');
 const blue=affiliation!=='vermelho',color=blue?'#17669b':'#a82432';
 function node(tag,attrs,text){const n=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,v);if(text!=null)n.textContent=text;root.append(n);return n;}
 node('path',{d:blue?'M22 26H106V78H22Z':'M64 12L116 52L64 92L12 52Z',fill:blue?'#a2d7ed':'#f1a2a8',stroke:color,'stroke-width':3});
 const marks={Infantaria:'M38 36L90 68M90 36L38 68',Cavalaria:'M38 68L90 36',Engenharia:'M40 64V40H88V64M52 40V64M76 40V64','Comunicações':'M46 36L74 48L56 55L82 69'};
 if(marks[nature])node('path',{d:marks[nature],fill:'none',stroke:color,'stroke-width':3});else node('circle',{cx:64,cy:52,r:nature==='Artilharia'?7:13,stroke:color,fill:nature==='Artilharia'?color:'none','stroke-width':3});
 const title=designation||name||'',font=Math.max(7,Math.min(13,110/(Math.max(1,title.length)*.6)));
 for(const[text,y,size]of [[echelon,16,13],[title,118,font],[subordination,134,11]])node('text',{x:64,y,'text-anchor':'middle',fill:'#111','font-size':size,'font-family':'Arial','paint-order':'stroke',stroke:'#fff','stroke-width':1.5},text||'');
 return root;
}
