// Modelos de cálculo do Confronto. Funções puras: sem DOM, sem rede, sem gravação.
// Cada coluna aplica somente a regra do seu modelo; os resultados nunca são misturados.
// Saída em pontos percentuais (p.p.) de degradação por tropa, antes do arredondamento de exibição.

export const MODELS=[
 {key:'puro',label:'DAMEPLAN puro',title:'Somente o que o manual prevê (3.7.9.5): linhas 2:1 a 5:1 da tabela de degradação em 24 h. Sem interpolação nem sorteio. A PRC calculada é enquadrada na linha tabelada mais próxima, convenção do sistema que não consta do manual. Movimento: não previsto.'},
 {key:'base',label:'DAMEPLAN — base doutrinária',title:'Mesma composição de poder do manual (valores relativos, apoio de fogo e média dos nove fatores). Degradação interpolada entre as linhas 2:1 e 5:1, distribuída entre as tropas com variação de ±40% e média ponderada pelo poder preservada. Fora de 2:1 a 5:1: não previsto, arbitrar.'},
 {key:'combater',label:'CombaTer',title:'Reproduz as convenções do programa: faixas de PRC em degraus, pesos por missão (ataque principal 55%, secundário 35%, apoio de fogo 10%, com redistribuição quando falta uma missão) e 65% para a manobra na defesa com apoio de fogo. Sem sorteio.'},
 {key:'sbe',label:'SBE adaptado',title:'Simulador Bagual de Entrevero: dados (maior de N para o atacante, maior de 2 para o defensor), bônus de natureza e de posição, matriz 9×9, bônus de fogo e GE/Ciber, teto de 33. Adaptado: bônus de natureza ponderado pelo poder, arredondamento matemático, rodada de 24 h. Clique para abrir o site de referência.',link:'https://sites.google.com/view/sml-combate/sbe'},
 {key:'atl',label:'ATLANTICADOR',title:'Poder pelo DAMEPLAN; PRC dividida pelo coeficiente da posição defensiva; degradação contínua por interpolação (prolongada fora de 2:1 a 5:1, com aviso); agregado fixo; distribuição entre as tropas com ±40%. Convenção do exercício, não do manual.'}
];

export const FACTORS=[
 ['Moral','Op Psico'],['Efeito profissional','Mov Man'],['Experiência de combate','Mov Man'],['Escalão superior','Mov Man'],
 ['Logística','Logística'],['Comunicações','C2/GE/Ciber'],['MCP','Proteção'],['GE','C2/GE/Ciber'],['Apoio antiaéreo','Proteção']
];

export const POSITIONS=[['nenhuma','Sem organização'],['sumaria','Sumariamente organizada'],['organizada','Organizada (≥ 5 dias de preparo)'],['fortificada','Fortificada']];
// Coeficiente = 80 ÷ capacidade mínima que sustenta a defesa (DAMEPLAN 3.7.9.6.2). Convenção do exercício.
export const POSITION_COEFFICIENT={nenhuma:1,sumaria:80/70,organizada:80/50,fortificada:80/50};
const POSITION_BONUS={nenhuma:0,sumaria:1,organizada:2,fortificada:3};

export const VISIBILITY=[[1,'Normal (diurno ou noturno com visão noturna)'],[0.25,'Noturno sem visão noturna']];

// DAMEPLAN 3.7.5.4 (Nossas Forças) e categoria de dano do SBE.
export const FIRE=[
 ['gac105','GAC 105',1.6,'art105'],['gac105ap','GAC 105 AP',2.0,'art105'],['gac155ar','GAC 155 AR',2.5,'art155'],
 ['gac155ap','GAC 155 AP',2.8,'art155'],['gac155ap4','GAC 155 AP (4 Bia)',3.9,'art155'],['gaclmf','GAC LMF',8,'missil'],
 ['gmf','GMF',12,'missil'],['bia155','Bia 155',0.8,'art155'],['bia105','Bia 105',0.6,'art105'],['bialmf','Bia LMF',2.5,'missil'],['biamrtp','Bia Mrt P',0.3,'mrtp']
];
const SBE_FIRE={art155:2.5,missil:5,art105:1.5,mrtp:0.8};

