"""Persist effect layers and additions in self-contained official KMZ files."""
from copy import deepcopy
from html import escape
import math
import json
from official_kmz import K, tag, set_data, unpack, pack


def calunga_svg(item):
    if 'textContent' in item.get('style',{}):
        s=item['style'];size=s.get('textSize',24);lines=s['textContent'].split('\n');width=max(8,max(map(len,lines))*size+8);height=size*1.3+max(0,len(lines)-1)*size*s.get('textSpacing',1.3)+8
        rgb=[int(s.get('color','#111111')[i:i+2],16)/255 for i in (1,3,5)];luminance=sum((v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4)*w for v,w in zip(rgb,(.2126,.7152,.0722)));outline='#ffffff' if luminance<.18 else '#111111';outline={'none':'none','light':'#ffffff','dark':'#111111'}.get(s.get('textOutline'),outline);stroke=max(1.8,min(5,size*.09))
        texts=''.join(f'<text x="4" y="{4+size+i*size*s.get("textSpacing",1.3)}">{escape(line)}</text>' for i,line in enumerate(lines))
        return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}"><rect width="{width}" height="{height}" fill="none"/><g fill="{escape(s.get("color","#111111"),quote=True)}" font-family="{escape(s.get("textFont","Arial"),quote=True)}" font-size="{size}" font-weight="{700 if s.get("textBold") else 400}" stroke="{outline}" stroke-width="{stroke}" stroke-linejoin="round" paint-order="stroke fill">{texts}</g></svg>'
    if item.get('norm_symbol'):
        from norm_symbols import point_svg
        return point_svg(item)
    if item.get('symbol_svg'):return item['hostile_symbol_svg'] if item.get('affiliation',item['source'])=='vermelho' else item['symbol_svg']
    blue=item.get('affiliation',item['source'])!='vermelho'
    color='#17669b' if blue else '#a82432';fill='#a2d7ed' if blue else '#f1a2a8'
    frame='M22 26H106V78H22Z' if blue else 'M64 12L116 52L64 92L12 52Z'
    nature=item.get('nature','Infantaria')
    details={'Infantaria':'<path d="M38 36L90 68M90 36L38 68"/>','Cavalaria':'<path d="M38 68L90 36"/>',
             'Artilharia':'<circle cx="64" cy="52" r="7" fill="currentColor"/>',
             'Engenharia':'<path d="M40 64V40H88V64M52 40V64M76 40V64"/>',
             'Comunicações':'<path d="M46 36L74 48L56 55L82 69"/>',
             'Logística':'<circle cx="64" cy="52" r="13"/>'}.get(nature,'<path d="M38 36L90 68M90 36L38 68"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="128" height="140" viewBox="0 0 128 140"><path d="{frame}" fill="{fill}" stroke="{color}" stroke-width="3"/><g stroke="{color}" fill="none" color="{color}" stroke-width="3">{details}</g><g font-family="Arial" font-size="13" fill="#111" text-anchor="middle"><text x="64" y="16">{escape(item.get("echelon","II"))}</text><text x="64" y="118">{escape(item.get("designation") or item["name"])}</text><text x="64" y="134">{escape(item.get("subordination",""))}</text></g></svg>'


def abgr(color,opacity=1):
    color=color.lstrip('#');return f'{round(opacity*255):02x}'+color[4:6]+color[2:4]+color[:2]


def addition_pm(parent,item,entries):
    if item['kind']=='layer':return
    pm=tag(parent,'Placemark');tag(pm,'name',item['name']);set_data(pm,'atl_id',item['id'])
    for field in ('damage','revision'):set_data(pm,'atl_'+field,0)
    set_data(pm,'atl_condition','operacional')
    style=tag(pm,'Style');settings=item.get('style',{});color=settings.get('color','#d1a94f')
    if item.get('command_layer_id') or item.get('norm_symbol') or 'textContent' in settings:set_data(pm,'atl_command_style',json.dumps(settings,ensure_ascii=False,separators=(',',':')))
    line=tag(style,'LineStyle');tag(line,'color',abgr(color));tag(line,'width',settings.get('width',3))
    if settings.get('dash'):set_data(pm,'atl_dash','1')
    points=item['coordinates']
    if item['kind']=='point':
        if not item.get('norm_symbol') and 'textContent' not in settings:set_data(pm,'atl_calunga','1')
        elif item.get('norm_symbol'):set_data(pm,'atl_norm_symbol',item['norm_symbol'])
        if item.get('hostile_symbol_svg'):
            hostile_path='effect-symbols/'+item['id']+'-hostile.svg';entries[hostile_path]=item['hostile_symbol_svg'].encode();set_data(pm,'atl_hostile_icon',hostile_path)
            set_data(pm,'atl_sidc',item['sidc'])
        path='effect-symbols/'+item['id']+'.svg';entries[path]=calunga_svg({**item,'affiliation':'azul' if item['source'] in ('azul','vermelho') else item.get('affiliation','direx')}).encode()
        icon=tag(style,'IconStyle');tag(icon,'scale',(settings.get('normSize',36)/32) if item.get('norm_symbol') else 1.4);
        if item.get('norm_symbol') or 'textContent' in settings:tag(icon,'heading',settings.get('normRotation',0))
        tag(tag(icon,'Icon'),'href',path)
        if item.get('norm_symbol'):
            from norm_symbols import catalogue
            tag(icon,'hotSpot',x='0.5',y='0' if catalogue()['points'][item['norm_symbol']].get('anchor')=='bottom' else '0.5',xunits='fraction',yunits='fraction')
        tag(tag(pm,'Point'),'coordinates',','.join(map(str,points[0]))+',0')
        if item.get('visual'):set_data(pm,'atl_visual',','.join(map(str,item['visual'])))
    elif item['kind']=='area':
        poly=tag(style,'PolyStyle');tag(poly,'color',abgr(settings.get('fill',color),settings.get('fillOpacity',.2)))
        polygon=tag(pm,'Polygon')
        for index,ring_points in enumerate([points,*item.get('holes',[])]):
            ring=tag(tag(polygon,'innerBoundaryIs' if index else 'outerBoundaryIs'),'LinearRing');tag(ring,'coordinates',' '.join(','.join(map(str,p))+',0' for p in ring_points+[ring_points[0]]))
    else:
        tag(tag(pm,'LineString'),'coordinates',' '.join(','.join(map(str,p))+',0' for p in points))
        if item['kind']=='arrow':set_data(pm,'atl_arrows',item.get('arrows','end'))
    return pm


def add_effects(data,source,effects,states):
    active=[e for e in effects if e['status']=='efetivado']
    if not active:return data
    entries,name,root=unpack(data);doc=root.find(K+'Document')
    if doc is None:return data
    relevant=[e for e in active if source=='direx' or any(a['source']==source for a in e.get('additions',[]))]
    if not relevant:return data
    group=tag(doc,'Folder');tag(group,'name','Efeitos DIREx');tag(group,'visibility','1');set_data(group,'atl_effect_group','1')
    triggers={}
    for effect in relevant:
        trigger=effect['trigger_name']
        if trigger not in triggers:
            triggers[trigger]=tag(group,'Folder');tag(triggers[trigger],'name',trigger);set_data(triggers[trigger],'atl_effect_group','1')
        layer=tag(triggers[trigger],'Folder');tag(layer,'name',effect['name']);set_data(layer,'atl_effect',effect['id']);set_data(layer,'atl_effect_group','1')
        tag(layer,'description',effect.get('description','') if source=='direx' else effect.get('public_description',''))
        sublayers={}
        for item in effect.get('additions',[]):
            if item['source']!=source:continue
            child=item.get('layer') or (item['name'] if item['kind']=='layer' else 'Adições')
            if child not in sublayers:
                sublayers[child]=tag(layer,'Folder');tag(sublayers[child],'name',child);set_data(sublayers[child],'atl_effect_group','1')
            addition_pm(sublayers[child],item,entries)
        if source=='direx':
            for operation in effect.get('operations',[]):
                state=states.get(operation['element_id'])
                if not state:continue
                ref=tag(layer,'Placemark');tag(ref,'name',state['name']+' · '+operation['action']);tag(ref,'visibility','0')
                set_data(ref,'atl_effect_reference','1');set_data(ref,'atl_element',state['id']);tag(ref,'description','Referência do efeito; posição oficial na camada de origem.')
                tag(tag(ref,'Point'),'coordinates',','.join(map(str,state['anchor']))+',0')
    return pack(entries,name,root)
