from unit_conditions import conditions_of, has_condition
"""Immutable KMZ baselines and derived official snapshots. Standard library only."""
import hashlib
import io
import json
import math
import re
import unicodedata
import zipfile
from copy import deepcopy
from pathlib import Path, PurePosixPath
from xml.etree import ElementTree as ET
from sources import validate_kmz

NS='http://www.opengis.net/kml/2.2'
K='{'+NS+'}'
ET.register_namespace('',NS)

def plain(text):
    return re.sub('[^a-z0-9]','',unicodedata.normalize('NFD',str(text)).encode('ascii','ignore').decode().lower())

def tag(parent,tag_name,text=None,**attrs):
    element=ET.SubElement(parent,K+tag_name,attrs)
    if text is not None:element.text=str(text)
    return element

def read_data(node):
    return {d.get('name'):d.findtext(K+'value','') for d in node.findall(K+'ExtendedData/'+K+'Data')}

def set_data(node,name,value):
    extended=node.find(K+'ExtendedData')
    if extended is None:extended=tag(node,'ExtendedData')
    old=next((d for d in extended.findall(K+'Data') if d.get('name')==name),None)
    if old is not None:extended.remove(old)
    tag(tag(extended,'Data',name=name),'value',value)

def unpack(data):
    validate_kmz(data)
    with zipfile.ZipFile(io.BytesIO(data)) as archive:entries={n:archive.read(n) for n in archive.namelist()}
    name=next((n for n in entries if n.lower().split('/')[-1]=='doc.kml'),next(n for n in entries if n.lower().endswith('.kml')))
    text=entries[name]
    if re.search(br'</?ex:',text) and not re.search(br'xmlns:ex\s*=',text):text=re.sub(br'<kml(?=[\s>])',b'<kml xmlns:ex="urn:atlanticador:earth-extension"',text,count=1)
    return entries,name,ET.fromstring(text)

