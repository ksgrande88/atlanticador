"""Party proposals and category-level DIREx intake. No proposal mutates the map."""
from copy import deepcopy
import json
import uuid
from datetime import datetime, timezone, timedelta
from profiles import normalized, party_of

COMMANDS = ('TO', 'FTC', 'Ciber', 'Op Esp', 'CLTO')
BLOCKS = ('addition', 'movement', 'damage', 'condition')
RECIPIENT_GROUPS = {
    'Mov Man': ('movimento e manobra',),
    'Fogos': ('fogos',),
    'Intlg': ('inteligência', 'informações'),
    'Op Esp': ('operações especiais',),
    'Targeting': ('processamento de alvos',),
    'Proteção': ('proteção',),
    'C2/GE/Ciber': ('C2 e GE', 'ciber'),
    'Com Soc/Op Info/As Civ': ('comunicação social', 'manobra informacional', 'Ass Civ e DICA'),
    'Logística': ('logística / CLTO',),
}


def recipient_group(cell):
    value=normalized(cell or '')
    return next((name for name,members in RECIPIENT_GROUPS.items() if value in {normalized(x) for x in (name,*members)}),None)


def grouped_recipients(values):
    return list(dict.fromkeys(group for value in values if (group:=recipient_group(value))))


def party_assignment(account):
    structure = normalized(account.get('structure', ''))
    command = ('Ciber' if 'ciber' in structure else 'Op Esp' if 'opesp' in structure else
               'CLTO' if 'clto' in structure else 'FTC' if structure.startswith('ftc') else
               'TO' if structure.startswith(('emcj', 'to')) else None)
    role = account.get('role')
    title = normalized(account.get('title', ''))
    function = ('party_final' if role == 'comandante' or role == 'chefe' and title in ('chem', 'chefedoestadomaior') else
                'party_chief' if role == 'chefe' else 'party_adjunto' if role == 'adjunto' else 'leitor')
    if not command: function = 'leitor'
    section = normalized(account.get('section', ''))
    return {'function': function, 'cell': section, 'command': command, 'section': account.get('section', '')}


def block(operation):
    return 'movement' if operation['action'] == 'mover' else 'damage' if operation['action'] in ('degradar', 'restaurar') else 'condition'


def present_blocks(effect):
    return [key for key in BLOCKS if key in ({block(x) for x in effect['operations']} | ({'addition'} if effect['additions'] else set()))]


def recipient_cells(db):
    return list(RECIPIENT_GROUPS)


