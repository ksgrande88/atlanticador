"""Private account hashes and short-lived, server-side browser sessions."""
import hashlib
import hmac
import json
import re
import secrets
import threading
import time
from collections import OrderedDict
from http.cookies import SimpleCookie
from pathlib import Path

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
        self.lock = threading.RLock()
        self.dummy = {'password_hash': password_hash(secrets.token_hex(24))}

    def accounts(self):
        if not self.path.exists():
            return {}
        data = json.loads(self.path.read_text(encoding='utf-8'))
        # Party accounts require explicit provisioning and a manually closed official situation.
        return {a['login']: a for a in data['accounts'] if a.get('enabled', True)
                and (a.get('role') in ('direx', 'tutor') or (a.get('role') in ('azul', 'vermelho') and self.party_enabled()))}

    @staticmethod
    def public(account):
        return {k: account[k] for k in ('login', 'name', 'rank', 'role')}

    def login(self, login, password, address):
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
            if not account or not valid:
                self.failures.setdefault(key, []).append(now)
                while len(self.failures) > 4096:
                    self.failures.popitem(last=False)
                return None, 401
            self.failures.pop(key, None)
            self._expire(now)
            token = secrets.token_urlsafe(40)
            session = {'user': self.public(account), 'csrf': secrets.token_urlsafe(24),
                       'expires': now + SESSION_SECONDS}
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
            if not account:
                self.sessions.pop(self.token(headers), None)
                return None
            return session

    def logout(self, headers):
        with self.lock:
            self.sessions.pop(self.token(headers), None)
