import {readMapFile} from './exchange.mjs';
import {uid} from './scene.mjs';

export const GEOGRAPHY_PRESETS = [
  {id: 'south-america', label: 'Países da América do Sul', action: 'Importar países da América do Sul', file: 'paises-america-do-sul.kmz'},
  {id: 'brazil-states', label: 'Estados do Brasil', action: 'Importar estados do Brasil', file: 'estados-brasil.kmz'},
];

export async function readGeographyPreset(preset) {
  const response = await fetch('/assets/geography/' + preset.file);
  if (!response.ok) throw Error('A base geográfica está indisponível.');
  return readMapFile(new File([await response.blob()], preset.file), {background: true});
}

export function geographyDraft(login) {
  let opened;
  function database() {
    return opened ??= new Promise((resolve, reject) => {
      const request = indexedDB.open('atlanticador-geography', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('drafts');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(Error('O armazenamento local está ocupado.'));
    });
  }
  async function operation(mode, action) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('drafts', mode);
      const result = action(tx.objectStore('drafts'));
      tx.oncomplete = () => resolve(result.result);
      tx.onabort = () => reject(tx.error);
      tx.onerror = () => reject(tx.error);
    });
  }
  return {
    read: () => operation('readonly', store => store.get(login)),
    save: scene => operation('readwrite', store => store.put(scene, login)),
  };
}

export function installGeographyPanel({tree, currentScene, change, fit}) {
  const panel = document.createElement('section');
  panel.className = 'geography-workspace';
  const title = document.createElement('h2');
  title.textContent = 'Montagem do cenário';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const back = document.createElement('a');
  back.href = '/mapa';
  back.textContent = 'Voltar ao mapa';
  panel.append(title);
  for (const preset of GEOGRAPHY_PRESETS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = preset.action;
    panel.append(button);
    button.onclick = async () => {
      if (currentScene().nodes.some(node => node.geographyPreset === preset.id)) {
        status.textContent = 'Esta base já está no rascunho.';
        return;
      }
      button.disabled = true;
      status.textContent = 'Carregando a base…';
      try {
        const {scene: incoming} = await readGeographyPreset(preset);
        change(scene => {
          const roots = incoming.nodes.filter(node => !node.parent);
          if (roots.length === 1 && roots[0].type === 'group') {
            Object.assign(roots[0], {name: preset.label, parent: 'branch-direx', geographyPreset: preset.id});
          } else {
            const group = {id: uid(), type: 'group', name: preset.label, visible: true,
              parent: 'branch-direx', geographyPreset: preset.id};
            for (const node of roots) node.parent = group.id;
            scene.nodes.push(group);
          }
          scene.nodes.push(...incoming.nodes);
          scene.features.push(...incoming.features);
        });
        fit();
        status.textContent = preset.label + ' no rascunho. Selecione uma camada para editar.';
      } catch (error) {
        status.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    };
  }
  panel.append(status, back);
  tree.before(panel);
}
