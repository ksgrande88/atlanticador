"""Public structured templates for explicitly confirmed adversary features only."""
import base64
import math
import struct
from pathlib import PurePosixPath
from official_kmz import K, unpack, read_data, coordinate_lists, anchor


def templates(data):
    files, name, root = unpack(data)
    styles = {n.get('id'): n for n in root.iter() if n.get('id')}
    external = {}

    def resolve(ref, seen=()):
        if not ref.startswith('#') or ref in seen:
            return []
        node = styles.get(ref[1:])
        if node is None:
            return []
        if node.tag == K+'Style':
            return [node]
        if node.tag == K+'StyleMap':
            pairs = node.findall(K+'Pair')
            pair = next((p for p in pairs if p.findtext(K+'key') == 'normal'), None)
            if pair is None:pair = next((p for p in pairs if p.findtext(K+'key') == 'highlight'), None)
            if pair is not None:
                return resolve(pair.findtext(K+'styleUrl', ''), (*seen, ref)) + list(pair.findall(K+'Style'))
        return []

    def asset(href, identity):
        path = str(PurePosixPath(name).parent / href)
        raw = files.get(path)
        if raw is not None:
            if len(raw) > 2*1024*1024:
                raise ValueError('Símbolo confirmado excede 2 MB.')
            if path.lower().endswith('.svg'):
                return {'type': 'svg', 'data': raw.decode('utf-8')}
            if raw.startswith(b'\x89PNG\r\n\x1a\n') and len(raw) >= 24:
                w, h = struct.unpack('>II', raw[16:24])
                if not w or not h or w*h > 16000000:
                    raise ValueError('Símbolo confirmado excede dimensões permitidas.')
                return {'type': 'png', 'data': 'data:image/png;base64,'+base64.b64encode(raw).decode(), 'ratio': w/h, 'monochrome': False}
            return None
        if href.startswith(('https://', 'http://')):
            external[identity] = href
            return {'type': 'png', 'data': '/api/map-symbol/'+identity, 'ratio': 1, 'monochrome': False}
        return None

    parents={child:parent for parent in root.iter() for child in parent}
    result = {}
    for pm in root.iter(K+'Placemark'):
        meta = read_data(pm)
        identity = meta.get('atl_id')
        if not identity:
            continue
        selected = resolve(pm.findtext(K+'styleUrl', '')) + list(pm.findall(K+'Style'))
        settings = {}
        for style in selected:
            for part, prefix in [('LineStyle', 'line'), ('PolyStyle', 'poly'), ('IconStyle', 'icon'), ('LabelStyle', 'label')]:
                node = style.find(K+part)
                if node is None:
                    continue
                for child in node:
                    settings[prefix+child.tag.split('}')[-1]] = (child.text or '').strip()
                icon = node.find(K+'Icon/'+K+'href')
                if icon is not None:
                    settings['href'] = icon.text or ''

        def number(key, default):
            try:
                value = float(settings[key])
                return value if math.isfinite(value) else default
            except (KeyError, ValueError):
                return default

        def color(key, default):
            text = settings.get(key, '')
            try:
                if len(text) == 8:
                    int(text, 16)
                    return '#'+text[6:8]+text[4:6]+text[2:4], int(text[:2], 16)/255
            except ValueError:
                pass
            return default, 1

        parts = []
        for geom in pm.iter():
            kind = {'Point': 'point', 'LineString': 'line', 'Polygon': 'area'}.get(geom.tag.split('}')[-1])
            if not kind:
                continue
            geometry = coordinate_lists(geom)
            if not geometry:
                continue
            if kind == 'area':
                geometry = [ring[:-1] if len(ring)>1 and ring[0]==ring[-1] else ring for ring in geometry]
            stroke, opacity = color('iconcolor' if kind=='point' else 'linecolor', '#ffffff')
            fill, alpha = color('polycolor', '#ffffff')
            style = {'custom': True, 'symbol': 'circle', 'color': stroke, 'opacity': opacity, 'fill': fill, 'fillOpacity': alpha, 'width': max(1, min(100, number('linewidth', 1))), 'outline': (kind!='area' or settings.get('polyoutline')!='0') and number('linewidth', 1)>0, 'fillEnabled': settings.get('polyfill')!='0', 'rotation': number('iconheading', 0), 'labelColor': color('labelcolor', '#162638')[0], 'labelOpacity': color('labelcolor', '#162638')[1], 'labelScale': max(0, min(10, number('labelscale', 1))), 'sizeMode': 'screen', 'screenSize': max(0, min(320, 32*number('iconscale', 1)))}
            if kind == 'point':
                image = asset(settings.get('href', ''), identity)
                if image:
                    style.update(symbol='image', image=image)
                    hostile = asset(meta.get('atl_hostile_icon', ''), identity) if meta.get('atl_hostile_icon') else None
                    if hostile:
                        image['hostile'] = hostile
                style['calunga'] = meta.get('atl_calunga')=='1'
            if meta.get('atl_dash'):
                style['dash'] = '7 5'
            if meta.get('atl_arrows'):
                style['arrows'] = meta['atl_arrows']
            parts.append({'kind': kind, 'geometry': geometry, 'style': style})
        if parts:
            item = {'id': identity, 'name': pm.findtext(K+'name', 'Feição'), 'anchor': anchor(coordinate_lists(pm)), 'parts': parts}
            path=[];parent=parents.get(pm)
            while parent is not None:
                if parent.tag in (K+'Document',K+'Folder'):path.append(parent.findtext(K+'name','Camada'))
                parent=parents.get(parent)
            item['path']=list(reversed(path))
            if meta.get('atl_visual'):
                item['visual'] = list(map(float, meta['atl_visual'].split(',')))
            result[identity] = item
    return result, external
