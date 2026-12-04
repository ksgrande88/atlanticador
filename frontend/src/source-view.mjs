// View rules never mutate party sources or saved visibility preferences.
export const SOURCE_ORDER=['azul','vermelho','direx'];
export const SOURCE_LABELS={azul:'Azul',vermelho:'Vermelho',direx:'DIREx'};
export function partyReference(path) {
  return String(path||'').split('/').some(name=>{
    const plain=name.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z]/g,'');
    return plain==='documentacaodeexercicio'||plain==='documentacaodoexercicio';
  });
}
export function sourceVisible(node,activeParty,source=node.kmzParty||node.branch) {
  if(node.scenarioAreaParty)return node.scenarioAreaParty===activeParty;
  if(activeParty==='direx'&&node.confirmedEnemy)return false;
  if(activeParty!=='direx')return source===activeParty;
  return !(['azul','vermelho'].includes(source)&&(node.partyReference||partyReference(node.kmzPath)));
}

export function startupVisibility(nodes) {
  const result=new Map(nodes.map(n=>[n.id,n.visible])),lookup=new Map(nodes.map(n=>[n.id,n]));
  const plain=text=>String(text).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
  for(const source of SOURCE_ORDER){
    const wanted=source==='direx'?['0limiteseareas','limiteseareas']:['movman','movimentoemanobra','movimentomanobra'];
    const selected=nodes.filter(n=>n.kmzParty===source&&String(n.kmzPath||'').split('/').some(part=>wanted.includes(plain(part))));
    // Preserve source-declared visibility for custom/minimal files without the
    // exercise folders; never turn an unrecognized file into an empty map.
    selected.push(...nodes.filter(n=>n.kmzParty===source&&(n.effectLayer||n.confirmedEnemy||n.cartographicLayerId||n.cartographicId)));
    if(!selected.length)continue;
    for(const n of nodes)if(n.kmzParty===source)result.set(n.id,false);
    for(const n of selected){
      let node=n,seen=new Set();
      while(node&&!seen.has(node.id)){seen.add(node.id);result.set(node.id,true);node=lookup.get(node.parent);}
    }
  }
  for(const node of nodes){let n=node,seen=new Set();while(n&&!seen.has(n.id)){seen.add(n.id);if(n.effectLayer){result.set(node.id,node.visible);break;}n=lookup.get(n.parent);}}
  return result;
}
