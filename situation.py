"""Transactional official situation and nominal event workflow. Private SQLite state."""
from contextlib import contextmanager, closing
from datetime import datetime, timezone
from pathlib import Path
import hashlib
import json
import math
import sqlite3
import threading
from record_queries import init_record_indexes
import uuid
from unit_conditions import conditions_of, has_condition, accumulate
from effect_workflow import EffectWorkflow
from party_proposals import party_assignment, recipient_cells
from structured_map import StructuredMap
from profiles import party_of, public_profile, FUNCTION_ROLES
from function_roles import FUNCTIONS, initial_assignment
from confrontations import Confrontations
from official_kmz import index_baseline, build_snapshots

def now():return datetime.now(timezone.utc).isoformat()
def dump(value):return json.dumps(value,ensure_ascii=False,allow_nan=False,separators=(',',':'))
FINAL=('sch_direx','ch_direx')

class SituationError(Exception):
    def __init__(self,message,status=400,**details):super().__init__(message);self.status=status;self.details=details

class Situation(Confrontations, EffectWorkflow, StructuredMap):
    def __init__(self,directory,asset_directory,accounts,structured_map=False):
        self.structured_map=structured_map
        self.directory=Path(directory);self.directory.mkdir(parents=True,exist_ok=True)
        self.path=self.directory/'situation.sqlite3';self.assets=Path(asset_directory);self.accounts=accounts;self.lock=threading.RLock()
        with closing(sqlite3.connect(self.path,timeout=30)) as setup:
            setup.execute('PRAGMA journal_mode=WAL')
        with self.transaction() as db:
            db.executescript('''CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
             CREATE TABLE IF NOT EXISTS roles(login TEXT PRIMARY KEY,function TEXT NOT NULL,cell TEXT NOT NULL);
             CREATE TABLE IF NOT EXISTS elements(id TEXT PRIMARY KEY,body TEXT NOT NULL);
             CREATE TABLE IF NOT EXISTS baselines(source TEXT PRIMARY KEY,data BLOB NOT NULL);
             CREATE TABLE IF NOT EXISTS snapshots(version TEXT PRIMARY KEY,source TEXT NOT NULL,data BLOB NOT NULL,created_at TEXT NOT NULL);
             CREATE TABLE IF NOT EXISTS current(source TEXT PRIMARY KEY,version TEXT NOT NULL);
             CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,body TEXT NOT NULL);
             CREATE TABLE IF NOT EXISTS audit(seq INTEGER PRIMARY KEY AUTOINCREMENT,event_id TEXT,body TEXT NOT NULL);
             CREATE TABLE IF NOT EXISTS publications(id INTEGER PRIMARY KEY AUTOINCREMENT,version TEXT NOT NULL,created_at TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pendente',details TEXT NOT NULL DEFAULT 'Aguardando configuração de escrita no Google Drive.');
             CREATE TABLE IF NOT EXISTS triggers(id TEXT PRIMARY KEY,name TEXT NOT NULL);
             CREATE TRIGGER IF NOT EXISTS audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT,'Histórico imutável'); END;
             CREATE TRIGGER IF NOT EXISTS audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT,'Histórico imutável'); END;''')
            self.init_effects(db)
            self.init_confrontations(db)
            init_record_indexes(db)
            self._init_map_exports(db)
            for account in self.accounts().values():
                assignment=initial_assignment(account);db.execute('INSERT OR IGNORE INTO roles VALUES(?,?,?)',(account['login'],assignment['function'],assignment['cell']))
            for name in ('Problema Militar Simulado nº 1','Confronto do dia X','Fogos de artilharia inimiga','Atuação de Op Esp'):
                db.execute('INSERT OR IGNORE INTO triggers VALUES(?,?)',(hashlib.sha256(name.encode()).hexdigest()[:16],name))

    @contextmanager
    def transaction(self, write=True):
        # SQLite serializes writers, including other processes; WAL readers use
        # independent snapshots without waiting on the application's writer lock.
        db=sqlite3.connect(self.path,timeout=30);db.row_factory=sqlite3.Row
        try:
            db.execute('PRAGMA foreign_keys=ON')
            if not write:db.execute('PRAGMA query_only=ON')
            db.execute('BEGIN IMMEDIATE' if write else 'BEGIN')
            yield db
            db.commit()
        except Exception:
            db.rollback()
            raise
        finally:db.close()

    @staticmethod
    def closed_in(db):return db.execute("SELECT value FROM meta WHERE key='closed'").fetchone() is not None
    @property
    def closed(self):
        db=sqlite3.connect(self.path,timeout=30)
        try:return self.closed_in(db)
        finally:db.close()

    def actor(self,db,user):
        view=user.get('_effects_view_party')
        if view:
            account=self.accounts().get(user['login'],{})
            if party_of(account)!='direx' or account.get('admin_demo') is not True or view not in ('azul','vermelho'):
                raise SituationError('Consulta de partido reservada ao administrador.',403)
            return {**public_profile(user),'role':'chefe','function':'party_chief','cell':'teste TO','section':'Teste TO','command':'TO','admin_demo':False,'can_divine':False,'effects_test':True,'acting_as':'Ch Seção TO '+view}
        role=db.execute('SELECT function,cell FROM roles WHERE login=?',(user['login'],)).fetchone()
        assignment = dict(role) if role and party_of(user)=='direx' else {'function':'leitor','cell':''}
        if party_of(user) in ('azul','vermelho'):
            assignment=party_assignment(self.accounts().get(user['login'],user))
        admin_demo=party_of(user)=='direx' and self.accounts().get(user['login'],{}).get('admin_demo') is True
        actor={**public_profile(user), **assignment, 'admin_demo':admin_demo, 'role': FUNCTION_ROLES.get(assignment['function'], 'leitor') if party_of(user)=='direx' else public_profile(user)['role']}
        return {**actor,'can_divine':self.divine_authorized(actor)}

    @staticmethod
    def log(db,actor,action,event_id=None,**payload):
        db.execute('INSERT INTO audit(event_id,body) VALUES(?,?)',(event_id,dump({'at':now(),'actor':actor,'action':action,**payload})))

    @staticmethod
    def require_final(actor):
        if actor['function'] not in FINAL:raise SituationError('Ação reservada ao SCh/Ch DIREx.',403)

    def status(self,user):
        with self.transaction(write=False) as db:
            actor=self.actor(db,user);closed=self.closed_in(db)
            return {'closed':closed,'map_revision':self._map_revision(db),'actor':actor,'confrontation_permissions':self.confrontation_rights(actor),'functions':{**FUNCTIONS,'party_adjunto':'Adjunto de Seção','party_chief':'Chefe de Seção','party_final':'ChEM / Cmt'},'can_propose':actor['function']!='leitor','recipient_cells':recipient_cells(db) if actor['function']!='leitor' else [],'can_direct':actor['function'] in FINAL,'can_import':party_of(user)=='direx' and (actor['function'] in FINAL or self.accounts().get(user['login'],{}).get('admin_demo') is True),
                'triggers':[dict(r) for r in db.execute('SELECT * FROM triggers ORDER BY name')] if actor['function']!='leitor' or party_of(user) in ('direx','tutor') or actor.get('effects_readonly') else [],
                'publications':[dict(r) for r in db.execute('SELECT * FROM publications ORDER BY id DESC LIMIT 20')] if party_of(user) in ('direx','tutor') else []}

    def roles(self,user,body=None):
        with self.transaction(write=body is not None) as db:
            actor=self.actor(db,user);self.require_final(actor)
            if body is not None:
                login=body.get('login');function=body.get('function');cell=body.get('cell','')
                account=self.accounts().get(login)
                if not account or party_of(account)!='direx' or function not in FUNCTIONS or not isinstance(cell,str) or len(cell)>100:raise SituationError('Atribuição funcional inválida.')
                if function in ('adjunto','chefe_celula') and not cell.strip():raise SituationError('Informe a célula.')
                previous=db.execute('SELECT * FROM roles WHERE login=?',(login,)).fetchone()
                db.execute('INSERT OR REPLACE INTO roles VALUES(?,?,?)',(login,function,cell.strip()))
                if not db.execute("SELECT 1 FROM roles WHERE function IN ('sch_direx','ch_direx')").fetchone():raise SituationError('Mantenha ao menos uma função de direção configurada.')
                self.log(db,actor,'atribuir_funcao',previous=dict(previous) if previous else None,result=body)
            people=self.accounts()
            return [self.actor(db,people[r['login']]) for r in db.execute('SELECT * FROM roles') if r['login'] in people]

    def add_trigger(self,user,name):
        with self.transaction() as db:
            actor=self.actor(db,user)
            if actor['function']=='leitor':raise SituationError('Sem função para cadastrar modelos.',403)
            if not isinstance(name,str) or not name.strip() or len(name)>160:raise SituationError('Nome de modelo inválido.')
            normalized_name=''.join(name.strip().casefold().split())
            existing=next((row['id'] for row in db.execute('SELECT * FROM triggers') if ''.join(row['name'].casefold().split())==normalized_name),None)
            if existing:return existing
            identity=uuid.uuid4().hex;db.execute('INSERT INTO triggers VALUES(?,?)',(identity,name.strip()));self.log(db,actor,'criar_modelo',name=name.strip());return identity

    def freeze(self,user,snapshots,expected_versions,initial_effect=None):
        with self.transaction() as db:
            actor=self.actor(db,user)
            if initial_effect is None:self.require_final(actor)
            else:
                row=db.execute('SELECT body FROM effect_records WHERE id=?',(initial_effect['id'],)).fetchone()
                if not row:raise SituationError('Efeito desconhecido.',404)
                effect=json.loads(row[0]);self.effect_permission(db,user,effect,True)
                if actor['function'] not in ('adjunto','chefe_celula') or effect['status'] not in ('rascunho','devolvido'):raise SituationError('Sem permissão para enviar este efeito.',403)
                if effect['revision']!=initial_effect['revision']:raise SituationError('O efeito mudou; recarregue.',409)
            if self.closed_in(db):raise SituationError('O fechamento já foi realizado.',409)
            if set(snapshots)!={'azul','vermelho','direx'}:raise SituationError('Aguarde as três fontes válidas.')
            if expected_versions!={key:hashlib.sha256(data).hexdigest() for key,data in snapshots.items()}:raise SituationError('As fontes mudaram. Confira as versões antes do fechamento.',409)
            baselines={};states={}
            for source,data in snapshots.items():
                baseline,records=index_baseline(data,source);baselines[source]=baseline
                db.execute('INSERT INTO baselines VALUES(?,?)',(source,baseline))
                for record in records:db.execute('INSERT INTO elements VALUES(?,?)',(record['id'],dump(record)));states.update({r['id']:r for r in records})
                self._backup(data,source,'fechamento-original')
            if initial_effect is not None:self.effect_validate(db,effect)
            self._publish(db,baselines,states)
            db.execute("INSERT INTO meta VALUES('closed',?)",(dump({'at':now(),'actor':actor,'versions':expected_versions}),))
            self.log(db,actor,'fechar_situacao',versions=expected_versions)
        return self.status(user)

    def _backup(self,data,source,kind):
        directory=self.directory/'situation-backups';directory.mkdir(exist_ok=True)
        version=hashlib.sha256(data).hexdigest();path=directory/f'{datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")}-{kind}-{source}-{version[:12]}.kmz';path.write_bytes(data)

    def _publish(self,db,baselines,states,effects=None,prepared=None):
        for source,data in (prepared if prepared is not None else build_snapshots(baselines,states,self.assets,effects if effects is not None else [json.loads(r[0]) for r in db.execute('SELECT body FROM effect_records')])).items():
            version=hashlib.sha256(data).hexdigest();old=db.execute('SELECT version FROM current WHERE source=?',(source,)).fetchone()
            if old and old['version']==version:continue
            db.execute('INSERT OR IGNORE INTO snapshots VALUES(?,?,?,?)',(version,source,data,now()));db.execute('INSERT OR REPLACE INTO current VALUES(?,?)',(source,version))
            self._backup(data,source,'oficial')
            if source=='direx':db.execute('INSERT INTO publications(version,created_at) VALUES(?,?)',(version,now()))

    def snapshot(self,source):
        if self.structured_map:
            self.materialize_exports()
        with self.transaction(write=not self.structured_map) as db:
            if not self.structured_map:self._ensure_kmz(db)
            row=db.execute('SELECT s.data,s.version FROM snapshots s JOIN current c ON c.version=s.version WHERE c.source=?',(source,)).fetchone()
            return (bytes(row['data']),row['version']) if row else None

    def sources_status(self):
        with self.transaction(write=not self.structured_map) as db:
            if self.structured_map and self._structured_supported(db):
                states=self._map_sources(db,('azul','vermelho','direx'))
                return [{**{k:s[k] for k in ('id','version','baseline_version')},'transport':'structured-v2','name':s['id'],'status':'ok','time_kind':'official','official':True,'updated_at':s['updated_at'],'checked_at':now()} for s in states]
            self._ensure_kmz(db)
            return [{'id':r['source'],'name':{'azul':'Azul','vermelho':'Vermelho','direx':'DIREx'}[r['source']],'version':r['version'],'updated_at':r['created_at'],'checked_at':now(),'status':'ok','time_kind':'official','official':True} for r in db.execute('SELECT s.* FROM snapshots s JOIN current c ON c.version=s.version')]

    def catalog(self,user):
        with self.transaction(write=False) as db:
            rows=[json.loads(r['body']) for r in db.execute('SELECT body FROM elements')]
            if party_of(user) in ('azul','vermelho'):rows=[r for r in rows if r['source']==party_of(user)]
            return [{**{k:r[k] for k in ('id','source','name','path','kind','anchor','revision','damage','condition')},'conditions':conditions_of(r),'confirmed':has_condition(r,'confirmado')} for r in rows]

    @staticmethod
    def current_elements(db, identities=None):
        if identities is None:
            return {r['id']:json.loads(r['body']) for r in db.execute('SELECT id,body FROM elements')}
        identities=list(dict.fromkeys(identities));result={}
        for start in range(0,len(identities),400):
            batch=identities[start:start+400]
            result.update((r['id'],json.loads(r['body'])) for r in db.execute(
                'SELECT id,body FROM elements WHERE id IN ('+','.join('?' for _ in batch)+')',batch))
        return result

    @staticmethod
    def validate_event(db,body,elements):
        trigger=body.get('trigger');description=body.get('description');gdh=body.get('event_gdh');effects=body.get('effects');public=body.get('public_description','')
        if not isinstance(trigger,str) or not db.execute('SELECT 1 FROM triggers WHERE id=?',(trigger,)).fetchone():raise SituationError('Escolha um modelo de evento válido.')
        if not isinstance(description,str) or not description.strip() or len(description)>2000 or not isinstance(public,str) or len(public)>1000:raise SituationError('Informe uma descrição sucinta (até 2.000 caracteres).')
        try:
            parsed=datetime.fromisoformat(gdh)
            if parsed.utcoffset() is None or parsed.utcoffset().total_seconds()!=-10800:raise ValueError()
        except (ValueError,TypeError):raise SituationError('GDH deve conter data/hora real de Brasília (-03:00).')
        if not isinstance(effects,list) or not 1<=len(effects)<=200:raise SituationError('Inclua de 1 a 200 elementos.')
        seen=set();validated=[]
        for effect in effects:
            if not isinstance(effect,dict):raise SituationError('Efeito inválido.')
            identity=effect.get('element_id')
            if not isinstance(identity,str):raise SituationError('Elemento inválido.')
            element=elements.get(identity)
            if not element or identity in seen:raise SituationError('Elemento desconhecido ou repetido no evento.')
            seen.add(identity)
            planned=effect.get('expected_revision')
            if type(planned) is not int or planned<0:raise SituationError('Revisão do elemento inválida.')
            if planned!=element['revision']:
                effect={**effect,'planned_revision':effect.get('planned_revision',planned),'expected_revision':element['revision']}
            action=effect.get('action')
            if action not in ('mover','degradar','destruir','neutralizar','bloquear','recuperar','restaurar','confirmar'):raise SituationError('Ação inválida.')
            if has_condition(element,'destruido'):raise SituationError('Elemento destruído não pode ser recuperado ou alterado.',409,element=identity)
            if action=='mover' and has_condition(element,'bloqueado'):raise SituationError('Elemento bloqueado não pode movimentar.',409,element=identity)
            target={k:element[k] for k in ('damage','condition','anchor')};target['confirmed']=element.get('confirmed',False)
            if action=='mover':
                dest=effect.get('destination')
                if not isinstance(dest,list) or len(dest)!=2 or any(isinstance(v,bool) or not isinstance(v,(int,float)) or not math.isfinite(v) for v in dest) or not -180<=dest[0]<=180 or not -90<=dest[1]<=90:raise SituationError('Destino geográfico inválido.')
                dx,dy=dest[0]-element['anchor'][0],dest[1]-element['anchor'][1]
                if any(not -180<=p[0]+dx<=180 or not -90<=p[1]+dy<=90 for group in element['geometry'] for p in group):raise SituationError('O movimento deixa parte da geometria fora do mapa.')
                target['anchor']=dest
            elif action=='degradar':
                delta=effect.get('amount')
                if type(delta) not in (int,float) or not math.isfinite(delta) or not .1<=delta<=100 or round(delta,1)!=delta:raise SituationError('Degradação deve ser de 0,1 a 100,0, com uma casa decimal.')
                target['damage']=round(min(100,element['damage']+delta),1)
                if target['condition'] not in ('neutralizado','bloqueado','recuperado'):target['condition']='degradado'
            elif action=='restaurar':
                amount=effect.get('amount')
                if type(amount) not in (int,float) or not math.isfinite(amount) or not .1<=amount<=100 or round(amount,1)!=amount:raise SituationError('Recuperação deve ser de 0,1 a 100,0, com uma casa decimal.')
                target['damage']=round(max(0,element['damage']-amount),1)
                if target['condition'] not in ('neutralizado','bloqueado'):target['condition']='recuperado'
            elif action=='confirmar':target.update(condition='confirmado',confirmed=True)
            elif action=='destruir':target.update(condition='destruido')
            elif action in ('neutralizar','bloquear'):target['condition']='neutralizado' if action=='neutralizar' else 'bloqueado'
            else:
                target['condition']='recuperado'
            accumulate(target,element,action)
            validated.append({**effect,'before':{**{k:element[k] for k in ('damage','condition','anchor','revision')},'conditions':conditions_of(element),'confirmed':has_condition(element,'confirmado')},'result':target,'name':element['name'],'source':element['source']})
        employed=body.get('employed',[]);means=[];seen=set()
        if not isinstance(employed,list) or len(employed)>200:raise SituationError('Meios empregados inválidos.')
        for item in employed:
            if not isinstance(item,dict) or not isinstance(item.get('element_id'),str):raise SituationError('Meio empregado inválido.')
            identity=item['element_id'];element=elements.get(identity)
            if not element or identity in seen:raise SituationError('Meio empregado desconhecido ou repetido.')
            seen.add(identity)
            if type(item.get('expected_revision')) is not int or item['expected_revision']<0:raise SituationError('Revisão do meio empregado inválida.')
            if has_condition(element,'neutralizado') or has_condition(element,'destruido'):raise SituationError('Elemento neutralizado ou destruído não pode empregar meios.',409,element=identity)
            means.append({'element_id':identity,'expected_revision':element['revision'],'name':element['name'],'source':element['source'],'condition':element['condition'],
                          **({'planned_revision':item.get('planned_revision',item['expected_revision'])} if item['expected_revision']!=element['revision'] else {})})
        return {'employed':means,'trigger':trigger,'trigger_name':db.execute('SELECT name FROM triggers WHERE id=?',(trigger,)).fetchone()[0],'description':description.strip(),'public_description':public.strip(),'event_gdh':parsed.isoformat(),'effects':validated}

    def pending(self,db,event):
        return []

    def events(self,user,element_id=None):
        with self.transaction(write=False) as db:
            result=[]
            for row in db.execute('SELECT body FROM events'):
                event=json.loads(row['body'])
                if element_id and not any(e['element_id']==element_id for e in event['effects']):continue
                if party_of(user) in ('azul','vermelho'):
                    effects=[e for e in event['effects'] if e['source']==party_of(user) and (not element_id or e['element_id']==element_id)]
                    if event['status']!='efetivado' or not effects:continue
                    result.append({k:event[k] for k in ('id','event_gdh','trigger_name','effective_at')}|{'description':event.get('public_description',''),'effects':effects})
                else:
                    event['pending']=self.pending(db,event)
                    event['history']=[json.loads(r['body']) for r in db.execute('SELECT body FROM audit WHERE event_id=? ORDER BY seq',(event['id'],))]
                    result.append(event)
            return sorted(result,key=lambda e:e.get('created_at',e['effective_at'] if 'effective_at' in e else ''),reverse=True)

    def propose(self,user,body,event_id=None):
        with self.transaction() as db:
            actor=self.actor(db,user)
            if party_of(actor)!='direx' or actor['function']=='leitor':raise SituationError('Sem função para propor eventos.',403)
            if not self.closed_in(db):raise SituationError('Feche os KMZ antes de propor eventos oficiais.',409)
            previous=None
            if event_id:
                row=db.execute('SELECT body FROM events WHERE id=?',(event_id,)).fetchone()
                if not row:raise SituationError('Evento desconhecido.',404)
                previous=json.loads(row[0])
                if previous['author']['login']!=actor['login'] or previous['status']!='proposto':raise SituationError('Somente o autor pode revisar uma proposta devolvida ou não enviada.',403)
                if body.get('expected_event_revision')!=previous['revision']:raise SituationError('A proposta mudou. Atualize antes de revisar.',409)
            event={**self.validate_event(db,body,self.current_elements(db)),'id':event_id or uuid.uuid4().hex,'author':actor,'created_at':previous['created_at'] if previous else now(),'status':'proposto','stage':'proposta','revision':previous['revision']+1 if previous else 0}
            db.execute('INSERT OR REPLACE INTO events VALUES(?,?)',(event['id'],dump(event)));self.log(db,actor,'revisar' if previous else 'propor',event['id'],previous=previous,result=event)
            return event

    def decision(self,user,event_id,body):
        with self.transaction() as db:
            actor=self.actor(db,user);row=db.execute('SELECT body FROM events WHERE id=?',(event_id,)).fetchone()
            if not row:raise SituationError('Evento desconhecido.',404)
            event=json.loads(row[0]);action=body.get('action');reason=body.get('reason','')
            if body.get('expected_event_revision')!=event['revision']:raise SituationError('A proposta mudou. Atualize a decisão.',409)
            if event['status'] in ('efetivado','rejeitado'):raise SituationError('Evento encerrado; correções exigem novo registro.',409)
            author=event['author']['login']==actor['login'];final=actor['function'] in FINAL
            cell=actor['function']=='chefe_celula' and actor['cell']==event['author']['cell']
            if action=='enviar':
                if not author or event['status']!='proposto':raise SituationError('Somente o autor envia sua proposta.',403)
                event.update(self.validate_event(db,event,self.current_elements(db)))
                event.update(status='em_aprovacao',stage='celula' if event['author']['function']=='adjunto' else 'direx',submitted_at=now())
            else:
                if author or actor['function']=='leitor':raise SituationError('O proponente não aprova a própria proposta.',403)
                if event['status']!='em_aprovacao':raise SituationError('Envie a proposta antes de decidir.',409)
                if event['stage']=='celula' and not (cell or final):raise SituationError('Decisão reservada ao chefe da célula ou direção.',403)
                if event['stage'] in ('direx','efetivacao') and not final:raise SituationError('Aprovação final reservada ao SCh/Ch DIREx.',403)
                if action in ('devolver','rejeitar'):
                    if not isinstance(reason,str) or not reason.strip() or len(reason)>2000:raise SituationError('Registre o motivo da decisão.')
                    event.update(status='proposto' if action=='devolver' else 'rejeitado',stage='proposta',return_reason=reason.strip());event.pop('approved_at',None);event.pop('approved_by',None)
                elif action=='aprovar':
                    event.update(self.validate_event(db,event,self.current_elements(db)))
                    if event['stage']=='celula':event.update(stage='direx',cell_reviewer=actor,cell_reviewed_at=now())
                    elif event['stage']=='direx':
                        if event.get('cell_reviewer',{}).get('login')==actor['login']:raise SituationError('A aprovação final exige outra pessoa após a revisão da célula.',403)
                        event.update(stage='efetivacao',approved_by=actor,approved_at=now())
                    else:raise SituationError('O evento já está aprovado.',409)
                elif action=='efetivar':
                    if event['stage']!='efetivacao' or not event.get('approved_at'):raise SituationError('Aprovação final pendente.',409)
                    event.update(self.validate_event(db,event,self.current_elements(db)))
                    states=self.current_elements(db)
                    for effect in event['effects']:
                        element=states[effect['element_id']];element.update(effect['result']);element['revision']+=1;db.execute('UPDATE elements SET body=? WHERE id=?',(dump(element),element['id']));effect['result']={**effect['result'],'revision':element['revision']}
                    baselines={r['source']:bytes(r['data']) for r in db.execute('SELECT * FROM baselines')}
                    self._publish(db,baselines,states);event.update(status='efetivado',stage='encerrado',effective_at=now(),effective_by=actor)
                else:raise SituationError('Decisão desconhecida.')
            event['revision']+=1;db.execute('UPDATE events SET body=? WHERE id=?',(dump(event),event_id));self.log(db,actor,action,event_id,reason=reason,pending_ack=body.get('conflict_ack',[]),result=event)
            return event
