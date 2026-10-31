"""Independent cumulative status annotations; degradation remains quantitative."""
FLAGS=('confirmado','neutralizado','bloqueado','recuperado','destruido')
ACTIONS={'confirmar':'confirmado','neutralizar':'neutralizado','bloquear':'bloqueado','recuperar':'recuperado','destruir':'destruido'}

def conditions_of(state):
    values=list(state.get('conditions') or [])
    if state.get('condition') in FLAGS:values.append(state['condition'])
    if state.get('confirmed'):values.insert(0,'confirmado')
    return list(dict.fromkeys(value for value in values if value in FLAGS))

def has_condition(state,flag):return flag in conditions_of(state)

def accumulate(target,previous,action):
    flags=conditions_of(previous)
    flag=ACTIONS.get(action)
    if action=='restaurar' and target['damage']<previous['damage']:flag='recuperado'
    if flag and flag not in flags:flags.append(flag)
    target['conditions']=flags
    target['confirmed']='confirmado' in flags
    target['condition']=next((flag for flag in ('destruido','neutralizado','bloqueado','recuperado','confirmado') if flag in flags),'degradado' if target['damage'] else 'operacional')
    return target