def pack(entries,name,root):
    entries={**entries,name:ET.tostring(root,encoding='utf-8',xml_declaration=True)}
    output=io.BytesIO()
    with zipfile.ZipFile(output,'w',zipfile.ZIP_DEFLATED) as archive:
        for key,data in entries.items():
            info=zipfile.ZipInfo(key,date_time=(1980,1,1,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;archive.writestr(info,data)
    result=output.getvalue();validate_kmz(result);return result

def coordinate_lists(pm):
    lists=[]
    for node in pm.iter(K+'coordinates'):
        coords=[]
        for raw in (node.text or '').split():
            values=raw.split(',');x,y=float(values[0]),float(values[1])
            if not math.isfinite(x) or not math.isfinite(y) or not -180<=x<=180 or not -90<=y<=90:raise ValueError('Coordenada inválida na fonte.')
            coords.append([x,y])
        if coords:lists.append(coords)
    return lists

def anchor(lists):
    coords=[p for group in lists for p in group]
    return [(min(p[0] for p in coords)+max(p[0] for p in coords))/2,(min(p[1] for p in coords)+max(p[1] for p in coords))/2]

def index_baseline(data,source):
    entries,name,root=unpack(data);records=[];ordinal=0
    def walk(node,path):
        nonlocal ordinal
        if node.tag in (K+'Document',K+'Folder'):path=path+[node.findtext(K+'name','')]
        if node.tag==K+'Placemark':
            ordinal+=1
            # Party copies of the exercise reference never become operational twins.
            if source!='direx' and any(plain(p) in ('documentacaodeexercicio','documentacaodoexercicio') for p in path):return
            if read_data(node).get('atl_status_overlay')=='1':return
            geometry=coordinate_lists(node)
            if not geometry:return
            identity=hashlib.sha256(f'{source}/{ordinal}/{"/".join(path)}/{node.findtext(K+"name","")}'.encode()).hexdigest()[:32]
            set_data(node,'atl_id',identity)
            records.append({'id':identity,'source':source,'name':node.findtext(K+'name','Feição'),'path':' / '.join(path),'geometry':geometry,'anchor':anchor(geometry),
                'kind':'point' if node.find('.//'+K+'Point') is not None else 'area' if node.find('.//'+K+'Polygon') is not None else 'line',
                'revision':0,'damage':0,'condition':'operacional'})
        else:
            for child in list(node):walk(child,path)
    walk(root,[])
    return pack(entries,name,root),records

def apply_states(data,states,asset_directory):
    entries,name,root=unpack(data)
    def visit(parent):
        for pm in list(parent):
            if pm.tag!=K+'Placemark':visit(pm);continue
            identity=read_data(pm).get('atl_id');state=states.get(identity)
            if not state:continue
            original=coordinate_lists(pm);old=anchor(original);dx=state['anchor'][0]-old[0];dy=state['anchor'][1]-old[1]
            if dx or dy:
                for coords in pm.iter(K+'coordinates'):
                    values=[]
                    for raw in (coords.text or '').split():
                        xyz=raw.split(',');x,y=float(xyz[0])+dx,float(xyz[1])+dy
                        if not -180<=x<=180 or not -90<=y<=90:raise ValueError('Movimento leva a geometria para fora dos limites geográficos.')
                        values.append(','.join([str(x),str(y),*xyz[2:]]))
                    coords.text=' '.join(values)
            visual=read_data(pm).get('atl_visual')
            if visual and (dx or dy):
                vx,vy=map(float,visual.split(','));set_data(pm,'atl_visual',f'{vx+dx},{vy+dy}')
            for key in ('damage','condition','revision'):set_data(pm,'atl_'+key,state[key])
            set_data(pm,'atl_conditions',json.dumps(conditions_of(state),ensure_ascii=False))
            set_data(pm,'atl_confirmed','1' if has_condition(state,'confirmado') else '0')
            set_data(pm,'atl_direx_changed','1' if state.get('direx_changed',state.get('revision',0)>0) else '0')
            set_data(pm,'atl_public_history',json.dumps(state.get('public_history',[]),ensure_ascii=False))
            if state['condition'] in ('operacional','recuperado','confirmado') and not state['damage']:continue
            label='Destruído' if state['condition']=='destruido' else 'Neutralizado' if state['condition']=='neutralizado' else 'Bloqueado' if state['condition']=='bloqueado' else f"Capacidade {max(0,100-state['damage'])}%"
            filename='destroyed.png' if state['condition']=='destruido' else 'neutralized.png' if state['condition']=='neutralizado' else 'blocked.png' if state['condition']=='bloqueado' else f"remaining-{round(max(0,100-state['damage']))}.png"
            icon_path='official-status/'+filename;entries[icon_path]=(Path(asset_directory)/filename).read_bytes()
            overlay=tag(parent,'Placemark');tag(overlay,'name',label);set_data(overlay,'atl_status_overlay','1');set_data(overlay,'atl_element',identity)
            style=tag(overlay,'Style');icon=tag(style,'IconStyle');tag(icon,'scale','1.3');tag(tag(icon,'Icon'),'href',icon_path);tag(icon,'hotSpot',x='0.5',y='0.5',xunits='fraction',yunits='fraction');tag(tag(style,'LabelStyle'),'scale','0')
            tag(tag(overlay,'Point'),'coordinates',','.join(map(str,state['anchor']))+',0')
    visit(root)
    return pack(entries,name,root)

def common_mirror(common,parties):
    entries,name,root=unpack(common);doc=root.find(K+'Document')
    if doc is None:raise ValueError('Fonte DIREx sem Document.')
    folder=ET.Element(K+'Folder');set_data(folder,'atl_mirror','1');tag(folder,'name','Situação Oficial');tag(folder,'visibility','1');tag(folder,'description','Espelho da situação efetivada no ATLANTICADOR. As posições dos partidos congelados são atualizadas exclusivamente por eventos aprovados.')
    for source,data in parties.items():
        resources,kml_name,party_root=unpack(data);prefix='official-'+source+'-';base=PurePosixPath(kml_name).parent
        party=ET.SubElement(folder,K+'Folder');tag(party,'name','País Azul' if source=='azul' else 'País Vermelho')
        def fix(node):
            if node.get('id'):node.set('id',prefix+node.get('id'))
            if node.tag==K+'styleUrl' and (node.text or '').startswith('#'):node.text='#'+prefix+node.text[1:]
            if node.tag==K+'href' and node.text and not re.match(r'^(?:[a-z]+:|//|/)',node.text,re.I):
                path=str(base/PurePosixPath(node.text));parts=[]
                for bit in path.split('/'):
                    if bit=='..':
                        if parts:parts.pop()
                    elif bit not in ('','.'):parts.append(bit)
                node.text='official/'+source+'/'+'/'.join(parts)
            for child in node:fix(child)
        def copy_into(node,parent):
            if node.tag in (K+'Document',K+'Folder'):
                if plain(node.findtext(K+'name','')) in ('documentacaodeexercicio','documentacaodoexercicio'):return
                if node.tag==K+'Document':
                    for child in node:
                        if child.tag not in (K+'name',K+'visibility',K+'open'):copy_into(child,parent)
                else:
                    copied=ET.SubElement(parent,node.tag,dict(node.attrib))
                    if copied.get('id'):copied.set('id',prefix+copied.get('id'))
                    for child in node:copy_into(child,copied)
            else:
                copied=deepcopy(node);fix(copied);parent.append(copied)
        for child in party_root:copy_into(child,party)
        for key,value in resources.items():
            if not key.lower().endswith('.kml'):entries['official/'+source+'/'+key]=value
    doc.insert(0,folder)
    return pack(entries,name,root)

def build_snapshots(baselines,states,asset_directory,effects=()):
    from effect_kmz import add_effects
    rendered={source:apply_states(add_effects(data,source,effects,states),states,asset_directory) for source,data in baselines.items()}
    for source in ('azul','vermelho'):rendered[source]=confirmed_mirror(rendered[source],rendered['vermelho' if source=='azul' else 'azul'],states)
    rendered['direx']=common_mirror(rendered['direx'],{k:rendered[k] for k in ('azul','vermelho')})
    return rendered


def confirmed_mirror(data,opposite,states):
    entries,name,root=unpack(data);resources,donor_name,donor=unpack(opposite);doc=root.find(K+'Document')
    styles={n.get('id'):n for n in donor.iter() if n.get('id')}
    def resolve(node,seen=None):
        seen=set() if seen is None else seen
        if node is None:return None
        if node.tag==K+'Style':return node
        if node.tag==K+'StyleMap':
            pair=next((p for p in node.findall(K+'Pair') if p.findtext(K+'key')=='normal'),None)
            if pair is not None:
                ref=pair.findtext(K+'styleUrl','').lstrip('#')
                if ref not in seen:return resolve(styles.get(ref),seen|{ref})
        return None
    folder=None
    for original in list(donor.iter(K+'Placemark')):
        meta=read_data(original);state=states.get(meta.get('atl_id'))
        if not state or not has_condition(state,'confirmado') or meta.get('atl_confirmed_enemy')=='1':continue
        if folder is None:folder=tag(doc,'Folder');tag(folder,'name','Posicoes inimigas confirmadas');tag(folder,'visibility','1')
        pm=deepcopy(original);tag_node=pm.find(K+'description')
        if tag_node is not None:tag_node.text='Posicao inimiga confirmada pela DIREx.'
        style=pm.find(K+'Style')
        if style is None:
            resolved=resolve(styles.get(pm.findtext(K+'styleUrl','').lstrip('#')))
            if resolved is not None:pm.append(deepcopy(resolved))
        for node in list(pm.findall(K+'styleUrl')):pm.remove(node)
        for node in pm.iter(K+'href'):
            href=node.text or '';key=str(PurePosixPath(donor_name).parent/href)
            if key in resources:
                dest='confirmed-enemy/'+state['source']+'/'+key;entries[dest]=resources[key];node.text=dest
        allowed={'atl_id','atl_damage','atl_conditions','atl_confirmed','atl_condition','atl_revision','atl_direx_changed','atl_public_history','atl_calunga','atl_visual','atl_hostile_icon'}
        extended=pm.find(K+'ExtendedData')
        if extended is not None:
            for item in list(extended):
                if item.get('name') not in allowed:extended.remove(item)
        for node in pm.iter():node.attrib.pop('id',None)
        set_data(pm,'atl_confirmed_enemy','1');set_data(pm,'atl_enemy_source',state['source']);folder.append(pm)
    return pack(entries,name,root) if folder is not None else data
