import {blockUntil,showWarning} from './feedback.mjs';
const MODEL = '\ufeff' + [
  'login;nome;partido;email;perfil;posto;funcao;celula;estrutura;secao;cargo',
  'capsicrano;Sicrano;direx;direx.operador@example.com;;Cap;adjunto;Logística;;;',
  'majfulano;Fulano;direx;;;Maj;chefe_celula;Logística;;;',
  'celciclano;Ciclano;direx;;;Cel;sch_direx;;;;',
  'gengoltano;Goltano;direx;;;Gen Bda;ch_direx;;;;',
  'capbertano;Bertano;azul;azul.operador@example.com;adjunto;Cap;;;FTC;E3;Operador de seção',
  'majdeltrano;Deltrano;azul;;chefe;Maj;;;FTC;E3;Chefe de seção',
  'celfranzano;Franzano;azul;;chefe;Cel;;;FTC;;Ch EM',
  'genfultano;Fultano;azul;;comandante;Gen Bda;;;FTC;;Cmt Bda',
  'majsiltrano;Siltrano;vermelho;vermelho.operador@example.com;adjunto;Maj;;;FTC;E3;Operador de seção',
  'tcbeltrano;Beltrano;vermelho;;chefe;Ten Cel;;;FTC;E3;Chefe de seção',
  'celaltrano;Altrano;vermelho;;chefe;Cel;;;FTC;;Ch EM',
  'genvaltano;Valtano;vermelho;;comandante;Gen Div;;;FTC;;Cmt Div',
].join('\r\n') + '\r\n';

function download(name, csv) {
  const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function installScenarioUsers(session) {
  if (!session.can_import_users) return;
  const dialog = document.getElementById('scenario-users-template').content.firstElementChild.cloneNode(true);
  const file = dialog.querySelector('input');
  const fileName = dialog.querySelector('.map-import-filename');
  const preview = dialog.querySelector('[data-preview]');
  const save = dialog.querySelector('[data-import]');
  const report = dialog.querySelector('[data-credentials]');
  const print = dialog.querySelector('[data-print-credentials]');
  const status = dialog.querySelector('[role="status"]');
  const results = dialog.querySelector('[data-results]');
  let reviewed = null;
  let credentials = [];
  function updateAvailability() {
    blockUntil(preview, file.files.length ? '' : 'Escolha o CSV de operadores para conferir.');
    blockUntil(save, reviewed ? '' : 'Confira o CSV e corrija os erros antes de gravar os operadores.');
  }
  updateAvailability();

  function addResult(text) {
    const row = document.createElement('li');
    row.textContent = text;
    results.append(row);
  }

  async function run(action, message, csv) {
    file.disabled = preview.disabled = save.disabled = true;
    status.textContent = message;
    results.replaceChildren();
    try {
      const response = await fetch('/api/control/scenario/users/' + action, {
        method: 'POST',
        headers: {'Content-Type': 'application/json', 'X-CSRF-Token': session.csrf},
        body: JSON.stringify({csv}),
      });
      const result = await response.json();
      for (const error of result.errors || []) addResult(`Linha ${error.line} · ${error.message}`);
      if (!response.ok) throw Error(result.error || 'Não foi possível concluir.');
      if (action === 'preview') {
        for (const user of result.users) {
          const role = user.party === 'direx' ? user.function : user.role;
          addResult([user.name, user.login, user.party, role, user.cell, user.structure, user.section, user.title, user.email].filter(Boolean).join(' · '));
        }
        reviewed = result.errors.length ? null : csv;
        status.textContent = reviewed ? `${result.users.length} contas prontas para gravar.` : 'Corrija as linhas indicadas.';
      } else {
        credentials.push(...result.credentials);
        status.textContent = `${result.credentials.length} contas gravadas. Baixe ou imprima as senhas iniciais antes de recarregar.`;
        report.hidden = print.hidden = false;
        file.value = '';
        fileName.textContent = 'Nenhum arquivo selecionado';
      }
    } catch (error) {
      status.textContent = error.message;
      showWarning(error.message);
    } finally {
      file.disabled = false;
      preview.disabled = save.disabled = false;
      updateAvailability();
    }
  }

  dialog.querySelector('[data-model]').onclick = () => download('modelo-usuarios.csv', MODEL);
  file.onchange = () => {
    fileName.textContent = file.files[0]?.name || 'Nenhum arquivo selecionado';
    reviewed = null;
    updateAvailability();
    status.textContent = '';
    results.replaceChildren();
  };
  preview.onclick = async () => {
    const selected = file.files[0];
    if (!selected) return;
    if (selected.size > 120000) {
      status.textContent = 'O arquivo deve ter até 120 KB.';
      return;
    }
    reviewed = null;
    file.disabled = preview.disabled = save.disabled = true;
    try {
      const csv = new TextDecoder('utf-8', {fatal: true}).decode(await selected.arrayBuffer());
      await run('preview', 'Conferindo usuários…', csv);
    } catch {
      status.textContent = 'Não foi possível ler o arquivo. Salve-o como CSV UTF-8.';
      file.disabled = preview.disabled = save.disabled = false;
      updateAvailability();
    }
  };
  save.onclick = () => {
    const csv = reviewed;
    reviewed = null;
    if (csv) run('import', 'Criando contas e senhas iniciais…', csv);
  };
  report.onclick = () => {
    const rows = credentials.map(item => `${item.login};${item.password}`);
    download('senhas-iniciais.csv', '\ufefflogin;senha_inicial\r\n' + rows.join('\r\n') + '\r\n');
  };
  print.onclick = () => {
    const sheet = window.open('', '_blank');
    if (!sheet) {
      status.textContent = 'Permita a abertura da folha de impressão no navegador.';
      return;
    }
    sheet.opener = null;
    const doc = sheet.document;
    doc.documentElement.lang = 'pt-BR';
    doc.title = 'Atlanticador — Senhas iniciais por partido';
    const element = (tag, text) => {
      const node = doc.createElement(tag);
      node.textContent = text;
      return node;
    };
    doc.head.append(element('style', `
      body{font:12pt system-ui;margin:12mm}
      table{border-collapse:collapse;width:100%}
      th,td{text-align:left;border-bottom:1px solid #aaa;padding:6px;overflow-wrap:anywhere}
      tr{break-inside:avoid}
      section+section{margin-top:24px}
      @media print{section+section{break-before:page;margin-top:0}body{margin:0}}
    `));
    for (const [party, label] of Object.entries({direx:'DIREx',azul:'País Azul',vermelho:'País Vermelho',tutor:'Tutores'})) {
      const entries = credentials.filter(item => item.party === party);
      if (!entries.length) continue;
      const section = doc.createElement('section');
      section.append(element('h1', label + ' — Senhas iniciais'),
        element('p', 'Cada operador deve trocar a senha no primeiro acesso.'));
      const table = doc.createElement('table');
      const header = table.createTHead().insertRow();
      for (const title of ['Nome', 'Login', 'Senha inicial']) header.append(element('th', title));
      const body = table.createTBody();
      for (const {name, login, password} of entries) {
        const row = body.insertRow();
        for (const value of [name, login, password]) row.append(element('td', value));
      }
      section.append(table);
      doc.body.append(section);
    }
    sheet.print();
  };
  return dialog;
}
