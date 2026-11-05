"""Indexed record paging. JSON remains authoritative; generated columns stay in sync."""
import json
from profiles import party_of


def init_record_indexes(db):
    db.execute('CREATE INDEX IF NOT EXISTS audit_event_seq ON audit(event_id,seq)')
    fields={
        'status':"coalesce(json_extract(body,'$.status'),'')",
        'cell':"coalesce(json_extract(body,'$.cell'),'')",
        'created_at':"coalesce(json_extract(body,'$.created_at'),'')",
        'archived':"coalesce(json_extract(body,'$.archived'),0)",
        'proposal':"coalesce(json_extract(body,'$.proposal'),0)",
        'origin_party':"coalesce(json_extract(body,'$.origin_party'),'')",
        'confrontation_id':"coalesce(json_extract(body,'$.confrontation_id'),'')",
    }
    for table in ('effect_records','confrontations'):
        columns={row[1] for row in db.execute('PRAGMA table_xinfo('+table+')')}
        for name,expression in fields.items():
            if name not in columns:
                db.execute(f'ALTER TABLE {table} ADD COLUMN {name} GENERATED ALWAYS AS ({expression}) VIRTUAL')
        for name,keys in (
            ('order','created_at DESC,id DESC'),
            ('archive_order','archived,created_at DESC,id DESC'),
            ('status_order','status,archived,created_at DESC,id DESC'),
            ('cell_order','cell,archived,created_at DESC,id DESC'),
        ):
            db.execute(f'CREATE INDEX IF NOT EXISTS {table}_{name} ON {table}({keys})')
    db.execute('CREATE INDEX IF NOT EXISTS effect_proposal_party ON effect_records(proposal,origin_party)')


EFFECT_FIELDS=('id','name','status','revision','created_at','updated_at','cell','author','approvals',
               'proposal','proposal_id','origin_party','origin_command','terminal','archived',
               'trigger','trigger_name','event_gdh','effective_at','effective_from','public_description',
               'operations','additions','recipients','resolved_blocks','categories')
CONFRONTATION_FIELDS=('id','name','status','revision','created_at','updated_at','archived','author',
                      'approvals','reviewed','game_day','number')


def effect_summary(effect,actor):
    if not effect.get('proposal') and party_of(actor) in ('azul','vermelho'):
        party=party_of(actor)
        return {key:effect.get(key) for key in ('id','name','trigger_name','event_gdh','effective_at','status')} | {
            'description':effect.get('public_description') or '',
            'operations':[op for op in effect.get('operations') or [] if op.get('source')==party],
            'additions':[item for item in effect.get('additions') or [] if item['source']==party]}
    # Keep preview geometry; histories, employed means, notes and forms are detail-only.
    return {key:value for key,value in effect.items() if value is not None}


def list_records(db,table,actor,situation,archived,limit,offset,status,cell):
    from situation import SituationError
    if type(limit) is not int or not 1<=limit<=201 or type(offset) is not int or offset<0:
        raise SituationError('Paginação inválida.')
    clauses=[];params=[]
    if not archived:clauses.append('archived=0')
    for column,value in (('status',status),('cell',cell)):
        if value is not None:
            clauses.append(column+'=?');params.append(value)
    if table=='effect_records':
        clauses.append("confrontation_id=''")
        party=party_of(actor)
        # Only proposal candidates need the category/recipient rules. Ordinary
        # effects are filtered by indexed columns before projecting their JSON.
        db.create_function('proposal_visible',1,lambda raw:int(situation.proposal_visible(actor,json.loads(raw))))
        if party in ('azul','vermelho'):
            ordinary="status='efetivado' AND json_extract(body,'$.proposal_id') IS NULL AND (EXISTS(SELECT 1 FROM json_each(body,'$.operations') WHERE json_extract(value,'$.source')=?) OR EXISTS(SELECT 1 FROM json_each(body,'$.additions') WHERE json_extract(value,'$.source')=?))"
            params.extend((party,party))
            proposal='origin_party=? AND proposal_visible(body)';params.append(party)
        elif situation.divine_authorized(actor) or actor['function'] in ('sch_direx','ch_direx'):
            ordinary='1';proposal='proposal_visible(body)'
        else:
            ordinary="(status='efetivado' OR (cell=? AND cell!=''))";params.append(actor.get('cell') or '')
            proposal='proposal_visible(body)'
        clauses.append(f'((proposal=0 AND ({ordinary})) OR (proposal=1 AND ({proposal})))')
    fields=EFFECT_FIELDS if table=='effect_records' else CONFRONTATION_FIELDS
    projection='json_object('+','.join("'"+key+"',json_extract(body,'$."+key+"')" for key in fields)+')'
    query=f'SELECT {projection} FROM {table}'+(' WHERE '+' AND '.join(clauses) if clauses else '')+' ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?'
    rows=[json.loads(row[0]) for row in db.execute(query,(*params,limit,offset))]
    if table=='effect_records':return [effect_summary(row,actor) for row in rows]
    return [{key:value for key,value in row.items() if value is not None} | {'permissions':situation.confrontation_rights(actor)} for row in rows]
