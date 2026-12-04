import unittest
from xml.etree import ElementTree as ET
from test_effect_workflow import EffectTests
from official_kmz import unpack,K,read_data
from norm_symbols import validate_geometry
from situation import SituationError

class ConventionTests(unittest.TestCase):
    def setUp(self):
        self.fixture=EffectTests();self.fixture.setUp()
    def tearDown(self):self.fixture.tearDown()
    def test_approved_norm_point_and_area_hole_survive_official_snapshot(self):
        area={'kind':'area','name':'Área com recorte','source':'azul','coordinates':[[-44,-22],[-43,-22],[-43,-21],[-44,-21]],'holes':[[[-43.8,-21.8],[-43.2,-21.8],[-43.2,-21.2],[-43.8,-21.2]]],'style':{'fill':'#237e36','fillOpacity':.3,'normHatch':'cross'}}
        point={'kind':'point','name':'P Coord 1','source':'azul','coordinates':[[-43.5,-21.5]],'norm_symbol':'coordination','style':{'color':'#123456'},'command_layer_id':'manobra','command_layer_name':'Manobra'}
        e=self.fixture.create(operations=[],additions=[area,point]);e=self.fixture.s.effect_update(self.fixture.people['adj'],e['id'],{'expected_revision':e['revision'],'categories':['command']});approved=self.fixture.approve(e)
        self.assertEqual(approved['status'],'efetivado')
        entries,_,root=unpack(self.fixture.s.snapshot('azul')[0]);pm=next(pm for pm in root.iter(K+'Placemark') if pm.findtext(K+'name')=='Área com recorte');self.assertEqual(len(pm.findall('.//'+K+'innerBoundaryIs')),1)
        marker=next(pm for pm in root.iter(K+'Placemark') if pm.findtext(K+'name')=='P Coord 1');self.assertEqual(read_data(marker)['atl_norm_symbol'],'coordination');self.assertNotIn('atl_calunga',read_data(marker));asset=entries[marker.findtext('.//'+K+'href')].decode();self.assertIn('<circle',asset);self.assertIn('M11 11L37 37',asset)
        with self.fixture.s.transaction() as db:state=next(x for x in self.fixture.s.current_elements(db).values() if x['name']=='Área com recorte')
        self.assertEqual(len(state['geometry']),2)
    def test_rejects_unknown_symbols_and_invalid_holes_without_touching_schema(self):
        with self.assertRaises(ValueError):validate_geometry({'kind':'point','coordinates':[[0,0]],'norm_symbol':'unknown'})
        with self.assertRaises(ValueError):validate_geometry({'kind':'area','coordinates':[[0,0],[1,0],[1,1]],'holes':[[[0,0],[1,float('nan')],[1,1]]]})
        with self.assertRaises(SituationError):self.fixture.create(operations=[],additions=[{'kind':'point','name':'Inválido','source':'azul','coordinates':[[0,0]],'norm_symbol':'unknown'}])
