from norm_symbols import validate_geometry as validate_cartographic_geometry
"""Cell-shared effects, two approvals and scheduled atomic effectiveness."""
from copy import deepcopy
from datetime import datetime, timezone, timedelta
import hashlib
import json
import math
import re
import uuid
import time
from unit_conditions import has_condition
from profiles import party_of
from calunga import normalize_calunga
from party_proposals import PartyProposals, grouped_recipients
from record_queries import list_records


def fail(message, status=400, **details):
    from situation import SituationError
    raise SituationError(message, status, **details)


def clock(): return datetime.now(timezone.utc).isoformat()
def encode(value): return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(',', ':'))


def gdh(value, optional=False):
    if optional and not value: return None
    try:
        parsed = datetime.fromisoformat(value)
        if parsed.utcoffset() is None or parsed.utcoffset().total_seconds() != -10800: raise ValueError()
        return parsed.isoformat()
    except (ValueError, TypeError): fail('Informe GDH real de Brasília, com fuso -03:00.')


def coordinates(value):
    if not isinstance(value, list) or len(value) != 2 or any(type(x) not in (int, float) or not math.isfinite(x) for x in value): fail('Coordenadas inválidas.')
    if not -180 <= value[0] <= 180 or not -90 <= value[1] <= 90: fail('Coordenadas fora do mapa.')
    return value


