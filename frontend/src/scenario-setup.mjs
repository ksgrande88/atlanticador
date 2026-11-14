export function installScenarioSetup({session, trigger, dialog, refresh}) {
  if (!session.can_configure_scenario) return;

  const form = dialog.querySelector('form');
  const status = dialog.querySelector('[role="status"]');
  const save = form.querySelector('button');
  const inputs = [...form.querySelectorAll('input')];
  const uploads = [...dialog.querySelectorAll('[data-source]')];
  const headers = {'X-CSRF-Token': session.csrf};
  let names = {...session.source_names};

  async function request(path, type, body) {
    const response = await fetch('/api/control/scenario/' + path, {
      method: 'POST', headers: {...headers, 'Content-Type': type}, body,
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error);
    return result;
  }

  async function updateSources() {
    const response = await fetch('/api/sources');
    if (!response.ok) throw Error('Não foi possível consultar as bases iniciais.');
    const {sources} = await response.json();
    for (const row of uploads) {
      const source = sources.find(item => item.id === row.dataset.source);
      if (!source) continue;
      names[source.id] = source.name;
      row.querySelector('legend').textContent = source.name;
      row.querySelector('output').textContent = source.status === 'ok'
        ? `${source.count} feições no KMZ atual` : 'Aguardando KMZ';
    }
  }

  function fillNames() {
    for (const input of inputs) input.value = names[input.name];
  }

  trigger.hidden = false;
  trigger.onclick = async () => {
    status.textContent = '';
    trigger.disabled = true;
    fillNames();
    try {
      await updateSources();
      fillNames();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      trigger.disabled = false;
    }
    dialog.showModal();
  };
  dialog.querySelector('[data-close]').onclick = () => dialog.close();

  form.onsubmit = async event => {
    event.preventDefault();
    save.disabled = true;
    status.textContent = 'Salvando nomes…';
    try {
      const body = JSON.stringify(Object.fromEntries(new FormData(form)));
      const result = await request('countries', 'application/json', body);
      Object.assign(names, result.names);
      fillNames();
      for (const row of uploads) row.querySelector('legend').textContent = names[row.dataset.source];
      status.textContent = 'Nomes salvos.';
      await refresh();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      save.disabled = false;
    }
  };

  for (const row of uploads) {
    const input = row.querySelector('input');
    const button = row.querySelector('button');
    button.onclick = async () => {
      const file = input.files[0];
      if (!file) {
        status.textContent = 'Selecione um arquivo KMZ.';
        return;
      }
      button.disabled = true;
      status.textContent = 'Conferindo e gravando o KMZ…';
      try {
        const result = await request('source/' + row.dataset.source, 'application/vnd.google-earth.kmz', file);
        row.querySelector('output').textContent = `${result.count} feições no KMZ atual`;
        input.value = '';
        status.textContent = `Base de ${names[row.dataset.source]} gravada.`;
        await refresh();
      } catch (error) {
        status.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    };
  }
}
