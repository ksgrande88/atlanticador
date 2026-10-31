"""Import new, previously empty operational KMZ folders without rebasing official elements."""
from pathlib import Path as _ScriptPath
import sys as _ScriptSys
PROJECT_ROOT = _ScriptPath(__file__).resolve().parent.parent
_ScriptSys.path.insert(0, str(PROJECT_ROOT))
from copy import deepcopy
from contextlib import closing
from datetime import datetime,timezone
import argparse
import getpass
import hashlib
import json
from pathlib import Path,PurePosixPath
import posixpath
import re
import sqlite3
import urllib.request
from urllib.parse import unquote,urlsplit

from auth import Auth
from official_kmz import K,index_baseline,pack,read_data,unpack
from situation import Situation
from sources import MAX_BYTES,validate_kmz

ROOT=PROJECT_ROOT

def layer(root,name,literal=False):
    document=root.find(K+'Document')
    if document is None:raise ValueError('KMZ sem Document.')
    exact=[n for n in document.findall(K+'Folder') if n.findtext(K+'name','').strip().casefold()==name.strip().casefold()]
    if len(exact)>1:raise ValueError('Nome de camada ambíguo: '+name)
    if exact or literal:return document,exact[0] if exact else None
    # Slash-separated paths select one branch without replacing its populated parents.
    parts=[part.strip() for part in name.split('/')]
    if not parts or any(not part for part in parts):raise ValueError('Caminho de camada inválido.')
    parent=document
    for index,part in enumerate(parts):
        matches=[n for n in parent.findall(K+'Folder') if n.findtext(K+'name','').strip().casefold()==part.casefold()]
        if len(matches)>1:raise ValueError('Nome de camada ambíguo: '+name)
        selected=matches[0] if matches else None
        if index==len(parts)-1:return parent,selected
        if selected is None:raise ValueError('Camada superior ausente: '+' / '.join(parts[:index+1]))
        parent=selected


def graft_empty_layer(baseline,incoming,source,name):
    if source not in ('azul','vermelho'):raise ValueError('Importação limitada aos partidos.')
    entries,key,root=unpack(baseline)
    indexed,records=index_baseline(incoming,source)
    resources,donor_key,donor=unpack(indexed);_,selected=layer(donor,name)
    literal=any(n.findtext(K+'name','').strip().casefold()==name.strip().casefold() for n in donor.find(K+'Document').findall(K+'Folder'))
    document,old=layer(root,name,literal=literal)
    if old is not None and list(old.iter(K+'Placemark')):raise ValueError('A camada já possui feições oficiais: '+source+' / '+name)
    if selected is None:raise ValueError('Camada ausente no novo KMZ: '+name)
    copied=deepcopy(selected)
    identities={read_data(pm).get('atl_id') for pm in copied.iter(K+'Placemark')}-{None}
    new_records=[r for r in records if r['id'] in identities]
    if not new_records:raise ValueError('A camada de origem não contém feições operacionais indexáveis.')
    # Keep every existing official ID untouched; only the imported branch is indexed.
    existing={read_data(pm).get('atl_id') for pm in root.iter(K+'Placemark')}-{None}
    if existing & identities:raise ValueError('Colisão de identidade oficial; exige reconciliação manual.')
    digest=hashlib.sha256(incoming).hexdigest();prefix='import-'+source+'-'+digest[:16]+'-';asset_prefix='layer-import/'+source+'/'+digest[:16]+'/'
    selectors={n.get('id'):n for n in donor.iter() if n.tag in (K+'Style',K+'StyleMap') and n.get('id')}
    embedded={n.get('id') for n in copied.iter() if n.get('id')}
    needed=[(n.text or '')[1:] for n in copied.iter(K+'styleUrl') if (n.text or '').startswith('#')]
    styles=[];seen=set(embedded)
    while needed:
        identity=needed.pop()
        if identity in seen:continue
        if identity not in selectors:raise ValueError('Estilo referenciado ausente: '+identity)
        seen.add(identity);style=deepcopy(selectors[identity]);styles.append(style)
        needed.extend((n.text or '')[1:] for n in style.iter(K+'styleUrl') if (n.text or '').startswith('#'))
    base=PurePosixPath(donor_key).parent
    def rewrite(node):
        if node.get('id'):node.set('id',prefix+node.get('id'))
        if node.get('targetId'):node.set('targetId',prefix+node.get('targetId'))
        if node.tag==K+'styleUrl' and (node.text or '').startswith('#'):node.text='#'+prefix+node.text[1:]
        if node.tag==K+'href' and node.text and not re.match(r'^(?:[a-z]+:|//|/)',node.text,re.I):
            resource=posixpath.normpath(str(base/PurePosixPath(unquote(urlsplit(node.text).path))))
            if resource.startswith('../') or resource not in resources:raise ValueError('Recurso incorporado não encontrado: '+resource)
            entries[asset_prefix+resource]=resources[resource];node.text=asset_prefix+resource
        for child in node:rewrite(child)
    for style in styles:rewrite(style);root.find(K+'Document').append(style)
    rewrite(copied)
    if old is None:document.append(copied)
    else:
        at=list(document).index(old);document.remove(old);document.insert(at,copied)
    return pack(entries,key,root),new_records

