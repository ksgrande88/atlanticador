"""Experimental official JSON state and durable per-revision KMZ materialization."""
import hashlib
import json
import threading
import export_deltas
from datetime import datetime, timezone
from profiles import allowed_sources, party_of
from map_templates import templates
from unit_conditions import conditions_of, has_condition


def encode(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'))


class StructuredMap:
    def _init_map_exports(self, db):
        self._export_lock = threading.Lock()
        export_deltas.init(db)
        db.execute('CREATE TABLE IF NOT EXISTS map_exports(revision INTEGER PRIMARY KEY,states TEXT NOT NULL,effects TEXT NOT NULL,created_at TEXT NOT NULL,status TEXT NOT NULL DEFAULT "pending",direx_version TEXT)')

    def _structured_supported(self, db):
        return True

    def _map_revision(self, db):
        row = db.execute("SELECT value FROM meta WHERE key='map_revision'").fetchone()
        return int(row[0]) if row else 0

    def _after_effect(self, db, states):
        if not self.structured_map:
            self._ensure_kmz(db)
        revision = self._map_revision(db) + 1
        db.execute("INSERT OR REPLACE INTO meta VALUES('map_revision',?)", (str(revision),))
        if self.structured_map:
            effects = [json.loads(r[0]) for r in db.execute("SELECT json_object('id',id,'name',json_extract(body,'$.name'),'status',json_extract(body,'$.status'),'trigger_name',json_extract(body,'$.trigger_name'),'description',json_extract(body,'$.description'),'public_description',json_extract(body,'$.public_description'),'operations',json_extract(body,'$.operations'),'additions',json_extract(body,'$.additions')) FROM effect_records WHERE status='efetivado'")]
            state_delta,effect_delta=export_deltas.capture(db,states,effects)
            db.execute('INSERT INTO map_exports(revision,states,effects,created_at) VALUES(?,?,?,?)', (revision,state_delta,effect_delta,datetime.now(timezone.utc).isoformat()))
        else:
            self._publish(db, {r['source']: bytes(r['data']) for r in db.execute('SELECT * FROM baselines')}, states)
            db.execute("INSERT OR REPLACE INTO meta VALUES('kmz_revision',?)", (str(revision),))

    def _ensure_kmz(self, db):
        baselines = None
        cache={}
        for job in db.execute("SELECT * FROM map_exports WHERE status='pending' ORDER BY revision").fetchall():
            if baselines is None:
                baselines = {r['source']: bytes(r['data']) for r in db.execute('SELECT * FROM baselines')}
            states,effects=export_deltas.restore(db,job,cache)
            self._publish(db,baselines,states,effects)
            version = db.execute("SELECT version FROM current WHERE source='direx'").fetchone()[0]
            db.execute("UPDATE map_exports SET status='done',direx_version=? WHERE revision=?", (version, job['revision']))
            db.execute("INSERT OR REPLACE INTO meta VALUES('kmz_revision',?)", (str(job['revision']),))
        revision = self._map_revision(db)
        row = db.execute("SELECT value FROM meta WHERE key='kmz_revision'").fetchone()
        if revision != (int(row[0]) if row else 0):
            self._publish(db, {r['source']: bytes(r['data']) for r in db.execute('SELECT * FROM baselines')}, self.current_elements(db))
            db.execute("INSERT OR REPLACE INTO meta VALUES('kmz_revision',?)", (str(revision),))

    def materialize_exports(self):
        """Build one captured revision outside the situation lock; commit it atomically.

        Failed work remains pending. A separate worker/process may compute the same
        job, but the status check prevents duplicate publication on commit.
        """
        from official_kmz import build_snapshots
        with self._export_lock:
            cache={}
            with self.transaction(write=False) as db:
                limit = self._map_revision(db)
            while True:
                with self.transaction(write=False) as db:
                    job = db.execute("SELECT * FROM map_exports WHERE status='pending' AND revision<=? ORDER BY revision LIMIT 1", (limit,)).fetchone()
                    if job is None:return
                    baselines = {r['source']:bytes(r['data']) for r in db.execute('SELECT * FROM baselines')}
                    states,effects=export_deltas.restore(db,job,cache)
                prepared = build_snapshots(baselines, states, self.assets, effects)
                with self.transaction() as db:
                    status = db.execute('SELECT status FROM map_exports WHERE revision=?', (job['revision'],)).fetchone()
                    if status is None or status[0]!='pending':continue
                    self._publish(db, baselines, states, effects, prepared=prepared)
                    version = db.execute("SELECT version FROM current WHERE source='direx'").fetchone()[0]
                    db.execute("UPDATE map_exports SET status='done',direx_version=? WHERE revision=?", (version, job['revision']))
                    db.execute("INSERT OR REPLACE INTO meta VALUES('kmz_revision',?)", (str(job['revision']),))

    def map_exports(self, user, materialize=False):
        from situation import SituationError
        if party_of(user) not in ('direx', 'tutor'):
            raise SituationError('Fila reservada à DIREx.', 403)
        with self.transaction(write=False) as db:
            if materialize:
                self.require_final(self.actor(db, user))
        if materialize:self.materialize_exports()
        with self.transaction(write=False) as db:
            return {'jobs': [dict(r) for r in db.execute('SELECT revision,created_at,status,direx_version FROM map_exports ORDER BY revision')]}

    def baseline_snapshot(self, source):
        with self.transaction(write=False) as db:
            row = db.execute('SELECT data FROM baselines WHERE source=?', (source,)).fetchone()
            if not row:
                return None
            data = bytes(row[0])
            return data, hashlib.sha256(data).hexdigest()

    def _source_templates(self, db, source):
        raw = bytes(db.execute('SELECT data FROM baselines WHERE source=?', (source,)).fetchone()[0])
        key = hashlib.sha256(raw).hexdigest()
        cache = getattr(self, '_map_template_cache', {})
        if source not in cache or cache[source][0] != key:
            cache[source] = (key, *templates(raw))
            self._map_template_cache = cache
        return cache[source][1:]

    def map_symbol(self, user, identity):
        from situation import SituationError
        with self.transaction(write=False) as db:
            row = self.current_elements(db,[identity]).get(identity)
            party = party_of(user)
            if not row or not (row['source'] in allowed_sources(user) or (party in ('azul','vermelho') and row['source'] in ('azul','vermelho') and row.get('confirmed'))):
                raise SituationError('Símbolo não autorizado.', 404)
            _, external = self._source_templates(db, row['source'])
            href = external.get(identity)
            if not href:
                raise SituationError('Símbolo externo indisponível.', 404)
            return row['source'], hashlib.sha256(href.encode()).hexdigest()

    @staticmethod
    def _public_state(row):
        return {**{k:row[k] for k in ('id','anchor','revision','damage','condition')}, 'conditions':conditions_of(row), 'confirmed':has_condition(row,'confirmado'), 'direxChanged':bool(row.get('direx_changed')), 'publicHistory':row.get('public_history',[])}

    @staticmethod
    def _public_addition(item):
        fields=('id','kind','source','name','coordinates','style','visual','layer','nature','echelon','designation','subordination','force','affiliation','symbol_svg','hostile_symbol_svg','sidc','arrows','holes','norm_symbol','command_layer_id','command_layer_name')
        return {k:item[k] for k in fields if k in item}

    def _map_sources(self, db, keys):
        rows = self.current_elements(db)
        closed = db.execute("SELECT value FROM meta WHERE key='closed'").fetchone()
        frozen_at = json.loads(closed[0])['at'] if closed else None
        effects = [json.loads(r[0]) for r in db.execute('SELECT body FROM effect_records')]
        active = [e for e in effects if e.get('status')=='efetivado']
        baselines = {r['source']:hashlib.sha256(bytes(r['data'])).hexdigest() for r in db.execute('SELECT * FROM baselines')}
        result=[]
        source_templates={}
        for source in keys:
            own=[r for r in rows.values() if r['source']==source]
            states=[self._public_state(r) for r in sorted(own,key=lambda r:r['id']) if not r.get('addition')]
            additions=[]
            for effect in active:
                for item in effect.get('additions',[]):
                    if item['source']!=source:continue
                    additions.append({'item':self._public_addition(item),'state':self._public_state(rows[item['id']]) if item['kind']!='layer' else None,'effectId':effect['id'],'effectName':effect['name'],'triggerName':effect['trigger_name']})
            confirmed=[]
            if source in ('azul','vermelho'):
                for row in sorted(rows.values(),key=lambda r:r['id']):
                    if row['source'] not in ('azul','vermelho') or row['source']==source or not has_condition(row,'confirmado'):continue
                    if row.get('addition'):
                        descriptor={'addition':self._public_addition(row['addition'])}
                    else:
                        if row['source'] not in source_templates:
                            source_templates[row['source']]=self._source_templates(db,row['source'])[0]
                        table=source_templates[row['source']]
                        descriptor={'template':table[row['id']]}
                    confirmed.append({'state':self._public_state(row),**descriptor})
            version=hashlib.sha256(encode([baselines[source],states,additions,confirmed]).encode()).hexdigest()
            identities={r['id'] for r in own}|{c['state']['id'] for c in confirmed}
            times=[e['effective_at'] for e in active if any(o.get('element_id') in identities for o in e.get('operations',[])) or any(a['source']==source for a in e.get('additions',[]))]
            result.append({'id':source,'baseline_version':baselines[source],'version':version,'updated_at':max(times) if times else frozen_at,'states':states,'additions':additions,'confirmed':confirmed})
        return result

    def baseline_index(self, source, identities=None, expected=None):
        from situation import SituationError
        with self.transaction(write=False) as db:
            row=db.execute('SELECT data FROM baselines WHERE source=?',(source,)).fetchone()
            if not row:raise SituationError('Base oficial indisponível.',409)
            version=hashlib.sha256(bytes(row[0])).hexdigest()
            if expected and expected!=version:raise SituationError('A base oficial mudou.',409)
            table=self._source_templates(db,source)[0]
            if identities is not None:
                if len(identities)>128 or any(not isinstance(i,str) or len(i)!=32 or any(c not in '0123456789abcdef' for c in i) for i in identities):raise SituationError('Identidades inválidas.',400)
                return {'version':version,'templates':[table[i] for i in identities if i in table]}
            return {'version':version,'hashes':{key:hashlib.sha256(encode(value).encode()).hexdigest() for key,value in table.items()}}

    def map_state(self, user):
        from situation import SituationError
        if not self.structured_map:
            raise SituationError('Transporte estruturado não ativado.',404)
        with self.transaction(write=False) as db:
            if not self.closed_in(db):raise SituationError('Situação ainda aberta.',409)
            return {'schema':2,'transport':'structured-v2','sources':self._map_sources(db,allowed_sources(user))}
