"""Durable deltas for immutable, independently materializable map revisions."""
import json
import hashlib


def encode(value):
    return json.dumps(value,ensure_ascii=False,sort_keys=True,separators=(',',':'))


def init(db):
    db.execute('CREATE TABLE IF NOT EXISTS map_export_heads(kind TEXT NOT NULL,id TEXT NOT NULL,digest TEXT NOT NULL,PRIMARY KEY(kind,id))')


def capture(db,states,effects):
    previous=db.execute("SELECT revision,json_extract(states,'$.format') AS format FROM map_exports ORDER BY revision DESC LIMIT 1").fetchone()
    base=previous['revision'] if previous and previous['format']=='delta-v1' else None
    if base is None:db.execute('DELETE FROM map_export_heads')
    result=[]
    for kind,objects in (('states',states),('effects',{item['id']:item for item in effects})):
        heads=dict(db.execute('SELECT id,digest FROM map_export_heads WHERE kind=?',(kind,)))
        changed={};removed=sorted(heads.keys()-objects.keys())
        for identity,value in objects.items():
            digest=hashlib.sha256(encode(value).encode()).hexdigest()
            if heads.get(identity)==digest:continue
            changed[identity]=value
            db.execute('INSERT OR REPLACE INTO map_export_heads VALUES(?,?,?)',(kind,identity,digest))
        db.executemany('DELETE FROM map_export_heads WHERE kind=? AND id=?',((kind,identity) for identity in removed))
        result.append(encode({'format':'delta-v1','base':base,'changed':changed,'removed':removed}))
    return result


def restore(db,job,cache=None):
    """Replay deltas, accepting legacy full snapshots; never use live map state."""
    cache={} if cache is None else cache
    revision=job['revision'];chain=[];cursor=job
    while cursor['revision'] not in cache:
        states=json.loads(cursor['states']);effects=json.loads(cursor['effects'])
        if states.get('format')!='delta-v1':
            cache[cursor['revision']]=(states,{item['id']:item for item in effects});break
        chain.append((cursor['revision'],states,effects))
        if states['base'] is None:
            cache[None]=({},{});break
        cursor=db.execute('SELECT revision,states,effects FROM map_exports WHERE revision=?',(states['base'],)).fetchone()
        if cursor is None:raise RuntimeError('Revisão base da exportação indisponível.')
    for identity,states,effects in reversed(chain):
        parent=cache[states['base']]
        values=[]
        for old,delta in zip(parent,(states,effects)):
            merged=old.copy()
            for removed in delta['removed']:merged.pop(removed,None)
            merged.update(delta['changed']);values.append(merged)
        # Bound memory to the previous and current revision during sequential export.
        cache.clear();cache[identity]=tuple(values)
    states,effects=cache[revision]
    return states,list(effects.values())
