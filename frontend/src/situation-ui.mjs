import {showError} from './feedback.mjs';
import {installEffectsPanel} from './effects-panel.mjs';
// Event proposals never mutate the map directly. Only effective server snapshots do.
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const append=(parent,...nodes)=>{parent.append(...nodes);return parent;};
const button=(text,action)=>{const b=el('button',text,'control');b.type='button';b.onclick=action;return b;};
const field=(label,input)=>append(el('label',null,'situation-field'),el('span',label),input);
const input=(type='text',value='')=>{const n=el('input');n.type=type;n.value=value;return n;};
const select=options=>{const n=el('select');for(const [value,label] of options){const o=el('option',label);o.value=value;n.append(o);}return n;};
const time=value=>value?new Date(value).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',hour12:false}):'—';
const localTime=()=>{const values=Object.fromEntries(new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(p=>[p.type,p.value]));return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;};
const condition=element=>element.condition==='destruido'?'Destruído':element.condition==='neutralizado'?'Neutralizado':element.damage?`Degrad ${element.damage}%`:'Operacional';
const statusLabels={proposto:'Proposto',em_aprovacao:'Em aprovação',efetivado:'Efetivado',rejeitado:'Rejeitado'};
const stageLabels={proposta:'Preparação da proposta',celula:'Revisão da célula',direx:'Aprovação final DIREx',efetivacao:'Aprovado · aguardando efetivação',encerrado:'Encerrado'};