// DAMEPLAN 3.7.5.1 a 3.7.5.3, coluna Nossas Forças: [ofensivo, defensivo].
const GU={'Inf/Bld':[9.6,13.2],'Inf/Mec':[5.8,8.1],'Inf/Mtz':[3.3,4.5],'Inf/Leve':[3.3,4.5],'Cav/Mec':[5.8,8.1],'Cav/Bld':[9.6,13.2]};
const UN={'Inf/Leve':[0.9,1.4],'Inf/Mtz':[1.1,1.5],'Inf/Mec':[1.4,1.8],'Inf/Bld':[2.2,3.1],'Cav/Mec':[1.7,2.4],'Cav/Bld':[2.4,3.3]};
const SU={'Inf/Bld':[0.5,0.7],'Inf/Mec':[0.4,0.5],'Inf/Leve':[0.3,0.4],'Inf/Mtz':[0.3,0.4],'Cav/Mec':[0.5,0.7],'Cav/Bld':[0.6,0.8]};
const TABLES={Bda:[GU,'3.7.5.1'],Btl:[UN,'3.7.5.2'],Rgt:[UN,'3.7.5.2'],Cia:[SU,'3.7.5.3']};

export function catalogCoefficient(u){
 const [table,item]=TABLES[u.echelon]||[];const value=table?.[`${u.nature}/${u.type}`];
 return value?{ofs:value[0],def:value[1],label:`${u.echelon} ${u.nature} ${u.type} · DAMEPLAN ${item}: ${value[0]}/${value[1]}`.replace('.',',')}:null;
}

// DAMEPLAN 3.7.9.5, ataque: PRC 2:1, 3:1, 4:1, 5:1.
const KNOTS=[2,3,4,5],ATTACK=[35,25,20,18],DEFENCE=[18,20,25,35];
const SBE_MATRIX=[
 [[25,0],[22.5,2.5],[20,5],[17.5,7.5],[15,10],[12.5,10],[10,7.5],[10,7.5],[7.5,5]],
 [[22.5,2.5],[20,2.5],[17.5,2.5],[15,2.5],[12.5,5],[10,5],[7.5,5],[7.5,5],[5,7.5]],
 [[20,5],[17.5,5],[15,5],[12.5,7.5],[10,7.5],[10,7.5],[10,7.5],[7.5,10],[5,10]],
 [[17.5,7.5],[17.5,7.5],[15,10],[15,10],[15,12.5],[15,12.5],[12.5,15],[10,15],[7.5,15]],
 [[15,10],[12.5,10],[12.5,10],[12.5,12.5],[12.5,12.5],[12.5,15],[10,15],[7.5,15],[5,17.5]],
 [[12.5,10],[12.5,10],[12.5,10],[12.5,12.5],[10,12.5],[10,12.5],[7.5,15],[7.5,15],[5,17.5]],
 [[10,7.5],[10,7.5],[10,7.5],[10,12.5],[7.5,12.5],[7.5,15],[7.5,15],[5,17.5],[5,20]],
 [[10,7.5],[10,7.5],[10,10],[10,12.5],[7.5,12.5],[7.5,15],[5,17.5],[5,20],[2.5,22.5]],
 [[7.5,5],[5,7.5],[5,10],[5,12.5],[5,15],[2.5,17.5],[2.5,20],[2.5,22.5],[0,25]]
];

