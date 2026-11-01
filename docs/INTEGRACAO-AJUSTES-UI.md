# Integração dos ajustes acumulados

Branch compartilhada: `feature/ajustes-camadas-importar`.
Base inicial: `d6c47e5` (versão 1.2). Destino do PR: `main`.

## Ajustes incluídos

1. Caixa parcial de camadas passa para vazia no clique; depois marcada e vazia.
2. Importar é habilitado somente para admin, Ch DIREx e SCh DIREx. Abre `/importar` em outra aba, diretamente no modo de importação do editor existente. A rota alternativa `/editor.html` tem a mesma restrição de servidor, inclusive em HEAD.
3. A ferramenta existente permanece como está: lê e compara arquivos e aplica somente ao rascunho local. Não foram criadas publicação de cenário, importação de efeitos para operadores ou outras funcionalidades.

Não há outras alterações adiadas autorizadas nesta entrega. A importação em bloco para operadores foi uma sugestão, não uma implementação aprovada. O carregamento inicial continua sendo tema de acompanhamento separado.

## Comandos para a outra implementação

Na branch que contém a outra implementação, após salvar o trabalho dela em commit:

```bash
git fetch origin
git merge --no-edit origin/feature/ajustes-camadas-importar
git push origin HEAD:feature/ajustes-camadas-importar
```

Isso inclui estes ajustes e publica o trabalho maior na mesma branch e no mesmo PR. O merge local preserva o commit dos ajustes, permitindo push normal, sem forçar o histórico. O PR pode receber título e descrição novos conforme o escopo final. A integração na main fica para o Squash and merge ao final; não atualizar o Raspberry nesta etapa.

Se o outro trabalho ainda não começou, pode partir diretamente desta branch:

```bash
git fetch origin
git switch -c feature/ajustes-camadas-importar --track origin/feature/ajustes-camadas-importar
```

## Pontos de contato para evitar conflitos

- `situation.py`: acrescenta somente `can_import` à resposta de status.
- `serve.py`: protege `/importar` e `/editor.html`, encaminhando a primeira ao editor existente.
- `frontend/viewer.html` e `frontend/src/viewer.mjs`: identificação e acionamento do botão.
- `frontend/src/situation-ui.mjs`: habilitação conforme a permissão retornada pelo servidor.
- `frontend/src/app.mjs`: entrada direta no modo Importar para `/importar`.
- `frontend/src/layer-tree.mjs`: clique da caixa parcial.
- `tests/browser-harness.mjs`: conta fictícia padrão do editor agora é admin, para refletir a restrição.

## Validação mínima solicitada

- `node tests/import-access-cycle-browser-check.mjs`: ciclo real no navegador, leitura KML no editor antigo e matriz de oito perfis, com GET/HEAD nas duas rotas.
- `node --test tests/layers.test.mjs`: cinco testes existentes aprovados.
- Sintaxe de Python/JavaScript e `git diff --check` aprovados.
- Bases e contas descartáveis; sem alteração da main ou do Raspberry.
