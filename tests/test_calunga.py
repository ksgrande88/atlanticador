import unittest
from calunga import identify,normalize_calunga,passive_svg,catalog
from effect_kmz import calunga_svg

def spec(**changes):
    return {'symbol_set':'10','symbol_code':'12110000','echelon_code':'16','modifier1':'00','modifier2':'00','transversal':'3','designation':'33','subordination':'2','ftpc':'0',**changes}

SVG='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160"><path d="M0 0L1 1"/><text x="5" y="145">33</text></svg>'

class CalungaTests(unittest.TestCase):
    def test_structured_name_and_sidc(self):
        self.assertEqual(identify(spec())['name'],'33º BIMec')
        self.assertEqual(identify(spec(transversal='0',modifier2='19',echelon_code='18',designation='2'))['name'],'2ª Bda L')
        self.assertEqual(identify(spec(transversal='2'))['name'],'33º BIMtz')
        self.assertEqual(identify(spec(ftpc='2'))['name'],'FT 33º BIMec')
        self.assertEqual(identify(spec())['sidc'],'100310001612110000000760003072')
        self.assertEqual(len(identify(spec(modifier2='9903'))['sidc']),30)

    def test_catalog_and_identity_validation(self):
        self.assertEqual(sum(len(x['symbols']) for x in catalog()['sets']),497)
        for changes in ({'subordination':'2 DE'},{'symbol_code':'99999999'},{'modifier2':'99'},{'ftpc':'9'},{'designation':''}):
            with self.assertRaises(ValueError):identify(spec(**changes))

    def test_server_forms_name_and_preserves_passive_svg(self):
        item=normalize_calunga({'kind':'point','name':'Nome adulterado','calunga':spec(),'symbol_svg':SVG,'hostile_symbol_svg':SVG,'source':'azul'})
        self.assertEqual(item['name'],'33º BIMec');self.assertEqual(item['symbol_ratio'],1.25)
        self.assertEqual(calunga_svg(item),SVG)
        self.assertIn('<text',item['symbol_svg'])

    def test_active_svg_is_rejected(self):
        invalid=[SVG.replace('<path','<script'),SVG.replace('<path','<path onclick="alert(1)"'),SVG.replace('<path','<path fill="url(https://example.com)"'),SVG.replace('<path','<foreignObject'),SVG.replace('<svg','<!DOCTYPE svg><svg'),SVG.replace('200 160','NaN 160')]
        for svg in invalid:
            with self.assertRaises(ValueError):passive_svg(svg)
        with self.assertRaises(ValueError):normalize_calunga(None)
        with self.assertRaises(ValueError):normalize_calunga({'kind':'point','symbol_svg':SVG})
        with self.assertRaises(ValueError):passive_svg('<?xml-stylesheet href="https://example.com/"?>'+SVG)
