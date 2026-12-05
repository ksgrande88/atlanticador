"""Shared exercise clock; metadata only, independent from effect execution dates."""
import json
import math
import time
from datetime import datetime,date,timedelta,timezone
from situation import SituationError

BRASILIA=timezone(timedelta(hours=-3))
KEY='exercise_clock'

def automatic_config(config):
    result=dict(config)
    result['reference']=config.get('reference') or datetime.fromtimestamp(config['updated_at'],BRASILIA).date().isoformat()
    result['automatic']=True
    return result


def project_clock(config,at):
    local=datetime.fromtimestamp(at,BRASILIA)
    reference=date.fromisoformat(config['reference'])
    today=local.date()
    real_minute=local.hour*60+local.minute+local.second/60
    if today<reference:
        days,minute,state=0,0,'Aguardando calendário'
    elif config['mode']=='continuous':
        total=int(((today-reference).days*1440+real_minute)*config['speed'])
        days,minute=divmod(total,1440)
        state='Em andamento'
    else:
        current=today
        while current>=reference and current.weekday() not in config['weekdays']:current-=timedelta(days=1)
        if current<reference:
            days,minute,state=0,0,'Aguardando expediente'
        else:
            days=sum((reference+timedelta(days=i)).weekday() in config['weekdays'] for i in range((current-reference).days))
            during=current==today and config['start']<=real_minute<config['end']
            before=current==today and real_minute<config['start']
            elapsed=0 if before else min(config['end']-config['start'],max(0,real_minute-config['start'])) if during else config['end']-config['start']
            minute=min(1440,int(elapsed*config['speed']))
            state='Em andamento' if during else 'Aguardando expediente' if before else 'Expediente encerrado'
    return dict(day=config['day']+days,date=(date.fromisoformat(config['date'])+timedelta(days=days)).isoformat(),time=f'{minute//60:02}:{minute%60:02}',state=state)


def read_clock(situation,user,at=None):
    at=time.time() if at is None else at
    with situation.transaction(write=False) as db:
        actor=situation.actor(db,user)
        row=db.execute('SELECT value FROM meta WHERE key=?',(KEY,)).fetchone()
        scenario=db.execute("SELECT 1 FROM meta WHERE key='scenario_name'").fetchone()
    today=datetime.fromtimestamp(at,BRASILIA).date().isoformat()
    config=json.loads(row['value']) if row else dict(revision=0,day=0,date=today,reference=today,speed=1,mode='continuous',start=480,end=960,weekdays=[0,1,2,3,4],updated_at=at)
    if not row and scenario:
        with situation.transaction() as db:
            db.execute('INSERT OR IGNORE INTO meta(key,value) VALUES(?,?)',(KEY,json.dumps(config)))
            config=json.loads(db.execute('SELECT value FROM meta WHERE key=?',(KEY,)).fetchone()['value'])
    config=automatic_config(config)
    return dict(config=config,**project_clock(config,at),can_control=actor.get('admin_demo') is True,custom=bool(row or scenario),server_time=at)


def set_clock(situation,user,body):
    def integer(key,low,high):
        value=body.get(key)
        if type(value) is not int or not low<=value<=high:raise SituationError('Valor inválido no relógio: '+key)
        return value
    revision=integer('revision',0,1000000000)
    day=integer('day',-36500,36500)
    start=integer('start',0,1439);end=integer('end',1,1440)
    mode=body.get('mode');speed=body.get('speed');weekdays=body.get('weekdays')
    if mode not in ('continuous','work') or type(speed) not in (int,float) or not math.isfinite(speed) or not .1<=speed<=60:raise SituationError('Confira modo e velocidade do relógio.')
    if not isinstance(weekdays,list) or not weekdays or any(type(d) is not int or not 0<=d<=6 for d in weekdays) or start>=end:raise SituationError('Confira os dias e horários do expediente.')
    try:
        game_date=date.fromisoformat(body.get('date',''))
        reference=date.fromisoformat(body.get('reference',''))
        if not (1900<=game_date.year<=2200 and 1900<=reference.year<=2200):raise ValueError()
    except (TypeError,ValueError):raise SituationError('Informe uma data do jogo entre 1900 e 2200.')
    with situation.transaction() as db:
        actor=situation.actor(db,user)
        if not actor.get('admin_demo'):raise SituationError('Controle do relógio reservado ao administrador.',403)
        row=db.execute('SELECT value FROM meta WHERE key=?',(KEY,)).fetchone()
        if (json.loads(row['value'])['revision'] if row else 0)!=revision:raise SituationError('O relógio foi alterado. Feche e abra novamente antes de ajustar.',409)
        config=dict(revision=revision+1,day=day,date=game_date.isoformat(),reference=reference.isoformat(),automatic=True,speed=speed,mode=mode,start=start,end=end,weekdays=sorted(set(weekdays)),updated_at=time.time())
        db.execute('INSERT OR REPLACE INTO meta(key,value) VALUES(?,?)',(KEY,json.dumps(config)))
        situation.log(db,actor,'ajustar_relogio',clock=config)
    return read_clock(situation,user)
