"""Move the already imported GCE branch to C2/GE/Ciber, retaining official IDs."""
from pathlib import Path as _ScriptPath
import sys as _ScriptSys
PROJECT_ROOT = _ScriptPath(__file__).resolve().parent.parent
_ScriptSys.path.insert(0, str(PROJECT_ROOT))
import argparse,json,sqlite3,getpass,os
from contextlib import closing
from datetime import datetime,timezone
from pathlib import Path
from official_kmz import K,unpack,pack,read_data,tag
from situation import Situation
from auth import Auth

ROOT=PROJECT_ROOT
BRANCH='GCE \u2013 Batalh\u00f5es de Comunica\u00e7\u00f5es e GE'
DESTINATION='C2/GE/Ciber'  # Literal folder name, not a path separator.

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--apply',action='store_true');args=parser.parse_args()
    directory=ROOT/'data'
    if not (directory/'situation.sqlite3').is_file():raise ValueError('Execute dentro do checkout ATLANTICADOR do RPi.')
    auth=Auth(directory/'accounts.json')
    situation=Situation(directory,ROOT/'frontend/assets/status',auth.accounts)
    with situation.transaction() as db:
        baselines={r['source']:bytes(r['data']) for r in db.execute('SELECT source,data FROM baselines')}
        files,key,root=unpack(baselines['vermelho']);doc=root.find(K+'Document')
        targets=[n for n in doc.findall(K+'Folder') if n.findtext(K+'name','')==DESTINATION]
        branches=[n for n in doc.iter(K+'Folder') if n.findtext(K+'name','')==BRANCH]
        if len(targets)!=1 or len(branches)!=1:raise ValueError('Camada de destino ou subcamada GCE ausente/ambígua. Nenhuma alteração.')
        target,branch=targets[0],branches[0]
        parent=next(n for n in doc.iter() if branch in list(n))
        if parent is target:
            print(json.dumps({'applied':False,'already_moved':True,'destination':DESTINATION},ensure_ascii=False));return
        identities=[read_data(n).get('atl_id') for n in branch.iter(K+'Placemark')]
        if len(identities)!=7 or not all(identities) or len(set(identities))!=7:raise ValueError('Esperadas exatamente sete feições oficiais únicas na subcamada GCE.')
        states=situation.current_elements(db)
        if any(i not in states or states[i]['source']!='vermelho' for i in identities):raise ValueError('As feições importadas não correspondem ao cadastro oficial.')
        report={'applied':False,'source':'vermelho','destination':DESTINATION,'features':len(identities),'preserved_ids_positions_conditions':True}
        if not args.apply:print(json.dumps(report,ensure_ascii=False,indent=2));return
        stamp=datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
        backups=directory/'situation-backups';backups.mkdir(mode=0o700,exist_ok=True)
        backup=backups/(stamp+'-before-move-gce.sqlite3')
        fd=os.open(backup,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600);os.close(fd)
        with closing(sqlite3.connect(situation.path.resolve().as_uri()+'?mode=ro',uri=True)) as original,closing(sqlite3.connect(backup)) as saved:original.backup(saved)
        parent.remove(branch);target.append(branch)
        visibility=target.find(K+'visibility')
        if visibility is None:visibility=tag(target,'visibility')
        visibility.text='1'
        def update_paths(node,path):
            if node.tag in (K+'Document',K+'Folder'):path=path+[node.findtext(K+'name','')]
            if node.tag==K+'Placemark':
                identity=read_data(node).get('atl_id')
                if identity in identities:
                    states[identity]['path']=' / '.join(path)
                    db.execute('UPDATE elements SET body=? WHERE id=?',(json.dumps(states[identity],ensure_ascii=False),identity))
            for child in node:update_paths(child,path)
        update_paths(doc,[])
        baselines['vermelho']=pack(files,key,root)
        db.execute("UPDATE baselines SET data=? WHERE source='vermelho'",(baselines['vermelho'],))
        situation._after_effect(db,states)
        situation.log(db,{'login':getpass.getuser(),'name':'Operador do servidor'},'mover_camada_gce',destination=DESTINATION,elements=identities)
    print(json.dumps({**report,'applied':True,'backup':str(backup)},ensure_ascii=False,indent=2))

if __name__=='__main__':
    try:main()
    except (OSError,ValueError,sqlite3.Error) as error:raise SystemExit(str(error))
