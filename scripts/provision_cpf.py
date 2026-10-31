"""Offline CPF provisioning. Never exports CPFs or changes a person's party/role."""
from pathlib import Path as _ScriptPath
import sys as _ScriptSys
PROJECT_ROOT = _ScriptPath(__file__).resolve().parent.parent
_ScriptSys.path.insert(0, str(PROJECT_ROOT))
from collections import defaultdict, Counter
from contextlib import closing
from datetime import datetime, timezone
import argparse
import json
from pathlib import Path
import re
import sqlite3
from auth import password_hash, verify_password
from profiles import normalized, rank_key, PARTIES


def cpf_digits(value):
    if isinstance(value, bool) or value is None:
        return None
    if isinstance(value, float) and not value.is_integer():
        return None
    raw = str(int(value)) if isinstance(value, (int, float)) else str(value)
    digits = re.sub(r'[.\-\s]', '', raw)
    if not digits.isdigit() or len(digits) > 11:
        return None
    digits = digits.zfill(11)
    if len(set(digits)) == 1:
        return None
    for size in (9, 10):
        check = (sum(int(digits[i]) * (size + 1 - i) for i in range(size)) * 10) % 11
        if (0 if check == 10 else check) != int(digits[size]):
            return None
    return digits


def plan(accounts, records, confirmed_rank_logins=()):
    by_name = defaultdict(list)
    for record in records:
        by_name[normalized(record['name'])].append(record)
    updates = []; pending = []; preserved = 0
    for account in accounts:
        if account.get('party') == 'tutor':
            continue
        if not any(school in account.get('school', '') for school in ('ECEME', 'CDEM')):
            continue
        rows = by_name.get(normalized(account['name']), [])
        reason = None
        if account.get('party') not in PARTIES:
            reason = 'Vínculo de partido não confirmado.'
        elif len(rows) != 1:
            reason = 'Nome ausente ou ambíguo na planilha.'
        elif rank_key(account['rank']) != rank_key(rows[0]['rank']) and account['login'] not in confirmed_rank_logins:
            reason = 'Posto divergente entre relação nominal e planilha.'
        elif not cpf_digits(rows[0]['cpf']):
            reason = 'CPF ausente ou com dígitos verificadores inválidos.'
        if reason:
            pending.append({'login': account['login'], 'reason': reason})
            continue
        password = cpf_digits(rows[0]['cpf'])
        same = bool(account.get('password_hash')) and account.get('password_kind') == 'cpf' and verify_password(password, account)
        if same and account.get('enabled', True):
            preserved += 1
            continue
        updated = {**account, 'enabled': True, 'password_kind': 'cpf', 'provisioning_status': 'habilitado'}
        if not same:
            updated['password_hash'] = password_hash(password)
        updates.append(updated)
    return updates, {'updated': len(updates), 'preserved_enabled': preserved,
                     'updated_by_party': dict(Counter(a['party'] for a in updates)), 'pending': pending}


def read_records(workbook):
    from openpyxl import load_workbook
    book = load_workbook(workbook, read_only=True, data_only=True)
    try:
        sheet = book.active
        header = next(sheet.iter_rows(min_row=1, max_row=1, max_col=6, values_only=True))
        if normalized(str(header[0])) != 'posto' or normalized(str(header[2])) != 'nomedeguerra' or normalized(str(header[4])) != 'cpf':
            raise ValueError('Cabeçalho da planilha não corresponde ao cadastro esperado.')
        sheet.reset_dimensions()
        records = []
        for row in sheet.iter_rows(min_row=2, max_col=5, values_only=True):
            rank, branch, name, full_name, cpf = row
            if not name:
                continue
            rank = {'tenentecoronel': 'TC', 'major': 'Maj'}.get(normalized(str(rank)), str(rank))
            records.append({'name': str(name), 'rank': rank, 'cpf': cpf})
        return records
    finally:
        book.close()


def provision(data_dir, workbook, apply=False, confirmed_rank_logins=()):
    data_dir = Path(data_dir); path = data_dir / 'situation.sqlite3'
    with closing(sqlite3.connect(path.resolve().as_uri() + '?mode=ro', uri=True)) as db:
        before = dict(db.execute('SELECT login,body FROM user_accounts'))
        saved = db.execute("SELECT value FROM profile_meta WHERE key='cpf_rank_confirmations'").fetchone()
        confirmed = set(json.loads(saved[0]) if saved else []) | set(confirmed_rank_logins)
        if not confirmed.issubset(before):
            raise ValueError('Login da confirmação de posto não existe no cadastro.')
    updates, report = plan([json.loads(body) for body in before.values()], read_records(workbook), confirmed)
    if not apply or not updates:
        return report
    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
    backup = data_dir / 'credential-backups' / stamp / path.name
    backup.parent.mkdir(parents=True)
    with closing(sqlite3.connect(path)) as source, closing(sqlite3.connect(backup)) as target:
        source.backup(target)
    with closing(sqlite3.connect(path)) as db, db:
        db.execute('BEGIN IMMEDIATE')
        if before != dict(db.execute('SELECT login,body FROM user_accounts')):
            raise ValueError('Cadastro mudou durante a conferência; refaça o provisionamento.')
        for account in updates:
            db.execute('UPDATE user_accounts SET body=? WHERE login=?',
                       (json.dumps(account, ensure_ascii=False), account['login']))
        db.execute('INSERT OR REPLACE INTO profile_meta VALUES(?,?)', ('cpf_provisioned', stamp))
        db.execute('INSERT OR REPLACE INTO profile_meta VALUES(?,?)', ('cpf_rank_confirmations', json.dumps(sorted(confirmed))))
    report['backup'] = str(backup)
    report['confirmed_rank_logins'] = sorted(confirmed)
    history = data_dir / 'cpf-provision-reports'; history.mkdir(exist_ok=True)
    (history / (stamp + '.json')).write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    (data_dir / 'cpf-provision-report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--data-dir', type=Path, required=True)
    parser.add_argument('--workbook', type=Path, required=True)
    parser.add_argument('--apply', action='store_true')
    parser.add_argument('--confirm-rank-login', action='append', default=[], help='Correspondência nominal com divergência de posto confirmada pelo responsável')
    args = parser.parse_args()
    print(json.dumps(provision(args.data_dir, args.workbook, args.apply, args.confirm_rank_login), ensure_ascii=False, indent=2))
