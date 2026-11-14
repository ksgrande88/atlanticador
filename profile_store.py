"""Private account directory in the official SQLite database. No PDF runtime needed."""
from contextlib import closing
import json
import sqlite3
from pathlib import Path
from profiles import FUNCTION_ROLES, public_profile


def stored_accounts(database):
    if not Path(database).exists():
        return None
    with closing(sqlite3.connect(Path(database).resolve().as_uri() + '?mode=ro', uri=True)) as db:
        if not db.execute("SELECT 1 FROM sqlite_master WHERE name='profile_meta'").fetchone():
            return None
        if not db.execute("SELECT 1 FROM profile_meta WHERE key='migration_complete'").fetchone():
            return None
        accounts = [json.loads(row[0]) for row in db.execute('SELECT body FROM user_accounts ORDER BY login')]
        functions = dict(db.execute('SELECT login,function FROM roles')) if db.execute("SELECT 1 FROM sqlite_master WHERE name='roles'").fetchone() else {}
        for account in accounts:
            if account['party'] == 'direx' and account['login'] in functions:
                account['role'] = FUNCTION_ROLES.get(functions[account['login']], 'leitor')
        return accounts


def directory(database):
    """Private administration inventory, including people without credentials."""
    current = {a['login']: a for a in (stored_accounts(database) or [])}
    with closing(sqlite3.connect(Path(database).resolve().as_uri() + '?mode=ro', uri=True)) as db:
        if not db.execute("SELECT 1 FROM sqlite_master WHERE name='user_accounts'").fetchone():
            return []
        return [{**public_profile(current.get(json.loads(body)['login'], json.loads(body))), 'enabled': json.loads(body).get('enabled', True),
                 'credential_ready': bool(json.loads(body).get('password_hash')),
                **({'email': json.loads(body)['email']} if json.loads(body).get('email') else {}),
                 'assignments': json.loads(memberships)}
                for body, memberships in db.execute('SELECT body,assignments FROM user_accounts ORDER BY login')]
