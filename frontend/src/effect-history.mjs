const actions={criar_efeito:'Criou o efeito',editar_efeito:'Editou o efeito',enviar_efeito:'Enviou para aprovação',aprovar_efeito:'Aprovou',efetivar_efeito:'Efetivou',executar_agendamento:'Executou o agendamento',devolver_efeito:'Devolveu',negar_efeito:'Negou',anular_efeito:'Anulou',anular_admin_efeito:'Anulou por Mão Divina',efetivar_admin_efeito:'Efetivou por Mão Divina'};
const operationLabels={mover:'Movimentação',degradar:'Degradação',restaurar:'Recuperação',neutralizar:'Neutralização',bloquear:'Bloqueio',destruir:'Destruição',confirmar:'Confirmação',recuperar:'Estado recuperado'};
const signature=op=>JSON.stringify([op.element_id,op.action,op.amount,op.destination,op.visual]);
export function effectHistoryRows(effect,catalog=[]){
 const names=new Map(catalog.map(e=>[e.id,e.name])),history=effect.history||[];
 const describe=op=>`${names.get(op.element_id)||op.name||'Feição '+String(op.element_id).slice(0,8)} · ${operationLabels[op.action]||op.action}${op.amount!=null?' '+String(op.amount).replace('.',',')+' p.p.':''}${op.destination?' · destino GEO '+op.destination.map(n=>Number(n).toFixed(5)).join(', '):''}`;
 return history.map((entry,index)=>{
  // The next saved "previous" is the state left by this event. Never rewrite audit data.
  const after=history.slice(index+1).find(h=>h.previous?.operations)?.previous||effect,lines=[];
  if(entry.action==='editar_efeito'&&entry.previous){
   const before=entry.previous,oldOps=before.operations||[],newOps=after.operations||[];
   for(const op of newOps)if(!oldOps.some(old=>signature(old)===signature(op)))lines.push(describe(op));
   for(const op of oldOps)if(!newOps.some(next=>next.element_id===op.element_id&&next.action===op.action))lines.push('Retirado do efeito: '+describe(op));
   for(const item of after.additions||[])if(!(before.additions||[]).some(old=>JSON.stringify(old)===JSON.stringify(item)))lines.push('Adição: '+item.name);
   for(const item of before.additions||[])if(!(after.additions||[]).some(next=>next.name===item.name&&next.kind===item.kind))lines.push('Adição retirada: '+item.name);
   for(const [key,label]of [['name','Nome'],['description','Descrição'],['trigger','Evento deflagrador'],['effective_from','Horário de vigência']])if(before[key]!==after[key])lines.push(label+' alterado');
  }else if(entry.action!=='criar_efeito'){
   for(const op of after.operations||[])lines.push(describe(op));
   for(const item of after.additions||[])lines.push('Adição: '+item.name);
  }
  return {...entry,label:actions[entry.action]||entry.action.replaceAll('_',' '),lines};
 });
}
