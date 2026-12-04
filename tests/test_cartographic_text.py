import unittest
from xml.etree import ElementTree as ET
from norm_symbols import validate_geometry
from effect_kmz import calunga_svg, addition_pm


class TextTests(unittest.TestCase):
    def item(self):
        return dict(id='text-fixture', kind='point', name='Reserva', source='direx',
                    coordinates=[[-43, -23]], style=dict(textContent='Reserva <A>\n2ª linha',
                    textFont='Georgia', textSize=30, color='#cc3300', opacity=.6))

    def test_text_survives_official_export(self):
        item=self.item()
        validate_geometry(item)
        svg=ET.fromstring(calunga_svg(item))
        self.assertEqual([e.text for e in svg.iter() if e.tag.endswith('text')],
                         ['Reserva <A>', '2ª linha'])
        parent=ET.Element('Document'); entries={}
        addition_pm(parent,item,entries)
        xml=ET.tostring(parent,encoding='unicode')
        self.assertIn('atl_command_style',xml)
        self.assertNotIn('atl_calunga',xml)
        self.assertIn('text-fixture.svg',xml)
        self.assertEqual(len(entries),1)

    def test_bold_and_spacing_survive_official_export(self):
        item=self.item();item['style'].update(textBold=True,textSpacing=1.8)
        validate_geometry(item)
        svg=ET.fromstring(calunga_svg(item));group=next(e for e in svg.iter() if e.tag.rsplit('}',1)[-1]=='g')
        self.assertEqual(group.attrib['font-weight'],'700')
        text=[e for e in svg.iter() if e.tag.endswith('text')]
        self.assertEqual(float(text[1].attrib['y'])-float(text[0].attrib['y']),54)

    def test_invalid_text_is_rejected(self):
        for key,value in [('textContent',' '),('textContent','a'*1001),
                          ('textFont','untrusted-font'),('textBold','yes'),('textSpacing',0),('textSpacing',float('inf')),('textSize',0),('textSize',float('nan'))]:
            item=self.item();item['style'][key]=value
            with self.subTest(key=key,value=str(value)[:20]), self.assertRaises(ValueError):
                validate_geometry(item)


if __name__=='__main__':
    unittest.main()
