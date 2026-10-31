"""Remove only four specified operational Red features; preserve reference copies."""
from pathlib import Path as _ScriptPath
import sys as _ScriptSys
PROJECT_ROOT = _ScriptPath(__file__).resolve().parent.parent
_ScriptSys.path.insert(0, str(PROJECT_ROOT))
import argparse,json,sqlite3,os,getpass,re
from contextlib import closing
from datetime import datetime,timezone
from pathlib import Path
from auth import Auth
from situation import Situation
from official_kmz import unpack,pack,K,read_data

ROOT=PROJECT_ROOT
TARGETS={'3de':'Mov Man','5de':'Mov Man','6de':'Mov Man','13rcmec':'Log\u00edstica'}
def normalize(name):return re.sub('[^a-z0-9]','',name.lower())

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--apply',action='store_true');args=p.parse_args()
 directory=ROOT/'data'
 if not (directory/'situation.sqlite3').is_file():raise ValueError('Execute na pasta ATLANTICADOR do RPi.')
 auth=Auth(directory/'accounts.json');situation=Situation(directory,ROOT/'frontend/assets/status',auth.accounts)
 with situation.transaction() as db:
  baselines={r['source']:bytes(r['data']) for r in db.execute('SELECT source,data FROM baselines')}
  entries,key,root=unpack(baselines['vermelho']);selected=[]
  def visit(node,path):
   if node.tag in (K+'Document',K+'Folder'):path=path+[node.findtext(K+'name','')]
   for child in node:
    if child.tag==K+'Placemark':
     name=child.findtext(K+'name','');wanted=TARGETS.get(normalize(name))
     if wanted and len(path)>1 and path[1]==wanted:
      selected.append((node,child,read_data(child).get('atl_id'),name))
    visit(child,path)
  visit(root,[])
  if not selected:
   print(json.dumps({'applied':False,'already_absent':True},ensure_ascii=False));return
  if len({normalize(item[3]) for item in selected})!=len(selected):raise ValueError('Feições ambíguas; nenhuma exclusão realizada.')
  identities={item[2] for item in selected};states=situation.current_elements(db)
  if None in identities or any(i not in states or states[i]['source']!='vermelho' for i in identities):raise ValueError('Cadastro oficial não corresponde às feições selecionadas.')
  for table,field,statuses in (('effect_records','operations',{'rascunho','devolvido','em_aprovacao','agendado','conflito'}),('events','effects',{'proposto','em_aprovacao'})):
   for (body,) in db.execute('SELECT body FROM '+table):
    effect=json.loads(body)
    if effect.get('status') in statuses and identities.intersection(item.get('element_id') for item in effect.get(field,[])+effect.get('employed',[])):
     raise ValueError('Há efeito pendente que utiliza uma das feições; resolva-o antes da exclusão.')
  report={'applied':False,'source':'vermelho','removed':[item[3] for item in selected],'count':len(selected)}
  if not args.apply:print(json.dumps(report,ensure_ascii=False,indent=2));return
  stamp=datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ');backups=directory/'situation-backups';backups.mkdir(mode=0o700,exist_ok=True)
  backup=backups/(stamp+'-before-remove-four-features.sqlite3')
  fd=os.open(backup,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600);os.close(fd)
  with closing(sqlite3.connect(situation.path.resolve().as_uri()+'?mode=ro',uri=True)) as original,closing(sqlite3.connect(backup)) as saved:original.backup(saved)
  for parent,node,identity,name in selected:
   parent.remove(node);db.execute('DELETE FROM elements WHERE id=?',(identity,));states.pop(identity)
  def remove_overlays(parent):
   for node in list(parent):
    meta=read_data(node)
    if meta.get('atl_status_overlay')=='1' and meta.get('atl_element') in identities:parent.remove(node)
    else:remove_overlays(node)
  remove_overlays(root)
  db.execute("UPDATE baselines SET data=? WHERE source='vermelho'",(pack(entries,key,root),))
  situation._after_effect(db,states)
  situation.log(db,{'login':getpass.getuser(),'name':'Operador do servidor'},'excluir_feicoes_operacionais',source='vermelho',names=report['removed'],elements=sorted(identities))
 print(json.dumps({**report,'applied':True,'backup':str(backup)},ensure_ascii=False,indent=2))

if __name__=='__main__':
 try:main()
 except (OSError,ValueError,sqlite3.Error) as e:raise SystemExit(str(e))
