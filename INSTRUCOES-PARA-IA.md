# Orientações para a IA que auxilia o operador

Explique ao operador leigo as opções de instalação, sem exigir que ele domine comandos ou administração de servidores. Primeiro identifique se o sistema rodará no computador do administrador ou em um servidor da TI e confira a versão do Python. A aplicação usa a biblioteca padrão Python e componentes locais de navegador; não instale dependências por suposição.

O ponto de entrada do pacote é `serve.py --scenario`, ou Iniciar-Atlanticador.cmd no Windows. O ZIP contém somente o Atlanticador, sem o acervo AZUVER, sem banco inicial e sem opção Legado. Na abertura aparece o cadastro do primeiro administrador ou, se já cadastrado, o login. `README.md` explica o fluxo. Não use `--distribution` neste ZIP: esse modo é reservado à instalação histórica com acervo separado, que não acompanha a entrega.

O cenário permanente pertence ao administrador e fica em `scenario-data`, ou na pasta explicitamente indicada por `--data-dir`. Nunca a substitua, apague ou distribua para resolver uma dificuldade de instalação. Cadastre o primeiro administrador no próprio servidor e depois organize o acesso pela rede com a TI, se necessário.

O administrador do exercício é identificado pelo cadastro inicial, não por nomes ou logins históricos da AZUVER. Não conceda permissões copiando esses logins. O identificador do responsável fica nos metadados existentes do cenário; não é necessário alterar o esquema SQLite.

Nunca acrescente dados, contas, senhas, CPFs ou backups do exercício anterior para completar esta instalação. Uma instalação nova começa sem tropas, efeitos ou operadores herdados. O histórico do projeto pode continuar no Sobre.

Antes do login do exercício novo, a tela mostra apenas o mapa-base público centrado em Brasília e a interface vazia; não consulta tropas ou feições privadas. Preserve a autenticação, o isolamento dos partidos e as aprovações do exercício permanente. Não altere o esquema SQLite por conveniência ao importar CSV: use os modelos do próprio aplicativo.

Ao verificar mudanças, use dados fictícios em uma pasta descartável. Não efetive efeitos nem faça testes destrutivos na situação real do operador. Uma conferência local não comprova publicação ou atualização de outro servidor. Confirme cada destino separadamente e preserve serviços de outros sistemas.
