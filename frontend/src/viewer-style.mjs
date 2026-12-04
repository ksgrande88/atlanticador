// Presentation corrections never rewrite the source scene or the party KMZ.
export function displayStyle(node, {party='direx'}={}) {
  if(node.style?.normPoint)return node.style;
  if(node.confirmedEnemy&&node.type==='point'&&node.style?.symbol==='image')return {...node.style,symbolAffiliation:party==='direx'&&node.kmzParty==='vermelho'?'azul':'vermelho'};
  const redReference=node.kmzParty==='direx'&&String(node.kmzPath||'').split('/').some(x=>x.trim().toLowerCase()==='vermelho');
  if(node.kmzParty==='vermelho'&&node.style?.image?.hostile){
    return {...node.style,image:party==='direx'?node.style.image.hostile:node.style.image,symbolAffiliation:null};
  }
  if(party==='direx'&&(node.kmzParty==='vermelho'||redReference)&&node.type==='point'&&node.style?.symbol==='image')return {...node.style,symbolAffiliation:'vermelho'};
  if(party==='vermelho'&&node.kmzParty==='vermelho'&&!node.confirmedEnemy&&node.type==='point'&&node.style?.symbol==='image')return {...node.style,symbolAffiliation:'azul'};
  if (node.type !== 'line' || node.kmzParty !== 'azul' || !node.style || node.style.width <= 5) return node.style;
  const logistics = String(node.kmzPath || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
    .split('/').some(folder => folder.trim() === 'logistica');
  return logistics ? {...node.style, width:5} : node.style;
}
