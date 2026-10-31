import io,json,sqlite3,unittest,zipfile
from copy import deepcopy
from unittest.mock import patch
from xml.etree import ElementTree as ET
import test_effect_workflow as fixture
from official_kmz import K,unpack,read_data
from scripts.import_official_layers import graft_empty_layer,import_layers

def incoming(name='Op Esp',occupied=True,asset=False,missing_style=False,missing_asset=False,duplicate=False):
 style='<Style id="s"><IconStyle><Icon><href>icon.png</href></Icon></IconStyle></Style>' if asset else ''
 reference='<styleUrl>#s</styleUrl>' if asset or missing_style else ''
 folders='<Folder><name>'+name+'</name>'
 if occupied:folders+=''.join(f'<Placemark><name>Nova {n}</name>{reference}<Point><coordinates>{-44-n*.1},-23,0</coordinates></Point></Placemark>' for n in range(2))
 folders+='</Folder>'
 if duplicate:folders+=folders
 output=io.BytesIO()
 with zipfile.ZipFile(output,'w') as z:
  z.writestr('doc.kml','<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>azul</name>'+style+folders+'</Document></kml>')
  if asset and not missing_asset:z.writestr('icon.png',b'fixture-png')
 return output.getvalue()

class LayerImportTests(unittest.TestCase):
 setUp=fixture.EffectTests.setUp
 tearDown=fixture.EffectTests.tearDown
 target=fixture.EffectTests.target
 create=fixture.EffectTests.create
 decision=fixture.EffectTests.decision
 approve=fixture.EffectTests.approve
 def baseline(self,source='azul'):
  with self.s.transaction() as db:return bytes(db.execute('SELECT data FROM baselines WHERE source=?',(source,)).fetchone()[0])
 def states(self):
  with self.s.transaction() as db:return self.s.current_elements(db)
 def test_01_graft_only_new_folder_keeps_old_ids(self):
  base=self.baseline();_,_,before=unpack(base);ids={read_data(pm).get('atl_id') for pm in before.iter(K+'Placemark')}
  output,records=graft_empty_layer(base,incoming(),'azul','Op Esp');_,_,after=unpack(output)
  self.assertEqual(len(records),2);self.assertTrue(ids.issubset({read_data(pm).get('atl_id') for pm in after.iter(K+'Placemark')}))
 def test_02_refuse_overwrite_populated_folder(self):
  base,_=graft_empty_layer(self.baseline(),incoming(),'azul','Op Esp')
  with self.assertRaisesRegex(ValueError,'já possui'):graft_empty_layer(base,incoming(),'azul','Op Esp')
 def test_03_missing_or_empty_donor_refused(self):
  for data in (incoming(name='Outra'),incoming(occupied=False)):
   with self.assertRaises(ValueError):graft_empty_layer(self.baseline(),data,'azul','Op Esp')
 def test_04_ambiguous_folder_and_unauthorized_source(self):
  with self.assertRaisesRegex(ValueError,'ambíguo'):graft_empty_layer(self.baseline(),incoming(duplicate=True),'azul','Op Esp')
  with self.assertRaises(ValueError):graft_empty_layer(self.baseline(),incoming(),'direx','Op Esp')
 def test_05_styles_and_resources_namespaced(self):
  output,_=graft_empty_layer(self.baseline(),incoming(asset=True),'azul','Op Esp');entries,_,root=unpack(output)
  paths=[n.text for n in root.iter(K+'href') if (n.text or '').startswith('layer-import/')];self.assertTrue(paths)
  for path in paths:self.assertEqual(entries[path],b'fixture-png')
  for ref in root.iter(K+'styleUrl'):
   if (ref.text or '').startswith('#import-'):self.assertTrue(any(n.get('id')==ref.text[1:] for n in root.iter()))
 def test_06_missing_style_or_resource_rejected(self):
  for data in (incoming(missing_style=True),incoming(asset=True,missing_asset=True)):
   with self.assertRaises(ValueError):graft_empty_layer(self.baseline(),data,'azul','Op Esp')
 def test_07_official_damage_history_and_other_sources_preserved(self):
  effect=self.approve(self.create());before=self.states();old_red=self.baseline('vermelho')
  result=import_layers(self.s,[('azul','Op Esp',incoming())],True);self.assertTrue(result['applied']);after=self.states()
  for identity,state in before.items():self.assertEqual(after[identity],state)
  self.assertEqual(self.baseline('vermelho'),old_red);self.assertEqual(len(after),len(before)+2);self.assertTrue(self.s.closed)
  updated=next(x for x in self.s.effect_list(self.people['adj']) if x['id']==effect['id']);self.assertEqual(updated['status'],'efetivado');self.assertEqual(updated['approvals'],effect['approvals'])
  self.assertTrue(list((self.root/'situation-backups').glob('*before-layer-import.sqlite3')))
 def test_08_publish_failure_rolls_back_both_layers(self):
  before=self.states();base=self.baseline()
  with patch.object(self.s,'_publish',side_effect=ValueError('falha simulada')):
   with self.assertRaises(ValueError):import_layers(self.s,[('azul','Op Esp',incoming()),('vermelho','Com Soc/Op Info/As Civ',incoming('Com Soc/Op Info/As Civ'))],True)
  self.assertEqual(self.states(),before);self.assertEqual(self.baseline(),base)
 def test_09_preview_does_not_mutate_and_repeat_not_duplicate(self):
  before=self.states();spec=[('azul','Op Esp',incoming())]
  self.assertFalse(import_layers(self.s,spec)['applied']);self.assertEqual(before,self.states())
  import_layers(self.s,spec,True);count=len(self.states())
  with self.assertRaises(ValueError):import_layers(self.s,spec,True)
  self.assertEqual(len(self.states()),count)
 def test_10_pending_effect_ids_remain_valid_for_approval(self):
  pending=self.decision(self.create(),'enviar','adj');before=deepcopy(pending['operations'])
  import_layers(self.s,[('azul','Op Esp',incoming()),('vermelho','Com Soc/Op Info/As Civ',incoming('Com Soc/Op Info/As Civ'))],True)
  pending=self.decision(pending,'aprovar','chief');self.assertEqual(pending['operations'],before)
  self.assertEqual(self.decision(pending,'aprovar','ch')['status'],'efetivado');self.assertEqual(self.target()['damage'],20)
if __name__=='__main__':unittest.main(verbosity=2)
