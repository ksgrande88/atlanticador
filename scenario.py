"""First-run setup for a standalone exercise."""
import json
import re
from html import escape

from auth import password_hash
from profiles import public_profile
from situation import SituationError, now


def prepare_directory(directory):
    directory.mkdir(parents=True, exist_ok=True)
    marker = directory / '.atlanticador-scenario'
    if not marker.is_file():
        if any(directory.iterdir()):
            raise ValueError('Escolha uma pasta de dados vazia para o novo cenário.')
        marker.touch(exist_ok=True)


def scenario_name(situation):
    with situation.transaction(write=False) as db:
        row = db.execute("SELECT value FROM meta WHERE key='scenario_name'").fetchone()
        return row['value'] if row else None


def create_scenario(situation, payload):
    name = payload.get('name')
    login = payload.get('username')
    password = payload.get('password')
    if not isinstance(name, str) or not 1 <= len(name.strip()) <= 100:
        raise SituationError('Informe um nome de até 100 caracteres para o cenário.')
    if not isinstance(login, str) or not re.fullmatch(r'[a-z0-9][a-z0-9_.-]{2,39}', login.strip().lower()):
        raise SituationError('Use de 3 a 40 letras sem acento, números, pontos, hífens ou sublinhados no login.')
    if not isinstance(password, str) or not 12 <= len(password) <= 128 or not password.strip():
        raise SituationError('Use uma senha de 12 a 128 caracteres.')
    name, login = name.strip(), login.strip().lower()
    with situation.transaction() as db:
        if db.execute("SELECT 1 FROM meta WHERE key='scenario_name'").fetchone():
            raise SituationError('Este cenário já foi criado.', 409)
        db.execute('CREATE TABLE IF NOT EXISTS profile_meta(key TEXT PRIMARY KEY,value TEXT NOT NULL)')
        db.execute('CREATE TABLE IF NOT EXISTS user_accounts(login TEXT PRIMARY KEY,body TEXT NOT NULL,assignments TEXT NOT NULL)')
        account = {
            'login': login, 'name': 'Administrador mestre', 'party': 'direx',
            'role': 'comandante', 'password_kind': 'personal', 'password_hash': password_hash(password),
        }
        db.execute('INSERT INTO user_accounts VALUES(?,?,?)', (login, json.dumps(account), '[]'))
        db.execute('INSERT INTO roles VALUES(?,?,?)', (login, 'ch_direx', ''))
        db.execute('INSERT INTO profile_meta VALUES(?,?)', ('migration_complete', now()))
        db.execute('INSERT INTO meta VALUES(?,?)', ('scenario_name', name))
        db.execute('INSERT INTO meta VALUES(?,?)', ('scenario_owner', login))
        situation.log(db, public_profile(account), 'criar_cenario')


def brand(name, shell):
    shell = shell.replace('DIREx AZUVER 2026', escape(name or 'Novo cenário'))
    shell = shell.replace('Pacificando o Atlântico Sul na AZUVER', 'Planejamento e condução de exercícios')
    shell = shell.replace('./assets/login/direx.png', '/assets/login/atlanticador.png').replace('alt="DIREx"', 'alt="Atlanticador"')
    shell = shell.replace('Carta de situação AZUVER', 'Carta de situação do exercício').replace('Versão 2.9', 'Versão 3.0')
    return shell.replace('</head>','<link rel="icon" href="/assets/login/atlanticador.png"></head>')


def page(name, shell, *, demo=False):
    # Reuse the real application shell; no session or operational data is exposed.
    shell = re.sub(r'<script\b[^>]*>.*?</script>', '', shell, flags=re.S)
    shell = brand(name, shell)
    # Entry routes can be nested (/demo/login); assets belong to the site root.
    shell = shell.replace('href="./', 'href="/').replace('src="./', 'src="/')
    config = json.dumps({'name': name,'demo':demo}, ensure_ascii=False).replace('<', '\\u003c')
    entry = '<link rel="stylesheet" href="/src/scenario-entry.css">'
    shell = shell.replace('</head>', entry + '</head>')
    scripts = '<script defer src="/vendor/leaflet/leaflet.js"></script><script type="module" src="/src/scenario-entry.mjs"></script>'
    return shell.replace('</body>', '<script id="scenario-entry-config" type="application/json">' + config + '</script>' + scripts + '</body>')
