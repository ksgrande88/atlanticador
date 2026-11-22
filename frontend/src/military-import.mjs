import {generateCalunga, loadCalunga} from './calunga-generator.mjs';
import {sanitizeSVG} from './assets.mjs';
import {styleDefaults} from './scene.mjs';
import {platformAliases, troopAliases} from './military-troop-aliases.mjs';

const REQUIRED = ['id', 'designacao', 'conjunto', 'simbolo', 'escalao', 'latitude', 'longitude'];
const READABLE = ['partido','numero','escalao','funcao','natureza','latitude','longitude'];
const OPTIONAL = ['subordinacao', 'transversal', 'modificador1', 'modificador2', 'ftpc',
  'latitude_grafica', 'longitude_grafica', 'rotacao', 'tamanho_px', 'forca'];
const MAX_LATITUDE = 85.051129;
const FUZILEIROS_NAVAIS = '9902';
export const MILITARY_MODEL = [
  [...READABLE,'unidade','subordinacao'].join(';'),
  'azul;33;B;Infantaria;Mecanizada;-22,9;-43,2;;1',
  'vermelho;5;Bda;Cavalaria;Blindada;-22,91;-43,21;;1',
  'azul;40;B;Logística;Blindada;-22,92;-43,22;;1',
  'vermelho;18;;;;-22,93;-43,23;BECmb;1',
  'azul;;;;;-22,94;-43,24;5 RCMec;1',
  'azul;F41;;;;-23,1;-43,3;Fragata;1',
  'vermelho;;;;;-23,2;-43,4;ETA;1',
].join('\r\n') + '\r\n';

const normalize = text => text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').trim();
const ECHELON = {'b':'16','btl':'16','batalhao':'16','grupo':'16','bda':'18','brigada':'18',
  'cia':'15','companhia':'15','bateria':'15','esquadrao':'15','pel':'14','pelotao':'14',
  'secao':'13','regimento':'17','r':'17','rgt':'17','esqd':'15','bia':'15','de':'21','divisao':'21','corpo de exercito':'22'};
