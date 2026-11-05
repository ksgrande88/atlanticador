"""Targeted synthetic checks for paging, concurrency and durable export deltas."""
from contextlib import contextmanager
import json
import sqlite3
import unittest
from unittest.mock import patch

import test_effect_workflow as effects
import test_confrontations as confrontations
from situation import Situation, SituationError
from record_queries import init_record_indexes
import export_deltas


class QueryPerformanceTests(unittest.TestCase):
    def setUp(self):
        self.fixture=effects.EffectTests();self.fixture.setUp()
        self.s=self.fixture.s;self.people=self.fixture.people

    def tearDown(self):self.fixture.tearDown()

    def test_wal_reader_sees_committed_state_during_write_and_cannot_write(self):
        with self.s.transaction() as writer:
            writer.execute("UPDATE roles SET cell='uncommitted' WHERE login='adj'")
            with self.s.transaction(write=False) as reader:
                self.assertNotEqual(reader.execute("SELECT cell FROM roles WHERE login='adj'").fetchone()[0],'uncommitted')
                with self.assertRaises(sqlite3.OperationalError):reader.execute('DELETE FROM roles')
            self.assertNotEqual(self.s.status(self.people['adj'])['actor']['cell'],'uncommitted')
        self.assertEqual(self.s.status(self.people['adj'])['actor']['cell'],'uncommitted')

    def test_existing_two_column_schema_migrates_and_generated_indexes_follow_updates(self):
        db=sqlite3.connect(':memory:')
        try:
            for table in ('effect_records','confrontations'):
                db.execute(f'CREATE TABLE {table}(id TEXT PRIMARY KEY,body TEXT NOT NULL)')
                db.execute(f'INSERT INTO {table} VALUES(?,?)',('old',json.dumps({'status':'rascunho','cell':'ciber'})))
            db.execute('CREATE TABLE audit(seq INTEGER PRIMARY KEY,event_id TEXT,body TEXT)')
            init_record_indexes(db);init_record_indexes(db)
            db.execute('UPDATE effect_records SET body=?', (json.dumps({'status':'efetivado','cell':'fogos','archived':True}),))
            self.assertEqual(db.execute('SELECT status,cell,archived FROM effect_records').fetchone(),('efetivado','fogos',1))
            plan=str(db.execute("EXPLAIN QUERY PLAN SELECT body FROM effect_records WHERE status='efetivado' AND archived=0 ORDER BY created_at DESC,id DESC LIMIT 10").fetchall())
            self.assertIn('effect_records_status_order',plan)
            self.assertIn('audit_event_seq',str(db.execute("EXPLAIN QUERY PLAN SELECT body FROM audit WHERE event_id='old' ORDER BY seq").fetchall()))
        finally:db.close()

    def test_paging_filtering_and_detail_only_history(self):
        record=self.fixture.create();actor=self.s.status(self.people['adj'])['actor']
        with self.s.transaction() as db:
            for i in range(205):
                item={**record,'id':f'page-{i:04}','created_at':'2026-11-05T00:00:00Z'}
                self.s.save_effect(db,actor,item,'synthetic')
        calls=[];transaction=self.s.transaction
        @contextmanager
        def traced(*args,**kwargs):
            with transaction(*args,**kwargs) as db:
                db.set_trace_callback(calls.append);yield db
        with patch.object(self.s,'transaction',traced):
            first=self.s.effect_list(self.people['adj'],limit=100)
        second=self.s.effect_list(self.people['adj'],limit=100,offset=100)
        self.assertEqual(len(first),100);self.assertEqual(len(second),100)
        self.assertFalse({r['id'] for r in first}&{r['id'] for r in second})
        self.assertFalse(any('FROM audit' in sql for sql in calls))
        self.assertNotIn('history',first[0]);self.assertNotIn('employed',first[0])
        self.assertTrue(self.s.effect_detail(self.people['adj'],first[0]['id'])['history'])
        self.assertEqual(self.s.effect_list(self.people['other']),[])
        self.assertEqual(self.s.effect_list(self.people['adj'],status='negado'),[])
        self.assertEqual(self.s.effect_list(self.people['adj'],cell='fogos'),[])
        with self.assertRaises(SituationError):self.s.effect_detail(self.people['other'],first[0]['id'])

    def test_effectiveness_reuses_one_situation_read(self):
        item=self.fixture.create()
        item=self.fixture.decision(self.fixture.decision(item,'enviar','adj'),'aprovar','chief')
        with patch.object(self.s,'current_elements',wraps=self.s.current_elements) as current:
            result=self.fixture.decision(item,'aprovar','ch')
        self.assertEqual(result['status'],'efetivado');self.assertEqual(current.call_count,1)

    def test_export_deltas_preserve_every_revision_after_reopen(self):
        self.fixture.s=self.s=Situation(self.fixture.root,self.s.assets,lambda:self.people,structured_map=True)
        first=self.fixture.approve(self.fixture.create())
        second=self.fixture.approve(self.fixture.create())
        with self.s.transaction(write=False) as db:
            jobs=db.execute('SELECT * FROM map_exports ORDER BY revision').fetchall()
            initial,initial_effects=export_deltas.restore(db,jobs[0])
            latest,latest_effects=export_deltas.restore(db,jobs[1])
            target=self.fixture.target()['id']
            self.assertEqual(initial[target]['damage'],20);self.assertEqual(latest[target]['damage'],40)
            self.assertEqual(len(initial_effects),1);self.assertEqual(len(latest_effects),2)
            delta=json.loads(jobs[1]['states'])
            self.assertEqual(set(delta['changed']),{target});self.assertEqual(delta['base'],1)
        from official_kmz import build_snapshots, unpack
        with self.s.transaction(write=False) as db:
            baselines={row['source']:bytes(row['data']) for row in db.execute('SELECT * FROM baselines')}
            full_effects=[json.loads(row[0]) for row in db.execute('SELECT body FROM effect_records')]
        expected=build_snapshots(baselines,latest,self.s.assets,full_effects)
        reopened=Situation(self.fixture.root,self.s.assets,lambda:self.people,structured_map=True)
        reopened.materialize_exports()
        for source,payload in expected.items():
            self.assertEqual(unpack(reopened.snapshot(source)[0])[0],unpack(payload)[0])
        jobs=reopened.map_exports(self.people['ch'])['jobs']
        self.assertEqual([job['status'] for job in jobs],['done','done'])
        self.assertNotEqual(jobs[0]['direx_version'],jobs[1]['direx_version'])

    def test_delta_removals_rollback_and_legacy_full_jobs(self):
        with self.s.transaction() as db:
            states={'a':{'id':'a'},'b':{'id':'b'}};effect=[{'id':'e','status':'efetivado'}]
            db.execute('INSERT INTO map_exports(revision,states,effects,created_at) VALUES(1,?,?,?)',(json.dumps(states),json.dumps(effect),'old'))
            for revision,values in ((2,states),(3,{'a':{'id':'a','revision':1}})):
                raw=export_deltas.capture(db,values,effect if revision==2 else [])
                db.execute('INSERT INTO map_exports(revision,states,effects,created_at) VALUES(?,?,?,?)',(revision,*raw,'new'))
            restored,active=export_deltas.restore(db,db.execute('SELECT * FROM map_exports WHERE revision=3').fetchone())
            self.assertEqual(restored,{'a':{'id':'a','revision':1}});self.assertEqual(active,[])
            db.execute('SAVEPOINT fail')
            export_deltas.capture(db,{},[]);db.execute('ROLLBACK TO fail');db.execute('RELEASE fail')
            raw=export_deltas.capture(db,restored,[])
            self.assertEqual(json.loads(raw[0])['changed'],{});self.assertEqual(json.loads(raw[0])['removed'],[])


class ConfrontationQueryTests(unittest.TestCase):
    def test_save_and_detail_read_only_selected_units_and_list_has_no_history(self):
        fixture=confrontations.ConfrontationTests();fixture.setUp()
        try:
            record=fixture.prepared()
            with patch.object(fixture.s,'current_elements',wraps=fixture.s.current_elements) as current:
                record=fixture.update(record,name='Synthetic rename')
            self.assertTrue(current.call_args_list)
            self.assertTrue(all(len(call.args)>1 and call.args[1] is not None for call in current.call_args_list))
            summary=fixture.s.confrontation_list(fixture.people['adj'])[0]
            self.assertNotIn('history',summary);self.assertNotIn('units',summary)
            self.assertTrue(fixture.s.confrontation_detail(fixture.people['adj'],record['id'])['history'])
            with self.assertRaises(SituationError):fixture.s.confrontation_detail(fixture.people['party'],record['id'])
        finally:fixture.tearDown()


if __name__=='__main__':unittest.main()
