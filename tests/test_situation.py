import hashlib
import io
import json
import sqlite3
import tempfile
import threading
import unittest
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET
from situation import Situation,SituationError
from official_kmz import read_data,NS

ROOT=Path(__file__).resolve().parents[1]
def kmz(source):
    output=io.BytesIO()
    with zipfile.ZipFile(output,'w',zipfile.ZIP_DEFLATED) as z:
        z.writestr('doc.kml',f'<kml xmlns="{NS}"><Document><name>{source}</name><Style id="s"><IconStyle><Icon><href>https://maps.google.com/mapfiles/kml/shapes/target.png</href></Icon></IconStyle></Style><Folder><name>Documentação de Exercício</name><Placemark><name>Referência {source}</name><Point><coordinates>-45,-23,0</coordinates></Point></Placemark></Folder><Folder><name>Mov Man</name><Placemark><name>Tropa {source}</name><styleUrl>#s</styleUrl><Point><coordinates>-45,-23,0</coordinates></Point></Placemark><Placemark><name>Reserva {source}</name><Point><coordinates>-46,-23,0</coordinates></Point></Placemark></Folder></Document></kml>')
    return output.getvalue()

class SituationTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.directory=Path(self.temp.name)
        self.people={x['login']:x for x in [
            {'login':'adj','name':'CASTRO','rank':'Maj','role':'direx'},
            {'login':'chief','name':'ZOROASTRO','rank':'Maj','role':'direx'},
            {'login':'final','name':'MATOZO','rank':'TC','role':'direx'},
            {'login':'sub','name':'CARNEIRO','rank':'Maj','role':'direx'},
            {'login':'other','name':'GARCIA','rank':'Maj','role':'direx'},
            {'login':'tutor','name':'TUTOR','rank':'Cel','role':'tutor'},
            {'login':'azul','name':'AZUL','rank':'Maj','role':'azul'}]}
        self.s=Situation(self.directory,ROOT/'frontend/assets/status',lambda:self.people)
        self.snapshots={key:kmz(key) for key in ('azul','vermelho','direx')}
        self.versions={key:hashlib.sha256(value).hexdigest() for key,value in self.snapshots.items()}
    def tearDown(self):self.temp.cleanup()
    def freeze(self):self.s.freeze(self.people['final'],self.snapshots,self.versions)
    def element(self,source='azul',prefix='Tropa'):return next(e for e in self.s.catalog(self.people['final']) if e['source']==source and e['name'].startswith(prefix))
    def body(self,element=None,action='degradar',**values):
        element=element or self.element()
        return {'trigger':self.s.status(self.people['chief'])['triggers'][0]['id'],'event_gdh':'2026-10-29T20:00:00-03:00','description':'Teste de efeito','public_description':'Efeito comunicado ao partido','effects':[{'element_id':element['id'],'expected_revision':element['revision'],'action':action,**({'amount':20} if action=='degradar' else {}),**values}]}
    def change(self,event,action,user='final',**extra):return self.s.decision(self.people[user],event['id'],{'action':action,'expected_event_revision':event['revision'],**extra})
    def approved(self,body=None,author='chief'):
        event=self.s.propose(self.people[author],body or self.body());event=self.change(event,'enviar',author)
        if author=='adj':event=self.change(event,'aprovar','chief')
        return self.change(event,'aprovar')
    def apply(self,event):
        pending=next(e for e in self.s.events(self.people['final']) if e['id']==event['id'])['pending']
        return self.change(event,'efetivar',conflict_ack=[{k:p[k] for k in ('event_id','revision')} for p in pending],reason='Propostas relacionadas conferidas.' if pending else '')
    def test_freeze_is_manual_authorized_and_version_bound(self):
        with self.assertRaises(SituationError):self.s.freeze(self.people['adj'],self.snapshots,self.versions)
        with self.assertRaises(SituationError):self.s.freeze(self.people['final'],self.snapshots,{})
        self.assertFalse(self.s.closed);self.freeze();self.assertTrue(self.s.closed)
        self.assertEqual(len(self.s.status(self.people['final'])['publications']),1)
        self.assertFalse(any('Referência azul'==e['name'] for e in self.s.catalog(self.people['final'])))
        self.assertTrue(list((self.directory/'situation-backups').glob('*fechamento-original*')))
        with self.assertRaises(SituationError):self.freeze()
    def test_role_bootstrap_and_authority(self):
        self.assertEqual(self.s.status(self.people['adj'])['actor']['function'],'adjunto')
        self.assertEqual(self.s.status(self.people['final'])['actor']['function'],'ch_direx')
        with self.assertRaises(SituationError):self.s.roles(self.people['tutor'])
        self.s.roles(self.people['final'],{'login':'other','function':'chefe_celula','cell':'testes'})
        self.assertEqual(self.s.status(self.people['other'])['actor']['cell'],'testes')
    def test_no_event_before_freeze_and_no_tutor_proposal(self):
        with self.assertRaises(SituationError):self.s.propose(self.people['adj'],{'description':'x'})
        self.freeze()
        with self.assertRaises(SituationError):self.s.propose(self.people['tutor'],self.body())
    def test_adjunct_review_then_direction_and_no_self_approval(self):
        self.freeze();event=self.s.propose(self.people['adj'],self.body());event=self.change(event,'enviar','adj')
        with self.assertRaises(SituationError):self.change(event,'aprovar','adj')
        with self.assertRaises(SituationError):self.change(event,'aprovar','other')
        event=self.change(event,'aprovar','chief');self.assertEqual(event['stage'],'direx')
        with self.assertRaises(SituationError):self.change(event,'efetivar','chief')
        event=self.change(event,'aprovar');self.assertEqual(self.element()['damage'],0)
        event=self.apply(event);self.assertEqual(event['status'],'efetivado');self.assertEqual(self.element()['damage'],20)
        self.assertEqual(len({e['actor']['login'] for e in self.s.events(self.people['final'])[0]['history']}),3)
    def test_chief_author_needs_other_final_person(self):
        self.freeze();event=self.s.propose(self.people['final'],self.body());event=self.change(event,'enviar')
        with self.assertRaises(SituationError):self.change(event,'aprovar')
        event=self.change(event,'aprovar','sub');event=self.change(event,'efetivar','sub');self.assertEqual(event['status'],'efetivado')
    def test_neutralized_can_move_and_rcp_does_not_clear_ntz_but_destroyed_is_irreversible(self):
        self.freeze();self.apply(self.approved(self.body(action='neutralizar')))
        movement=self.body(action='mover',destination=[-44,-23])
        with self.s.transaction() as db:self.s.validate_event(db,movement,self.s.current_elements(db))
        self.apply(self.approved(self.body(action='recuperar',remaining_damage=10)))
        self.apply(self.approved(self.body(action='mover',destination=[-44,-23])));self.assertEqual(self.element()['anchor'],[-44,-23])
        self.apply(self.approved(self.body(action='destruir')))
        with self.assertRaises(SituationError):self.s.propose(self.people['chief'],self.body(action='degradar'))
        with self.assertRaises(SituationError):self.s.propose(self.people['chief'],self.body(action='recuperar',remaining_damage=30))
    def test_pending_must_be_explicitly_reconciled_and_other_proposal_becomes_stale(self):
        self.freeze();one=self.approved(self.body());two=self.approved(self.body(action='mover',destination=[-44,-23]))
        with self.assertRaises(SituationError) as error:self.change(one,'efetivar')
        self.assertTrue(error.exception.details['pending']);self.apply(one)
        with self.assertRaises(SituationError):self.apply(two)
        self.assertEqual(self.element()['anchor'],[-45,-23]);self.assertEqual(self.element()['damage'],20)
    def test_multitarget_event_is_atomic_on_conflict(self):
        self.freeze();first=self.element();second=self.element(prefix='Reserva');body=self.body(first);body['effects']+=self.body(second)['effects'];event=self.approved(body)
        self.apply(self.approved(self.body(second,action='destruir')))
        with self.assertRaises(SituationError):self.apply(event)
        self.assertEqual(self.element()['damage'],0);self.assertEqual(self.element(prefix='Reserva')['condition'],'destruido')
    def test_return_revision_preserves_nominal_history(self):
        self.freeze();event=self.s.propose(self.people['adj'],self.body());event=self.change(event,'enviar','adj');event=self.change(event,'devolver','chief',reason='Rever impacto.')
        body=self.body();body['description']='Correção da proposta';body['expected_event_revision']=event['revision']
        revised=self.s.propose(self.people['adj'],body,event['id']);self.assertEqual(revised['description'],'Correção da proposta')
        history=self.s.events(self.people['final'])[0]['history'];self.assertTrue(any(h['action']=='devolver' and h['reason']=='Rever impacto.' for h in history));self.assertTrue(any(h['action']=='revisar' and h['previous']['description']=='Teste de efeito' for h in history))
    def test_party_history_is_effective_only_and_contains_no_internal_approval(self):
        self.freeze();self.s.propose(self.people['adj'],self.body());self.assertEqual(self.s.events(self.people['azul']),[])
        event=self.approved(self.body());self.apply(event);events=self.s.events(self.people['azul']);self.assertEqual(len(events),1)
        self.assertFalse({'author','history','pending','approved_by','effective_by'}.intersection(events[0]));self.assertTrue(all(e['source']=='azul' for e in events[0]['effects']))
        self.assertTrue(all(e['source']=='azul' for e in self.s.catalog(self.people['azul'])))
    def test_snapshot_mirror_has_states_backups_and_persistent_ids(self):
        self.freeze();identity=self.element()['id'];self.apply(self.approved(self.body(action='neutralizar')))
        blue=self.s.snapshot('azul')[0];direx=self.s.snapshot('direx')[0]
        with zipfile.ZipFile(io.BytesIO(blue)) as z:
            xml=ET.fromstring(z.read('doc.kml'));self.assertTrue(any(read_data(pm).get('atl_id')==identity and read_data(pm).get('atl_condition')=='neutralizado' for pm in xml.iter('{'+NS+'}Placemark')))
            self.assertIn('official-status/neutralized.png',z.namelist())
        with zipfile.ZipFile(io.BytesIO(direx)) as z:self.assertIn('Situação Oficial',z.read('doc.kml').decode())
        again=Situation(self.directory,ROOT/'frontend/assets/status',lambda:self.people);self.assertEqual(again.catalog(self.people['final']),self.s.catalog(self.people['final']));self.assertEqual(again.snapshot('direx')[1],self.s.snapshot('direx')[1])
    def test_simultaneous_effectuation_never_loses_updates(self):
        self.freeze();events=[self.approved(self.body()) for _ in range(2)];results=[];barrier=threading.Barrier(2)
        def run(event):
            barrier.wait()
            try:self.apply(event);results.append('ok')
            except SituationError:results.append('conflict')
        threads=[threading.Thread(target=run,args=(e,)) for e in events]
        for t in threads:t.start()
        for t in threads:t.join()
        self.assertCountEqual(results,['ok','conflict']);self.assertEqual(self.element()['damage'],20)
    def test_employed_means_conditions_revisions_and_pending_conflicts(self):
        self.freeze();mean=self.element(prefix='Reserva');body=self.body();body['employed']=[{'element_id':mean['id'],'expected_revision':mean['revision']}]
        event=self.approved(body)
        neutral=self.approved(self.body(mean,action='neutralizar'))
        with self.assertRaises(SituationError):self.change(neutral,'efetivar')
        self.apply(neutral)
        with self.assertRaises(SituationError):self.apply(event)
        mean=self.element(prefix='Reserva');body['employed'][0]['expected_revision']=mean['revision']
        with self.assertRaisesRegex(SituationError,'não pode empregar'):self.s.propose(self.people['chief'],body)
        recovery=self.approved(self.body(mean,action='recuperar'));self.apply(recovery)
        mean=self.element(prefix='Reserva');body['employed'][0]['expected_revision']=mean['revision']
        with self.assertRaisesRegex(SituationError,'não pode empregar'):self.s.propose(self.people['chief'],body)
        self.assertIn('recuperado',mean['conditions']);self.assertEqual(self.element()['damage'],0)

    def test_audit_refuses_update_and_delete(self):
        self.freeze()
        for statement in ('UPDATE audit SET body=body','DELETE FROM audit'):
            with self.assertRaises(sqlite3.IntegrityError):
                with self.s.transaction() as db:db.execute(statement)


    def test_gdh_requires_real_brasilia_and_invalid_coordinates_rejected(self):
        self.freeze();body=self.body();body['event_gdh']='2026-10-29T20:00:00'
        with self.assertRaises(SituationError):self.s.propose(self.people['chief'],body)
        with self.assertRaises(SituationError):self.s.propose(self.people['chief'],self.body(action='mover',destination=[float('nan'),0]))

if __name__=='__main__':unittest.main()