def import_layers(situation,imports,apply=False):
    if not situation.closed:raise ValueError('A situação não está fechada; use a sincronização normal.')
    with situation.transaction() as db:
        original={r['source']:bytes(r['data']) for r in db.execute('SELECT source,data FROM baselines')}
    merged=dict(original);records=[];report=[]
    for source,name,data in imports:
        merged[source],added=graft_empty_layer(merged[source],data,source,name)
        records.extend(added);report.append({'source':source,'folder':name,'added':len(added),'incoming_sha256':hashlib.sha256(data).hexdigest()})
    if len({r['id'] for r in records})!=len(records):raise ValueError('Identidades repetidas nas camadas importadas.')
    if not apply:return {'applied':False,'layers':report}
    stamp=datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
    backups=situation.directory/'situation-backups';backups.mkdir(mode=0o700,exist_ok=True)
    with closing(sqlite3.connect(situation.path)) as source_db,closing(sqlite3.connect(backups/f'{stamp}-before-layer-import.sqlite3')) as backup:source_db.backup(backup)
    with situation.transaction() as db:
        current={r['source']:bytes(r['data']) for r in db.execute('SELECT source,data FROM baselines')}
        if current!=original:raise ValueError('As bases mudaram durante a conferência; execute novamente.')
        states=situation.current_elements(db)
        if any(r['id'] in states for r in records):raise ValueError('Identidade já cadastrada; importação recusada.')
        for source in {item[0] for item in imports}:
            situation._backup(original[source],source,'before-layer-import')
            db.execute('UPDATE baselines SET data=? WHERE source=?',(merged[source],source))
        for record in records:
            db.execute('INSERT INTO elements(id,body) VALUES(?,?)',(record['id'],json.dumps(record,ensure_ascii=False)))
            states[record['id']]=record
        situation._publish(db,merged,states)
        actor={'login':getpass.getuser(),'name':'Operador do servidor'}
        situation.log(db,actor,'importar_camadas_novas',layers=report,preserved_existing_elements=True)
    return {'applied':True,'layers':report}

def download(directory,source):
    configured=json.loads((directory/'sources.json').read_text(encoding='utf-8'))['sources']
    row=next((x for x in configured if x['id']==source),None)
    if not row:raise ValueError('Fonte não configurada: '+source)
    if row.get('path'):data=Path(row['path']).read_bytes()
    else:
        identity=row.get('drive_id','')
        if not re.fullmatch(r'[a-zA-Z0-9_-]+',identity):raise ValueError('ID do Drive inválido.')
        request=urllib.request.Request('https://drive.google.com/uc?export=download&id='+identity,headers={'User-Agent':'Atlanticador/1.0'})
        with urllib.request.urlopen(request,timeout=25) as response:data=response.read(MAX_BYTES+1)
    validate_kmz(data);return data

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--data-dir',type=Path,default=ROOT/'data');parser.add_argument('--layer',action='append',required=True,metavar='PARTIDO:PASTA');parser.add_argument('--input-dir',type=Path);parser.add_argument('--apply',action='store_true');parser.add_argument('--expected-sha256',help='Recusar arquivo diferente da versão conferida');args=parser.parse_args()
    try:
        auth=Auth(args.data_dir/'accounts.json');situation=Situation(args.data_dir,ROOT/'frontend/assets/status',auth.accounts)
        imports=[];cache={}
        for value in args.layer:
            source,sep,name=value.partition(':')
            if not sep or source not in ('azul','vermelho') or not name.strip():raise ValueError('Use --layer "azul:Op Esp", por exemplo.')
            if source not in cache:cache[source]=(args.input_dir/(source+'.kmz')).read_bytes() if args.input_dir else download(args.data_dir,source)
            if args.expected_sha256 and hashlib.sha256(cache[source]).hexdigest()!=args.expected_sha256:raise ValueError('O KMZ mudou desde a conferência; nenhuma camada foi importada.')
            imports.append((source,name,cache[source]))
        print(json.dumps(import_layers(situation,imports,args.apply),ensure_ascii=False,indent=2))
    except Exception as error:parser.exit(1,str(error)+'\n')
if __name__=='__main__':main()
