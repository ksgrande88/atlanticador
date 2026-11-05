"""Shared manual arbitration records. No simulation or automatic tactical advice."""
from copy import deepcopy
from datetime import datetime, timezone, timedelta
import json
import math
import uuid

from profiles import normalized, party_of
from effect_workflow import clock, encode, fail, coordinates
from unit_conditions import conditions_of

MOVMAN = 'movimento e manobra'
CELLS = {
    'movman': ('Movimento e Manobra', ('movimento e manobra',)),
    'fogos': ('Fogos', ('fogos',)),
    'logistica': ('Logística', ('logística / CLTO',)),
    'c2ge': ('C2/GE/Ciber', ('C2 e GE', 'ciber')),
    'protecao': ('Proteção', ('proteção',)),
    'moral': ('Operações Psicológicas', ('operações psicológicas', 'op psico')),
}
EDITABLE = ('rascunho', 'devolvido')
TERMINAL = ('efetivado', 'anulado', 'cancelado', 'negado')


def game_day(at=None):
    date = (at or datetime.now(timezone(timedelta(hours=-3)))).date().isoformat()
    return {'2026-10-29': 'X−2', '2026-10-30': 'X−1', '2026-11-03': 'X+1',
            '2026-11-04': 'X+2', '2026-11-05': 'X+3'}.get(date,
                'Pré-jogo' if date < '2026-10-29' else 'Encerrado' if date > '2026-11-05' else 'Pausa')


def text(value, limit, label):
    if not isinstance(value, str) or len(value) > limit:
        fail(label + ' inválido.')
    return value.strip()


