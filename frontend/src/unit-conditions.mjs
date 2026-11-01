const labels={confirmado:'Cfm',neutralizado:'Ntz',bloqueado:'Blq',recuperado:'Rcp',destruido:'Destr'};
export function conditionsOf(state={}){
 const values=Array.isArray(state.conditions)?[...state.conditions]:[];
 if(labels[state.condition])values.push(state.condition);
 if(state.confirmed)values.unshift('confirmado');
 return [...new Set(values.filter(value=>Object.hasOwn(labels,value)))];
}
export function conditionLabels(state){return conditionsOf(state).map(value=>labels[value]).join(' / ');}
export function applyConditionChange(state,action,amount=0){
 const conditions=conditionsOf(state),before=state.damage||0;
 if(action==='degradar')state.damage=Math.round(Math.min(100,before+Number(amount))*10)/10;
 if(action==='restaurar')state.damage=Math.round(Math.max(0,before-Number(amount))*10)/10;
 const flag={confirmar:'confirmado',neutralizar:'neutralizado',bloquear:'bloqueado',recuperar:'recuperado',destruir:'destruido'}[action]||(action==='restaurar'&&state.damage<before?'recuperado':null);
 if(flag&&!conditions.includes(flag))conditions.push(flag);
 state.conditions=conditions;state.confirmed=conditions.includes('confirmado');
 state.condition=['destruido','neutralizado','bloqueado','recuperado','confirmado'].find(flag=>conditions.includes(flag))||(state.damage?'degradado':'operacional');
 return state;
}
