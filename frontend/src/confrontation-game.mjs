// Abstract game points only. No troop characteristics or doctrinal tables.
export const gameProfiles=['Muito Fácil','Fácil','Médio','Difícil','Muito Difícil'];
export function gameComparison(units,initiative,random=Math.random){
 return units.map(unit=>{const roll=.8+.4*random(),attacker=unit.source===initiative;
  return {id:unit.element_id,values:gameProfiles.map((_,i)=>Math.round((attacker?4+4*i:24-4*i)*roll*10)/10)};
 });
}