class PartyProposals:
    def proposal_visible(self, actor, effect):
        party = party_of(actor)
        if party in ('azul', 'vermelho'):
            return party == effect['origin_party'] and (actor.get('command') == 'TO' or actor.get('command') == effect['origin_command'])
        if party != 'direx': return False
        if actor['function'] in ('sch_direx', 'ch_direx') or actor.get('can_divine'): return effect['status'] not in ('rascunho', 'aprovacao_partido')
        return recipient_group(actor.get('cell')) in grouped_recipients(effect.get('recipients', [])) and bool(self.proposal_remaining(effect)) and effect['status'] not in ('rascunho', 'aprovacao_partido', 'negado')

    @staticmethod
    def proposal_remaining(effect):
        return [key for key in present_blocks(effect) if key not in effect.get('resolved_blocks', {})]

    def proposal_authorize(self, actor, effect, editing=False):
        from effect_workflow import fail
        if party_of(actor) != effect['origin_party'] or actor.get('command') != effect['origin_command'] or actor['function'] == 'leitor':
            fail('Proposta pertence a outro partido ou comando.', 403)
        if editing and (effect['status'] != 'rascunho' or actor['function'] != 'party_final' and actor['cell'] != effect['cell']):
            fail('Somente o comando de origem pode editar antes de iniciar o ciclo.', 403)

    def proposal_create(self, db, actor):
        from effect_workflow import fail, clock
        if actor['function'] not in ('party_adjunto', 'party_chief', 'party_final'): fail('Sem função para criar propostas.', 403)
        trigger = db.execute('SELECT id,name FROM triggers ORDER BY name LIMIT 1').fetchone()
        count = 1 + db.execute('SELECT count(*) FROM effect_records WHERE proposal=1 AND origin_party=?',(party_of(actor),)).fetchone()[0]
        effect = {'id': uuid.uuid4().hex, 'proposal': True, 'origin_party': party_of(actor), 'origin_command': actor['command'],
                  'name': f'Proposta {count} - {actor["command"]}', 'cell': actor['cell'], 'author': actor, 'revision': 0,
                  'created_at': clock(), 'status': 'rascunho', 'approvals': [], 'trigger': trigger['id'], 'trigger_name': trigger['name'],
                  'event_gdh': datetime.now(timezone(timedelta(hours=-3))).isoformat(),
                  'effective_from': None, 'description': '', 'public_description': '', 'operations': [], 'additions': [], 'employed': [],
                  'categories': [], 'recipients': [], 'resolved_blocks': {}, 'cell_rejections': {}}
        self.save_effect(db, actor, effect, 'criar_proposta_partido')
        return self.effect_result(db, effect, actor)

    def proposal_guard_content(self, db, effect):
        from effect_workflow import fail
        states = self.current_elements(db)
        for op in effect['operations'] + effect['employed']:
            if states.get(op.get('element_id'), {}).get('source') != effect['origin_party']:
                fail('O partido só pode modificar ou empregar suas próprias tropas.', 403)
        for item in effect['additions']:
            if item.get('source') != effect['origin_party']:
                if item.get('source') not in ('azul', 'vermelho') or item.get('kind') != 'point' or not item.get('calunga'):
                    fail('Contato inimigo deve ser uma calunga, com Cfm obrigatório.', 403)
                item.update(confirmed=True, conditions=['confirmado'])
            else:
                item.pop('confirmed', None); item.pop('conditions', None)
        recipients = effect.get('recipients', [])
        if not isinstance(recipients, list) or len(recipients) > 50 or any(not isinstance(x, str) or recipient_group(x) is None for x in recipients):
            fail('Selecione células DIREx válidas.')
        effect['recipients'] = grouped_recipients(recipients)

    def proposal_decide(self, db, actor, effect, body):
        from effect_workflow import fail, clock
        action = body.get('action'); reason = body.get('reason', '')
        if not isinstance(reason, str) or len(reason) > 2000: fail('Fundamento inválido.')
        if body.get('expected_revision') != effect['revision']: fail('A proposta mudou. Atualize antes de decidir.', 409)
        if party_of(actor) == 'direx': return self.proposal_intake(db, actor, effect, body)
        self.proposal_authorize(actor, effect)
        final = actor['function'] == 'party_final'
        chief = actor['function'] == 'party_chief' and actor['cell'] == effect['cell']
        small = effect['origin_command'] in ('Ciber', 'Op Esp', 'CLTO')
        if 'recipients' in body:
            if not final: fail('Só ChEM/Cmt revisa os destinatários durante a aprovação.', 403)
            effect['recipients'] = body['recipients']
        self.proposal_guard_content(db, effect)
        if action == 'enviar':
            self.proposal_authorize(actor, effect, editing=True)
            if not self.closed_in(db): fail('Aguarde o estabelecimento da base oficial pela DIREx.', 409)
            if not effect['recipients']: fail('Selecione ao menos uma célula DIREx.')
            effect = self.effect_validate(db, effect)
            effect.update(status='aprovacao_partido', submitted_at=clock(), approvals=[])
            if chief or small and final:
                effect['approvals'].append({'actor': actor, 'at': clock(), 'implicit': True})
            if small and final: effect.update(status='enviada_direx', sent_to_direx_at=clock())
        elif action == 'aprovar':
            if effect['status'] != 'aprovacao_partido': fail('A proposta não está em aprovação interna.', 409)
            if any(a['actor']['login'] == actor['login'] for a in effect['approvals']): fail('Cada pessoa aprova uma única vez.', 403)
            if not (final if small or effect['approvals'] else chief or final): fail('Aprovação reservada à chefia competente.', 403)
            if not effect['recipients']: fail('Selecione ao menos uma célula DIREx.')
            effect = self.effect_validate(db, effect)
            effect['approvals'].append({'actor': actor, 'at': clock(), 'implicit': False})
            if len(effect['approvals']) >= (1 if small else 2): effect.update(status='enviada_direx', sent_to_direx_at=clock())
        elif action == 'negar':
            if effect['status'] != 'aprovacao_partido' or not (chief or final): fail('Sem competência para negar esta proposta.', 403)
            effect.update(status='negado', terminal=True, decision_reason=reason, decided_by=actor)
        else: fail('Após iniciado o ciclo, só é possível aprovar ou negar a proposta.', 403)
        effect['revision'] += 1
        self.save_effect(db, actor, effect, action + '_proposta_partido', reason=reason)
        return self.effect_result(db, effect, actor)

    def proposal_intake(self, db, actor, effect, body):
        from effect_workflow import fail, clock
        if not self.proposal_visible(actor, effect) or actor['function'] not in ('adjunto', 'chefe_celula', 'sch_direx', 'ch_direx'):
            fail('Proposta não encaminhada à sua célula.', 403)
        if effect['status'] in ('rascunho', 'aprovacao_partido', 'negado') or effect.get('terminal'): fail('Proposta encerrada ou ainda não enviada.', 409)
        action = body.get('action')
        selected = body.get('blocks')
        if action not in ('acolher', 'rejeitar_blocos') or not isinstance(selected, list) or not selected or len(set(selected)) != len(selected) or any(x not in self.proposal_remaining(effect) for x in selected):
            fail('Selecione blocos ainda disponíveis. Atualize se outra célula já os atendeu.', 409)
        if not actor.get('cell'): fail('Defina a célula responsável pelo atendimento.', 403)
        if action == 'rejeitar_blocos':
            for key in selected:
                rejected = effect.setdefault('cell_rejections', {}).setdefault(key, [])
                group=recipient_group(actor['cell']) or actor['cell']
                rejected[:]=grouped_recipients(rejected)
                if group not in rejected: rejected.append(group)
                if actor['function'] in ('sch_direx', 'ch_direx') or set(grouped_recipients(effect['recipients'])).issubset(rejected): effect['resolved_blocks'][key] = {'status': 'negado'}
        else:
            child = {key: deepcopy(effect[key]) for key in ('name', 'trigger', 'trigger_name', 'event_gdh', 'effective_from', 'description', 'public_description', 'origin_party', 'origin_command')}
            child.update(id=uuid.uuid4().hex, proposal_id=effect['id'], proposal_blocks=selected, cell=actor['cell'], author=actor,
                         revision=0, created_at=clock(), status='em_aprovacao', submitted_at=clock(), submitted_by=actor,
                         operations=[deepcopy(op) for op in effect['operations'] if block(op) in selected],
                         additions=deepcopy(effect['additions']) if 'addition' in selected else [], employed=deepcopy(effect['employed']), categories=selected,
                         approvals=[{'actor': actor, 'at': clock(), 'implicit': True}] if actor['function'] == 'chefe_celula' else [])
            child['name'] = child['name'][:max(1,117-len(actor['cell']))] + ' · ' + actor['cell']
            child = self.effect_validate(db, child)
            for key in selected: effect['resolved_blocks'][key] = {'status': 'acolhido', 'effect_id': child['id']}
            self.save_effect(db, actor, child, 'acolher_blocos_partido', proposal_id=effect['id'], blocks=selected)
        effect['revision'] += 1
        self.save_effect(db, actor, effect, action + '_proposta', blocks=selected, reason=body.get('reason', ''))
        self.proposal_sync(db, effect['id'], actor)
        return self.effect_result(db, json.loads(db.execute('SELECT body FROM effect_records WHERE id=?', (effect['id'],)).fetchone()[0]), actor)

    def proposal_sync(self, db, identity, actor):
        from effect_workflow import encode
        proposal = json.loads(db.execute('SELECT body FROM effect_records WHERE id=?', (identity,)).fetchone()[0])
        total = len(present_blocks(proposal)); accepted = implemented = completed = 0
        for value in proposal.get('resolved_blocks', {}).values():
            if value.get('effect_id'):
                child = json.loads(db.execute('SELECT body FROM effect_records WHERE id=?', (value['effect_id'],)).fetchone()[0])
                effective = child['status'] == 'efetivado'
                dead = child['status'] in ('negado', 'anulado', 'revertido')
                accepted += not dead; implemented += effective; completed += effective or dead
            else: completed += 1
        proposal['terminal'] = completed == total
        proposal['status'] = ('implementada_total' if implemented == total else 'implementada_parcial' if implemented else
                              'negado' if proposal['terminal'] else 'aprovada_total' if accepted == total else 'aprovada_parcial' if accepted else 'enviada_direx')
        proposal['revision'] += 1
        db.execute('UPDATE effect_records SET body=? WHERE id=?', (encode(proposal), identity))
        self.log(db, actor, 'atualizar_andamento_proposta', identity, status=proposal['status'], terminal=proposal['terminal'])

    def proposal_rebase(self, db, effect, states=None):
        """Only sibling implementations may advance a proposal's original revisions."""
        effect = deepcopy(effect)
        parent = json.loads(db.execute('SELECT body FROM effect_records WHERE id=?', (effect['proposal_id'],)).fetchone()[0])
        siblings = [json.loads(r[0]) for r in db.execute('SELECT body FROM effect_records WHERE id<>?', (effect['id'],))]
        siblings = [s for s in siblings if s.get('proposal_id') == effect['proposal_id'] and s['status'] == 'efetivado']
        states = self.current_elements(db) if states is None else states
        for key in ('operations', 'employed'):
            for op in effect[key]:
                original = next((o for o in parent[key] if o['element_id'] == op['element_id'] and o.get('action') == op.get('action')), None)
                count = sum(any(o['element_id'] == op['element_id'] for o in s['operations']) for s in siblings)
                if original and states.get(op['element_id'], {}).get('revision') == original['expected_revision'] + count:
                    op['expected_revision'] = original['expected_revision'] + count
        return effect
