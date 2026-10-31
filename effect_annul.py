"""Transactional reversal of one applied effect without overwriting later changes."""
from contextlib import closing
from copy import deepcopy
from datetime import datetime, timezone
import json,os,sqlite3
from unit_conditions import conditions_of

def annul(situation,db,effect,actor,reason):
    from situation import SituationError
    if effect['status'] in ('anulado','revertido'):
        raise SituationError('O efeito já foi anulado ou revertido.',409)
    at=datetime.now(timezone.utc).isoformat()
    if effect['status']!='efetivado':
        if effect['status'] not in ('rascunho','devolvido','em_aprovacao','agendado','conflito','negado'):
            raise SituationError('O efeito não pode ser anulado neste estado.',409)
        effect.update(status='anulado',annulled_at=at,annulled_by=actor,annul_reason=reason)
        return
    states=situation.current_elements(db);working=deepcopy(states)
    previous={}
    for op in effect.get('operations',[]):previous.setdefault(op['element_id'],op.get('before'))
    all_effects=[json.loads(r[0]) for r in db.execute('SELECT body FROM effect_records')]
    legacy=[json.loads(r[0]) for r in db.execute('SELECT body FROM events')]
    removed={item['id'] for item in effect.get('additions',[]) if item['kind']!='layer'}
    for identity,before in previous.items():
        current=states.get(identity)
        if not before or not current:
            raise SituationError('Condição anterior indisponível para anulação.',409,element=identity)
        if current['revision']!=before['revision']+1:
            later_active=any(other['id']!=effect['id'] and other.get('status')=='efetivado' and other.get('effective_at','')>=effect.get('effective_at','') and any(op.get('element_id')==identity for op in other.get('operations',other.get('effects',[]))) for other in all_effects+legacy)
            expected=next(op['result'] for op in reversed(effect.get('operations',[])) if op['element_id']==identity)
            same_state=all(current.get(key)==expected[key] for key in ('anchor','damage','condition','conditions','confirmed') if key in expected)
            if later_active or not same_state:
                raise SituationError('Há alteração posterior nesta tropa. Anule primeiro os efeitos posteriores relacionados para preservar a situação.',409,element=identity)
        restored=deepcopy(current);restored.update(deepcopy(before))
        # Older records did not save confirmation/status annotations in before.
        earlier=[]
        for other in all_effects+legacy:
            if other.get('status')!='efetivado' or other.get('effective_at','')>=effect.get('effective_at',''):continue
            for op in other.get('operations',other.get('effects',[])):
                if op.get('element_id')==identity:earlier.append((other.get('effective_at',''),op.get('result',{})))
        prior=max(earlier,key=lambda item:item[0])[1] if earlier else {}
        for key in ('conditions','confirmed'):
            if key not in before:
                restored.pop(key,None)
                if key in prior:restored[key]=deepcopy(prior[key])
        restored['conditions']=conditions_of(restored);restored['confirmed']='confirmado' in restored['conditions']
        restored.update(revision=current['revision']+1,direx_changed=True,
                        public_history=list(current.get('public_history',[]))+[at+' - Mão Divina: anulado '+effect['name']])
        working[identity]=restored
    for identity in removed:
        state=states.get(identity)
        if not state or state.get('effect_id')!=effect['id'] or state.get('revision',0)!=0:
            raise SituationError('Uma adição foi alterada posteriormente; anule primeiro os efeitos dependentes.',409)
        for other in all_effects+legacy:
            if other['id']==effect['id'] or other.get('status') in ('anulado','revertido','negado','rejeitado') or other.get('archived'):continue
            ops=other.get('operations',other.get('effects',[]))+other.get('employed',[])
            if any(op.get('element_id')==identity for op in ops):
                raise SituationError('Outro efeito depende de uma adição deste efeito. Anule o dependente primeiro.',409)
        working.pop(identity)
    # Consistent private backup while this write transaction excludes writers.
    backups=situation.directory/'situation-backups';backups.mkdir(mode=0o700,exist_ok=True)
    saved=backups/(datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')+'-before-divine-annul.sqlite3')
    fd=os.open(saved,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600);os.close(fd)
    with closing(sqlite3.connect(situation.path.resolve().as_uri()+'?mode=ro',uri=True)) as source,closing(sqlite3.connect(saved)) as backup:source.backup(backup)
    for identity in removed:db.execute('DELETE FROM elements WHERE id=?',(identity,))
    for identity in previous:db.execute('UPDATE elements SET body=? WHERE id=?',(json.dumps(working[identity],ensure_ascii=False),identity))
    effect.update(status='anulado',annulled_at=at,annulled_by=actor,annul_reason=reason,annul_backup=str(saved))
    # Publication must see the annulled status, so additions/layers disappear too.
    db.execute('UPDATE effect_records SET body=? WHERE id=?',(json.dumps(effect,ensure_ascii=False),effect['id']))
    situation._after_effect(db,working)
