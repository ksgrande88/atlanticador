"""Review/apply the supplied private roster; never enables or invents credentials."""
from pathlib import Path as _ScriptPath
import sys as _ScriptSys
PROJECT_ROOT = _ScriptPath(__file__).resolve().parent.parent
_ScriptSys.path.insert(0, str(PROJECT_ROOT))
from contextlib import closing
import argparse
from collections import Counter
from datetime import datetime, timezone
import json
from pathlib import Path
import sqlite3
from profiles import normalized, rank_key, party_of, FUNCTION_ROLES


def build_accounts(legacy, assignments, functions):
    groups = {}
    for row in assignments:
        if row['party'] not in ('azul', 'vermelho', 'direx', 'tutor') or row['role'] not in ('adjunto', 'chefe', 'comandante', 'leitor'):
            raise ValueError('Vínculo inválido na relação nominal.')
        key = (rank_key(row['rank']), normalized(row['name']), normalized(row['school'].replace('AFIN', '').strip()))
        groups.setdefault(key, []).append(row)
    accounts = []; used = set(); warnings = []
    for old in legacy:
        account = dict(old); party = party_of(old)
        matches = [(key, rows) for key, rows in groups.items()
                   if key[0] == rank_key(old['rank'])
                   and (key[1] == normalized(old['name']) or normalized(old['login']) == key[0] + key[1])
                   and any(r['party'] == party for r in rows)]
        rows = matches[0][1] if len(matches) == 1 else []
        if len(matches) == 1:
            used.add(matches[0][0])
        else:
            warnings.append({'login': old['login'], 'reason': 'Correspondência nominal exige revisão.'})
        primary = next((r for r in rows if r['party'] == party), {})
        account.update(party=party, role=FUNCTION_ROLES.get(functions.get(old['login']), primary.get('role', 'leitor')) if party == 'direx' else primary.get('role', 'leitor'), assignments=rows)
        if primary:
            account.update({k: primary[k] for k in ('name', 'structure', 'section', 'title', 'school', 'aqs')})
        if party == 'tutor': account['role'] = 'leitor'
        accounts.append(account)
    logins = {a['login'] for a in accounts}
    for key, rows in groups.items():
        if key in used: continue
        parties = {r['party'] for r in rows}
        primary = rows[0]; login = key[0] + key[1]
        if login in logins:
            base = login + normalized(primary['school']); login = base; index = 2
            while login in logins: login = base + str(index); index += 1
            warnings.append({'login': login, 'reason': 'Login homônimo; conferir identidade antes de habilitar.'})
        logins.add(login)
        account = {k: primary[k] for k in ('name', 'rank', 'school', 'aqs', 'structure', 'section', 'title', 'party', 'role')}
        account.update(login=login, enabled=False, assignments=rows, provisioning_status='sem_credencial')
        if len(parties) > 1:
            account.update(party=None, role='leitor', provisioning_status='vinculo_a_confirmar')
            warnings.append({'login': login, 'reason': 'Mais de um partido; escolher vínculo antes de habilitar.'})
        accounts.append(account)
    return accounts, warnings


def migrate(data_dir, roster, apply=False):
    data_dir = Path(data_dir); database = data_dir / 'situation.sqlite3'
    legacy = json.loads((data_dir / 'accounts.json').read_text(encoding='utf-8'))['accounts']
    functions = {}
    if database.exists():
        with closing(sqlite3.connect(database.resolve().as_uri() + '?mode=ro', uri=True)) as db:
            if db.execute("SELECT 1 FROM sqlite_master WHERE name='profile_meta'").fetchone():
                if db.execute("SELECT 1 FROM profile_meta WHERE key='migration_complete'").fetchone():
                    raise ValueError('Cadastro já migrado. Não substituir alterações posteriores por uma reimportação.')
            if db.execute("SELECT 1 FROM sqlite_master WHERE name='roles'").fetchone():
                functions = dict(db.execute('SELECT login,function FROM roles'))
    rows = json.loads(Path(roster).read_text(encoding='utf-8'))['assignments']
    accounts, warnings = build_accounts(legacy, rows, functions)
    report = {'people': len(accounts), 'assignments': len(rows), 'parties': dict(Counter(a['party'] for a in accounts)),
              'preserved_credentials': sum(bool(a.get('password_hash')) for a in accounts),
              'disabled': sum(not a.get('enabled', True) for a in accounts), 'warnings': warnings}
    if not apply: return report
    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
    backup = data_dir / 'profile-migration-backups' / stamp; backup.mkdir(parents=True)
    (backup / 'accounts.json').write_bytes((data_dir / 'accounts.json').read_bytes())
    if database.exists():
        with closing(sqlite3.connect(database)) as source, closing(sqlite3.connect(backup / database.name)) as target:
            source.backup(target)
    with closing(sqlite3.connect(database)) as db, db:
        db.execute('CREATE TABLE IF NOT EXISTS profile_meta(key TEXT PRIMARY KEY,value TEXT NOT NULL)')
        db.execute('CREATE TABLE IF NOT EXISTS user_accounts(login TEXT PRIMARY KEY,body TEXT NOT NULL,assignments TEXT NOT NULL)')
        for a in accounts:
            members = a.pop('assignments')
            db.execute('INSERT INTO user_accounts VALUES(?,?,?)', (a['login'], json.dumps(a, ensure_ascii=False), json.dumps(members, ensure_ascii=False)))
        db.execute('INSERT INTO profile_meta VALUES(?,?)', ('migration_complete', stamp))
    report['backup'] = str(backup)
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--data-dir', type=Path, required=True)
    parser.add_argument('--roster', type=Path, required=True)
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    print(json.dumps(migrate(args.data_dir, args.roster, args.apply), ensure_ascii=False, indent=2))