class EffectWorkflow(PartyProposals):
    @staticmethod
    def divine_authorized(actor):
        return party_of(actor)=='direx' and (actor.get('admin_demo') is True or
            (actor.get('login')=='majcarneiro' and actor.get('function')=='sch_direx') or
            (actor.get('login')=='tcmatozo' and actor.get('function')=='ch_direx'))

    def init_effects(self, db):
        db.execute('CREATE TABLE IF NOT EXISTS effect_records(id TEXT PRIMARY KEY,body TEXT NOT NULL)')
        db.execute('CREATE TABLE IF NOT EXISTS effect_editors(effect_id TEXT PRIMARY KEY,login TEXT NOT NULL,token TEXT NOT NULL,name TEXT NOT NULL,expires REAL NOT NULL)')

    def effect_editor(self, db, identity):
        row=db.execute('SELECT login,name,token,expires FROM effect_editors WHERE effect_id=? AND expires>?',(identity,time.time())).fetchone()
        return dict(row) if row else None

    def check_effect_editor(self, db, effect, actor, body):
        editor=self.effect_editor(db,effect['id'])
        if editor and (editor['login']!=actor['login'] or editor['token']!=body.get('edit_token')):
            fail(f"Este efeito está sendo editado por {editor['name']}. Você pode consultá-lo e editar quando essa pessoa sair.",409,editing_by={k:editor[k] for k in ('login','name','expires')})
        if body.get('edit_token') and not editor:
            fail('Sua reserva de edição expirou. Suas alterações não foram salvas. Retome a edição antes de continuar.',409,edit_expired=True)

    def effect_edit(self, user, identity, body):
        with self.transaction() as db:
            row=db.execute('SELECT body FROM effect_records WHERE id=?',(identity,)).fetchone()
            if not row:fail('Efeito não encontrado.',404)
            effect=json.loads(row[0]);actor=self.actor(db,user)
            if not self.effect_visible(actor,effect):fail('Sem acesso a este efeito.',403)
            token=body.get('edit_token');action=body.get('action')
            if not isinstance(token,str) or not 16<=len(token)<=100:fail('Reserva de edição inválida.')
            editor=self.effect_editor(db,identity)
            owns=editor and editor['login']==actor['login'] and editor['token']==token
            if action=='release':
                db.execute('DELETE FROM effect_editors WHERE effect_id=? AND login=? AND token=?',(identity,actor['login'],token))
                return {'released':True}
            if effect.get('proposal'):
                self.proposal_authorize(actor,effect,editing=True)
            else:
                self.effect_permission(db,user,effect,True)
                if actor['function'] not in ('adjunto','chefe_celula') or actor['cell']!=effect['cell'] or effect.get('proposal_id') or effect.get('confrontation_id'):
                    fail('Somente a própria célula pode editar o rascunho.',403)
            if effect.get('archived') or effect['status'] not in ('rascunho','devolvido'):fail('Este efeito não está disponível para edição.',409)
            if action not in ('acquire','renew'):fail('Ação de edição inválida.')
            if editor and not owns or action=='renew' and not owns:
                return {'acquired':False,'editor':{k:editor[k] for k in ('login','name','expires')} if editor else None}
            expires=time.time()+60;name=' '.join(filter(None,(actor.get('rank'),actor.get('name')))) or actor['login']
            db.execute('INSERT OR REPLACE INTO effect_editors VALUES(?,?,?,?,?)',(identity,actor['login'],token,name,expires))
            return {'acquired':True,'expires':expires,**({'effect':self.effect_result(db,effect,actor)} if action=='acquire' else {})}

    def effect_permission(self, db, user, effect=None, write=False):
        actor = self.actor(db, user)
        if party_of(user) != 'direx' or actor['function'] not in ('adjunto', 'chefe_celula', 'sch_direx', 'ch_direx'):
            if write: fail('Ação reservada às funções da DIREx.', 403)
        if effect and write and actor['function'] not in ('sch_direx','ch_direx') and actor['cell'] != effect['cell']:
            fail('Efeito pertence a outra célula.', 403)
        return actor

    def effect_visible(self, actor, effect):
        if effect.get('proposal'): return self.proposal_visible(actor,effect)
        party = party_of(actor)
        if party in ('azul','vermelho'): return effect['status'] == 'efetivado'
        if self.divine_authorized(actor) or actor['function'] in ('sch_direx','ch_direx'): return True
        return effect['status'] == 'efetivado' or (actor.get('cell') and actor['cell'] == effect['cell'])

    def effect_pending(self, db, effect):
        # Independent events never require acknowledgement of other events.
        return []

    def effect_result(self, db, effect, actor):
        if effect.get('proposal'):
            result=deepcopy(effect);result['recipients']=grouped_recipients(effect.get('recipients',[]));result['remaining_blocks']=self.proposal_remaining(effect)
            editor=self.effect_editor(db,effect['id']);result['editing_by']={k:editor[k] for k in ('login','name','expires')} if editor else None
            result['history']=[json.loads(row[0]) for row in db.execute('SELECT body FROM audit WHERE event_id=? ORDER BY seq',(effect['id'],))]
            return result
        if party_of(actor) in ('azul','vermelho'):
            if effect.get('proposal_id'): return None
            operations = [x for x in effect.get('operations',[]) if x.get('source') == party_of(actor)]
            additions = [x for x in effect.get('additions',[]) if x['source'] == party_of(actor)]
            if not operations and not additions: return None
            return {key:effect.get(key) for key in ('id','name','trigger_name','event_gdh','effective_at','status')} | {'description':effect.get('public_description',''),'operations':operations,'additions':additions}
        result = deepcopy(effect)
        editor=self.effect_editor(db,effect['id']);result['editing_by']={k:editor[k] for k in ('login','name','expires')} if editor else None
        result['pending'] = self.effect_pending(db, effect)
        result['history'] = [json.loads(row[0]) for row in db.execute('SELECT body FROM audit WHERE event_id=? ORDER BY seq',(effect['id'],))]
        return result

    def effect_list(self, user, include_archived=False, *, limit=100, offset=0, status=None, cell=None):
        with self.transaction(write=False) as db:
            actor=self.actor(db,user)
            return list_records(db,'effect_records',actor,self,include_archived,limit,offset,status,cell)

    def effect_detail(self, user, identity):
        with self.transaction(write=False) as db:
            actor=self.actor(db,user)
            row=db.execute('SELECT body FROM effect_records WHERE id=?',(identity,)).fetchone()
            if not row:fail('Efeito não encontrado.',404)
            effect=json.loads(row[0])
            if effect.get('confrontation_id') or not self.effect_visible(actor,effect):fail('Sem acesso a este efeito.',403)
            result=self.effect_result(db,effect,actor)
            if result is None:fail('Sem acesso a este efeito.',403)
            return result

    def save_effect(self, db, actor, effect, action, **details):
        db.execute('INSERT OR REPLACE INTO effect_records VALUES(?,?)',(effect['id'],encode(effect)))
        self.log(db,actor,action,effect['id'],**details)
        if effect['status'] not in ('rascunho','devolvido') or effect.get('archived'):db.execute('DELETE FROM effect_editors WHERE effect_id=?',(effect['id'],))
        if effect.get('proposal_id') and action!='acolher_blocos_partido': self.proposal_sync(db,effect['proposal_id'],actor)

    def effect_create(self, user):
        with self.transaction() as db:
            actor=self.actor(db,user)
            if party_of(actor) in ('azul','vermelho'): return self.proposal_create(db,actor)
            actor=self.effect_permission(db,user,write=True)
            if actor['function'] not in ('adjunto','chefe_celula') or not actor['cell']: fail('A criação pertence aos adjuntos e chefes de célula.',403)
            trigger=db.execute('SELECT id,name FROM triggers ORDER BY name LIMIT 1').fetchone()
            number=1+db.execute('SELECT count(*) FROM effect_records WHERE cell=?',(actor['cell'],)).fetchone()[0]
            cell_name={'fogos':'Fogos','movimento e manobra':'Mov Man'}.get(actor['cell'],actor['cell'][0].upper()+actor['cell'][1:])
            effect={'id':uuid.uuid4().hex,'name':f'Efeito {number} - {cell_name}','cell':actor['cell'],'author':actor,'revision':0,'created_at':clock(),
                    'status':'rascunho','approvals':[],'trigger':trigger['id'],'trigger_name':trigger['name'],'event_gdh':datetime.now(timezone(timedelta(hours=-3))).isoformat(),
                    'effective_from':None,'description':'','public_description':'','operations':[],'additions':[],'employed':[],'categories':[]}
            self.save_effect(db,actor,effect,'criar_efeito')
            return self.effect_result(db,effect,actor)

    def effect_validate(self, db, effect, states=None):
        if effect.get('proposal_id'): effect=self.proposal_rebase(db,effect,states)
        if not isinstance(effect.get('name'),str) or not effect['name'].strip() or len(effect['name'])>120: fail('Dê um nome ao efeito (até 120 caracteres).')
        if not isinstance(effect.get('description'),str) or not effect['description'].strip() or len(effect['description'])>2000: fail('Preencha a descrição sumária (até 2.000 caracteres).')
        if not isinstance(effect.get('public_description',''),str) or len(effect.get('public_description',''))>1000: fail('Resumo público inválido.')
        trigger=db.execute('SELECT name FROM triggers WHERE id=?',(effect.get('trigger'),)).fetchone()
        if not trigger: fail('Escolha o evento deflagrador.')
        effect['trigger_name']=trigger[0];effect['event_gdh']=gdh(effect.get('event_gdh'));effect['effective_from']=gdh(effect.get('effective_from'),True)
        ops=effect.get('operations',[]); additions=effect.get('additions',[])
        if not isinstance(ops,list) or not isinstance(additions,list) or not 1<=len(ops)+len(additions)<=200: fail('Inclua de 1 a 200 alterações no efeito.')
        states=self.current_elements(db) if states is None else states
        involved={op.get('element_id') for op in ops+effect.get('employed',[])}
        working={identity:deepcopy(states[identity]) for identity in involved if identity in states}; checked=[]; seen=set()
        for op in ops:
            category='estado' if op.get('action') in ('neutralizar','bloquear','destruir','recuperar','confirmar') else 'quantitativo' if op.get('action') in ('degradar','restaurar') else op.get('action')
            key=(op.get('element_id'),op.get('action') if category=='estado' else category)
            if key in seen and category!='quantitativo': fail('Há alterações repetidas do mesmo tipo para uma feição.')
            seen.add(key)
            body={**effect,'effects':[op],'employed':[]}
            valid=self.validate_event(db,body,working)['effects'][0]
            working[op['element_id']].update(valid['result']);checked.append(valid)
        employed=self.validate_event(db,{**effect,'effects':[ops[0]],'employed':effect.get('employed',[])},states)['employed'] if ops else []
        if not isinstance(effect.get('employed',[]),list) or len(effect.get('employed',[]))>200: fail('Meios empregados inválidos.')
        if not ops and effect.get('employed'):
            for mean in effect['employed']:
                if not isinstance(mean,dict): fail('Meio empregado inválido.')
                item=working.get(mean.get('element_id'))
                if not item or mean.get('expected_revision')!=item['revision'] or (has_condition(item,'neutralizado') or has_condition(item,'destruido')): fail('Meio empregado indisponível ou desatualizado.',409)
            employed=effect['employed']
        normalized=[]
        for index,item in enumerate(additions):
            try:item=normalize_calunga(item)
            except ValueError as exc:fail(str(exc))
            if not isinstance(item,dict) or item.get('kind') not in ('point','line','area','arrow','layer'): fail('Tipo de adição inválido.')
            if not isinstance(item.get('name'),str) or not item['name'].strip() or len(item['name'])>120: fail('Informe o nome da adição.')
            if item.get('source') not in ('azul','vermelho','direx'): fail('Escolha a fonte da adição.')
            points=item.get('coordinates',[])
            if not isinstance(points,list) or len(points)>2000: fail('Geometria de adição inválida.')
            points=[coordinates(point) for point in points]
            minimum={'point':1,'line':2,'area':3,'arrow':2,'layer':0}[item['kind']]
            if len(points)<minimum or (item['kind']=='point' and len(points)!=1) or (minimum>1 and len({tuple(p) for p in points})<minimum): fail('Conclua o desenho da adição com posições distintas.')
            try:validate_cartographic_geometry(item)
            except ValueError as exc:fail(str(exc))
            style=item.get('style',{})
            if not isinstance(style,dict): fail('Estilo inválido.')
            for color in ('color','fill'):
                if color in style and not re.fullmatch(r'#[0-9a-fA-F]{6}',str(style[color])): fail('Cor inválida.')
            for field,low,high in (('width',1,30),('fillOpacity',0,1)):
                if field in style and (type(style[field]) not in (int,float) or not math.isfinite(style[field]) or not low<=style[field]<=high): fail('Espessura ou transparência inválida.')
            for field in ('nature','echelon','designation','subordination','force','affiliation','layer','command_layer_id','command_layer_name'):
                if field in item and (not isinstance(item[field],str) or len(item[field])>120): fail('Campo da calunga inválido.')
            if item.get('visual'): coordinates(item['visual'])
            normalized.append({**item,'coordinates':points,'id':hashlib.sha256((effect['id']+'/'+str(index)).encode()).hexdigest()[:32]})
        return {**effect,'operations':checked,'additions':normalized,'employed':employed}

    def effect_update(self,user,identity,body):
        with self.transaction() as db:
            row=db.execute('SELECT body FROM effect_records WHERE id=?',(identity,)).fetchone()
            if not row: fail('Efeito não encontrado.',404)
            effect=json.loads(row[0]);actor=self.actor(db,user)
            if effect.get('confrontation_id'): fail('Revise este registro pela aba Confronto.',409)
            if effect.get('proposal'):
                self.proposal_authorize(actor,effect,editing=True)
            else:
                actor=self.effect_permission(db,user,effect,True)
                if effect.get('proposal_id'): fail('Os blocos do partido só podem ser aceitos ou rejeitados integralmente.',403)
            if (not effect.get('proposal') and actor['function'] not in ('adjunto','chefe_celula')) or effect['status'] not in ('rascunho','devolvido'): fail('Somente a célula pode editar um rascunho ou efeito devolvido.',403)
            self.check_effect_editor(db,effect,actor,body)
            if body.get('expected_revision')!=effect['revision']: fail('Outra pessoa salvou alterações neste efeito. Suas mudanças não foram salvas; consulte a versão salva antes de continuar.',409)
            previous=deepcopy(effect)
            for key in ('name','trigger','event_gdh','effective_from','description','public_description','operations','additions','employed','categories','recipients'):
                if key in body: effect[key]=body[key]
            for key in ('operations','additions','employed'):
                if not isinstance(effect.get(key),list) or len(effect[key])>200 or any(not isinstance(x,dict) for x in effect[key]): fail('Lista de alterações inválida.')
            for operation in effect['operations']+effect['employed']:
                if not isinstance(operation.get('element_id'),str): fail('Identificador de feição inválido.')
            for operation in effect['operations']:
                if operation.get('action')=='mover': coordinates(operation.get('destination'))
            for index,addition in enumerate(effect['additions']):
                try:addition=normalize_calunga(addition)
                except ValueError as exc:fail(str(exc))
                effect['additions'][index]=addition
                if addition.get('kind') not in ('point','line','area','arrow','layer') or addition.get('source') not in ('azul','vermelho','direx'): fail('Adição inválida.')
                if not isinstance(addition.get('coordinates'),list) or len(addition['coordinates'])>2000: fail('Geometria inválida.')
                for point in addition['coordinates']: coordinates(point)
                try:validate_cartographic_geometry(addition)
                except ValueError as exc:fail(str(exc))
                if addition.get('visual'): coordinates(addition['visual'])
            if not isinstance(effect.get('categories'),list) or any(x not in ('addition','movement','damage','condition','command') for x in effect['categories']): fail('Seleção de ferramentas inválida.')
            for key,limit in (('description',2000),('public_description',1000)):
                if not isinstance(effect.get(key),str) or len(effect[key])>limit: fail('Descrição inválida.')
            if not isinstance(effect['name'],str) or len(effect['name'])>120: fail('Nome inválido.')
            if len(encode(effect))>240000: fail('Efeito muito grande.')
            if effect.get('proposal'): self.proposal_guard_content(db,effect)
            effect.update(revision=effect['revision']+1,approvals=[],updated_at=clock(),updated_by=actor)
            self.save_effect(db,actor,effect,'editar_efeito',previous=previous)
            return self.effect_result(db,effect,actor)

    def effect_apply(self,db,effect,actor,states=None,checked=None):
        states=self.current_elements(db) if states is None else states;checked=self.effect_validate(db,effect,states) if checked is None else checked;changed={}
        for op in checked['operations']:
            state=states[op['element_id']];state.update(op['result']);changed[state['id']]=state
        for state in changed.values():
            state['direx_changed']=True;state.setdefault('public_history',[]).extend(clock()[:16].replace('T',' ')+'Z - '+{'mover':'Movimentado','degradar':'Degradado','restaurar':'Recuperacao quantitativa','neutralizar':'Ntz','bloquear':'Blq','destruir':'Destr','recuperar':'Rcp','confirmar':'Cfm'}.get(op['action'],op['action'])+((' '+str(op['amount'])+' p.p.') if 'amount' in op else '') for op in checked['operations'] if op['element_id']==state['id']);state['revision']+=1;db.execute('UPDATE elements SET body=? WHERE id=?',(encode(state),state['id']))
        for item in checked['additions']:
            if item['kind']=='layer': continue
            points=item['coordinates'];anchor=points[0] if item['kind']=='point' else [(min(p[0] for p in points)+max(p[0] for p in points))/2,(min(p[1] for p in points)+max(p[1] for p in points))/2]
            state={'id':item['id'],'source':item['source'],'name':item['name'],'path':'Efeitos DIREx / '+effect['trigger_name']+' / '+effect['name'],'kind':'line' if item['kind']=='arrow' else item['kind'],
                   'geometry':[points,*item.get('holes',[])],'anchor':anchor,'revision':0,'damage':0,'condition':'operacional','addition':item,'effect_id':effect['id'],'direx_changed':True,'public_history':[clock()[:16].replace('T',' ')+'Z - Adicionado pela DIREx']}
            if state['id'] in states: fail('Identificador de adição já aplicado.',409)
            if item.get('confirmed') is True: state.update(confirmed=True,conditions=['confirmado'],condition='confirmado')
            states[state['id']]=state;db.execute('INSERT INTO elements VALUES(?,?)',(state['id'],encode(state)))
        effect.update(operations=checked['operations'],additions=checked['additions'],status='efetivado',effective_at=clock(),effective_by=actor)
        self.save_effect(db,actor,effect,'efetivar_efeito')
        self._after_effect(db,states)

    def effect_decide(self,user,identity,body):
        with self.transaction() as db:
            row=db.execute('SELECT body FROM effect_records WHERE id=?',(identity,)).fetchone()
            if not row: fail('Efeito não encontrado.',404)
            effect=json.loads(row[0]);actor=self.actor(db,user)
            if effect['status'] in ('rascunho','devolvido') and body.get('action') in ('enviar','cancelar'):
                self.check_effect_editor(db,effect,actor,body)
            if effect.get('confrontation_id'): fail('Decida sobre este registro pela aba Confronto.',409)
            if body.get('action')=='cancelar' and effect.get('author',{}).get('login')==actor['login'] and party_of(actor)==party_of(effect['author']):
                if body.get('expected_revision')!=effect['revision']: fail('O efeito mudou. Atualize antes de cancelar.',409)
                if effect['status'] in ('efetivado','agendado','anulado','revertido') or effect.get('effective_at'): fail('Um efeito aplicado ou agendado precisa de decisão da direção; cancelar a lista não anula o mapa.',409)
                children=[json.loads(r[0]) for r in db.execute('SELECT body FROM effect_records') if json.loads(r[0]).get('proposal_id')==effect['id']]
                if any(c.get('effective_at') or c['status']=='agendado' for c in children): fail('A proposta já possui alterações aplicadas ou agendadas.',409)
                for child in children:
                    child.update(status='negado',archived=True,revision=child['revision']+1,decision_reason='Proposta cancelada pelo autor.')
                    self.save_effect(db,actor,child,'cancelar_derivado_por_autor')
                effect.update(status='negado',archived=True,terminal=True,revision=effect['revision']+1,decision_reason='Cancelado pelo autor.')
                self.save_effect(db,actor,effect,'cancelar_efeito_autor')
                return self.effect_result(db,effect,actor)
            if effect.get('proposal'): return self.proposal_decide(db,actor,effect,body)
            if effect.get('proposal_id') and body.get('action') in ('devolver','cancelar'): fail('Blocos do partido são aceitos ou negados, sem devolução para edição.',403)
            if body.get('action') not in ('efetivar_admin','anular_admin') or not self.divine_authorized(actor):
                actor=self.effect_permission(db,user,effect,True)
            if body.get('expected_revision')!=effect['revision']: fail('O efeito mudou. Atualize antes de decidir.',409)
            action=body.get('action');reason=body.get('reason','')
            if not isinstance(reason,str) or len(reason)>2000: fail('Fundamento inválido.')
            if action=='cancelar':
                if effect['status'] not in ('negado','rascunho','devolvido') or actor['function'] not in ('adjunto','chefe_celula') or actor['cell']!=effect['cell']: fail('Só a própria célula pode cancelar rascunhos, devolvidos ou negados.',403)
                effect['archived']=True
            elif action=='efetivar_admin':
                if not self.divine_authorized(actor):
                    fail('Mão Divina reservada ao administrador, majcarneiro e tcmatozo autorizados.',403)
                if not self.closed_in(db) or effect['status'] not in ('rascunho','devolvido','em_aprovacao','agendado','conflito','negado'):
                    fail('A situação deve estar fechada e o efeito não pode estar efetivado ou anulado.',409)
                effect['divine_previous_schedule']=effect.get('effective_from')
                effect['effective_from']=None
                states=self.current_elements(db);effect=self.effect_validate(db,effect,states)
                reason=reason.strip() or 'Mão Divina - Efeito Imediato.'
                effect.setdefault('approvals',[]).append({'actor':actor,'at':clock(),'implicit':False,'admin_override':True})
                effect.update(approved_at=clock(),approved_by=actor,admin_override=True,admin_reason=reason)
                self.effect_apply(db,effect,actor,states,effect)
            elif action=='anular_admin':
                if not self.divine_authorized(actor):fail('Mão Divina não autorizada para este perfil.',403)
                from effect_annul import annul
                reason=reason.strip() or 'Mão Divina - Anular Efeito.'
                annul(self,db,effect,actor,reason)
            elif action=='enviar':
                if actor['function'] not in ('adjunto','chefe_celula') or effect['status'] not in ('rascunho','devolvido'): fail('A célula envia os próprios rascunhos.',403)
                if not self.closed_in(db): fail('O fechamento manual dos KMZ é necessário para enviar efeitos oficiais.',409)
                effect=self.effect_validate(db,effect);effect.update(status='em_aprovacao',submitted_at=clock(),submitted_by=actor,approvals=[])
                if actor['function']=='chefe_celula': effect['approvals']=[{'actor':actor,'at':clock(),'implicit':True}]
            else:
                if effect['status'] not in ('em_aprovacao','agendado','conflito'): fail('O efeito não está em decisão.',409)
                chief=actor['function']=='chefe_celula' and actor['cell']==effect['cell'];final=actor['function'] in ('sch_direx','ch_direx')
                if not (chief or final): fail('A decisão pertence à chefia da célula ou à direção.',403)
                if action in ('negar','devolver'):
                    if len(effect['approvals'])>=2 and not final: fail('Após a revisão, a decisão pertence à direção.',403)
                    effect.update(status='negado' if action=='negar' else 'devolvido',approvals=[],decision_reason=reason,decided_by=actor)
                elif action=='aprovar':
                    if effect['status']!='em_aprovacao': fail('Efeito já aprovado; devolva para revisar um agendamento ou conflito.',409)
                    if any(a['actor']['login']==actor['login'] for a in effect['approvals']): fail('Cada pessoa concede somente uma aprovação.',403)
                    if not effect['approvals']:
                        if not chief and actor['function']!='sch_direx': fail('Sem chefia da célula, a primeira aprovação cabe ao SCh DIREx.',403)
                    elif not final: fail('A palavra final pertence ao Ch ou SCh DIREx.',403)
                    states=self.current_elements(db);effect=self.effect_validate(db,effect,states)
                    if len(effect['approvals'])==1:
                        effect['conflict_ack']=[]
                    effect['approvals'].append({'actor':actor,'at':clock(),'implicit':False})
                    if len(effect['approvals'])==2:
                        effect.update(approved_at=clock(),approved_by=actor)
                        if effect.get('effective_from') and datetime.fromisoformat(effect['effective_from'])>datetime.now(timezone.utc): effect['status']='agendado'
                        else: self.effect_apply(db,effect,actor,states,effect)
                else: fail('Decisão desconhecida.')
            effect['revision']+=1;self.save_effect(db,actor,effect,action+'_efeito',reason=reason)
            return self.effect_result(db,effect,actor)

    def effects_due(self,at=None):
        from situation import SituationError
        at=at or datetime.now(timezone.utc)
        with self.transaction(write=False) as db:
            if not self.closed_in(db):return
            if not any(datetime.fromisoformat(row[0])<=at for row in db.execute("SELECT json_extract(body,'$.effective_from') FROM effect_records WHERE status='agendado'")):return
        with self.transaction() as db:
            if not self.closed_in(db):return
            for row in db.execute("SELECT body FROM effect_records WHERE status='agendado'").fetchall():
                effect=json.loads(row[0])
                if effect['status']!='agendado' or datetime.fromisoformat(effect['effective_from'])>at: continue
                actor=effect['approved_by'];db.execute('SAVEPOINT due_effect')
                try:
                    self.effect_apply(db,effect,actor);effect['revision']+=1;self.save_effect(db,actor,effect,'executar_agendamento');db.execute('RELEASE due_effect')
                except (SituationError,ValueError,OSError) as error:
                    db.execute('ROLLBACK TO due_effect');db.execute('RELEASE due_effect');effect.update(status='conflito',conflict_reason=str(error),revision=effect['revision']+1)
                    self.save_effect(db,actor,effect,'bloquear_agendamento',reason=str(error))
