"""Revert explicitly named demonstration effects, retaining their immutable audit history."""
from pathlib import Path as _ScriptPath
import sys as _ScriptSys
PROJECT_ROOT = _ScriptPath(__file__).resolve().parent.parent
_ScriptSys.path.insert(0, str(PROJECT_ROOT))
import argparse,json,sqlite3,getpass
from pathlib import Path
from contextlib import closing
from copy import deepcopy
from datetime import datetime,timezone
from auth import Auth
from situation import Situation

ROOT=PROJECT_ROOT

def revert(situation,names,apply=False):
    if not names or len(set(names))!=len(names):raise ValueError('Informe nomes distintos dos efeitos de demonstração.')
    with situation.transaction() as db:
        all_effects=[json.loads(r[0]) for r in db.execute('SELECT body FROM effect_records')]
        selected=[];already=[]
        for name in names:
            matches=[e for e in all_effects if e['name']==name and e['status'] in ('efetivado','revertido')]
            if len(matches)!=1:raise ValueError('Efeito em vigor não encontrado ou nome ambíguo: '+name)
            if matches[0]['status']=='revertido':already.append(name)
            else:selected.append(matches[0])
        if not selected:return {'applied':False,'already_reverted':already,'effects':[]}
        states=situation.current_elements(db);working=deepcopy(states);touched=set();removed=set();selected_ids={e['id'] for e in selected}
        prior=[]
        for e in all_effects:
            if e['status']=='efetivado':prior.append((e.get('effective_at',''),e.get('operations',[])))
        for (raw,) in db.execute('SELECT body FROM events'):
            e=json.loads(raw)
            if e.get('status')=='efetivado':prior.append((e.get('effective_at',''),e.get('effects',[])))
        for effect in sorted(selected,key=lambda e:e.get('effective_at',''),reverse=True):
            groups={}
            for op in effect.get('operations',[]):groups.setdefault(op['element_id'],[]).append(op)
            for identity,ops in groups.items():
                state=working.get(identity);before=ops[0].get('before')
                if not state or not before or state['revision']!=before['revision']+1:raise ValueError('Há alteração posterior ou condição anterior indisponível; reversão recusada: '+ops[0].get('name',identity))
                confirmed=before.get('confirmed',before['condition']=='confirmado')
                for at,operations in sorted(prior,key=lambda p:p[0]):
                    if at>=effect.get('effective_at',''):continue
                    for operation in operations:
                        if operation.get('element_id')==identity and 'confirmed' in operation.get('result',{}):confirmed=operation['result']['confirmed']
                state.update(deepcopy(before));state['confirmed']=confirmed;touched.add(identity)
            for item in effect.get('additions',[]):
                if item['kind']=='layer':continue
                identity=item['id'];state=working.get(identity)
                if not state or state.get('effect_id')!=effect['id'] or state.get('revision',0)!=0:raise ValueError('Adição alterada posteriormente; reversão recusada.')
                for other in all_effects:
                    if other['id'] not in selected_ids and other['status'] in ('rascunho','devolvido','em_aprovacao','agendado','conflito','efetivado') and any(x.get('element_id')==identity for x in other.get('operations',[])+other.get('employed',[])):raise ValueError('Outro efeito depende da adição; reversão recusada.')
                del working[identity];removed.add(identity);touched.discard(identity)
        report={'applied':False,'effects':[{'id':e['id'],'name':e['name']} for e in selected],'restored_elements':len(touched),'removed_additions':len(removed),'already_reverted':already}
        if not apply:return report
        stamp=datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ');at=datetime.now(timezone.utc).isoformat();actor={'login':getpass.getuser(),'name':'Operador do servidor'}
        # Backup from a separate read-only connection while the write transaction excludes concurrent changes.
        backups=situation.directory/'situation-backups';backups.mkdir(mode=0o700,exist_ok=True)
        with closing(sqlite3.connect(situation.path.resolve().as_uri()+'?mode=ro',uri=True)) as source,closing(sqlite3.connect(backups/f'{stamp}-before-demo-reversal.sqlite3')) as saved:source.backup(saved)
        for identity in removed:db.execute('DELETE FROM elements WHERE id=?',(identity,))
        for identity in touched:
            restored=working[identity];restored['direx_changed']=restored['revision']>0;restored['revision']=states[identity]['revision']+1
            restored['public_history']=list(states[identity].get('public_history',[]))+[at+' - Reversão dos efeitos de demonstração: '+', '.join(names)]
            db.execute('UPDATE elements SET body=? WHERE id=?',(json.dumps(restored,ensure_ascii=False),identity))
        for effect in selected:
            effect.update(status='revertido',reverted_at=at,reverted_by=actor,reversal_reason='Demonstração encerrada por solicitação do titular; restaurada a condição anterior.',revision=effect['revision']+1)
            situation.save_effect(db,actor,effect,'reverter_demonstracao',reason=effect['reversal_reason'])
        situation._publish(db,{r['source']:bytes(r['data']) for r in db.execute('SELECT source,data FROM baselines')},working)
        return {**report,'applied':True}

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--data-dir',type=Path,default=ROOT/'data');parser.add_argument('--effect',action='append',required=True);parser.add_argument('--apply',action='store_true');args=parser.parse_args()
    try:
        auth=Auth(args.data_dir/'accounts.json');situation=Situation(args.data_dir,ROOT/'frontend/assets/status',auth.accounts)
        print(json.dumps(revert(situation,args.effect,args.apply),ensure_ascii=False,indent=2))
    except Exception as error:parser.exit(1,str(error)+'\n')
if __name__=='__main__':main()
