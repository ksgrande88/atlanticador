// Presentation corrections never rewrite the source scene or the party KMZ.
export function displayStyle(node, {party='direx'}={}) {
  if(node.confirmedEnemy&&node.type==='point'&&node.style?.symbol==='image')return {...node.style,symbolAffiliation:'vermelho'};
  if(party==='direx'&&node.kmzParty==='vermelho'&&node.type==='point'&&node.style?.symbol==='image')return {...node.style,symbolAffiliation:'vermelho'};
  if(party==='vermelho'&&node.kmzParty==='vermelho'&&!node.confirmedEnemy&&node.type==='point'&&node.style?.symbol==='image')return {...node.style,symbolAffiliation:'azul'};
  if (node.type !== 'line' || node.kmzParty !== 'azul' || !node.style || node.style.width <= 5) return node.style;
  const logistics = String(node.kmzPath || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
    .split('/').some(folder => folder.trim() === 'logistica');
  return logistics ? {...node.style, width:5} : node.style;
}
