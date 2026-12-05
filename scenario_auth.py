"""Administrator authority belongs to the exercise owner, not historical AZUVER names."""
from contextlib import closing
import json
import sqlite3

from auth import Auth
from profiles import party_of
from situation import Situation


class ScenarioAuth(Auth):
    def __init__(self, path):
        self.owner=None
        super().__init__(path)

    def accounts(self):
        accounts=super().accounts()
        if not self.owner:
            database=self.path.with_name('situation.sqlite3')
            if database.exists():
                with closing(sqlite3.connect(database.resolve().as_uri()+'?mode=ro',uri=True)) as db:
                    if db.execute("SELECT 1 FROM sqlite_master WHERE name='meta'").fetchone():
                        row=db.execute("SELECT value FROM meta WHERE key='scenario_owner'").fetchone()
                        if row:self.owner=row[0]
                    if not self.owner and db.execute("SELECT 1 FROM sqlite_master WHERE name='audit'").fetchone():
                        row=db.execute("SELECT body FROM audit WHERE json_extract(body,'$.action')='criar_cenario' ORDER BY seq LIMIT 1").fetchone()
                        if row:self.owner=json.loads(row[0]).get('actor',{}).get('login')
        if self.owner in accounts and party_of(accounts[self.owner])=='direx':
            accounts[self.owner]={**accounts[self.owner],'admin_demo':True}
        return accounts


class ScenarioSituation(Situation):
    @staticmethod
    def divine_authorized(actor):
        return party_of(actor)=='direx' and actor.get('admin_demo') is True
