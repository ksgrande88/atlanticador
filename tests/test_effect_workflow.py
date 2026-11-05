from datetime import datetime,timezone,timedelta
import hashlib
import json
import tempfile
import unittest
import threading
from pathlib import Path
from xml.etree import ElementTree as ET
from situation import Situation,SituationError
from official_kmz import unpack,read_data,K
from test_situation import kmz

class EffectTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.root=Path(self.temp.name)
        self.people={login:{'login':login,'name':name,'rank':'Maj','party':party,'role':'leitor'} for login,name,party in
                     [('adj','CASTRO','direx'),('adj2','CASTRO','direx'),('chief','ZOROASTRO','direx'),('ch','MATOZO','direx'),('sch','CARNEIRO','direx'),('other','GARCIA','direx'),('azul','PARTIDO','azul'),('tutor','TUTOR','tutor')]}
        self.s=Situation(self.root,Path(__file__).resolve().parents[1]/'frontend/assets/status',lambda:self.people)
        snapshots={p:kmz(p) for p in ('azul','vermelho','direx')}
        self.s.freeze(self.people['ch'],snapshots,{k:hashlib.sha256(v).hexdigest() for k,v in snapshots.items()})
    def tearDown(self):self.temp.cleanup()
    def target(self,source='azul'):return next(e for e in self.s.catalog(self.people['ch']) if e['source']==source and e['name'].startswith('Tropa'))
    def create(self,author='adj',operations=None,additions=None,scheduled=None):
        effect=self.s.effect_create(self.people[author]);target=self.target()
        body={'expected_revision':effect['revision'],'name':'Efeito fictício','description':'Arbitragem fictícia','public_description':'Resumo público',
              'event_gdh':'2026-10-29T10:00:00-03:00','effective_from':scheduled,
              'operations':operations if operations is not None else [{'element_id':target['id'],'expected_revision':target['revision'],'action':'degradar','amount':20}],
              'additions':additions or []}
        return self.s.effect_update(self.people[author],effect['id'],body)
    def decision(self,e,action,user,**extra):return self.s.effect_decide(self.people[user],e['id'],{'expected_revision':e['revision'],'action':action,**extra})
    def approve(self,e,author='adj',first='chief',last='ch'):
        e=self.decision(e,'enviar',author)
        if author!='chief':e=self.decision(e,'aprovar',first)
        return self.decision(e,'aprovar',last)
    def test_default_name_counts_all_created_in_cell_even_renamed_or_archived(self):
        first=self.s.effect_create(self.people['adj'])
        self.assertEqual(first['name'],'Efeito 1 - Ciber')
        renamed=self.s.effect_update(self.people['adj2'],first['id'],{'expected_revision':0,'name':'Nome livre'})
        second=self.s.effect_create(self.people['chief'])
        self.assertEqual(second['name'],'Efeito 2 - Ciber')
        with self.s.transaction() as db:
            second['status']='negado';second['archived']=True
            self.s.save_effect(db,self.s.actor(db,self.people['chief']),second,'teste')
            db.execute("UPDATE roles SET cell='fogos' WHERE login='other'")
        self.assertEqual(self.s.effect_create(self.people['adj'])['name'],'Efeito 3 - Ciber')
        self.assertEqual(self.s.effect_create(self.people['other'])['name'],'Efeito 1 - Fogos')
        with self.s.transaction() as db:db.execute("UPDATE roles SET cell='movimento e manobra' WHERE login='other'")
        self.assertEqual(self.s.effect_create(self.people['other'])['name'],'Efeito 1 - Mov Man')
        self.assertEqual(next(e for e in self.s.effect_list(self.people['adj']) if e['id']==first['id'])['name'],'Nome livre')

    def test_concurrent_creation_allocates_distinct_cell_numbers(self):
        results=[]
        threads=[threading.Thread(target=lambda:results.append(self.s.effect_create(self.people['adj'])['name'])) for _ in range(4)]
        for t in threads:t.start()
        for t in threads:t.join()
        self.assertEqual(set(results),{f'Efeito {n} - Ciber' for n in range(1,5)})

    def test_structured_calunga_is_named_and_exported_with_both_frames(self):
        from test_calunga import spec,SVG
        e=self.create(operations=[],additions=[{'kind':'point','source':'vermelho','name':'Ignorar este nome','calunga':spec(),'symbol_svg':SVG,'hostile_symbol_svg':SVG,'coordinates':[[-43,-22]],'visual':[-43.1,-21.9]}])
        self.assertEqual(e['additions'][0]['name'],'33º BIMec')
        e=self.approve(e)
        with self.s.transaction() as db:
            data=db.execute("SELECT data FROM snapshots WHERE version=(SELECT version FROM current WHERE source='vermelho')").fetchone()[0]
        files,_,root=unpack(data)
        pm=next(p for p in root.iter(K+'Placemark') if p.findtext(K+'name')=='33º BIMec')
        self.assertEqual(read_data(pm)['atl_sidc'],e['additions'][0]['sidc'])
        self.assertIn(read_data(pm)['atl_hostile_icon'],files)
        self.assertIn('>33</text>',files[read_data(pm)['atl_hostile_icon']].decode())

    def test_normal_two_checks_effective_without_extra_button(self):
        e=self.create();e=self.decision(e,'enviar','adj');e=self.decision(e,'aprovar','chief')
        self.assertEqual(len(e['approvals']),1);self.assertEqual(self.target()['damage'],0)
        e=self.decision(e,'aprovar','ch');self.assertEqual(e['status'],'efetivado');self.assertEqual(len(e['approvals']),2);self.assertEqual(self.target()['damage'],20)
    def test_substitute_direction_and_no_same_person_twice(self):
        e=self.decision(self.create(),'enviar','adj')
        with self.assertRaises(SituationError):self.decision(e,'aprovar','ch')
        e=self.decision(e,'aprovar','sch')
        with self.assertRaises(SituationError):self.decision(e,'aprovar','sch')
        self.assertEqual(self.decision(e,'aprovar','ch')['status'],'efetivado')
    def test_chief_proposal_has_first_check_and_sch_can_finalize(self):
        e=self.decision(self.create('chief'),'enviar','chief');self.assertEqual(len(e['approvals']),1);self.assertTrue(e['approvals'][0]['implicit'])
        with self.assertRaises(SituationError):self.decision(e,'aprovar','chief')
        self.assertEqual(self.decision(e,'aprovar','sch')['status'],'efetivado')
    def test_draft_is_shared_only_with_cell_and_direction(self):
        e=self.create();body={'expected_revision':e['revision'],'name':'Revisão da mesma célula'}
        e=self.s.effect_update(self.people['adj2'],e['id'],body)
        self.assertEqual(e['name'],body['name']);self.assertEqual(len(self.s.effect_list(self.people['other'])),0)
        with self.assertRaises(SituationError):self.s.effect_update(self.people['other'],e['id'],{'expected_revision':e['revision'],'name':'Não autorizado'})
        with self.assertRaises(SituationError):self.s.effect_update(self.people['adj'],e['id'],body)
        with self.assertRaises(SituationError):self.s.effect_create(self.people['azul'])
        with self.assertRaises(SituationError):self.s.effect_create(self.people['ch'])
    def test_return_resets_checks_and_allows_another_cell_member_to_correct(self):
        e=self.decision(self.create(),'enviar','adj');e=self.decision(e,'aprovar','chief');e=self.decision(e,'devolver','ch',reason='Corrigir destino')
        self.assertEqual(e['status'],'devolvido');self.assertEqual(e['approvals'],[])
        e=self.s.effect_update(self.people['adj2'],e['id'],{'expected_revision':e['revision'],'description':'Corrigido pela célula'})
        self.assertEqual(self.approve(e)['status'],'efetivado')
    def test_denial_is_final_and_cell_archive_preserves_audit(self):
        e=self.decision(self.create(),'enviar','adj');e=self.decision(e,'negar','chief',reason='Indeferido')
        self.assertEqual(e['status'],'negado')
        with self.assertRaises(SituationError):self.decision(e,'enviar','adj')
        self.decision(e,'cancelar','adj2');self.assertEqual(self.s.effect_list(self.people['adj']),[])
        archived=self.s.effect_detail(self.people['ch'],e['id']);self.assertTrue(archived['history']);self.assertEqual(archived['status'],'negado')
    def test_schedule_survives_reload_and_activates_only_at_due_time(self):
        future=datetime.now(timezone(timedelta(hours=-3)))+timedelta(hours=2)
        e=self.approve(self.create(scheduled=future.isoformat()));self.assertEqual(e['status'],'agendado');self.assertEqual(self.target()['damage'],0)
        again=Situation(self.root,Path(__file__).resolve().parents[1]/'frontend/assets/status',lambda:self.people)
        again.effects_due(future-timedelta(seconds=1));self.assertEqual(self.target()['damage'],0)
        again.effects_due(future+timedelta(seconds=1));self.assertEqual(self.target()['damage'],20);self.assertEqual(again.effect_list(self.people['ch'])[0]['status'],'efetivado')
    def test_move_damage_and_state_can_be_combined_atomically(self):
        t=self.target();ops=[{'element_id':t['id'],'expected_revision':t['revision'],'action':action,**extra} for action,extra in [('mover',{'destination':[-44,-22]}),('degradar',{'amount':30}),('bloquear',{})]]
        self.approve(self.create(operations=ops));target=self.target();self.assertEqual(target['anchor'],[-44,-22]);self.assertEqual(target['damage'],30);self.assertEqual(target['condition'],'bloqueado');self.assertEqual(target['revision'],1)
        with self.assertRaises(SituationError):self.approve(self.create(operations=[{'element_id':target['id'],'expected_revision':1,'action':'mover','destination':[-43,-21]}]))
    def test_additions_and_effect_layers_persist_in_correct_sources(self):
        additions=[{'kind':'point','name':'Calunga fictícia','source':'azul','coordinates':[[-44,-22]],'visual':[-43.9,-21.9],'nature':'Infantaria','echelon':'II'},
                   {'kind':'line','name':'Linha fictícia','source':'direx','coordinates':[[-44,-22],[-43,-21]],'style':{'color':'#ff0000','width':4}},
                   {'kind':'area','name':'Área fictícia','source':'direx','coordinates':[[-44,-22],[-43,-22],[-43,-21]],'style':{'fill':'#ff0000','fillOpacity':.4}},
                   {'kind':'arrow','name':'Seta fictícia','source':'direx','coordinates':[[-44,-22],[-43,-21]]},
                   {'kind':'layer','name':'Camada vazia','source':'direx','coordinates':[]}]
        e=self.approve(self.create(operations=[],additions=additions));self.assertEqual(len(e['additions']),5)
        blue_entries,_,blue=unpack(self.s.snapshot('azul')[0]);_,_,red=unpack(self.s.snapshot('vermelho')[0]);_,_,direx=unpack(self.s.snapshot('direx')[0])
        self.assertTrue(any(k.startswith('effect-symbols/') for k in blue_entries));self.assertIn('Calunga fictícia',ET.tostring(blue,encoding='unicode'));self.assertNotIn('Calunga fictícia',ET.tostring(red,encoding='unicode'))
        self.assertTrue(any(read_data(f).get('atl_effect')==e['id'] for f in direx.iter(K+'Folder')))
    def test_parties_do_not_receive_other_effects_or_internal_workflow(self):
        self.assertEqual(self.s.effect_list(self.people['azul']),[]);self.approve(self.create());item=self.s.effect_list(self.people['azul'])[0]
        for key in ('author','approvals','cell','history','employed'):self.assertNotIn(key,item)
        self.assertEqual(item['description'],'Resumo público');self.assertTrue(all(o['source']=='azul' for o in item['operations']))

    def test_scheduled_multitarget_effect_uses_current_revisions(self):
        first=self.target();second=next(e for e in self.s.catalog(self.people['ch']) if e['source']=='azul' and e['name'].startswith('Reserva'))
        ops=[{'element_id':t['id'],'expected_revision':t['revision'],'action':'degradar','amount':20} for t in (first,second)]
        future=datetime.now(timezone(timedelta(hours=-3)))+timedelta(hours=2)
        e=self.approve(self.create(operations=ops,scheduled=future.isoformat()))
        with self.s.transaction() as db:
            record=self.s.current_elements(db)[second['id']];record['revision']+=1;db.execute('UPDATE elements SET body=? WHERE id=?',(json.dumps(record),record['id']))
        self.s.effects_due(future+timedelta(seconds=1))
        self.assertEqual(self.target()['damage'],20);self.assertEqual(self.s.effect_list(self.people['ch'])[0]['status'],'efetivado')
        with self.s.transaction() as db:self.assertEqual(self.s.current_elements(db)[second['id']]['damage'],20)

    def test_simultaneous_final_approvals_apply_once(self):
        e=self.decision(self.decision(self.create(),'enviar','adj'),'aprovar','chief');barrier=threading.Barrier(2);results=[]
        def decide(user):
            barrier.wait()
            try:results.append(self.decision(e,'aprovar',user)['status'])
            except SituationError as error:results.append(error.status)
        workers=[threading.Thread(target=decide,args=(user,)) for user in ('ch','sch')]
        for worker in workers:worker.start()
        for worker in workers:worker.join()
        self.assertCountEqual(results,['efetivado',409]);self.assertEqual(self.target()['damage'],20)

    def test_malformed_draft_and_invalid_polygon_are_rejected(self):
        e=self.s.effect_create(self.people['adj'])
        with self.assertRaises(SituationError):self.s.effect_update(self.people['adj'],e['id'],{'expected_revision':0,'operations':{'bad':'data'}})
        e=self.create(operations=[],additions=[{'kind':'area','source':'direx','name':'Inválida','coordinates':[[-44,-22],[-44,-22],[-44,-22]]}])
        with self.assertRaises(SituationError):self.decision(e,'enviar','adj')

    def test_blocked_prevents_movement_but_not_other_employment(self):
        target=self.target();self.approve(self.create(operations=[{'element_id':target['id'],'expected_revision':0,'action':'bloquear'}]))
        target=self.target();e=self.create(operations=[],additions=[{'kind':'layer','source':'direx','name':'Camada','coordinates':[]}])
        e=self.s.effect_update(self.people['adj'],e['id'],{'expected_revision':e['revision'],'employed':[{'element_id':target['id'],'expected_revision':target['revision']}]})
        self.approve(e)
        self.approve(self.create(operations=[{'element_id':target['id'],'expected_revision':target['revision'],'action':'recuperar','remaining_damage':10}]))
        self.assertEqual(self.target()['condition'],'bloqueado');self.assertIn('recuperado',self.target()['conditions']);self.assertEqual(self.target()['damage'],0)

    def test_moving_added_calunga_preserves_graphic_offset(self):
        self.approve(self.create(operations=[],additions=[{'kind':'point','source':'azul','name':'Nova tropa','coordinates':[[-44,-22]],'visual':[-43.9,-21.9]}]))
        item=next(e for e in self.s.catalog(self.people['ch']) if e['name']=='Nova tropa')
        self.approve(self.create(operations=[{'element_id':item['id'],'expected_revision':0,'action':'mover','destination':[-43,-21]}]))
        _,_,root=unpack(self.s.snapshot('azul')[0]);pm=next(pm for pm in root.iter(K+'Placemark') if read_data(pm).get('atl_id')==item['id'])
        visual=list(map(float,read_data(pm)['atl_visual'].split(',')))
        self.assertAlmostEqual(visual[0],-42.9);self.assertAlmostEqual(visual[1],-20.9)

    def test_confirmation_after_other_cell_damage_preserves_damage_and_approvals(self):
        t=self.target()
        cfm=self.decision(self.decision(self.create(operations=[{'element_id':t['id'],'expected_revision':0,'action':'confirmar'}]),'enviar','adj'),'aprovar','chief')
        with self.s.transaction() as db: db.execute("UPDATE roles SET cell='movimento e manobra' WHERE login='adj2'")
        self.approve(self.create(author='adj2',operations=[{'element_id':t['id'],'expected_revision':0,'action':'degradar','amount':10}]),author='adj2',first='sch',last='ch')
        cfm=self.decision(cfm,'aprovar','ch')
        self.assertEqual(cfm['status'],'efetivado');self.assertEqual(len(cfm['approvals']),2)
        self.assertEqual(self.target()['damage'],10);self.assertTrue(self.target()['confirmed'])
        self.assertEqual(cfm['operations'][0]['before']['damage'],10)
        self.assertEqual(cfm['operations'][0]['expected_revision'],1)
        self.assertEqual(cfm['operations'][0]['planned_revision'],0)

    def test_distinct_pending_effects_accumulate_on_same_troop(self):
        t=self.target();base={'element_id':t['id'],'expected_revision':0,'action':'degradar'}
        one=self.decision(self.decision(self.create(operations=[{**base,'amount':20}]),'enviar','adj'),'aprovar','chief')
        two=self.decision(self.decision(self.create(operations=[{**base,'amount':15}]),'enviar','adj'),'aprovar','chief')
        self.assertEqual(one['pending'],[]);self.assertEqual(two['pending'],[])
        self.decision(one,'aprovar','ch');self.decision(two,'aprovar','ch')
        self.assertEqual(self.target()['damage'],35);self.assertEqual(self.target()['revision'],2)

    def test_schedule_ignores_old_ack_and_adds_to_current_damage(self):
        future=datetime.now(timezone(timedelta(hours=-3)))+timedelta(hours=2)
        scheduled=self.approve(self.create(scheduled=future.isoformat()))
        with self.s.transaction() as db:
            scheduled['conflict_ack']=[{'effect_id':'old-other-event','revision':0}]
            db.execute('UPDATE effect_records SET body=? WHERE id=?',(json.dumps(scheduled),scheduled['id']))
        t=self.target();self.approve(self.create(operations=[{'element_id':t['id'],'expected_revision':0,'action':'degradar','amount':10}]))
        self.s.effects_due(future+timedelta(seconds=1));self.assertEqual(self.target()['damage'],30)
        current=next(e for e in self.s.effect_list(self.people['ch']) if e['id']==scheduled['id'])
        self.assertEqual(current['status'],'efetivado');self.assertEqual(current['operations'][0]['before']['damage'],10)

    def test_new_block_still_prevents_planned_movement_atomically(self):
        t=self.target();move=self.decision(self.decision(self.create(operations=[{'element_id':t['id'],'expected_revision':0,'action':'mover','destination':[-44,-22]}]),'enviar','adj'),'aprovar','chief')
        self.approve(self.create(operations=[{'element_id':t['id'],'expected_revision':0,'action':'bloquear'}]))
        with self.assertRaisesRegex(SituationError,'bloqueado'):self.decision(move,'aprovar','ch')
        self.assertEqual(self.target()['anchor'],[-45,-23]);self.assertEqual(self.target()['revision'],1)

    def test_independent_confirmation_in_structured_mode(self):
        self.s=Situation(self.root,self.s.assets,lambda:self.people,structured_map=True)
        self.test_confirmation_after_other_cell_damage_preserves_damage_and_approvals()
        self.assertEqual(len(self.s.map_exports(self.people['ch'])['jobs']),2)
