# Orientações para a IA que auxilia o operador

Explique ao operador leigo as opções de instalação, sem exigir que ele domine comandos ou administração de servidores. Primeiro identifique se o sistema rodará no computador do administrador ou em um servidor da TI e confira a versão do Python. A aplicação usa a biblioteca padrão Python e componentes locais de navegador; não instale dependências por suposição.

O ponto de entrada da distribuição é `serve.py --distribution`. A tela inicial tem Atlanticador e AZUVER 2026 — Legado. `README.md` explica o fluxo; `docs/VERSAO-3.0.md` descreve a separação dos ambientes. Não inicie a distribuição pelo modo operacional antigo sem a opção `--distribution`.

O cenário permanente pertence ao administrador e fica em `distribution-data/scenario`, ou na pasta explicitamente indicada por `--data-dir`. Nunca a substitua, apague ou distribua para resolver uma dificuldade de instalação. Cadastre o primeiro administrador no próprio servidor e depois organize o acesso pela rede com a TI, se necessário.

O administrador do exercício é identificado pelo cadastro inicial, não por nomes ou logins históricos da AZUVER. Não conceda permissões copiando esses logins. O identificador do responsável fica nos metadados existentes do cenário; não é necessário alterar o esquema SQLite.

O legado distribuível é um acervo previamente higienizado em `distribution/legacy`, validado por um manifesto. Nunca aponte `--legacy-dir` para um banco operacional, um backup ou uma pasta de usuários. Não copie cadastros, senhas, CPFs, registros de acesso nem credenciais do exercício original para essa pasta.

Cada visitante do legado recebe um banco temporário separado e uma identidade de navegador exclusiva. F5 mantém a sessão; Encerrar experimento, expiração e reinício do servidor descartam as alterações. Não transforme o legado em um banco compartilhado nem habilite os poderes desse visitante no exercício permanente.

Antes do login do exercício novo, a tela mostra apenas o mapa-base público centrado em Brasília e a interface vazia; não consulta tropas ou feições privadas. Preserve a autenticação, o isolamento dos partidos e as aprovações do exercício permanente. Não altere o esquema SQLite por conveniência ao importar CSV: use os modelos do próprio aplicativo.

Ao verificar mudanças, use dados fictícios em uma pasta descartável. Não efetive efeitos nem faça testes destrutivos na situação real do operador. Uma conferência local não comprova publicação ou atualização de outro servidor. Confirme cada destino separadamente e preserve serviços de outros sistemas.
