"""Private account hashes and short-lived, server-side browser sessions."""
import hashlib
import hmac
import json
import os
import sqlite3
import re
import secrets
import threading
import time
from collections import OrderedDict
from contextlib import closing
from http.cookies import SimpleCookie
from pathlib import Path

from profiles import party_of, public_profile
from profile_store import stored_accounts
from access_blocks import AccessBlocks
from access_audit import AccessAudit

COOKIE = 'atlanticador_session'
SESSION_SECONDS = 8 * 60 * 60


def password_hash(password):
    salt = secrets.token_hex(24)
    return {'algorithm': 'pbkdf2_sha256', 'iterations': 600000, 'salt_hex': salt,
            'digest_hex': hashlib.pbkdf2_hmac('sha256', password.encode(), bytes.fromhex(salt), 600000).hex()}


def normalize_password(password, account):
    if account.get('password_kind') == 'cpf':
        return re.sub(r'[.\-\s]', '', password)
    return password


def verify_password(password, account):
    spec = account['password_hash']
    digest = hashlib.pbkdf2_hmac('sha256', normalize_password(password, account).encode(),
                               bytes.fromhex(spec['salt_hex']), spec['iterations']).hex()
    return hmac.compare_digest(digest, spec['digest_hex'])


class Auth:
    def __init__(self, path):
        self.path = Path(path)
        self.party_enabled = lambda: False
        self.sessions = OrderedDict()
        self.failures = OrderedDict()
        self.entries = OrderedDict()
        self.blocks = AccessBlocks(self.path.with_name('access.sqlite3'))
        self.audit = AccessAudit(self.path.with_name('access-log.sqlite3'))
        self.lock = threading.RLock()
        self.dummy = {'password_hash': password_hash(secrets.token_hex(24))}

    def accounts(self):
        data = stored_accounts(self.path.with_name('situation.sqlite3'))
        if data is None:
            if not self.path.exists():
                return {}
            data = json.loads(self.path.read_text(encoding='utf-8'))['accounts']
        return {a['login']: {**a, **public_profile(a)} for a in data
                if a.get('enabled', True) and a.get('password_hash')
                and (party_of(a) in ('direx', 'tutor') or
                     (party_of(a) in ('azul', 'vermelho') and self.party_enabled()))}

    @staticmethod
    def public(account):
        return public_profile(account)

    @staticmethod
    def credential_tag(account):
        return hashlib.sha256(json.dumps(account.get('password_hash'), sort_keys=True).encode()).hexdigest()

    def login(self, login, password, address, entry=None):
        result,status=self._login(login,password,address,entry)
        user=result[1]['user'] if result else self.accounts().get(login)
        self.audit.record('login',status,user,resource='/api/login',peer=address)
        return result,status

    def _login(self, login, password, address, entry=None):
        key = (address, login)
        now = time.time()
        with self.lock:
            for item, values in list(self.failures.items()):
                if now - values[-1] > 900:
                    del self.failures[item]
            attempts = self.failures.get(key, [])
            ip_count = sum(len(v) for (ip, _), v in self.failures.items() if ip == address)
            if len(attempts) >= 8 or ip_count >= 40:
                return None, 429
        account = self.accounts().get(login)
        valid = verify_password(password, account or self.dummy)
        with self.lock:
            if account and party_of(account) in ('azul','vermelho'):
                if self.blocks.blocked(login):
                    return None, 423
                if not valid:
                    self.blocks.block(account, 'Senha incorreta para login válido')
                    self.blocks.complete_entry(entry)
                    return None, 423
            if not account or not valid:
                self.failures.setdefault(key, []).append(now)
                while len(self.failures) > 4096:
                    self.failures.popitem(last=False)
                return None, 401
            if party_of(account) in ('azul','vermelho') and account.get('password_kind') == 'cpf':
                window = self.entries.get(entry)
                if window and window['party'] == party_of(account) and window['expires'] <= time.time():
                    self.blocks.block(account, 'Prazo de 30 segundos expirado no primeiro ingresso')
                    self.blocks.complete_entry(entry)
                    return None, 423
                if not window or window['party'] != party_of(account):
                    return None, 428
                self.entries.pop(entry, None)
                self.blocks.complete_entry(entry)
            self.failures.pop(key, None)
            self._expire(now)
            token = secrets.token_urlsafe(40)
            session = {'user': self.public(account), 'csrf': secrets.token_urlsafe(24),
                       'expires': now + (600 if self.needs_password_change(account) else SESSION_SECONDS),
                       'password_change_required': self.needs_password_change(account),
                       'credential_tag': self.credential_tag(account)}
            self.sessions[token] = session
            while len(self.sessions) > 2048:
                self.sessions.popitem(last=False)
            return (token, session), 200

    def _expire(self, now):
        for token, value in list(self.sessions.items()):
            if value['expires'] < now:
                del self.sessions[token]

    def token(self, headers):
        cookies = SimpleCookie()
        try:
            cookies.load(headers.get('Cookie', ''))
            return cookies[COOKIE].value if COOKIE in cookies else None
        except Exception:
            return None

    def session(self, headers):
        with self.lock:
            self._expire(time.time())
            session = self.sessions.get(self.token(headers))
            if not session:
                return None
            account = self.accounts().get(session['user']['login'])
            if (not account or party_of(account) != session['user']['party']
                    or session.get('credential_tag') != self.credential_tag(account)
                    or self.blocks.blocked(account['login'])):
                self.sessions.pop(self.token(headers), None)
                return None
            session['user'] = self.public(account)
            session['password_change_required'] = self.needs_password_change(account)
            return session

    def logout(self, headers, address=''):
        with self.lock:
            session=self.sessions.pop(self.token(headers), None)
        if session:self.audit.record('logout',200,session['user'],resource='/api/logout',peer=address)

    @staticmethod
    def needs_password_change(account):
        return account.get('must_change_password') is True or (party_of(account) in ('azul', 'vermelho') and account.get('password_kind') == 'cpf')

    def begin_entry(self, party):
        if party not in ('azul', 'vermelho'):
            raise ValueError('Partido inválido.')
        with self.lock:
            now = time.time()
            for token, window in list(self.entries.items()):
                if window['expires'] <= now:
                    self.entries.pop(token, None)
            token = secrets.token_urlsafe(32)
            self.entries[token] = {'party': party, 'expires': now + 30}
            self.blocks.begin_entry(token,party)
            while len(self.entries) > 2048:
                self.entries.popitem(last=False)
            return token

    def change_password(self, headers, password):
        if not isinstance(password, str) or not 8 <= len(password) <= 128:
            raise ValueError('A nova senha deve ter de 8 a 128 caracteres.')
        with self.lock:
            session = self.session(headers)
            if not session or not session.get('password_change_required'):
                raise ValueError('Entre novamente com sua conta.')
            login = session['user']['login']
            account = self.accounts()[login]
            if verify_password(password, account):
                raise ValueError('Escolha uma senha diferente da atual.')
            updated = {**account, 'password_kind': 'personal', 'must_change_password': False, 'password_hash': password_hash(password)}
            database = self.path.with_name('situation.sqlite3')
            if stored_accounts(database) is not None:
                with closing(sqlite3.connect(database)) as db, db:
                    db.execute('BEGIN IMMEDIATE')
                    row = db.execute('SELECT body FROM user_accounts WHERE login=?', (login,)).fetchone()
                    if not row or self.credential_tag(json.loads(row[0])) != session['credential_tag']:
                        raise ValueError('A senha já foi alterada. Entre novamente.')
                    # Preserve directory metadata and assignments maintained by other workflows.
                    original = json.loads(row[0])
                    original.update(password_kind=updated['password_kind'], password_hash=updated['password_hash'], must_change_password=False)
                    db.execute('UPDATE user_accounts SET body=? WHERE login=?', (json.dumps(original, ensure_ascii=False), login))
            else:
                data = json.loads(self.path.read_text(encoding='utf-8'))
                for original in data['accounts']:
                    if original['login'] == login:
                        if self.credential_tag(original) != session['credential_tag']:
                            raise ValueError('A senha já foi alterada. Entre novamente.')
                        original.update(password_kind=updated['password_kind'], password_hash=updated['password_hash'], must_change_password=False)
                        break
                temporary = self.path.with_suffix('.json.password-tmp')
                try:
                    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')
                    os.replace(temporary, self.path)
                finally:
                    temporary.unlink(missing_ok=True)
            for token, other in list(self.sessions.items()):
                if other['user']['login'] == login:
                    self.sessions.pop(token, None)
            token = secrets.token_urlsafe(40)
            session = {'user': self.public(updated), 'csrf': secrets.token_urlsafe(24),
                       'expires': time.time() + SESSION_SECONDS, 'password_change_required': False,
                       'credential_tag': self.credential_tag(updated)}
            self.sessions[token] = session
            return token, session

    def identify_entry(self,token,login,sequence):
        with self.lock:
            if not isinstance(login,str) or len(login)>100 or not isinstance(sequence,int) or sequence<0:
                raise ValueError('Dados de ingresso inválidos.')
            login=login.strip().lower()
            account=self.accounts().get(login)
            self.blocks.identify_entry(token,login if account and party_of(account) in ('azul','vermelho') else '',sequence)
            self.expire_entries()

    def expire_entries(self):
        with self.lock:
            accounts=self.accounts()
            for window in self.blocks.expired_entries():
                account=accounts.get(window['login'])
                if account and party_of(account)==window['party'] and self.needs_password_change(account):
                    self.blocks.block(account,'Prazo de 30 segundos expirado com login válido preenchido')

    def release_account(self,login,actor):
        with self.lock:
            self.blocks.release(login,actor)
            for key in list(self.failures):
                if key[1]==login:self.failures.pop(key,None)
            # Old entry windows must not immediately block a released account again.
            if self.blocks.path.exists():
                with closing(self.blocks.connect()) as db,db:
                    db.execute('DELETE FROM entry_windows WHERE login=?',(login,))
