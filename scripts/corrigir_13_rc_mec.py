"""Restore the Red logistics 13 RC Mec and remove the operational Blue copy."""
from pathlib import Path
import sys
ROOT=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT))
import argparse,getpass,json,os,re,sqlite3
from contextlib import closing
from copy import deepcopy
from datetime import datetime,timezone
from official_kmz import K,unpack,pack,read_data
from auth import Auth
from situation import Situation

def locate(root,branch):
 found=[]
 def walk(parent,path):
  if parent.tag in (K+'Document',K+'Folder'):path=path+[parent.findtext(K+'name','')]
  for node in parent:
   if node.tag==K+'Placemark' and re.sub('[^a-z0-9]','',node.findtext(K+'name','').lower())=='13rcmec' and len(path)>1 and path[1]==branch:
    found.append((parent,node,read_data(node).get('atl_id'),path))
   walk(node,path)
 walk(root,[])
 if len(found)>1:raise ValueError('Mais de uma ocorrência operacional do 13º RC Mec em '+branch)
 return found[0] if found else None

def donor(directory):
 for file in sorted((directory/'situation-backups').glob('*-before-remove-four-features.sqlite3'),reverse=True):
  with closing(sqlite3.connect(file.resolve().as_uri()+'?mode=ro',uri=True)) as db:
   row=db.execute("SELECT data FROM baselines WHERE source='vermelho'").fetchone()
   if row is None:continue
   entries,key,root=unpack(bytes(row[0]));item=locate(root,'Logística')
   if item is None:continue
   state=db.execute('SELECT body FROM elements WHERE id=?',(item[2],)).fetchone()
   if state is not None:return file,entries,key,root,item,json.loads(state[0])
 raise ValueError('Backup anterior à exclusão com o 13º RC Mec vermelho não encontrado. Nenhuma alteração.')

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--apply',action='store_true');a=p.parse_args()
 directory=ROOT/'data'
 if not (directory/'situation.sqlite3').is_file():raise ValueError('Coloque este arquivo na pasta scripts do ATLANTICADOR.')
 auth=Auth(directory/'accounts.json');s=Situation(directory,ROOT/'frontend/assets/status',auth.accounts)
 with s.transaction() as db:
  bases={r['source']:bytes(r['data']) for r in db.execute('SELECT source,data FROM baselines')}
  redfiles,redkey,redroot=unpack(bases['vermelho']);bluefiles,bluekey,blueroot=unpack(bases['azul'])
  red=locate(redroot,'Logística');blue=locate(blueroot,'Mov Man');states=s.current_elements(db)
  if red and (red[2] not in states or states[red[2]]['source']!='vermelho'):raise ValueError('Cadastro vermelho inconsistente.')
  if blue and (blue[2] not in states or states[blue[2]]['source']!='azul'):raise ValueError('Cadastro azul inconsistente.')
  restore=None if red else donor(directory)
  if blue:
   for table,field,statuses in (('effect_records','operations',{'rascunho','devolvido','em_aprovacao','agendado','conflito'}),('events','effects',{'proposto','em_aprovacao'})):
    for (body,) in db.execute('SELECT body FROM '+table):
     effect=json.loads(body)
     if effect.get('status') in statuses and any(item.get('element_id')==blue[2] for item in effect.get(field,[])+effect.get('employed',[])):
      raise ValueError('Há efeito pendente usando o 13º RC Mec azul; resolva-o antes de excluir.')
  report={'applied':False,'restore_red':bool(restore),'remove_blue':bool(blue),'other_units':'unchanged'}
  if not restore and not blue:print(json.dumps({**report,'already_correct':True}));return
  if not a.apply:print(json.dumps(report,ensure_ascii=False,indent=2));return
  stamp=datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ');backup=directory/'situation-backups'/(stamp+'-before-correct-13rcmec.sqlite3')
  backup.parent.mkdir(mode=0o700,exist_ok=True);fd=os.open(backup,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600);os.close(fd)
  with closing(sqlite3.connect(s.path.resolve().as_uri()+'?mode=ro',uri=True)) as original,closing(sqlite3.connect(backup)) as saved:original.backup(saved)
  if restore:
   oldfile,oldentries,oldkey,oldroot,olditem,state=restore
   if oldkey!=redkey:raise ValueError('Estrutura interna do KMZ mudou; restauração exige revisão.')
   if state['id'] in states or state['source']!='vermelho':raise ValueError('Identidade de restauração conflitante.')
   parent=redroot.find(K+'Document')
   for name in olditem[3][1:]:
    matches=[n for n in parent.findall(K+'Folder') if n.findtext(K+'name','')==name]
    if len(matches)!=1:raise ValueError('Camada original ausente/ambígua: '+name)
    parent=matches[0]
   # Deletion left resources and styles in place. Recover missing ones only;
   # refuse conflicting resources so current symbols cannot be overwritten.
   for key,value in oldentries.items():
    if key==oldkey:continue
    if key in redfiles and redfiles[key]!=value:raise ValueError('Recurso do símbolo mudou: '+key)
    redfiles.setdefault(key,value)
   selectors={n.get('id'):n for n in oldroot.iter() if n.tag in (K+'Style',K+'StyleMap') and n.get('id')}
   existing={n.get('id') for n in redroot.iter() if n.get('id')};needed=[(n.text or '')[1:] for n in olditem[1].iter(K+'styleUrl') if (n.text or '').startswith('#')]
   seen=set()
   while needed:
    key=needed.pop()
    if key in seen:continue
    seen.add(key)
    if key not in selectors:raise ValueError('Estilo original não encontrado: '+key)
    node=selectors[key]
    if key not in existing:redroot.find(K+'Document').append(deepcopy(node));existing.add(key)
    needed.extend((n.text or '')[1:] for n in node.iter(K+'styleUrl') if (n.text or '').startswith('#'))
   parent.append(deepcopy(olditem[1]));states[state['id']]=state
   db.execute('INSERT INTO elements(id,body) VALUES(?,?)',(state['id'],json.dumps(state,ensure_ascii=False)))
   db.execute("UPDATE baselines SET data=? WHERE source='vermelho'",(pack(redfiles,redkey,redroot),))
   report['restored_from']=str(oldfile)
  if blue:
   blue[0].remove(blue[1]);states.pop(blue[2]);db.execute('DELETE FROM elements WHERE id=?',(blue[2],))
   for parent in blueroot.iter():
    for node in list(parent):
     meta=read_data(node)
     if meta.get('atl_status_overlay')=='1' and meta.get('atl_element')==blue[2]:parent.remove(node)
   db.execute("UPDATE baselines SET data=? WHERE source='azul'",(pack(bluefiles,bluekey,blueroot),))
  s._after_effect(db,states)
  s.log(db,{'login':getpass.getuser(),'name':'Operador do servidor'},'corrigir_13_rc_mec',restore_red=bool(restore),remove_blue=bool(blue))
 print(json.dumps({**report,'applied':True,'backup':str(backup)},ensure_ascii=False,indent=2))

if __name__=='__main__':
 try:main()
 except (OSError,ValueError,sqlite3.Error) as e:raise SystemExit(str(e))
