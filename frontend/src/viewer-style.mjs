// Presentation corrections never rewrite the source scene or the party KMZ.
export function displayStyle(node) {
  if (node.type !== 'line' || node.kmzParty !== 'azul' || !node.style || node.style.width <= 5) return node.style;
  const logistics = String(node.kmzPath || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
    .split('/').some(folder => folder.trim() === 'logistica');
  return logistics ? {...node.style, width:5} : node.style;
}
