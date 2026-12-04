"""Trusted convention assets and geometry validation; no account/schema changes."""
from functools import lru_cache
from pathlib import Path
import json
import math
import re

@lru_cache(maxsize=1)
def catalogue():
    return json.loads((Path(__file__).parent/'frontend/assets/norms/catalogue.json').read_text(encoding='utf-8'))

def point_svg(item):
    symbol=catalogue()['points'].get(item.get('norm_symbol'))
    if symbol is None:raise ValueError('Ponto de norma desconhecido.')
    color=item.get('style',{}).get('color','#111111')
    if not re.fullmatch(r'#[0-9a-fA-F]{6}',color):raise ValueError('Cor da norma inválida.')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><g color="{color}" fill="none" stroke="{color}" stroke-width="2" stroke-linejoin="round">{symbol["svg"]}</g></svg>'

def validate_geometry(item):
    if not isinstance(item,dict):raise ValueError('Geometria inválida.')
    if not isinstance(item.get('style',{}),dict):raise ValueError('Estilo inválido.')
    if not isinstance(item.get('coordinates',[]),list):raise ValueError('Coordenadas inválidas.')
    if 'norm_symbol' in item and item['norm_symbol'] is not None:
        if item.get('kind')!='point' or item['norm_symbol'] not in catalogue()['points'] or 'calunga' in item:raise ValueError('Ponto de norma inválido.')
    style=item.get('style',{})
    if 'opacity' in style and (type(style['opacity']) not in (int,float) or not math.isfinite(style['opacity']) or not 0<=style['opacity']<=1):raise ValueError('Transparência inválida.')
    if style.get('textOutline','auto') not in ('auto','none','light','dark'):raise ValueError('Contorno de texto inválido.')
    if 'textBold' in style and not isinstance(style['textBold'],bool):raise ValueError('Negrito inválido.')
    if 'textSpacing' in style and (type(style['textSpacing']) not in (int,float) or not math.isfinite(style['textSpacing']) or not .8<=style['textSpacing']<=3):raise ValueError('Espaçamento entre linhas inválido.')
    if 'textContent' in style:
        if item.get('kind')!='point' or not isinstance(style['textContent'],str) or not style['textContent'].strip() or len(style['textContent'])>1000:raise ValueError('Texto inválido.')
        if style.get('textFont') not in ('Arial','Georgia','Times New Roman','Verdana','Courier New'):raise ValueError('Fonte inválida.')
        size=style.get('textSize')
        if type(size) not in (int,float) or not math.isfinite(size) or not 8<=size<=120:raise ValueError('Tamanho de texto inválido.')
    holes=item.get('holes',[])
    if not isinstance(holes,list) or len(holes)>64 or holes and item.get('kind')!='area':raise ValueError('Recortes internos inválidos.')
    if len(item.get('coordinates',[]))+sum(len(r) if isinstance(r,list) else 2001 for r in holes)>2000:raise ValueError('A geometria aceita até 2000 posições, incluindo os recortes.')
    for ring in holes:
        if not isinstance(ring,list) or len(ring)<3 :raise ValueError('Contorno de recorte inválido.')
        for p in ring:
            if not isinstance(p,list) or len(p)!=2 or any(type(x) not in (int,float) or not math.isfinite(x) for x in p) or abs(p[0])>180 or abs(p[1])>90:raise ValueError('Coordenada de recorte inválida.')
        if len({tuple(p) for p in ring})<3:raise ValueError('Contorno de recorte inválido.')
    style=item.get('style',{})
    for key,low,high in [('stretchX',.001,1000),('stretchY',.001,1000),('normWidth',4,200),('normSize',8,256),('normRotation',-3600,3600),('labelFont',8,40),('labelSpacing',40,2000),('labelX',-5000,5000),('labelY',-5000,5000)]:
        if key in style and (type(style[key]) not in (int,float) or not math.isfinite(style[key]) or not low<=style[key]<=high):raise ValueError('Parâmetro de inscrição inválido: '+key)
    for key in ('normCommand','normRestrictions','normCeiling','normSeparation','normType','normGDHStart','normGDHEnd','normEchelon','normSideA','normSideB'):
        if key in style and (not isinstance(style[key],str) or len(style[key])>80):raise ValueError('Inscrição inválida.')
    if style.get('labelPlacement','ends') not in ('ends','center','repeat'):raise ValueError('Posição de inscrição inválida.')
    if style.get('normStyle','plain') not in ('plain','boundary','axis','airborne','barrier','ditch'):raise ValueError('Padrão de linha inválido.')
    if 'normFire' in style and not isinstance(style['normFire'],bool):raise ValueError('Medida de coordenação inválida.')
    if style.get('normArea') not in (None,'nucleus','objective'):raise ValueError('Padrão de área inválido.')
    if style.get('normHatch') not in (None,'single','cross'):raise ValueError('Hachura inválida.')
    if 'labelPosition' in style:
        p=style['labelPosition']
        if not isinstance(p,list) or len(p)!=2 or any(type(x) not in (int,float) or not math.isfinite(x) for x in p) or abs(p[0])>180 or abs(p[1])>90:raise ValueError('Posição da inscrição inválida.')
