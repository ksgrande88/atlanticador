"""Initial KMZ sources managed by the administrator of a standalone scenario."""
import hashlib
import json
import zipfile
from xml.etree.ElementTree import ParseError

from official_kmz import index_baseline
from military_initial import merge_batch, validated_batch
from situation import SituationError, now
from sources import SOURCE_IDS, SourceStore

DEFAULT_NAMES = {'azul': 'País Azul', 'vermelho': 'País Vermelho', 'direx': 'DIREx'}


class ScenarioSources(SourceStore):
    def __init__(self, situation):
        super().__init__(situation.directory)
        self.official = situation
        with situation.transaction() as db:
            db.execute("""CREATE TABLE IF NOT EXISTS scenario_sources (
                source TEXT PRIMARY KEY, data BLOB NOT NULL, version TEXT NOT NULL,
                count INTEGER NOT NULL, updated_at TEXT NOT NULL)""")

    def names(self):
        with self.official.transaction(write=False) as db:
            row = db.execute("SELECT value FROM meta WHERE key='scenario_country_names'").fetchone()
            return {**DEFAULT_NAMES, **(json.loads(row['value']) if row else {})}

    def status(self):
        names = self.names()
        if self.official.closed:
            return [{**item, 'name': names[item['id']]} for item in self.official.sources_status()]
        with self.official.transaction(write=False) as db:
            rows = {row['id']: dict(row) for row in db.execute(
                'SELECT source AS id, version, count, updated_at FROM scenario_sources'
            )}
        return [
            {**rows.get(key, {}), 'id': key, 'name': names[key], 'interval': self.interval,
             'status': 'ok' if key in rows else 'waiting', 'time_kind': 'received'}
            for key in SOURCE_IDS
        ]

    def snapshot(self, key):
        if self.official.closed:
            return self.official.snapshot(key)
        with self.official.transaction(write=False) as db:
            row = db.execute('SELECT data, version FROM scenario_sources WHERE source=?', (key,)).fetchone()
            return (row['data'], row['version']) if row else None

    def require_setup(self, db, user):
        actor = self.official.actor(db, user)
        if actor['function'] != 'ch_direx':
            raise SituationError('Configuração reservada ao administrador do exercício.', 403)
        if self.official.closed_in(db):
            raise SituationError('A situação inicial já foi fechada.', 409)
        return actor

    def set_names(self, user, data):
        names = {}
        for key in ('azul', 'vermelho'):
            value = data.get(key)
            if not isinstance(value, str) or not 1 <= len(value.strip()) <= 60 or not value.strip().isprintable():
                raise SituationError('Informe um nome de até 60 caracteres para cada país.')
            names[key] = value.strip()
        if names['azul'].casefold() == names['vermelho'].casefold():
            raise SituationError('Use nomes distintos para os dois países.')
        with self.official.transaction() as db:
            actor = self.require_setup(db, user)
            db.execute('INSERT OR REPLACE INTO meta VALUES(?,?)',
                       ('scenario_country_names', json.dumps(names, ensure_ascii=False)))
            self.official.log(db, actor, 'configurar_paises', countries=names)
        return names

    def import_kmz(self, user, source, payload):
        try:
            indexed, records = index_baseline(payload, source)
            if not records:
                raise ValueError('KMZ sem geometrias reconhecidas.')
        except (ValueError, ParseError, OSError, RuntimeError, NotImplementedError, zipfile.BadZipFile) as error:
            raise SituationError('O KMZ é inválido ou contém geometrias incompatíveis.') from error
        version = hashlib.sha256(indexed).hexdigest()
        with self.lock, self.official.transaction() as db:
            actor = self.require_setup(db, user)
            current = db.execute('SELECT version FROM scenario_sources WHERE source=?', (source,)).fetchone()
            if not current or current['version'] != version:
                db.execute('INSERT OR REPLACE INTO scenario_sources VALUES(?,?,?,?,?)',
                           (source, indexed, version, len(records), now()))
                self.official.log(db, actor, 'importar_base_cenario',
                                  source=source, version=version, count=len(records))
        return {'version': version, 'count': len(records)}

    def import_troops(self, user, source, payload):
        with self.official.transaction(write=False) as db:
            self.require_setup(db, user)
        prepared = validated_batch(payload, source)
        with self.lock, self.official.transaction() as db:
            actor = self.require_setup(db, user)
            previous = db.execute('SELECT data,version FROM scenario_sources WHERE source=?', (source,)).fetchone()
            try:
                indexed, records = merge_batch(previous['data'] if previous else None, source, prepared)
            except (ValueError, ParseError, OSError, RuntimeError, zipfile.BadZipFile) as error:
                raise SituationError('Não foi possível incorporar as tropas à base inicial. Confira os limites do KMZ.') from error
            version = hashlib.sha256(indexed).hexdigest()
            if not previous or previous['version'] != version:
                db.execute('INSERT OR REPLACE INTO scenario_sources VALUES(?,?,?,?,?)',
                           (source, indexed, version, len(records), now()))
                self.official.log(db, actor, 'importar_tropas_cenario', source=source,
                                  batch=prepared[0], count=len(prepared[3]), version=version)
        return {'version': version, 'units': len(prepared[3])}
