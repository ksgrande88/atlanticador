"""Convert a zipped Shapefile into a bounded, read-only map preview."""
from io import BytesIO
import math
from pathlib import PurePosixPath
import re
from struct import error as StructError
from xml.etree import ElementTree as ET
from zipfile import BadZipFile, ZIP_DEFLATED, ZipFile

from situation import SituationError

MAX_ARCHIVE = 24 * 1024 * 1024
MAX_EXPANDED = 64 * 1024 * 1024
MAX_VERTICES = 150000
LATITUDE = 85.051129
KML = 'http://www.opengis.net/kml/2.2'
PALETTE = ('7dc2ef', 'a2d398', 'efc179', 'cfadf0', 'ed9eab', '7fd4ce', 'b2bcf0')


def archive_parts(payload):
    with ZipFile(BytesIO(payload)) as archive:
        infos = archive.infolist()
        if len(infos) > 200 or sum(info.file_size for info in infos) > MAX_EXPANDED:
            raise SituationError('O conteúdo descompactado excede o limite de 64 MB ou 200 arquivos.')
        groups = {}
        for info in infos:
            path = PurePosixPath(info.filename.replace('\\', '/'))
            extension = path.suffix.lower()
            if not info.is_dir() and extension in ('.shp', '.shx', '.dbf', '.prj', '.cpg'):
                files = groups.setdefault(str(path.with_suffix('')).casefold(), {})
                if extension in files:
                    raise SituationError('O ZIP contém componentes repetidos do Shapefile.')
                files[extension] = info
        datasets = [(key, files) for key, files in groups.items() if '.shp' in files]
        if len(datasets) != 1:
            raise SituationError('Inclua um único Shapefile por ZIP.')
        name, files = datasets[0]
        if not {'.shp', '.dbf', '.prj'} <= files.keys():
            raise SituationError('O ZIP precisa conter os arquivos .shp, .dbf e .prj com o mesmo nome.')
        return PurePosixPath(name).name, {key: archive.read(info) for key, info in files.items()}


def projection(wkt):
    upper = wkt.strip().upper()
    if 'MERCATOR_AUXILIARY_SPHERE' in upper or re.search(r'["\']3857["\']', upper):
        radius = 6378137

        def mercator(xs, ys, zs=None):
            return ([math.degrees(x / radius) for x in xs],
                    [math.degrees(math.atan(math.sinh(max(-4, min(4, y / radius))))) for y in ys])

        return mercator, 'Web Mercator'
    if upper.startswith(('GEOGCS[', 'GEOGCRS[')) and any(
        term in upper for term in ('SIRGAS', 'WGS_1984', 'WGS 84', 'WGS84')
    ):
        label = 'SIRGAS 2000' if 'SIRGAS' in upper else 'WGS84'
        return None, label
    raise SituationError('Projeção não suportada. Use WGS84, SIRGAS 2000 geográfico ou Web Mercator.')


def encoding(parts):
    text = parts.get('.cpg', b'').decode('ascii', errors='ignore').strip()
    if not text or text.upper() in ('UTF-8', 'UTF8', '65001'):
        return 'utf-8'
    if text.upper() in ('ANSI 1252', '1252', 'CP1252', 'WINDOWS-1252'):
        return 'cp1252'
    if text.upper() in ('ISO-8859-1', 'LATIN1'):
        return 'latin1'
    raise SituationError('Codificação DBF não suportada. Use UTF-8 ou Windows-1252.')


def tag(parent, name, value=None):
    child = ET.SubElement(parent, name)
    child.text = value
    return child


def text_value(value):
    return ''.join(char for char in str(value) if char.isprintable() or char in '\t\n\r')


def geometry_kml(parent, geometry):
    kind = geometry.geom_type

    def coords(node, points):
        tag(node, 'coordinates', ' '.join(f'{p[0]:.7f},{p[1]:.7f},0' for p in points))

    if kind in ('Point', 'LineString'):
        coords(tag(parent, kind), geometry.coords)
    elif kind == 'Polygon':
        polygon = tag(parent, 'Polygon')
        coords(tag(tag(polygon, 'outerBoundaryIs'), 'LinearRing'), geometry.exterior.coords)
        for ring in geometry.interiors:
            coords(tag(tag(polygon, 'innerBoundaryIs'), 'LinearRing'), ring.coords)
    elif kind.startswith('Multi') or kind == 'GeometryCollection':
        multi = tag(parent, 'MultiGeometry')
        for part in geometry.geoms:
            geometry_kml(multi, part)