const FUNCTIONS = {
  inf:['12110000','BI','Inf'], infantaria:['12110000','BI','Inf'],
  c:['12130000','BC','C'], cav:['12130000','BC','C'], cavalaria:['12130000','BC','C'],
  log:['16000000','B Log','Log'], logistica:['16000000','B Log','Log'],
  e:['14070000','BE','E'], eng:['14070000','BE','E'], engenharia:['14070000','BE','E'],
  artilharia:['13030000','GAC','Art'], 'busca de alvos':['13030000','GBA','BA'],
};
const troopKey = text => normalize(text).replace(/[\s.-]+/g,'');
const troopLookup = new Map();
for (const [label,echelon_code,symbol_code,transversal,modifier1,modifier2,aliases] of troopAliases) {
  const troop={label,symbol_set:'10',echelon_code,symbol_code,transversal,modifier1,modifier2};
  for (const alias of [label,...aliases]) troopLookup.set(troopKey(alias),troop);
}
for (const [symbol_set,symbol_code,label,aliases] of platformAliases) {
  const platform={label,symbol_set,symbol_code,echelon_code:'00',transversal:'0',modifier1:'00',modifier2:'00'};
  for (const alias of [label,...aliases]) troopLookup.set(troopKey(alias),platform);
}
function structuredTroop(fields) {
  const level=normalize(fields.escalao), role=normalize(fields.funcao);
  const echelon=Object.hasOwn(ECHELON,level)?ECHELON[level]:null;
  const job=Object.hasOwn(FUNCTIONS,role)?FUNCTIONS[role]:null;
  if(!echelon||!job)throw Error('Escalão ou função desconhecidos. Confira as abreviaturas do modelo.');
  const nature=normalize(fields.natureza).replace(/[/+-]/g,' ').split(/\s+/).filter(Boolean);
  const armor=nature.some(word=>['bld','blindada','blindado'].includes(word));
  const mech=nature.some(word=>['mec','mecanizada','mecanizado'].includes(word));
  const combat=nature.some(word=>['cmb','combate'].includes(word));
  const motor=nature.some(word=>['mtz','motorizada','motorizado'].includes(word));
  if(nature.some(word=>!['bld','blindada','blindado','mec','mecanizada','mecanizado','cmb','combate','mtz','motorizada','motorizado'].includes(word))||
      Number(armor)+Number(mech)+Number(motor)>1||motor&&job[0]!=='12110000'){
    throw Error('Natureza inválida. Use Blindada, Mecanizada, Motorizada (Infantaria) ou Combate, conforme a unidade.');
  }
  const code=job[0]==='12110000'?(armor||mech?'12110200':motor?'12110400':job[0]):
    job[0]==='12130000'&&(armor||mech)?'12050000':job[0];
  const designation=fields.numero.replace(/[ºª°]$/,'');
  const suffix=[combat?'Cmb':'',armor?'Bld':mech?'Mec':motor?'Mtz':''].filter(Boolean).join(' ');
  const short=echelon==='16'&&job[1]==='BI'&&mech?'BIMec':[
    echelon==='16'?job[1]:[{'18':'Bda','15':'Cia','14':'Pel','13':'Seç','17':'R','21':'DE','22':'C Ex'}[echelon],job[2]].join(' '),suffix
  ].filter(Boolean).join(' ');
  const lookup=echelon==='17'&&job[2]==='C'?['RC',suffix].filter(Boolean).join(' '):short;
  const troop=troopLookup.get(troopKey(lookup));
  return {name:echelon==='16'&&job[2]==='BA'?gbaName(designation):designation+' '+(troop?.label??short),spec:{designation,symbol_set:'10',symbol_code:code,echelon_code:echelon,
    subordination:fields.subordinacao||'',transversal:armor?'1':mech?'3':'0',
    modifier1:job[2]==='BA'?'67':combat?'09':'00',modifier2:'00',ftpc:fields.ftpc||'0',
    ...(troop && troopSpec(troop))}};
}
function troopSpec({symbol_set,echelon_code,symbol_code,transversal,modifier1,modifier2}) {
  return {symbol_set,echelon_code,symbol_code,transversal,modifier1,modifier2};
}
function gbaName(number) {
  return /^\d+$/.test(number)?number+'º GBA':[number,'GBA'].filter(Boolean).join(' ');
}
function compactUnitId(id) {
  if(id.length<=50)return id;
  let hash=2166136261;
  for(const character of id)hash=Math.imul(hash^character.charCodeAt(0),16777619);
  return id.slice(0,41)+'-'+(hash>>>0).toString(16).padStart(8,'0');
}
function readableSpec(fields) {
  if(!fields.unidade)return structuredTroop(fields);
  const match=/^([a-z]*\d+(?:-\d+)?)[ºª°.]?\s+(.+)$/i.exec(fields.unidade);
  const troop=troopLookup.get(troopKey(match?.[2]??fields.unidade));
  if(!troop)throw Error(`Unidade desconhecida: ${fields.unidade}. Confira a sigla ou preencha escalão, função e natureza.`);
  const number=(fields.numero||'').replace(/[ºª°.]$/,'');
  if(match&&number&&normalize(number)!==normalize(match[1]))throw Error('O número em unidade diverge da coluna número.');
  const designation=number||match?.[1]||'';
  const spec={designation,...troopSpec(troop),subordination:fields.subordinacao||'',ftpc:fields.ftpc||'0'};
  if(fields.escalao||fields.funcao||fields.natureza){
    if(spec.symbol_set!=='10')throw Error('Para unidades navais e aéreas, use a coluna unidade e deixe escalão, função e natureza em branco.');
    const structured=structuredTroop({...fields,numero:designation});
    if(Object.keys(troopSpec(troop)).some(key=>structured.spec[key]!==spec[key])){
      throw Error('A sigla em unidade diverge da combinação de escalão, função e natureza.');
    }
  }
  const name=troop.label==='GBA'?gbaName(designation):[designation,troop.label].filter(Boolean).join(' ');
  return {name,spec,troopKey:troopKey(troop.label)};
}

