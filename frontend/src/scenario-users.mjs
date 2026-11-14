const MODEL = '\ufefflogin;nome;partido;email;perfil;posto;funcao;celula\r\n';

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
  const trigger = document.getElementById('import-scenario-users');
  const dialog = document.getElementById('scenario-users-dialog');
  const file = dialog.querySelector('input');
  const preview = dialog.querySelector('[data-preview]');
  const save = dialog.querySelector('[data-import]');
  const report = dialog.querySelector('[data-credentials]');
  const status = dialog.querySelector('[role="status"]');
  const results = dialog.querySelector('[data-results]');
  let reviewed = null;
  let credentials = [];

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
          addResult([user.name, user.login, user.party, role, user.email].filter(Boolean).join(' · '));
        }
        reviewed = result.errors.length ? null : csv;
        status.textContent = reviewed ? `${result.users.length} contas prontas para gravar.` : 'Corrija as linhas indicadas.';
      } else {
        credentials.push(...result.credentials);
        status.textContent = `${result.credentials.length} contas gravadas. Baixe as senhas iniciais antes de recarregar.`;
        report.hidden = false;
        file.value = '';
      }
    } catch (error) {
      status.textContent = error.message;
    } finally {
      file.disabled = false;
      preview.disabled = !file.files.length;
      save.disabled = !reviewed;
    }
  }

  trigger.hidden = false;
  trigger.onclick = () => dialog.showModal();
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.querySelector('[data-model]').onclick = () => download('modelo-usuarios.csv', MODEL);
  file.onchange = () => {
    reviewed = null;
    preview.disabled = !file.files.length;
    save.disabled = true;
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
      file.disabled = preview.disabled = false;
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
}
