"""Persistent access-block register; never stores passwords, CPF or request payloads."""
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
import sqlite3
import hashlib
import time

class AccessBlocks:
    def __init__(self,path):
        self.path=Path(path)

    def connect(self):
        db=sqlite3.connect(self.path,timeout=10)
        db.row_factory=sqlite3.Row
        db.execute('CREATE TABLE IF NOT EXISTS account_blocks(login TEXT PRIMARY KEY,name TEXT,rank TEXT,party TEXT,reason TEXT,blocked_at TEXT,released_at TEXT,released_by TEXT)')
        db.execute('CREATE TABLE IF NOT EXISTS block_history(id INTEGER PRIMARY KEY,login TEXT,name TEXT,rank TEXT,party TEXT,action TEXT,reason TEXT,at TEXT,actor TEXT)')
        db.execute('CREATE TABLE IF NOT EXISTS entry_windows(token TEXT PRIMARY KEY,party TEXT,expires REAL,login TEXT,sequence INTEGER)')
        return db

    def blocked(self,login):
        if not self.path.exists():return False
        with closing(self.connect()) as db:
            return db.execute('SELECT 1 FROM account_blocks WHERE login=? AND released_at IS NULL',(login,)).fetchone() is not None

    def block(self,account,reason):
        at=datetime.now(timezone.utc).isoformat()
        with closing(self.connect()) as db,db:
            old=db.execute('SELECT released_at FROM account_blocks WHERE login=?',(account['login'],)).fetchone()
            if old and old['released_at'] is None:return
            identity=tuple(account.get(k,'') for k in ('login','name','rank','party'))
            db.execute('INSERT INTO account_blocks VALUES(?,?,?,?,?,?,NULL,NULL) ON CONFLICT(login) DO UPDATE SET name=excluded.name,rank=excluded.rank,party=excluded.party,reason=excluded.reason,blocked_at=excluded.blocked_at,released_at=NULL,released_by=NULL',(*identity,reason,at))
            db.execute('INSERT INTO block_history(login,name,rank,party,action,reason,at,actor) VALUES(?,?,?,?,?,?,?,?)',(*identity,'bloqueio',reason,at,'servidor'))

    def release(self,login,actor):
        at=datetime.now(timezone.utc).isoformat()
        with closing(self.connect()) as db,db:
            row=db.execute('SELECT * FROM account_blocks WHERE login=? AND released_at IS NULL',(login,)).fetchone()
            if not row:raise ValueError('A conta não possui bloqueio ativo de ingresso.')
            db.execute('UPDATE account_blocks SET released_at=?,released_by=? WHERE login=?',(at,actor,login))
            db.execute('INSERT INTO block_history(login,name,rank,party,action,reason,at,actor) VALUES(?,?,?,?,?,?,?,?)',(login,row['name'],row['rank'],row['party'],'liberação','Liberado pela DIREx',at,actor))

    def report(self):
        if not self.path.exists():return {'blocked':[],'history':[]}
        with closing(self.connect()) as db:
            return {'blocked':[dict(row) for row in db.execute('SELECT * FROM account_blocks WHERE released_at IS NULL ORDER BY blocked_at DESC')], 'history':[dict(row) for row in db.execute('SELECT * FROM block_history ORDER BY id DESC LIMIT 500')]}

    @staticmethod
    def token_tag(token):return hashlib.sha256(token.encode()).hexdigest()

    def begin_entry(self,token,party):
        with closing(self.connect()) as db,db:
            db.execute('INSERT INTO entry_windows VALUES(?,?,?,NULL,0)',(self.token_tag(token),party,time.time()+30))

    def identify_entry(self,token,login,sequence):
        with closing(self.connect()) as db,db:
            db.execute('UPDATE entry_windows SET login=?,sequence=? WHERE token=? AND sequence<=?',(login,sequence,self.token_tag(token),sequence))

    def complete_entry(self,token):
        if not token or not self.path.exists():return
        with closing(self.connect()) as db,db:
            db.execute('DELETE FROM entry_windows WHERE token=?',(self.token_tag(token),))

    def expired_entries(self):
        if not self.path.exists():return []
        with closing(self.connect()) as db,db:
            db.execute('BEGIN IMMEDIATE')
            rows=[dict(row) for row in db.execute('SELECT * FROM entry_windows WHERE expires<=?',(time.time(),))]
            db.execute('DELETE FROM entry_windows WHERE expires<=?',(time.time(),))
            return rows