function applyConventions(spec, force) {
  if (force && (force !== 'fn' || spec.symbol_set !== '10')) {
    throw Error('Use fn na coluna forca para unidades terrestres de Fuzileiros Navais, ou deixe a coluna vazia.');
  }
  if (spec.symbol_set !== '10') return;
  if (spec.symbol_code === '13030200' && ['00', '67'].includes(spec.modifier1)) {
    spec.symbol_code = '13030000';
    spec.modifier1 = '67';
  }
  if (force !== 'fn' || spec.symbol_code === '12030000' ||
      [spec.modifier1, spec.modifier2].includes(FUZILEIROS_NAVAIS)) return;
  if (spec.modifier1 === '00') spec.modifier1 = FUZILEIROS_NAVAIS;
  else if (spec.modifier2 === '00') spec.modifier2 = FUZILEIROS_NAVAIS;
  else throw Error('Os dois modificadores estão ocupados. Escolha em qual setor indicar Fuzileiros Navais (9902).');
}

function* csvRows(text) {
  const separator = text.split(/\r?\n/, 1)[0].includes(';') ? ';' : ',';
  const field = new RegExp(`[ \\t]*(?:"((?:[^"\\r\\n]|"")*)"[ \\t]*|([^"${separator}\\r\\n]*))(${separator}|\\r\\n|\\n|$)`, 'y');
  let row = [];
  for (let line = 1; field.lastIndex < text.length;) {
    const match = field.exec(text);
    if (!match) throw Error(`Linha ${line}: aspas ou separador inválidos.`);
    row.push((match[1]?.replaceAll('""', '"') ?? match[2]).trim());
    if (match[3] !== separator) {
      if (row.some(Boolean)) yield {line, row};
      row = [];
      line++;
    } else if (field.lastIndex === text.length) {
      row.push('');
      yield {line, row};
    }
  }
}

function number(value, min, max, label) {
  const result = Number(value.replace(',', '.'));
  if (!/^-?\d+(?:[.,]\d+)?$/.test(value) || result < min || result > max) {
    throw Error(`${label} fora do intervalo de ${min} a ${max}.`);
  }
  return result;
}

export function parseMilitaryCSV(text, fallback, destinations={azul:'Azul',vermelho:'Vermelho',direx:'DIREx'}) {
  const rows = csvRows(text.replace(/^\ufeff/, ''));
  const first = rows.next().value;
  const columns = first?.row.map(normalize);
  const readable=columns?.includes('numero')||columns?.includes('unidade');
  const required=readable?(columns.includes('unidade')?['partido','latitude','longitude']:READABLE):REQUIRED;
  if (!columns || !required.every(key => columns.includes(key)) ||
      columns.some(key => !(readable?[...READABLE,'unidade']:REQUIRED).includes(key) && !OPTIONAL.includes(key) && !['partido','id'].includes(key)) ||
      new Set(columns).size !== columns.length) {
    throw Error('Use o cabeçalho do modelo CSV militar.');
  }
  const units = [], warnings = [], seen = new Set();
  let count = 0;
  for (const {line, row} of rows) {
    if (++count > 200) throw Error('Use até 200 unidades por arquivo.');
    try {
      if (row.length !== columns.length) throw Error('Número de colunas diferente do cabeçalho.');
      const fields = Object.fromEntries(columns.map((key, index) => [key, row[index]]));
      const party=fields.partido?Object.keys(destinations).find(key=>
        [key,destinations[key]].some(name=>normalize(name)===normalize(fields.partido))):readable?null:fallback;
      if((readable||fields.partido)&&!party)throw Error('Informe um partido existente no cenário.');
      for(const column of READABLE)fields[column]??='';
      const {name,spec,troopKey:unitType}=readable?readableSpec(fields):{spec:{
        designation: fields.designacao, symbol_set: fields.conjunto, symbol_code: fields.simbolo,
        echelon_code: fields.escalao, subordination: fields.subordinacao || '',
        transversal: fields.transversal || '0', modifier1: fields.modificador1 || '00',
        modifier2: fields.modificador2 || '00', ftpc: fields.ftpc || '0',
      }};
      const validDesignation=(!spec.designation&&fields.unidade)||/^[\p{L}\p{N}_ .ºª/-]{1,30}$/u.test(spec.designation);
      if (!validDesignation || !/^\d{1,6}$/.test(spec.subordination)) {
        throw Error('Informe a designação e a subordinação com 1 a 6 números.');
      }
      if (!/^[0-3]$/.test(spec.ftpc)) throw Error('FT/PC deve estar entre 0 e 3.');
      applyConventions(spec, (fields.forca || '').toLowerCase());
      const position = [number(fields.longitude, -180, 180, 'Longitude'),
        number(fields.latitude, -MAX_LATITUDE, MAX_LATITUDE, 'Latitude')];
      const visual = fields.latitude_grafica || fields.longitude_grafica
        ? [number(fields.longitude_grafica || '', -180, 180, 'Longitude gráfica'),
          number(fields.latitude_grafica || '', -MAX_LATITUDE, MAX_LATITUDE, 'Latitude gráfica')] : null;
      const rawId = (fields.id || (fields.unidade
        ? ['u',spec.designation,unitType,spec.echelon_code]
        : ['u',fields.numero,fields.escalao,fields.funcao,fields.natureza])
        .map(normalize).join('-').replace(/[^a-z0-9]+/g,'-').replace(/-$/,'')).toLowerCase();
      const id=!fields.id&&fields.unidade?compactUnitId(rawId):rawId;
      if (!/^[a-z0-9][a-z0-9_.-]{0,49}$/.test(id)) throw Error('ID da unidade inválido.');
      const key=(party||'')+'/'+id;
      if (seen.has(key)) throw Error(`ID repetido no partido: ${id}.`);
      const rotation=number(fields.rotacao || '0', -360, 360, 'Rotação');
      const size=number(fields.tamanho_px || (spec.symbol_set === '10' ? '56' : '44.8'), 8, 160, 'Tamanho em pixels');
      seen.add(key);
      units.push({line,id,name,party,spec,position,visual,rotation,size});
    } catch (error) {
      warnings.push(`Linha ${line}: ${error.message}`);
    }
  }
  if (!count) throw Error('O CSV não contém unidades.');
  return {units, warnings};
}