class Confrontations:
    def init_confrontations(self, db):
        db.execute('CREATE TABLE IF NOT EXISTS confrontations(id TEXT PRIMARY KEY, body TEXT NOT NULL)')

    def confrontation_rights(self, actor):
        allowed = party_of(actor) == 'direx' and (actor['function'] != 'leitor' or self.divine_authorized(actor))
        divine = allowed and self.divine_authorized(actor)
        final = allowed and actor['function'] in ('sch_direx', 'ch_direx')
        own = allowed and normalized(actor.get('cell', '')) == normalized(MOVMAN)
        # The existing administrator keeps their cell and receives Mov Man access here.
        manage = own or divine
        return {'view': allowed and (manage or final or normalized(actor.get('cell', '')) == normalized('carta situação') or any(normalized(actor.get('cell', '')) in
                    {normalized(c) for c in members} for _, members in CELLS.values())),
                'manage': manage, 'chief': own and actor['function'] == 'chefe_celula',
                'cancel': divine or final or own and actor['function'] in ('adjunto', 'chefe_celula'),
                'final': final, 'divine': divine,
                'respond': [key for key, (_, members) in CELLS.items()
                            if allowed and normalized(actor.get('cell', '')) in {normalized(c) for c in members}]}

    def confrontation_actor(self, db, user):
        actor = self.actor(db, user)
        if not self.confrontation_rights(actor)['view']:
            fail('Confrontos reservados às células participantes e à direção.', 403)
        return actor

    def confrontation_result(self, db, record, actor, states=None):
        result = deepcopy(record)
        degraded = {op['element_id'] for op in record['operations'] if op['action'] == 'degradar'}
        for op in result['operations']:
            if op['action'] == 'confirmar' and op['element_id'] in degraded:
                op.setdefault('automatic', True)
        result['permissions'] = self.confrontation_rights(actor)
        result['history'] = [json.loads(r[0]) for r in db.execute(
            'SELECT body FROM audit WHERE event_id=? ORDER BY seq', (record['id'],))]
        result['pending'] = []  # Confrontos do not participate in the independent effects queue.
        states = self.current_elements(db,(u['element_id'] for u in record['units'])) if states is None else states
        result['stale_units'] = [u['name'] for u in record['units']
                                if not states.get(u['element_id']) or states[u['element_id']]['revision'] != u['expected_revision']]
        if record.get('effect_id'):
            effect = db.execute('SELECT body FROM effect_records WHERE id=?', (record['effect_id'],)).fetchone()
            if effect:
                result['effect_status'] = json.loads(effect[0])['status']
        return result

    def confrontation_list(self, user, archived=False, *, limit=100, offset=0, status=None, cell=None):
        from record_queries import list_records
        with self.transaction(write=False) as db:
            actor=self.confrontation_actor(db,user)
            return list_records(db,'confrontations',actor,self,archived,limit,offset,status,cell)

    def confrontation_detail(self, user, identity):
        with self.transaction(write=False) as db:
            actor=self.confrontation_actor(db,user)
            row=db.execute('SELECT body FROM confrontations WHERE id=?',(identity,)).fetchone()
            if not row:fail('Confronto não encontrado.',404)
            return self.confrontation_result(db,json.loads(row[0]),actor)

    def save_confrontation(self, db, record, actor, action, **details):
        record['updated_at'] = clock()
        db.execute('INSERT OR REPLACE INTO confrontations VALUES(?,?)', (record['id'], encode(record)))
        self.log(db, actor, action, record['id'], **details)

    def confrontation_create(self, user):
        with self.transaction() as db:
            actor = self.confrontation_actor(db, user)
            if not self.confrontation_rights(actor)['manage']:
                fail('Somente Movimento e Manobra cria confrontos.', 403)
            if not self.closed_in(db):
                fail('Estabeleça a situação oficial antes de selecionar tropas para confronto.', 409)
            day = game_day()
            number = 1 + db.execute("SELECT count(*) FROM confrontations WHERE json_extract(body,'$.game_day')=?",(day,)).fetchone()[0]
            trigger = db.execute("SELECT id,name FROM triggers WHERE name='Confronto do dia X'").fetchone()
            if not trigger:
                trigger = db.execute('SELECT id,name FROM triggers ORDER BY name LIMIT 1').fetchone()
            record = {'id': uuid.uuid4().hex, 'name': f'Confronto {number} - dia {day}',
                      'game_day': day, 'number': number, 'created_at': clock(), 'author': actor,
                      'revision': 0, 'status': 'rascunho', 'initiative': '', 'description': '',
                      'trigger': trigger['id'], 'units': [], 'responses': {}, 'operations': [],
                      'approvals': [], 'reviewed': False, 'event_gdh': datetime.now(timezone(timedelta(hours=-3))).isoformat()}
            self.save_confrontation(db, record, actor, 'criar_confronto')
            return self.confrontation_result(db, record, actor)

    def load_confrontation(self, db, user, identity, body):
        actor = self.confrontation_actor(db, user)
        row = db.execute('SELECT body FROM confrontations WHERE id=?', (identity,)).fetchone()
        if not row:
            fail('Confronto não encontrado.', 404)
        record = json.loads(row[0])
        if type(body.get('expected_revision')) is not int or body['expected_revision'] != record['revision']:
            fail('Outra pessoa alterou o confronto. Recarregue antes de continuar.', 409)
        return actor, record

    def check_units(self, db, units, allow_changed=False):
        if not isinstance(units, list) or len(units) > 100:
            fail('Selecione até 100 tropas.')
        states = self.current_elements(db,(u['element_id'] for u in units if isinstance(u,dict) and isinstance(u.get('element_id'),str)))
        checked, ids = [], set()
        for unit in units:
            if not isinstance(unit, dict) or not isinstance(unit.get('element_id'), str):
                fail('Tropa inválida.')
            identity = unit['element_id']
            state = states.get(identity)
            if not state or state['source'] not in ('azul', 'vermelho') or state['kind'] != 'point' or identity in ids:
                fail('Selecione tropas distintas dos partidos na situação oficial.')
            ids.add(identity)
            if type(unit.get('expected_revision')) is not int or unit['expected_revision']<0:
                fail('Revisão da tropa inválida.')
            if not allow_changed and unit['expected_revision'] != state['revision']:
                fail(f"A situação de uma tropa mudou. Atualize as tropas do confronto. Tropa: {state['name']}.", 409, element=identity, recovery='refresh_units')
            checked.append({'element_id': identity, 'source': state['source'], 'name': state['name'],
                            'expected_revision': state['revision'], 'initial_damage': state['damage'],
                            'anchor': state['anchor'], 'conditions': conditions_of(state),
                            **{k: text(unit.get(k, ''), 120, k) for k in ('echelon', 'nature', 'type')},
                            'identity_confirmed': unit.get('identity_confirmed') is True,
                            'position_confirmed': unit.get('position_confirmed') is True})
        return checked

    def check_operations(self, operations, units):
        if not isinstance(operations, list) or len(operations) > 200:
            fail('Lista de alterações inválida.')
        selected = {u['element_id']: u for u in units}
        checked, seen = [], set()
        for operation in operations:
            if not isinstance(operation, dict) or not isinstance(operation.get('element_id'), str):
                fail('Alteração inválida.')
            unit = selected.get(operation['element_id'])
            if not unit or operation.get('expected_revision') != unit['expected_revision']:
                fail('Alteração fora da seleção ou com revisão diferente.', 409)
            action = operation.get('action')
            if action not in ('mover', 'degradar', 'restaurar', 'neutralizar', 'bloquear', 'recuperar', 'confirmar', 'destruir'):
                fail('Tipo de alteração inválido.')
            key = (unit['element_id'], action)
            if key in seen:
                fail('Há alterações repetidas para a mesma tropa.')
            seen.add(key)
            op = {'element_id': unit['element_id'], 'expected_revision': unit['expected_revision'], 'action': action}
            if action == 'confirmar' and operation.get('automatic') is True:
                op['automatic'] = True
            if action == 'mover':
                op['destination'] = coordinates(operation.get('destination'))
                if operation.get('visual') is not None:
                    op['visual'] = coordinates(operation['visual'])
            if action in ('degradar', 'restaurar'):
                amount = operation.get('amount')
                if type(amount) not in (int, float) or not math.isfinite(amount) or not .1 <= amount <= 100 or round(amount, 1) != amount:
                    fail('Informe uma alteração de 0,1 a 100,0 p.p., com uma casa decimal.')
                op['amount'] = amount
            checked.append(op)
        degraded = {op['element_id'] for op in checked if op['action'] == 'degradar' and op['amount'] > 0}
        checked = [op for op in checked if not (op.get('automatic') and op['element_id'] not in degraded)]
        confirmed = {op['element_id'] for op in checked if op['action'] == 'confirmar'}
        checked += [{'element_id': identity, 'expected_revision': selected[identity]['expected_revision'],
                     'action': 'confirmar', 'automatic': True} for identity in selected if identity in degraded - confirmed]
        if len(checked) > 200:
            fail('O resultado ultrapassa 200 alterações, incluindo Cfm automático.')
        order = {'mover': 0, 'degradar': 1, 'restaurar': 2, 'recuperar': 3,
                 'neutralizar': 4, 'bloquear': 4, 'confirmar': 5, 'destruir': 6}
        return sorted(checked, key=lambda op: order[op['action']])

    def confrontation_update(self, user, identity, body):
        with self.transaction() as db:
            actor, record = self.load_confrontation(db, user, identity, body)
            if not self.confrontation_rights(actor)['manage'] or record['status'] not in EDITABLE or record.get('archived'):
                fail('Somente Movimento e Manobra edita um rascunho ou devolvido.', 403)
            previous = deepcopy(record)
            if 'observations' in body:
                record['observations'] = text(body['observations'], 2000, 'Observações')
            if 'simulation' in body:
                value = body['simulation']
                try:
                    if value is not None and (not isinstance(value, dict) or len(json.dumps(value, allow_nan=False)) > 256000):
                        raise ValueError()
                except (ValueError, TypeError, OverflowError, RecursionError):
                    fail('Simulação salva inválida.')
                record['simulation'] = deepcopy(value)
            for key, limit in (('name', 120), ('description', 2000)):
                if key in body:
                    record[key] = text(body[key], limit, key)
            if not record['name']:
                fail('Informe o nome do confronto.')
            if 'initiative' in body:
                if body['initiative'] not in ('', 'azul', 'vermelho'):
                    fail('Iniciativa inválida.')
                record['initiative'] = body['initiative']
            if 'trigger' in body:
                if not db.execute('SELECT 1 FROM triggers WHERE id=?', (body['trigger'],)).fetchone():
                    fail('Evento deflagrador inválido.')
                record['trigger'] = body['trigger']
            if 'units' in body:
                record['units'] = self.check_units(db, body['units'])
            record['operations'] = self.check_operations(body.get('operations', record['operations']), record['units'])
            # Context edits invalidate all auxiliary acknowledgements. Result/position edits
            # invalidate final review, but do not erase independent cell observations.
            context = lambda r: (r['initiative'], r['description'], r['trigger'],
                [{k: v for k, v in u.items() if k != 'position_confirmed'} for u in r['units']])
            if context(record) != context(previous):
                record['responses'] = {}
                record['simulation'] = None
            result_ops = lambda r: [{k: v for k, v in op.items() if k != 'automatic'}
                                    for op in self.check_operations(r['operations'], r['units']) if op['action'] != 'mover']
            result_changed = (context(record) != context(previous) or result_ops(record) != result_ops(previous)
                              or record.get('simulation') != previous.get('simulation'))
            record.update(reviewed=False if result_changed else record['reviewed'], approvals=[], revision=record['revision'] + 1)
            self.save_confrontation(db, record, actor, 'editar_confronto', previous=previous)
            return self.confrontation_result(db, record, actor)

    def confrontation_clone(self, user, identity, body):
        with self.transaction() as db:
            actor, original = self.load_confrontation(db, user, identity, body)
            if not self.confrontation_rights(actor)['manage']:
                fail('Somente Movimento e Manobra clona confrontos.', 403)
            states = self.current_elements(db)
            units = []
            for unit in original['units']:
                state = states.get(unit['element_id'])
                if not state:
                    fail(f"Tropa não está mais disponível: {unit['name']}.", 409)
                units.append({**unit, 'expected_revision': state['revision'], 'position_confirmed': False})
            units = self.check_units(db, units)
            changed = [u['name'] for u, old in zip(units, original['units'])
                       if any(u.get(k) != old.get(k) for k in ('expected_revision', 'initial_damage', 'anchor', 'conditions'))]
            record = deepcopy(original)
            for key in ('effect_id', 'effective_at', 'effective_by', 'effect_status', 'archived', 'decision_reason',
                        'approved_at', 'approved_by', 'reviewed_by', 'history', 'permissions', 'pending', 'stale_units'):
                record.pop(key, None)
            day = game_day()
            number = 1 + db.execute("SELECT count(*) FROM confrontations WHERE json_extract(body,'$.game_day')=?",(day,)).fetchone()[0]
            record.update(id=uuid.uuid4().hex, name=(original['name'][:110] + ' · cópia'), game_day=day, number=number,
                          created_at=clock(), author=actor, revision=0, status='rascunho', units=units,
                          operations=[], approvals=[], reviewed=False, observations='', clone_of=original['id'],
                          base_changes=changed, event_gdh=datetime.now(timezone(timedelta(hours=-3))).isoformat())
            record['responses'] = {} if changed else deepcopy(original['responses'])
            record['copied_responses'] = deepcopy(original['responses'])
            simulation = deepcopy(original.get('simulation'))
            if simulation:
                simulation.pop('run', None)
                simulation['selected'] = None
            record['simulation'] = simulation if not changed else None
            self.save_confrontation(db, record, actor, 'clonar_confronto', original=original['id'], changed=changed)
            return self.confrontation_result(db, record, actor)

    def confrontation_refresh(self, user, identity, body):
        with self.transaction() as db:
            actor, record = self.load_confrontation(db, user, identity, body)
            if not self.confrontation_rights(actor)['manage'] or record['status'] in TERMINAL:
                fail('Atualização reservada a Movimento e Manobra em confronto aberto.', 403)
            states = self.current_elements(db)
            units = []
            for unit in record['units']:
                state = states.get(unit['element_id'])
                if not state:
                    fail(f"Tropa não está mais disponível: {unit['name']}.", 409)
                units.append({**unit, 'expected_revision': state['revision'], 'position_confirmed': False})
            units = self.check_units(db, units)
            changed = [u['name'] for u, old in zip(units, record['units'])
                       if any(u.get(k) != old.get(k) for k in ('expected_revision', 'initial_damage', 'anchor', 'conditions'))]
            if changed:
                record['previous_responses'] = deepcopy(record['responses'])
                record.update(units=units, operations=[], simulation=None, responses={}, reviewed=False,
                              approvals=[], status='devolvido', base_changes=changed)
            record['revision'] += 1
            self.save_confrontation(db, record, actor, 'atualizar_tropas_confronto', changed=changed)
            return self.confrontation_result(db, record, actor)

    def confrontation_response(self, user, identity, body):
        with self.transaction() as db:
            actor, record = self.load_confrontation(db, user, identity, body)
            rights = self.confrontation_rights(actor)
            key = body.get('cell')
            if key not in CELLS or record['status'] not in EDITABLE or record.get('archived'):
                fail('Célula ou estado inválido para resposta.', 409)
            bypass = body.get('bypass') is True
            if not (rights['manage'] if bypass else key in rights['respond'] or key == 'movman' and rights['manage']):
                fail('Responda apenas pela sua célula ou use bypass autorizado.', 403)
            note = text(body.get('note', ''), 4000, 'Parecer')
            reason = text(body.get('reason', ''), 2000, 'Justificativa')
            form = body.get('form')
            if form is not None:
                try:
                    if not isinstance(form, dict) or len(json.dumps(form, allow_nan=False)) > 32000:
                        raise ValueError()
                except (ValueError, TypeError, OverflowError):
                    fail('Formulário de parecer inválido.')
            if form is not None:
                fields = {'movman': {'visibilidade', 'terreno', 'posicao', 'fatores'},
                          'fogos': {'fogo'}, 'logistica': {'fatores'},
                          'c2ge': {'fatores'}, 'protecao': {'fatores'}, 'moral': {'fatores'}}
                indexes = {'movman': {'1', '2', '3'}, 'logistica': {'4'},
                           'c2ge': {'5', '7'}, 'protecao': {'6', '8'}, 'moral': {'0'}}
                if set(form) != {'azul', 'vermelho'}:
                    fail('Informe os dois partidos no formulário.')
                for side in form.values():
                    if not isinstance(side, dict) or not set(side) <= fields[key]:
                        fail('Campos fora da responsabilidade da célula.')
                    for name, value in side.items():
                        if name == 'fatores':
                            if not isinstance(value, dict) or not set(value) <= indexes.get(key, set()):
                                fail('Campos fora da responsabilidade da célula.')
                            numbers = value.values()
                        elif name in ('visibilidade', 'terreno'):
                            numbers = [value]
                        elif name == 'posicao':
                            text(value, 120, 'Posição')
                            numbers = []
                        else:
                            if not isinstance(value, list) or len(value) > 100 or any(
                                    not isinstance(row, dict) or set(row) != {'meio', 'qtd'} or
                                    not isinstance(row['meio'], str) or len(row['meio']) > 120 for row in value):
                                fail('Linhas do formulário inválidas.')
                            numbers = [row['qtd'] for row in value]
                        if any(type(n) not in (int, float) or not math.isfinite(n) or n <= 0 for n in numbers):
                            fail('Valor numérico inválido no formulário.')
            values = body.get('values')
            if values is not None and (not isinstance(values, dict) or set(values) != {'azul', 'vermelho'} or any(
                    type(v) not in (int, float) or not math.isfinite(v) for v in values.values())):
                fail('Informe valores numéricos válidos para Azul e Vermelho.')
            if not record['units'] or not (note or values is not None or form is not None) or bypass and not reason:
                fail('Registre o parecer e, no bypass, sua justificativa.')
            previous = deepcopy(record['responses'].get(key))
            record['simulation'] = None
            record['responses'][key] = {'note': note, 'bypass': bypass, 'reason': reason,
                                        **({'values': values} if values is not None else {}),
                                        **({'form': form} if form is not None else {}),
                                        'actor': actor, 'at': clock(), 'confirmed': True}
            record.update(reviewed=False, approvals=[], revision=record['revision'] + 1)
            self.save_confrontation(db, record, actor, 'responder_confronto', cell=key, bypass=bypass, reason=reason, values=values, form=form, note=note, previous=previous)
            return self.confrontation_result(db, record, actor)

    def confrontation_effect(self, db, record, actor):
        operations = self.check_operations(record['operations'], record['units'])
        trigger = db.execute('SELECT name FROM triggers WHERE id=?', (record['trigger'],)).fetchone()
        return {'id': record.get('effect_id', record['id']), 'name': record['name'], 'cell': MOVMAN,
                'confrontation_id': record['id'], 'author': record['author'], 'revision': 0,
                'created_at': record['created_at'], 'status': 'em_aprovacao',
                'description': record['description'], 'public_description': '',
                'trigger': record['trigger'], 'trigger_name': trigger['name'],
                'event_gdh': record['event_gdh'], 'effective_from': None,
                'operations': operations, 'additions': [], 'employed': [],
                'categories': [], 'approvals': deepcopy(record['approvals'])}

    def confrontation_ready(self, db, record, actor, allow_empty=False):
        if not self.closed_in(db):
            fail('A situação oficial ainda não foi estabelecida.', 409)
        if not record['description'] or record['initiative'] not in ('azul', 'vermelho'):
            fail('Preencha a descrição e a iniciativa.')
        units = self.check_units(db, record['units'], allow_changed=True)
        if {u['source'] for u in units} != {'azul', 'vermelho'} or not all(
                u['identity_confirmed'] and u['echelon'] and u['nature'] for u in units):
            fail('Selecione os dois partidos e confira a identificação de todas as tropas.')
        if set(record['responses']) != set(CELLS):
            fail('Aguarde os pareceres das células ou registre os bypasses justificados.')
        effect = self.confrontation_effect(db, record, actor)
        if not effect['operations']:
            if allow_empty:
                return effect
            fail('Este confronto não altera a situação das tropas. Ajuste os resultados ou o reposicionamento para enviar.')
        try:
            checked = self.effect_validate(db, effect)
        except Exception as error:
            from situation import SituationError
            if isinstance(error, SituationError):
                name = next((u['name'] for u in units if u['element_id'] == error.details.get('element')), None)
                if name:
                    raise SituationError(f'{error} Tropa: {name}.', error.status, **error.details) from error
            raise
        if not allow_empty:
            final = {op['element_id']: op['result'] for op in checked['operations']}
            states = self.current_elements(db)
            if not any(any(final[i][k] != states[i][k] for k in ('damage', 'anchor')) or
                       set(conditions_of(final[i])) != set(conditions_of(states[i])) for i in final):
                fail('Este confronto não altera a situação das tropas. Ajuste os resultados ou o reposicionamento para enviar.')
        return checked

    def confrontation_decide(self, user, identity, body):
        with self.transaction() as db:
            actor, record = self.load_confrontation(db, user, identity, body)
            rights = self.confrontation_rights(actor)
            action = body.get('action')
            reason = text(body.get('reason', ''), 2000, 'Fundamento')
            if action == 'anular_admin':
                if not rights['divine'] or record['status'] != 'efetivado' or not reason:
                    fail('Anulação requer poder plenipotenciário, efeito aplicado e fundamento.', 403)
                from effect_annul import annul
                effect = json.loads(db.execute('SELECT body FROM effect_records WHERE id=?', (record['effect_id'],)).fetchone()[0])
                annul(self, db, effect, actor, reason)
                effect['revision'] += 1
                self.save_effect(db, actor, effect, 'anular_efeito_confronto', reason=reason)
                record['status'] = 'anulado'
            elif action == 'cancelar':
                if not rights['cancel'] or record['status'] not in (*EDITABLE, 'negado', 'em_aprovacao', 'aguardando_direx'):
                    fail('Cancelamento antes da efetivação reservado à administração, Movimento e Manobra e direção da DIREx.', 403)
                if record['status'] in ('em_aprovacao', 'aguardando_direx') and not (rights['divine'] or rights['chief'] or rights['final']):
                    fail('Durante a aprovação, somente administração, chefia de Movimento e Manobra ou direção pode cancelar.', 403)
                record.update(status='cancelado', archived=True)
            elif action in ('devolver', 'negar'):
                if not (rights['chief'] or rights['final'] or rights['divine']) or record['status'] not in ('em_aprovacao', 'aguardando_direx') or not reason:
                    fail('Decisão exige chefia competente e fundamento.', 403)
                if record['status'] == 'aguardando_direx' and not (rights['final'] or rights['divine']):
                    fail('Após a chefia, a decisão cabe à direção.', 403)
                record.update(status='devolvido' if action == 'devolver' else 'negado',
                              approvals=[], reviewed=False, decision_reason=reason)
            elif action in ('conferir', 'aceitar'):
                if not rights['manage'] or record['status'] not in EDITABLE:
                    fail('Conferência reservada a Movimento e Manobra.', 403)
                self.confrontation_ready(db, record, actor, allow_empty=action == 'aceitar')
                record['reviewed'] = True
                record['reviewed_by'] = actor
            elif action in ('enviar', 'aprovar', 'efetivar_admin'):
                admin = action == 'efetivar_admin'
                if admin:
                    if not rights['divine'] or not reason or record['status'] in TERMINAL:
                        fail('Efetivação plenipotenciária exige fundamento e confronto aberto.', 403)
                elif action == 'enviar':
                    if not rights['manage'] or record['status'] not in EDITABLE:
                        fail('Somente Movimento e Manobra encaminha o rascunho.', 403)
                elif record['status'] not in ('em_aprovacao', 'aguardando_direx'):
                    fail('Confronto fora da aprovação.', 409)
                checked = self.confrontation_ready(db, record, actor)
                # Administrative effectiveness bypasses final workflow acknowledgements.
                # Authorization, reason, revisions and data validation still apply above.
                if not admin and not record['reviewed']:
                    fail('Aceite a simulação antes de enviar para aprovação.')
                if not admin and any(a['actor']['login'] == actor['login'] for a in record['approvals']):
                    fail('Cada pessoa concede apenas uma aprovação.', 403)
                if action == 'enviar':
                    record['status'] = 'em_aprovacao'
                    if rights['chief']:
                        record['approvals'] = [{'actor': actor, 'at': clock()}]
                        record['status'] = 'aguardando_direx'
                elif not admin:
                    if not record['approvals']:
                        if not rights['chief'] and actor['function'] != 'sch_direx':
                            fail('Primeira aprovação: chefia de Movimento e Manobra ou SCh DIREx.', 403)
                    elif not rights['final']:
                        fail('Decisão final reservada ao SCh/Ch DIREx.', 403)
                    record['approvals'].append({'actor': actor, 'at': clock()})
                    record['status'] = 'aguardando_direx'
                if admin or len(record['approvals']) == 2:
                    checked.update(approvals=deepcopy(record['approvals']), approved_at=clock(), approved_by=actor)
                    if admin:
                        checked.update(admin_override=True, admin_reason=reason)
                        checked['approvals'].append({'actor': actor, 'at': clock(), 'admin_override': True})
                    self.effect_apply(db, checked, actor)
                    record.update(status='efetivado', effect_id=checked['id'], effective_at=clock(), effective_by=actor)
            else:
                fail('Decisão desconhecida.')
            record['revision'] += 1
            self.save_confrontation(db, record, actor, action + '_confronto', reason=reason)
            return self.confrontation_result(db, record, actor)