def style(placemark, index):
    color = PALETTE[index % len(PALETTE)]
    abgr = color[4:] + color[2:4] + color[:2]
    kml_style = tag(placemark, 'Style')
    line = tag(kml_style, 'LineStyle')
    tag(line, 'color', 'ff' + abgr)
    tag(line, 'width', '2')
    tag(tag(kml_style, 'PolyStyle'), 'color', '80' + abgr)
    tag(tag(kml_style, 'IconStyle'), 'color', 'ff' + abgr)


def shapefile_preview(payload):
    try:
        import shapefile
        from shapely import coverage_is_valid, coverage_simplify, get_num_coordinates, make_valid
        from shapely.errors import GEOSException
        from shapely.geometry import box, shape
        from shapely.ops import transform
    except ImportError as error:
        raise SituationError('A importação de Shapefile requer pyshp e Shapely 2.1 no servidor.', 503) from error

    try:
        name, parts = archive_parts(payload)
        project, crs = projection(parts['.prj'].decode('utf-8-sig'))
        reader = shapefile.Reader(shp=BytesIO(parts['.shp']), dbf=BytesIO(parts['.dbf']),
                                  encoding=encoding(parts), encodingErrors='strict')
        if len(reader) > 4000:
            raise SituationError('O Shapefile pode ter até 4.000 registros por prévia.')
        map_bounds = box(-180, -LATITUDE, 180, LATITUDE)
        geometries, attributes = [], []
        for entry in reader.iterShapeRecords():
            if entry.shape.shapeType == shapefile.NULL:
                continue
            geom = shape(entry.shape.__geo_interface__)
            if project:
                geom = transform(project, geom)
            if not geom.is_valid:
                geom = make_valid(geom)
            if not map_bounds.covers(geom):
                geom = geom.intersection(map_bounds)
            if not geom.is_empty:
                geometries.append(geom)
                attributes.append(entry.record.as_dict())
        if not geometries:
            raise SituationError('O Shapefile não contém feições dentro do mapa.')
        before = int(sum(get_num_coordinates(geometries)))
        coverage = all(g.geom_type in ('Polygon', 'MultiPolygon') for g in geometries) and coverage_is_valid(geometries)
        for tolerance in (.001, .002, .004, .008, .016, .032):
            simplified = (coverage_simplify(geometries, tolerance) if coverage else
                          [g.simplify(tolerance, preserve_topology=True) for g in geometries])
            after = int(sum(get_num_coordinates(simplified)))
            if after <= MAX_VERTICES:
                break
        else:
            raise SituationError('A geometria continua densa demais para a prévia. Divida a base em arquivos menores.')

        root = ET.Element('kml', xmlns=KML)
        document = tag(root, 'Document')
        tag(document, 'name', text_value(name))
        for i, (geom, values) in enumerate(zip(simplified, attributes), 1):
            labels = {key.upper(): value for key, value in values.items()}
            title = next((labels[key] for key in ('NM_UF', 'NM_MUN', 'COUNTRY', 'NOME', 'NAME', 'SIGLA_UF')
                          if labels.get(key)), f'Feição {i}')
            pm = tag(document, 'Placemark')
            tag(pm, 'name', text_value(title)[:120])
            description = '\n'.join(f'{key}: {value}' for key, value in values.items() if value is not None)
            tag(pm, 'description', text_value(description)[:10000])
            style(pm, i)
            geometry_kml(pm, geom)
        result = BytesIO()
        with ZipFile(result, 'w', ZIP_DEFLATED) as archive:
            archive.writestr('doc.kml', ET.tostring(root, encoding='utf-8', xml_declaration=True))
        return result.getvalue(), {'records': len(geometries), 'before': before, 'after': after,
                                   'tolerance': tolerance, 'crs': crs, 'coverage': bool(coverage)}
    except (BadZipFile, UnicodeError, shapefile.ShapefileException, GEOSException, StructError,
            ValueError, OSError, NotImplementedError, RuntimeError, OverflowError) as error:
        raise SituationError('Não foi possível interpretar o Shapefile. Confira o ZIP, a projeção e o DBF.') from error