export async function readMilitaryFile(file, party, destinations) {
  if (file.size > 250000) throw Error('O CSV deve ter até 250 KB.');
  const {units, warnings} = parseMilitaryCSV(new TextDecoder('utf-8', {fatal: true}).decode(await file.arrayBuffer()),party,destinations);
  const scene = {version: 2, nodes: [], features: []};
  if (!units.length) return {scene, warnings};
  const catalog = await loadCalunga();
  for (const [index, unit] of units.entries()) {
    if (index && index % 12 === 0) await new Promise(resolve => setTimeout(resolve, 0));
    const {id, spec, position, visual, rotation, size} = unit;
    try {
      const group = catalog.sets.find(entry => entry.code === spec.symbol_set);
      if (!group || !group.symbols.some(entry => entry.code === spec.symbol_code) ||
          !catalog.echelons.some(entry => entry[0] === spec.echelon_code) ||
          !['transversal', 'modifier1', 'modifier2'].every(key => group[key].some(entry => entry.code === spec[key]))) {
        throw Error('Código de conjunto, símbolo, escalão ou modificador ausente no catálogo.');
      }
      const ground = spec.symbol_set === '10';
      const compactId = /^(?:[ivxlcdm]+|\d+(?:[ .-]?[a-z])?)$/i.test(spec.designation);
      const symbol = generateCalunga(catalog, spec, {showDesignation: !ground || compactId});
      const image = sanitizeSVG(symbol.symbol_svg);
      image.hostile=sanitizeSVG(symbol.hostile_symbol_svg);
      const name=spec.symbol_set==='10'&&spec.echelon_code==='16'&&spec.symbol_code==='13030000'&&spec.modifier1==='67'
        ?gbaName(spec.designation):unit.name||symbol.name;
      const sidc = unit.party === 'vermelho' ? symbol.hostile_sidc : symbol.sidc;
      const vertex = {id: id + '-pos', coord: position};
      const layerId = 'layer-' + unit.party + '-' + id;
      scene.nodes.push({id: layerId, name, parent: null, type: 'point', visible: true,
        style: {...styleDefaults(), image, symbol: 'image', calunga: true, custom: true,
          sizeMode: 'screen', screenSize: size, groundFrame: ground, labelScale: ground ? 0 : 1, rotation}});
      scene.features.push({id: 'feature-' + layerId, militaryId: id, militaryParty:unit.party, calunga: spec, layerId, name,
        description: `Unidade ${id} · SIDC ${sidc}`, vertices: [vertex],
        badges: visual ? {[vertex.id]: visual} : {}, twist: null});
    } catch (error) {
      warnings.push(`Linha ${unit.line}: ${error.message}`);
    }
  }
  return {scene, warnings};
}
