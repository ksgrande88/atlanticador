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
        situation.log(db, public_profile(account), 'criar_cenario')


def page(name):
    title = escape(name) if name else 'Criar cenário'
    name_field = '<label>Nome do cenário<input name="name" required maxlength="100"></label>' if not name else ''
    explanation = 'Defina o login e a senha do administrador mestre.' if not name else 'Entre com sua conta do exercício.'
    button = 'Entrar' if name else 'Criar cenário'
    autocomplete = 'current-password' if name else 'new-password'
    minimum = '' if name else 'minlength="12"'
    endpoint = '/api/login' if name else '/api/scenario/setup'
    destination = '/mapa' if name else '/'
    return f"""<!doctype html>
<html lang="pt-BR">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} · Atlanticador</title>
<style>
body {{margin:0; background:#eef3f7; color:#172b43; font:1rem system-ui,sans-serif}}
main {{max-width:28rem; margin:8vh auto; padding:2rem; background:white; border-radius:12px}}
h1 {{margin:.5rem 0}} label {{display:grid; gap:.35rem; margin-top:1rem}}
input,button {{font:inherit; border:1px solid #718095; border-radius:5px; padding:.65rem}}
button {{margin-top:1.25rem; color:white; background:#1d466d; cursor:pointer}}
[role=alert] {{color:#9e2929}}
[hidden] {{display:none}}
</style>
<main>
<strong>ATLANTICADOR</strong>
<h1>{title}</h1>
<p>{explanation}</p>
<form method="post">
{name_field}
<label>Login<input name="username" autocomplete="username" required maxlength="100"></label>
<label>Senha<input name="password" type="password" autocomplete="{autocomplete}" required {minimum} maxlength="128"></label>
<button>{button}</button>
<p role="alert"></p>
</form>
</main>
<script>
const form = document.querySelector('form');
const button = form.querySelector('button');
const message = form.querySelector('[role=alert]');
let csrf = '';
form.addEventListener('submit', async event => {{
    event.preventDefault();
    button.disabled = true;
    message.textContent = '';
    try {{
        const response = await fetch(csrf ? '/api/password/change' : '{endpoint}', {{
            method: 'POST',
            headers: {{'Content-Type': 'application/json', ...(csrf && {{'X-CSRF-Token': csrf}})}},
            body: JSON.stringify(Object.fromEntries(new FormData(form)))
        }});
        const result = await response.json();
        if (!response.ok) throw Error(result.error);
        if (result.password_change_required) {{
            csrf = result.csrf;
            form.elements.username.closest('label').hidden = true;
            form.elements.username.disabled = true;
            const password = form.elements.password;
            password.value = '';
            password.autocomplete = 'new-password';
            password.minLength = 8;
            password.closest('label').firstChild.textContent = 'Nova senha';
            document.querySelector('main > p').textContent = 'Troque a senha inicial para entrar no exercício.';
            button.textContent = 'Salvar nova senha';
            button.disabled = false;
            password.focus();
            return;
        }}
        location.replace('{destination}');
    }} catch (error) {{
        message.textContent = error.message;
        button.disabled = false;
    }}
}});
</script>
</html>"""