export function installSituationUI({session,refreshSources,focusElement,onActor=()=>{},map,onMapMode=()=>{},onWorkspace=()=>{},onPreview=()=>{},getCommandLayers=()=>[]}) {
  const trigger=document.getElementById('edit-situation'),menu=el('div',null,'export-tools situation-menu'),dialog=el('dialog',null,'situation-dialog metal');
  menu.id='situation-menu';menu.hidden=true;menu.setAttribute('role','menu');menu.setAttribute('aria-label','Editar');dialog.id='situation-dialog';dialog.setAttribute('aria-label','Controle da situação do jogo');document.body.append(menu,dialog);
  let state=null,catalog=[],items=[],view='status',busy=false,currentEvent=null,detailIdentity=null;
  const message=el('p',null,'situation-message');message.setAttribute('role','alert');
  async function request(path,body){
    const response=await fetch('/api/control/'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':session.csrf},body:JSON.stringify(body)});
    if(response.status===401){location.replace('/');throw Error('Sessão encerrada.');}
    const data=await response.json();if(!response.ok){const error=Error(data.error||'Não foi possível concluir.');error.details=data;throw error;}return data;
  }
  function error(err){showError(err);message.textContent='';message.classList.remove('is-error');}
  async function run(action){if(busy)return;busy=true;message.textContent='Processando…';message.classList.remove('is-error');try{await action();}catch(e){error(e);}finally{busy=false;}}
  function heading(title){dialog.replaceChildren();const content=el('div',null,'situation-content');append(dialog,append(el('div',null,'situation-heading'),el('h2',title),button('×',()=>dialog.close())),content);content.append(message);message.textContent='';message.classList.remove('is-error');return content;}
  function closeMenu(){menu.hidden=true;trigger.setAttribute('aria-expanded','false');}
  function open(){closeMenu();if(!dialog.open)dialog.showModal();}
  async function refresh(){
    try{state=await request('status');trigger.hidden=false;trigger.disabled=['azul','vermelho'].includes(session.user.party)&&!state.can_propose;trigger.title=trigger.disabled?'Conta somente de consulta.':'Propostas e operações conforme sua função; propostas dos partidos não alteram a situação oficial.';onActor(state.actor,state.functions);const importer=document.getElementById('import-scenario');if(importer){importer.disabled=!state.can_import;importer.title=state.can_import?'Importar arquivos para o mapa atual':'Importação reservada ao admin, Ch e SCh DIREx';}}
    catch(e){trigger.disabled=false;if(dialog.open)error(e);}
  }
  async function load(){await refresh();catalog=(await request('elements')).elements;items=(await request('events')).events;}
  function controls(parent,...buttons){return append(parent,append(el('div',null,'situation-actions'),...buttons));}
  const detailList=(parent,entries)=>{const list=el('dl',null,'situation-details');for(const [term,value] of entries)append(list,el('dt',term),el('dd',String(value??'—')));parent.append(list);};
  async function show(which){view=which;open();heading('Carregando controle da situação…');await run(async()=>{await load();render();});}
  function render(){
    if(!state){heading('Controle da situação');message.textContent='Servidor de controle indisponível. Atualize a página após iniciar a nova versão.';return;}
    if(view==='status')renderStatus();else if(view==='new')renderForm(currentEvent);else if(view==='events')renderEvents();else if(view==='history')renderHistory();else renderAdministration();
  }
  function renderStatus(){
    const parent=heading('Situação oficial');detailList(parent,[['Estado',state.closed?'Fontes fechadas · situação controlada por efeitos':'Fontes abertas · sincronização normal dos KMZ'],['Sua função',state.functions[state.actor.function]],['Célula',state.actor.cell||'—']]);
    parent.append(el('p','Somente efeitos efetivados alteram a situação. Propostas e aprovações preservam o estado atual.'));
    if(!state.closed){
      parent.append(el('p','O fechamento congela as três fontes desta instalação e preserva cópias de segurança. Não é revertido pela interface. O espelho no Drive ficará pendente até configurarmos a autorização de escrita.','situation-warning'));
      if(state.can_direct){
        const versions=el('div',null,'situation-card');parent.append(versions);let snapshots=[];
        fetch('/api/sources').then(r=>r.json()).then(data=>{snapshots=data.sources;for(const s of snapshots)versions.append(el('p',`${s.name||s.id}: ${s.status} · ${time(s.updated_at)}`));}).catch(error);
        const confirm=input();confirm.placeholder='Digite FECHAR';parent.append(field('Confirmação do fechamento manual',confirm));
        const freeze=button('Fechar KMZ e iniciar situação oficial',()=>run(async()=>{
          if(confirm.value!=='FECHAR')throw Error('Digite FECHAR para confirmar.');
          state=await request('freeze',{expected_versions:Object.fromEntries(snapshots.map(s=>[s.id,s.version]))});await refreshSources();await load();renderStatus();
        }));freeze.disabled=true;confirm.oninput=()=>freeze.disabled=confirm.value!=='FECHAR';parent.append(freeze);
      }else parent.append(el('p','O fechamento será realizado pelo SCh ou Ch DIREx.'));
    }else controls(parent,button('Abrir efeitos',()=>{dialog.close();effects.open();}),button('Histórico por elemento',()=>show('history')));
    controls(parent,button('Atualizar',()=>show('status')));
  }
  function renderForm(previous=null){
    const parent=heading(previous?'Revisar proposta':'Novo evento');
    if(!state.closed||!state.can_propose){parent.append(el('p',!state.closed?'Disponível após o fechamento manual dos KMZ.':'Sua conta possui acesso somente de leitura.'));return;}
    detailList(parent,[['Proponente',`${state.actor.rank} ${state.actor.name}`],['Função',state.functions[state.actor.function]],['Célula',state.actor.cell]]);
    const triggerSelect=select(state.triggers.map(t=>[t.id,t.name])),gdh=input('datetime-local',previous?.event_gdh?.slice(0,16)||localTime()),description=el('textarea'),publicDescription=el('textarea');description.maxLength=2000;description.rows=3;description.value=previous?.description||'';publicDescription.maxLength=1000;publicDescription.rows=2;publicDescription.value=previous?.public_description||'';if(previous)triggerSelect.value=previous.trigger;
    append(parent,field('Evento deflagrador',triggerSelect));
    const addModel=el('details'),addTitle=el('summary','Adicionar opção de evento'),modelName=input();append(addModel,addTitle,field('Nome do novo modelo',modelName),button('Adicionar modelo',()=>run(async()=>{const result=await request('triggers',{name:modelName.value});await refresh();const option=el('option',modelName.value);option.value=result.id;triggerSelect.append(option);triggerSelect.value=result.id;modelName.value='';addModel.open=false;message.textContent='Modelo adicionado.';})));parent.append(addModel);
    append(parent,field('GDH do evento · horário real de Brasília',gdh),field('Descrição sucinta · uso interno da DIREx',description),field('Resumo para o partido · opcional',publicDescription));
    const chosen=new Map(),effects=el('div',null,'situation-effects'),search=input('search'),results=el('div',null,'situation-results');search.placeholder='Buscar tropa ou local por nome, partido ou camada';append(parent,el('h3','Tropas e feições atingidas'),search,results,effects);
    function addTarget(element,old){
      if(chosen.has(element.id))return;
      const card=el('section',null,'situation-card'),title=el('strong',`${element.name} · ${element.source}`),meta=el('p',`${element.path} · condição atual: ${condition(element)}`,'situation-subtle');
      const action=select([['mover','Mover'],['degradar','Degradar'],['destruir','Destruir'],['neutralizar','Neutralizar'],['recuperar','Recuperar']]),amount=input('number',old?.amount??20),remaining=input('number',old?.remaining_damage??0),lat=input('number',old?.destination?.[1]??element.anchor[1]),lon=input('number',old?.destination?.[0]??element.anchor[0]);
      amount.min='1';amount.max='100';remaining.min='0';remaining.max='99';lat.step=lon.step='any';action.value=old?.action||(element.condition==='destruido'?'recuperar':'degradar');
      const extra=el('div',null,'situation-effect-fields');
      function updateFields(){extra.replaceChildren();if(action.value==='mover')append(extra,field('Latitude de destino',lat),field('Longitude de destino',lon));else if(action.value==='degradar')extra.append(field('Degradação adicional (%)',amount));else if(action.value==='recuperar')extra.append(field('Degradação resultante (%)',remaining));}
      action.onchange=updateFields;updateFields();append(card,title,meta,field('Efeito proposto',action),extra,button('Remover alvo',()=>{chosen.delete(element.id);card.remove();}));effects.append(card);
      chosen.set(element.id,()=>({element_id:element.id,expected_revision:element.revision,action:action.value,...(action.value==='mover'?{destination:[Number(lon.value),Number(lat.value)]}:action.value==='degradar'?{amount:Number(amount.value)}:action.value==='recuperar'?{remaining_damage:Number(remaining.value)}:{})}));
    }
    for(const effect of previous?.effects||[]){const element=catalog.find(e=>e.id===effect.element_id);if(element)addTarget(element,effect);}
    search.oninput=()=>{results.replaceChildren();const query=search.value.trim().toLocaleLowerCase();if(!query)return;for(const element of catalog.filter(e=>`${e.name} ${e.path} ${e.source}`.toLocaleLowerCase().includes(query)).slice(0,30))results.append(button(`${element.name} · ${element.source} · ${condition(element)}`,()=>{addTarget(element);results.replaceChildren();search.value='';}));};
    const employed=new Map(),meansHost=el('div'),meansSearch=input('search'),meansResults=el('div',null,'situation-results');meansSearch.placeholder='Buscar meios empregados';
    append(parent,el('h3','Meios empregados na ação'),el('p','Informe as tropas ou meios que executam a ação, quando houver. A condição e as propostas pendentes desses elementos também serão conferidas.'),meansSearch,meansResults,meansHost);
    function addMean(element){if(employed.has(element.id))return;employed.set(element.id,{element_id:element.id,expected_revision:element.revision});const card=el('section',null,'situation-card');append(card,el('strong',`${element.name} · ${condition(element)}`),button('Remover meio',()=>{employed.delete(element.id);card.remove();}));meansHost.append(card);}
    meansSearch.oninput=()=>{meansResults.replaceChildren();const query=meansSearch.value.trim().toLocaleLowerCase();if(!query)return;for(const element of catalog.filter(e=>`${e.name} ${e.path} ${e.source}`.toLocaleLowerCase().includes(query)).slice(0,30))meansResults.append(button(`${element.name} · ${element.source} · ${condition(element)}`,()=>{addMean(element);meansResults.replaceChildren();meansSearch.value='';}));};
    for(const mean of previous?.employed||[]){const element=catalog.find(e=>e.id===mean.element_id);if(element)addMean(element);}
    controls(parent,button(previous?'Salvar revisão':'Salvar proposta',()=>run(async()=>{
      if(!gdh.value||!description.value.trim())throw Error('Preencha GDH e descrição.');
      const body={trigger:triggerSelect.value,event_gdh:gdh.value.slice(0,16)+':00-03:00',description:description.value,public_description:publicDescription.value,effects:[...chosen.values()].map(read=>read()),employed:[...employed.values()],...(previous?{expected_event_revision:previous.revision}:{})};
      const event=await request(previous?`events/${previous.id}/revise`:'events',body);await load();renderEvent(event.id);
    })),button('Propostas e decisões',()=>show('events')));
  }
  function renderEvents(){
    const parent=heading('Propostas e decisões');controls(parent,button('Atualizar',()=>show('events')),button('Novo evento',()=>{currentEvent=null;show('new');}));
    if(!items.length)parent.append(el('p','Nenhum evento registrado.'));
    for(const event of items){const card=el('section',null,'situation-card');append(card,el('strong',`${event.trigger_name} · ${statusLabels[event.status]||'Efetivado'}`),el('p',`${time(event.event_gdh)} · ${event.description||''}`),button('Abrir evento',()=>renderEvent(event.id)));parent.append(card);}
  }
  function effectsView(parent,event){
    for(const effect of event.effects){const card=el('section',null,'situation-card');append(card,el('strong',`${effect.name} · ${effect.source}`),el('p',`${condition(effect.before)} → ${condition(effect.result)} · ação: ${effect.action}`));if(effect.action==='mover')card.append(el('p',`Destino GEO: ${effect.result.anchor[1]}, ${effect.result.anchor[0]}`));parent.append(card);}
  }
  function renderEvent(identity){
    detailIdentity=identity;view='events';const event=items.find(e=>e.id===identity);if(!event){renderEvents();return;}
    const parent=heading('Evento · '+event.trigger_name);detailList(parent,[['Estado',statusLabels[event.status]||'Efetivado'],['Etapa',stageLabels[event.stage]||'Histórico de efeitos'],['GDH do evento',time(event.event_gdh)],['Registro',time(event.created_at)],['Aprovação final',time(event.approved_at)],['Efetivação',time(event.effective_at)]]);
    parent.append(el('p',event.description));effectsView(parent,event);if(event.employed?.length){parent.append(el('h3','Meios empregados'));for(const mean of event.employed)parent.append(el('p',`${mean.name} · ${mean.source} · ${condition(mean)}`));}
    const author=event.author?.login===session.user.login,actor=state.actor,final=['sch_direx','ch_direx'].includes(actor.function),cell=actor.function==='chefe_celula'&&actor.cell===event.author?.cell;
    const reason=el('textarea');reason.rows=2;reason.maxLength=2000;reason.placeholder='Motivo de devolução/rejeição ou decisão sobre propostas relacionadas';
    const pending=event.pending||[],ack=input('checkbox');
    if(pending.length){parent.append(el('h3','Propostas pendentes sobre os mesmos elementos'));for(const other of pending)parent.append(el('p',`${other.event_id.slice(0,8)} · ${statusLabels[other.status]} · ${other.description}`));parent.append(field('Conferi os conflitos com essas propostas',ack));}
    if(event.status==='em_aprovacao')parent.append(field('Fundamento da decisão',reason));
    const decide=action=>run(async()=>{
      if(action==='efetivar'&&pending.length&&!ack.checked)throw Error('Confira os conflitos e marque a conferência antes de efetivar.');
      await request(`events/${identity}/decision`,{action,expected_event_revision:event.revision,reason:reason.value,conflict_ack:ack.checked?pending.map(p=>({event_id:p.event_id,revision:p.revision})):[]});
      await refreshSources();await load();renderEvent(identity);
    });
    const actions=[];
    if(author&&event.status==='proposto')actions.push(button('Editar proposta',()=>{currentEvent=event;view='new';renderForm(event);}),button('Enviar para aprovação',()=>decide('enviar')));
    if(!author&&event.status==='em_aprovacao'&&((event.stage==='celula'&&(cell||final))||(event.stage!=='celula'&&final))){
      if(event.stage!=='efetivacao')actions.push(button(event.stage==='celula'?'Aprovar revisão da célula':'Aprovação final',()=>decide('aprovar')));
      else actions.push(button('Efetivar evento',()=>decide('efetivar')));
      actions.push(button('Devolver ao proponente',()=>decide('devolver')),button('Rejeitar',()=>decide('rejeitar')));
    }
    controls(parent,...actions,button('Voltar à lista',renderEvents));
    if(event.history?.length){parent.append(el('h3','Tramitação nominal'));for(const entry of event.history){const card=el('section',null,'situation-history-step');append(card,el('strong',entry.action),el('p',`${entry.actor.rank} ${entry.actor.name} · ${state.functions[entry.actor.function]} · ${entry.actor.cell||''}`),el('p',time(entry.at)));if(entry.reason)card.append(el('p',entry.reason));if(entry.previous){const previous=el('details');append(previous,el('summary','Proposta anterior preservada'),el('p',entry.previous.description));effectsView(previous,entry.previous);card.append(previous);}parent.append(card);}}
  }
  function renderHistory(){
    const parent=heading('Histórico por elemento'),search=input('search'),results=el('div',null,'situation-results');search.placeholder='Buscar tropa ou local';append(parent,search,results);
    search.oninput=()=>{results.replaceChildren();const query=search.value.trim().toLocaleLowerCase();if(!query)return;for(const element of catalog.filter(e=>`${e.name} ${e.path} ${e.source}`.toLocaleLowerCase().includes(query)).slice(0,40))results.append(button(`${element.name} · ${element.source} · ${condition(element)}`,()=>openHistory(element.id)));};
    if(!state.closed)parent.append(el('p','Disponível após o fechamento das fontes.'));
  }
  async function openHistory(identity){
    open();heading('Histórico do elemento');await run(async()=>{
      await load();const element=catalog.find(e=>e.id===identity);if(!element)throw Error('Elemento não disponível para esta conta.');
      const previous=(await request('events?element='+encodeURIComponent(identity))).events;const current=(await request('effects')).effects.filter(e=>e.status==='efetivado'&&((e.operations||[]).some(o=>o.element_id===identity)||(e.additions||[]).some(a=>a.id===identity)));const events=[...previous,...current.map(e=>({...e,effects:[...(e.operations||[]),...(e.additions||[]).filter(a=>a.id===identity).map(a=>({element_id:a.id,name:a.name,source:a.source,action:'adicionar',before:{condition:'operacional',damage:0},result:{condition:'operacional',damage:0}}))],history:null}))],parent=heading(element.name);
      detailList(parent,[['Fonte',element.source],['Camada',element.path],['Condição atual',condition(element)],['Degradação',element.damage+'%'],['Coordenadas GEO',element.anchor[1]+', '+element.anchor[0]]]);
      controls(parent,button('Localizar no mapa',()=>{dialog.close();focusElement(element);}),button('Buscar outro elemento',renderHistory));
      if(!events.length)parent.append(el('p','Sem eventos registrados para este elemento.'));
      for(const event of events){const card=el('section',null,'situation-card');append(card,el('strong',`${event.trigger_name} · ${statusLabels[event.status]||'Efetivado'}`),el('p',`${time(event.event_gdh)} · ${event.description||''}`));effectsView(card,{effects:event.effects.filter(e=>e.element_id===identity)});if(event.history)card.append(button('Ver tramitação nominal',()=>renderEvent(event.id)));parent.append(card);}
    });
  }
  function renderAdministration(){
    const parent=heading('Funções e publicação');
    if(!state.can_direct){parent.append(el('p','Administração reservada ao SCh/Ch DIREx.'));return;}
    parent.append(el('p','As funções iniciais seguem as chefias explícitas do organograma. Equipes sem chefia indicada precisam de designação pela direção. Mudanças ficam registradas nominalmente.'));
    const roleHost=el('section',null,'situation-card');parent.append(roleHost);
    request('roles').then(data=>{
      const people=select(data.roles.map(p=>[p.login,`${p.rank} ${p.name}`])),functions=select(Object.entries(state.functions)),cell=input();
      const update=()=>{const person=data.roles.find(p=>p.login===people.value);functions.value=person.function;cell.value=person.cell;};people.onchange=update;update();
      append(roleHost,field('Integrante DIREx',people),field('Função',functions),field('Célula',cell),button('Salvar atribuição',()=>run(async()=>{await request('roles',{login:people.value,function:functions.value,cell:cell.value});await load();renderAdministration();message.textContent='Atribuição registrada.';})));
    }).catch(error);
    const blockedHost=el('section',null,'situation-card');parent.append(blockedHost);
    const showBlocks=async()=>{
      const report=await request('access-blocks');blockedHost.replaceChildren(el('h3','Relatório de contas bloqueadas'));
      blockedHost.append(el('p',`${report.blocked.length} bloqueios ativos de ingresso. Horários de Brasília.`));
      for(const account of report.blocked){const row=el('section',null,'situation-card');append(row,el('strong',`${account.rank} ${account.name} · ${account.login}`),el('p',`${account.party} · ${account.reason}`),el('p',time(account.blocked_at)),button('Liberar conta',()=>run(async()=>{await request('access-blocks/release',{login:account.login});await showBlocks();message.textContent='Conta liberada. O usuário pode reabrir as instruções e tentar novamente.';})));blockedHost.append(row);}
      const history=el('details');history.append(el('summary','Histórico de bloqueios e liberações'));
      for(const entry of report.history)history.append(el('p',`${time(entry.at)} · ${entry.login} · ${entry.action} · ${entry.reason} · responsável: ${entry.actor}`));
      blockedHost.append(history,button('Baixar relatório CSV',()=>{
        const cell=value=>'"'+String(value??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';
        const rows=[['Horário Brasília','Login','Posto','Nome','Partido','Ação','Motivo','Responsável'],...report.history.map(e=>[time(e.at),e.login,e.rank,e.name,e.party,e.action,e.reason,e.actor])];
        const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'})),link=el('a');link.href=url;link.download='atlanticador-contas-bloqueadas.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      }));
    };showBlocks().catch(error);
    const directoryHost=el('section',null,'situation-card');parent.append(directoryHost);
    request('profiles').then(({profiles})=>{
      append(directoryHost,el('h3','Cadastro de usuários'),el('p',`${profiles.length} pessoas · partido e função separados. Novas contas sem credencial permanecem bloqueadas.`));
      const search=input('search');search.placeholder='Buscar nome, partido, estrutura ou função';
      const results=el('div',null,'situation-profile-results');
      const labels={azul:'Azul',vermelho:'Vermelho',direx:'DIREx',tutor:'Tutor',adjunto:'Adjunto',chefe:'Chefe',comandante:'Comandante',leitor:'Consulta / a definir'};
      const render=()=>{results.replaceChildren();const query=search.value.toLocaleLowerCase();
        for(const person of profiles){const memberships=person.assignments||[];
          if(query&&!JSON.stringify([person.name,person.login,person.party,person.email,memberships]).toLocaleLowerCase().includes(query))continue;
          const row=el('details'),title=el('summary',`${person.rank} ${person.name} · ${labels[person.party]||'Vínculo a confirmar'} · ${labels[person.role]||person.role} · ${person.enabled&&person.credential_ready?'Conta habilitada':'Conta bloqueada'}`);
          row.append(title,el('p',`Login: ${person.login}`));
          if(person.email)row.append(el('p',`E-mail: ${person.email}`));
          for(const member of memberships)row.append(el('p',`${labels[member.party]||member.party} · ${member.structure} · ${member.section} · ${member.title} (${labels[member.role]||member.role})`));
          results.append(row);
        }
      };search.oninput=render;append(directoryHost,field('Pesquisar cadastro',search),results);render();
    }).catch(error);
    parent.append(el('h3','Espelho KMZ DIREx · fila de publicação'),el('p','Autorização de escrita no Drive ainda não configurada. As versões abaixo aguardam publicação; baixar um arquivo não confirma sua atualização no Drive.','situation-warning'));
    if(!state.publications.length)parent.append(el('p','Nenhum espelho oficial gerado.'));
    for(const job of state.publications){const card=el('section',null,'situation-card'),link=el('a','Baixar espelho KMZ');link.href='/api/control/publication/'+job.id;link.download='KMZ-DIREx-'+job.id+'.kmz';append(card,el('strong',`Versão ${job.id} · ${job.status}`),el('p',time(job.created_at)),el('p',job.details),link);parent.append(card);}
  }
  const tools=[['Situação oficial','status'],['Novo evento','new'],['Propostas e decisões','events'],['Histórico por elemento','history'],['Funções e publicação','administration']];
  for(const [title,key] of tools){const item=button(title,()=>{if(key==='new')currentEvent=null;show(key);});item.setAttribute('role','menuitem');menu.append(item);}
  for (const id of ['configure-scenario']) {
    const item = document.getElementById(id);
    if (!item) continue;
    menu.prepend(item);
    item.addEventListener('click', closeMenu);
  }
  trigger.onclick=()=>{const openMenu=menu.hidden;closeMenu();if(!openMenu)return;const box=trigger.getBoundingClientRect();menu.style.left=Math.max(8,Math.min(innerWidth-240,box.left))+'px';menu.style.top=box.bottom+6+'px';menu.hidden=false;trigger.setAttribute('aria-expanded','true');menu.querySelector('button:not([hidden])').focus();};
  document.addEventListener('pointerdown',event=>{if(!event.target.closest('#situation-menu')&&!event.target.closest('#edit-situation'))closeMenu();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape')closeMenu();});
  const effects=installEffectsPanel({session,map,onMapMode,onWorkspace,onPreview,refreshSources,openUtility:show,getCommandLayers});
  const originalRefresh=refresh;
  refresh();return {refresh:async()=>{await originalRefresh();await effects.refresh();},openHistory,flush:effects.flush,addCartography:effects.addCartography,openCalungas:effects.openCalungas};
}
