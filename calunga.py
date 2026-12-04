"""Structured calunga identity and passive SVG validation; no JavaScript server dependency."""
from functools import lru_cache
from pathlib import Path
import json
import re
from xml.etree import ElementTree as ET

@lru_cache(maxsize=1)
def catalog():
    return json.loads((Path(__file__).parent/'frontend/vendor/calunga/catalog.json').read_text(encoding='utf-8'))

def choice(items, code):
    return next((x for x in items if x['code']==code),None)

def identify(spec):
    if not isinstance(spec,dict):raise ValueError('Informe a composição da calunga.')
    fields=('symbol_set','symbol_code','echelon_code','modifier1','modifier2','transversal','designation','subordination','ftpc')
    if any(not isinstance(spec.get(k),str) or len(spec[k])>30 for k in fields):raise ValueError('Composição da calunga inválida.')
    group=choice(catalog()['sets'],spec['symbol_set'])
    if not group:raise ValueError('Conjunto de símbolos inválido.')
    symbol=choice(group['symbols'],spec['symbol_code'])
    mods=[choice(group[key],spec[key]) for key in ('transversal','modifier1','modifier2')]
    echelon=next((x for x in catalog()['echelons'] if x[0]==spec['echelon_code']),None)
    if not symbol or not echelon or any(x is None for x in mods) or spec['ftpc'] not in ('0','1','2','3'):raise ValueError('Escolha natureza, escalão e modificadores válidos.')
    if not re.fullmatch(r'[\w .ºª/-]{1,30}',spec['designation'],re.UNICODE) or not re.fullmatch(r'\d{0,6}',spec['subordination']):raise ValueError('Informe a designação; a subordinação aceita somente números.')
    number=spec['designation'].strip()
    if not number:raise ValueError('Informe o número ou designação da unidade.')
    core=symbol['abbreviation'];suffix=' '.join(dict.fromkeys(x['abbreviation'] for x in mods if x['abbreviation']))
    formation,gender=echelon[2:]
    if group['code'] in ('10','11'):
        if core.startswith('Inf'):
            inherent=core.removeprefix('Inf').strip()
            if inherent and inherent not in suffix.split():suffix=' '.join(x for x in (inherent,suffix) if x)
            if spec['echelon_code'] in ('16','17'):core=formation+'I';formation=''
            elif spec['echelon_code']=='18' and suffix=='L':core=''
            else:core='Inf'
        elif core=='Art' and spec['echelon_code']=='16':formation='GAC';core=''
        elif core=='Art' and spec['echelon_code']=='15':formation='Bia';gender='ª';core=''
        elif core=='Cav' and spec['echelon_code']=='17':formation='RC';core=''
        elif core=='Cav' and spec['echelon_code']=='15':formation='Esqd';gender='º';core=''
        if spec['echelon_code'] in ('16','17') and core in ('BI','RI') and suffix in ('Mec','Mtz','Bld'):core+=suffix;suffix=''
        prefix=number+gender if number.isdecimal() else number
        name=' '.join(x for x in (prefix,formation,core,suffix) if x)
    else:
        name=' '.join(x for x in (number,symbol['label'],suffix) if x)
    if spec['ftpc'] in ('2','3'):name='FT '+name
    if len(name)>120:raise ValueError('A composição gera um nome longo demais; simplifique os modificadores.')
    ext=int(spec['symbol_code'][6:8]);m1,m2=spec['modifier1'],spec['modifier2']
    packed=(ext<<14)|(int(spec['transversal'])<<10)|((int(m1[2:]) if m1.startswith('99') else 0)<<5)|(int(m2[2:]) if m2.startswith('99') else 0)
    sidc='1003'+spec['symbol_set']+'0'+spec['ftpc']+spec['echelon_code']+spec['symbol_code'][:6]+m1[:2]+m2[:2]+'076'+f'{packed:07}'
    return {'name':name,'nature':symbol['label'],'echelon':echelon[1],'sidc':sidc,'designation':number,'subordination':spec['subordination']}

def passive_svg(text):
    if not isinstance(text,str) or len(text)>80000 or '<!' in text or '<?' in text:raise ValueError('Símbolo SVG inválido.')
    try:root=ET.fromstring(text)
    except ET.ParseError as exc:raise ValueError('Símbolo SVG inválido.') from exc
    ns='{http://www.w3.org/2000/svg}'
    tags={'svg','g','path','rect','circle','ellipse','line','polyline','polygon','text','tspan','title','desc'}
    attrs={'viewBox','width','height','version','baseProfile','d','x','y','x1','x2','y1','y2','dx','dy','cx','cy','r','rx','ry','points','transform','fill','fill-rule','fill-opacity','stroke','stroke-width','stroke-linecap','stroke-linejoin','stroke-opacity','stroke-dasharray','stroke-miterlimit','opacity','font-family','font-size','font-weight','font-style','text-anchor','paint-order','dominant-baseline'}
    if root.tag!=ns+'svg' or len(list(root.iter()))>1500:raise ValueError('Símbolo SVG inválido.')
    for node in root.iter():
        if not node.tag.startswith(ns) or node.tag[len(ns):] not in tags:raise ValueError('Use somente desenho vetorial passivo.')
        for key,value in node.attrib.items():
            if key not in attrs or re.search(r'url\s*\(|javascript:|data:|https?:|[<>]',value,re.I):raise ValueError('Atributo SVG não permitido.')
    try:
        box=[float(x) for x in root.attrib['viewBox'].split()]
        if len(box)!=4 or not all(-10000<x<10000 for x in box) or not 0<box[2]<=4096 or not 0<box[3]<=4096:raise ValueError()
    except (KeyError,ValueError):raise ValueError('Dimensões SVG inválidas.')
    return text,box[2]/box[3]

def normalize_calunga(item):
    if not isinstance(item,dict):raise ValueError('Calunga inválida.')
    if item.get('norm_symbol') is not None:
        from norm_symbols import validate_geometry
        validate_geometry(item)
    if ('symbol_svg' in item or 'hostile_symbol_svg' in item) and (item.get('kind')!='point' or 'calunga' not in item):raise ValueError('Informe a composição do símbolo vetorial.')
    if item.get('kind')!='point' or 'calunga' not in item:return item
    identity=identify(item['calunga'])
    svg,ratio=passive_svg(item.get('symbol_svg'))
    hostile,hostile_ratio=passive_svg(item.get('hostile_symbol_svg'))
    return {**item,**identity,'symbol_svg':svg,'symbol_ratio':ratio,'hostile_symbol_svg':hostile,'hostile_symbol_ratio':hostile_ratio}