const half=x=>Math.floor(x+0.5);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const num=n=>Number(n).toLocaleString('pt-BR',{maximumFractionDigits:2});
export const newSeed=()=>({dist:Math.floor(Math.random()*2**32),dice:Math.floor(Math.random()*2**32)});
export function mulberry32(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

export const roleOf=(u,initiative)=>u.source===initiative?'atq':'def';

function proposeFire(units){
 const rows=new Map();
 for(const u of units){
  if(u.echelon!=='Bda')continue;
  const meio=u.type==='Bld'?'gac155ap':u.type==='Mec'?'gac155ar':u.type==='Leve'||u.type==='Mtz'?'gac105':null;
  if(meio)rows.set(meio,(rows.get(meio)||0)+1);
 }
 return [...rows].map(([meio,qtd])=>({meio,qtd}));
}

// Valores propostos. Tudo editável na tela; nada é gravado antes de a pessoa escolher uma coluna.
export function defaultParams(units,initiative){
 const side=s=>units.filter(u=>roleOf(u,initiative)===s);
 const party=s=>({visibilidade:1,terreno:1,fatores:FACTORS.map(()=>1),fogo:proposeFire(side(s)),ge:false,ciber:false});
 const unidades={};
 for(const u of units){
  const c=catalogCoefficient(u);
  unidades[u.element_id]={coef:c?(roleOf(u,initiative)==='atq'?c.ofs:c.def):null,origem:c?.label||'Sem coeficiente no catálogo: informe',missao:'principal'};
 }
 return {posicao:'organizada',atq:party('atq'),def:party('def'),unidades};
}

export function formatPrc(prc){
 if(!Number.isFinite(prc))return '—';
 return prc>=1?`${num(prc)} : 1`:`1 : ${num(1/prc)}`;
}

function interpolate(prc){
 const i=prc<3?0:prc<4?1:2,t=(prc-KNOTS[i])/(KNOTS[i+1]-KNOTS[i]);
 const at=(a)=>clamp(a[i]+(a[i+1]-a[i])*t,0,100);
 return [at(ATTACK),at(DEFENCE)];
}
function steps(prc){
 if(prc<2)return [Math.min(55,35+10*(2-prc)),Math.max(10,18-2*(2-prc))];
 if(prc<3)return [35,18];if(prc<4)return [25,20];if(prc<5)return [20,25];return [18,35];
}

// Distribui a taxa do lado entre as tropas: cada tropa fica em [0,6×taxa; 1,4×taxa] (±40%), limitada à
// capacidade que ainda possui, e a média ponderada pelo poder empregado é preservada.
function spread(rate,items,rng,notes,label,variation=0.4){
 const n=items.length;if(!n||rate<=0)return items.map(()=>0);
 if(n===1)return [Math.min(rate,items[0].avail)];
 const total=items.reduce((s,i)=>s+i.w,0);
 if(total<=0)return items.map(i=>Math.min(rate,i.avail));
 const lo=items.map(i=>Math.min((1-variation)*rate,i.avail)),hi=items.map(i=>Math.min((1+variation)*rate,i.avail));
 const target=rate*total;
 const values=items.map((_,k)=>lo[k]+(hi[k]-lo[k])*rng());
 for(let round=0;round<60;round++){
  const error=target-values.reduce((s,v,k)=>s+v*items[k].w,0);
  if(Math.abs(error)<1e-9)break;
  const free=values.map((v,k)=>error>0?v<hi[k]-1e-12:v>lo[k]+1e-12);
  const weight=items.reduce((s,i,k)=>s+(free[k]?i.w:0),0);
  if(!weight)break;
  values.forEach((v,k)=>{if(free[k])values[k]=clamp(v+error/weight,lo[k],hi[k]);});
 }
 const achieved=values.reduce((s,v,k)=>s+v*items[k].w,0)/total;
 if(Math.abs(achieved-rate)>0.005)notes.push(`${label}: a capacidade remanescente limitou a perda ponderada a ${num(achieved)} p.p. (taxa ${num(rate)}).`);
 return values;
}

function fireOf(party){return (party.fogo||[]).reduce((s,r)=>{const f=FIRE.find(x=>x[0]===r.meio);return s+(f?f[2]*Math.max(0,Number(r.qtd)||0):0);},0);}
function fireCategory(party){return (party.fogo||[]).reduce((m,r)=>{const f=FIRE.find(x=>x[0]===r.meio);return f&&Number(r.qtd)>0?Math.max(m,SBE_FIRE[f[3]]):m;},0);}
const mean=a=>a.reduce((s,v)=>s+Number(v),0)/a.length;

export function runModels({units,initiative,params,seed}){
 const result=(reason,ctx={})=>({ctx,models:MODELS.map(m=>({...m,rows:null,reason,notes:[]}))});
 const items=units.map(u=>{
  const role=roleOf(u,initiative),p=params.unidades[u.element_id]||{},coef=Number(p.coef),capacity=Math.max(0,100-(u.initial_damage||0))/100;
  return {u,id:u.element_id,role,coef,capacity,pc:coef*capacity,avail:100-(u.initial_damage||0),missao:p.missao||'principal'};
 });
 const atq=items.filter(i=>i.role==='atq'),def=items.filter(i=>i.role==='def');
 if(!atq.length||!def.length)return result('Selecione tropas dos dois lados.');
 const missing=items.filter(i=>!(i.coef>0));
 if(missing.length)return result('Informe o coeficiente de: '+missing.map(i=>i.u.name).join(', ')+'.');
 const averageAtq=mean(params.atq.fatores),averageDef=mean(params.def.fatores);
 if(!(averageAtq>0)||!(averageDef>0))return result('Os fatores multiplicadores precisam ser positivos.');
 const manAtq=atq.reduce((s,i)=>s+i.pc,0),manDef=def.reduce((s,i)=>s+i.pc,0),fireAtq=fireOf(params.atq),fireDef=fireOf(params.def);
 const pcAtq=(manAtq*params.atq.visibilidade*params.atq.terreno+fireAtq)*averageAtq;
 const pcDef=(manDef*params.def.visibilidade*params.def.terreno+fireDef)*averageDef;
 if(!(pcDef>0))return result('O poder de combate do defensor é nulo.');
 const prc=pcAtq/pcDef;
 const warnings=[];
 const principal=atq.some(i=>i.missao==='principal'),secundario=atq.some(i=>i.missao==='secundario');
 if(principal&&prc<3)warnings.push(`PRC abaixo do mínimo de 3:1 para ataque principal (DAMEPLAN 3.7.9.4).`);
 else if(!principal&&secundario&&prc<2)warnings.push(`PRC abaixo do mínimo de 2:1 para ataque secundário (DAMEPLAN 3.7.9.4).`);
 const ctx={pcAtq,pcDef,prc,manAtq,manDef,fireAtq,fireDef,avisos:warnings};
 const distribution=(rate,side,label,notes)=>{
  const rng=mulberry32(seed.dist),weights=side.map(i=>({w:i.pc,avail:i.avail}));
  return spread(rate,weights,rng,notes,label);
 };
 const rowsOf=(lossAtq,lossDef)=>{const rows={};atq.forEach((i,k)=>rows[i.id]=lossAtq[k]);def.forEach((i,k)=>rows[i.id]=lossDef[k]);return rows;};
 const uniform=(rate,side)=>side.map(i=>Math.min(rate,i.avail));
 const out={};const header=`PC ${num(pcAtq)} : ${num(pcDef)} → PRC ${num(prc)}:1`;

 { // DAMEPLAN puro
  const notes=[header],line=clamp(half(prc),2,5),index=line-2;
  notes.push(`Linha usada: ${line}:1 (atacante ${ATTACK[index]}%, defensor ${DEFENCE[index]}%), enquadramento do sistema pelo arredondamento matemático.`);
  if(prc<2||prc>=5.5)notes.push('PRC fora da tabela (2:1 a 5:1): usada a linha extrema. Conferir coerência do emprego.');
  out.puro={rows:rowsOf(uniform(ATTACK[index],atq),uniform(DEFENCE[index],def)),notes};
 }
 { // DAMEPLAN — base doutrinária
  const notes=[header];
  if(prc<2||prc>5){out.base={rows:null,reason:`Não previsto — arbitrar (PRC ${num(prc)}:1 fora de 2:1 a 5:1).`,notes};}
  else{
   const [a,d]=interpolate(prc);notes.push(`Interpolação entre as linhas vizinhas: atacante ${num(a)}%, defensor ${num(d)}%. Distribuição ±40% ponderada pelo poder.`);
   out.base={rows:rowsOf(distribution(a,atq,'Atacantes',notes),distribution(d,def,'Defensores',notes)),notes};
  }
 }
 { // CombaTer
  const notes=[header],[a,d]=steps(prc);
  const hasFire=fireAtq>0,qtyMain=atq.filter(i=>i.missao==='principal').length,qtySec=atq.filter(i=>i.missao==='secundario').length;
  const weight=i=>{
   if(i.missao==='principal')return !hasFire&&!qtySec?100:!hasFire?65:!qtySec?90:55;
   return !hasFire&&!qtyMain?100:!qtyMain?90:35;
  };
  const mixed=fireDef>0;
  const lossAtq=atq.map(i=>Math.min(a*weight(i)/100,i.avail)),lossDef=def.map(i=>Math.min(d*(mixed?0.65:1),i.avail));
  notes.push(`Faixa: atacante ${num(a)}%, defensor ${num(d)}%.`);
  notes.push('Pesos do atacante: '+atq.map(i=>`${i.u.name} ${weight(i)}%`).join('; ')+'.');
  notes.push(mixed?'Defesa mista (manobra e apoio de fogo): 65% do desgaste na manobra.':'Defesa sem apoio de fogo: 100% do desgaste na manobra.');
  out.combater={rows:rowsOf(lossAtq,lossDef),notes};
 }
 { // SBE adaptado
  const notes=[],rng=mulberry32(seed.dice);
  const natureBonus=u=>u.type==='Bld'?3:(u.nature==='Cav'&&u.type==='Mec')?2:u.type==='Mec'?1:0;
  const bonus=atq.reduce((s,i)=>s+i.pc*natureBonus(i.u),0)/manAtq;
  const ratio=manAtq/manDef,dice=clamp(half(ratio),1,5);
  notes.push(`Proporção dos dados (somente manobra): ${num(ratio)}:1 → ${dice} dado(s).`);
  const roll=n=>Array.from({length:n},()=>Math.floor(rng()*6)+1);
  const rollsAtq=roll(dice),rollsDef=roll(2),dieAtq=Math.max(...rollsAtq),dieDef=Math.max(...rollsDef);
  const indexAtq=clamp(half(dieAtq+bonus),1,9),rawDef=dieDef+POSITION_BONUS[params.posicao],column=clamp(10-rawDef,1,9);
  notes.push(`Atacante: dados [${rollsAtq.join(', ')}] → ${dieAtq} + bônus de natureza ${num(bonus)} = ${num(dieAtq+bonus)} → ${indexAtq} na matriz.`);
  notes.push(`Defensor: dados [${rollsDef.join(', ')}] → ${dieDef} + bônus de posição ${POSITION_BONUS[params.posicao]} = ${rawDef} → coluna ${column}.`);
  const [baseAtq,baseDef]=SBE_MATRIX[indexAtq-1][column-1];
  const extra=party=>(party.ge?1.5:0)+(party.ciber?1.5:0);
  const lossAtq=Math.min(33,baseAtq+fireCategory(params.def)+extra(params.def)),lossDef=Math.min(33,baseDef+fireCategory(params.atq)+extra(params.atq));
  notes.push(`Matriz: atacante ${num(baseAtq)}, defensor ${num(baseDef)}; fogo e GE/Ciber somados; teto 33 → atacante ${num(lossAtq)}, defensor ${num(lossDef)} p.p.`);
  out.sbe={rows:rowsOf(distribution(lossAtq,atq,'Atacantes',notes),distribution(lossDef,def,'Defensores',notes)),notes};
 }
 { // ATLANTICADOR
  const notes=[header],coefficient=POSITION_COEFFICIENT[params.posicao],resolution=prc/coefficient;
  const [a,d]=interpolate(resolution);
  notes.push(`Posição ${POSITIONS.find(p=>p[0]===params.posicao)[1].toLowerCase()}: coeficiente ${num(coefficient)} → relação para resolução ${num(resolution)}:1.`);
  notes.push(`Degradação agregada fixa: atacante ${num(a)}%, defensor ${num(d)}%. Distribuição ±40% ponderada pelo poder.`);
  if(resolution<2||resolution>5)notes.push('Extrapolação — conferir coerência do emprego.');
  out.atl={rows:rowsOf(distribution(a,atq,'Atacantes',notes),distribution(d,def,'Defensores',notes)),notes};
 }
 return {ctx,models:MODELS.map(m=>({...m,rows:out[m.key].rows,reason:out[m.key].reason||'',notes:out[m.key].notes}))};
}

// Estado sugerido pela capacidade restante (convenção do exercício; a pessoa pode alterar).
// Atacante (com iniciativa): bloqueado abaixo de 70% diante de qualquer posição e abaixo de 80% diante de posição organizada ou fortificada.
// Defensor (sem iniciativa): neutralizado abaixo do limite da posição. Fortificada (30) é valor extrapolado da sequência 80, 70, 50.
export const STATE_LIMITS={atq:{qualquer:70,preparada:80},def:{nenhuma:80,sumaria:70,organizada:50,fortificada:30}};
export function suggestState(attacker,remaining,position){
 if(attacker){
  if(remaining<STATE_LIMITS.atq.qualquer)return 'bloquear';
  return remaining<STATE_LIMITS.atq.preparada&&(position==='organizada'||position==='fortificada')?'bloquear':'';
 }
 const limit=STATE_LIMITS.def[position];
 return limit!==undefined&&remaining<limit?'neutralizar':'';
}
export function stateRule(position){
 const label=POSITIONS.find(p=>p[0]===position)?.[1]?.toLowerCase(),limit=STATE_LIMITS.def[position];
 return `Estado sugerido pela capacidade restante: atacante bloqueado abaixo de ${STATE_LIMITS.atq.qualquer}% (abaixo de ${STATE_LIMITS.atq.preparada}% diante de posição organizada ou fortificada)`+(limit!==undefined?`; defensor neutralizado abaixo de ${limit}% em posição ${label}.`:'.');
}
