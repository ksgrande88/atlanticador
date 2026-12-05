import sqlite3
import unittest
from contextlib import contextmanager
from datetime import datetime
from exercise_clock import BRASILIA,read_clock,set_clock,project_clock,automatic_config
from situation import SituationError

class ClockStore:
    def __init__(self):
        self.db=sqlite3.connect(':memory:');self.db.row_factory=sqlite3.Row
        self.db.execute('CREATE TABLE meta(key TEXT PRIMARY KEY,value TEXT)')
    @contextmanager
    def transaction(self,write=True):
        with self.db:yield self.db
    def actor(self,db,user):return {'admin_demo':user=='admin'}
    def log(self,*args,**kwargs):pass

class ExerciseClockTests(unittest.TestCase):
    def config(self,**kw):
        return dict(day=0,date='2027-04-05',reference='2026-12-04',speed=3,mode='work',start=480,end=960,weekdays=[0,1,2,3,4],**kw)
    def project(self,c,stamp):return project_clock(c,datetime.fromisoformat(stamp).replace(tzinfo=BRASILIA).timestamp())
    def test_continuous_is_real_time_times_speed(self):
        c=self.config();c.update(mode='continuous',speed=.5)
        self.assertEqual(self.project(c,'2026-12-04T12:00')['time'],'06:00')
        c['speed']=1.5
        self.assertEqual(self.project(c,'2026-12-04T12:00')['time'],'18:00')
        c['speed']=.5
        later=self.project(c,'2026-12-06T12:00')
        self.assertEqual((later['day'],later['date'],later['time']),(1,'2027-04-06','06:00'))
    def test_expedient_ends_day_and_starts_next_automatically(self):
        c=self.config()
        for stamp,day,hour,state in [('2026-12-04T07:59',0,'00:00','Aguardando expediente'),('2026-12-04T08:00',0,'00:00','Em andamento'),('2026-12-04T12:00',0,'12:00','Em andamento'),('2026-12-04T16:00',0,'24:00','Expediente encerrado'),('2026-12-05T12:00',0,'24:00','Expediente encerrado'),('2026-12-07T08:00',1,'00:00','Em andamento'),('2026-12-07T12:00',1,'12:00','Em andamento')]:
            value=self.project(c,stamp);self.assertEqual((value['day'],value['time'],value['state']),(day,hour,state))
    def test_permissions_revision_and_old_paused_configuration(self):
        store=ClockStore();self.addCleanup(store.db.close)
        body=dict(revision=0,**self.config())
        with self.assertRaises(SituationError) as error:set_clock(store,'reader',body)
        self.assertEqual(error.exception.status,403)
        state=set_clock(store,'admin',body)
        self.assertTrue(state['config']['automatic'])
        self.assertFalse(read_clock(store,'reader')['can_control'])
        with self.assertRaises(SituationError) as error:set_clock(store,'admin',body)
        self.assertEqual(error.exception.status,409)
        with self.assertRaises(SituationError):set_clock(store,'admin',{**body,'revision':1,'speed':float('nan')})
        old=self.config();old.pop('reference');old.update(updated_at=datetime(2026,12,4,10,tzinfo=BRASILIA).timestamp(),running=False,minute=0)
        self.assertEqual(self.project(automatic_config(old),'2026-12-04T12:00')['time'],'12:00')

if __name__=='__main__':unittest.main()
