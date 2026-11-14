"""Build a scenario's initial troop layers from validated CSV compositions."""
import hashlib
import math
import re
from xml.etree import ElementTree as ET

from calunga import identify, passive_svg
from official_kmz import K, index_baseline, pack, read_data, set_data, tag, unpack
from situation import SituationError

MAX_MILITARY_BODY = 20 * 1024 * 1024
UNIT_ID = re.compile(r'[a-z0-9][a-z0-9_.-]{0,49}')


def bounded(value, low, high):
    if type(value) not in (float, int) or not low <= value <= high or not math.isfinite(value):
        raise ValueError('Posição ou estilo fora dos limites.')
    return value


def coordinate(value):
    if not isinstance(value, list) or len(value) != 2:
        raise ValueError('Informe longitude e latitude.')
    return ','.join(str(x) for x in (bounded(value[0], -180, 180),
                                    bounded(value[1], -85.051129, 85.051129)))


def validated_batch(payload, source):
    name, units = payload.get('name'), payload.get('units')
    if not isinstance(name, str) or not 1 <= len(name.strip()) <= 120 or not name.strip().isprintable():
        raise SituationError('Informe um nome para o lote de tropas.')
    if not isinstance(units, list) or not 1 <= len(units) <= 200:
        raise SituationError('O lote deve ter de 1 a 200 unidades.')
    batch = hashlib.sha256(name.strip().casefold().encode()).hexdigest()[:32]
    folder = ET.Element(K + 'Folder')
    tag(folder, 'name', 'Tropas · ' + name.strip())
    set_data(folder, 'atl_military_batch', batch)
    assets, ids = {}, set()
    for i, item in enumerate(units, 1):
        try:
            identity = item.get('id') if isinstance(item, dict) else None
            if not isinstance(identity, str) or not UNIT_ID.fullmatch(identity) or identity in ids:
                raise ValueError('Identificador inválido ou repetido.')
            spec = item.get('calunga')
            symbol = identify(spec)
            svg, _ = passive_svg(item.get('svg'))
            hostile_svg = item.get('hostile_svg')
            if hostile_svg is not None:
                hostile_svg, _ = passive_svg(hostile_svg)
            display_name = item.get('name', symbol['name'])
            if not isinstance(display_name, str) or not 1 <= len(display_name) <= 120 or not display_name.isprintable():
                raise ValueError('Nome da unidade inválido.')
            location = coordinate(item.get('position'))
            visual = coordinate(item['visual']) if item.get('visual') is not None else None
            size = bounded(item.get('size'), 8, 160)
            rotation = bounded(item.get('rotation'), -360, 360)
        except ValueError as error:
            raise SituationError(f'Unidade {i}: {error}') from error
        ids.add(identity)
        pm = tag(folder, 'Placemark')
        tag(pm, 'name', display_name)
        sidc = '1006' + symbol['sidc'][4:] if source == 'vermelho' else symbol['sidc']
        tag(pm, 'description', f'Unidade {identity} · SIDC {sidc}')
        set_data(pm, 'atl_military_id', identity)
        set_data(pm, 'atl_calunga', '1')
        if spec['symbol_set'] == '10':
            set_data(pm, 'atl_ground_frame', '1')
        if visual:
            set_data(pm, 'atl_visual', visual)
        style = tag(pm, 'Style')
        icon = tag(style, 'IconStyle')
        tag(icon, 'scale', str(size / 32))
        tag(icon, 'heading', str(rotation))
        tag(tag(style, 'LabelStyle'), 'scale', '0')
        path = f'atl-troops-{batch}-{identity}.svg'
        assets[path] = svg.encode()
        if hostile_svg is not None:
            hostile_path = path.removesuffix('.svg') + '-hostil.svg'
            assets[hostile_path] = hostile_svg.encode()
            set_data(pm, 'atl_hostile_icon', hostile_path)
        tag(tag(icon, 'Icon'), 'href', path)
        tag(tag(pm, 'Point'), 'coordinates', location + ',0')
    return batch, folder, assets, ids


def merge_batch(previous, source, prepared):
    batch, folder, assets, ids = prepared
    if previous:
        entries, name, root = unpack(previous)
    else:
        entries, name, root = {}, 'doc.kml', ET.Element(K + 'kml')
    document = root.find(K + 'Document')
    if document is None:
        document = ET.SubElement(root, K + 'Document')
        tag(document, 'name', source)
    previous_folder = next((node for node in document.findall(K+'Folder')
                            if read_data(node).get('atl_military_batch') == batch), None)
    if previous_folder is not None:
        insert_at = list(document).index(previous_folder)
        document.remove(previous_folder)
    else:
        insert_at = len(document)
    for pm in root.iter(K+'Placemark'):
        duplicate = read_data(pm).get('atl_military_id')
        if duplicate in ids:
            raise SituationError(f'A unidade {duplicate} já pertence a outro lote deste partido.', 409)
    parent_path = name.rpartition('/')[0]
    prefix = f'{parent_path}/' if parent_path else ''
    if previous_folder is not None:
        old_icons = [icon.text for icon in previous_folder.iter(K + 'href')]
        old_icons.extend(read_data(pm).get('atl_hostile_icon') for pm in previous_folder.iter(K+'Placemark'))
        for icon in filter(None, old_icons):
            path = prefix + icon
            if path.startswith(prefix + f'atl-troops-{batch}-'):
                entries.pop(path, None)
    for icon, svg in assets.items():
        path = prefix + icon
        if path in entries:
            raise SituationError('O nome de um arquivo do lote já existe na base.', 409)
        entries[path] = svg
    document.insert(insert_at, folder)
    return index_baseline(pack(entries, name, root), source)
