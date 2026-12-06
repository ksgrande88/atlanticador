# Atlanticador online: explorar, salvar e continuar

O servidor iniciado com `python3 serve.py --explore --no-sync --data-dir PASTA --legacy-dir LEGADO` mantém as entradas **Atlanticador** e **AZUVER 2026** na página principal. Atlanticador abre uma segunda tela com **Começar do zero** ou **Carregar arquivo salvo**. Começar do zero cria um cenário vazio; AZUVER abre uma cópia independente do cenário legado. Carregar recupera um arquivo produzido pelo botão **Salvar**, sem cadastro ou senha. O visitante tem poderes completos dentro da própria sessão.

O botão **Salvar**, com ícone de disquete ao lado do relógio, baixa um arquivo `Atlanticador-AAAAMMDD-HHMMSS.atlanticador.zip`. A data do nome é UTC. O botão grava os rascunhos abertos de efeitos e confrontos, aguarda as gravações já iniciadas e inclui o cenário, histórico, confrontos, efeitos, configuração do relógio, imagens utilizadas, camadas importadas, áreas, desenhos privados e preferências do navegador. A geometria ainda em desenho deve ser concluída para entrar no arquivo.

Para continuar em outro computador ou depois de encerrar a sessão, abra a página inicial, entre em **Atlanticador** e escolha **Carregar arquivo salvo**. Uma nova sessão recebe os dados e uma nova identidade de visitante, com poderes completos. O carregamento bem-sucedido substitui a sessão anterior desse navegador; um arquivo inválido conserva o trabalho atual. Recarregar a página preserva a sessão, enquanto ela não expirar. O arquivo baixado permite recuperá-la após expiração ou reinício do servidor.

As sessões têm o prazo e o limite de ocupação existentes no servidor; o trabalho só fica guardado fora dele quando o usuário baixa o arquivo. Cada clique em Salvar produz uma cópia para download. O navegador determina a pasta e se deve perguntar onde salvar.

O arquivo não contém contas, senhas, cookies, tokens de sessão ou reservas de edição. Ele inclui o conteúdo do trabalho; compartilhe-o apenas quando desejar compartilhar esse conteúdo. Os mapas de fundo continuam dependendo dos provedores de mapas. A carga aceita até 128 MB comprimidos e 512 MB descompactados. Arquivos ZIP comuns ou a distribuição do programa não são arquivos de trabalho.

A importação verifica formato, limites, caminhos e tabelas permitidas. Os dados são copiados para uma estrutura SQLite criada pelo próprio programa; comandos SQL, gatilhos e contas de arquivos enviados não são executados nem importados. Os modos permanentes `--scenario` e `--distribution` conservam a autenticação existente.

## Conferência dirigida

Os testes sintéticos de salvar/carregar e das rotas HTTP estão em `tests/test_online_save.py`. O roteiro `tests/exploration-browser-check.mjs` cobre a interface, o download, o carregamento em outro visitante, o rascunho aberto e os desenhos locais. Usa exclusivamente dados de teste.

Para esta alteração, os quatro cenários de `OnlineSaveTests` substituem quatro dos dez cenários gerais, complementados por isolamento de experimentos, login nas rotas privadas, fontes por partido, efeitos combinados, autoridade nas aprovações e conservação de um KMZ válido após falha de atualização.

A instalação no RPi é uma etapa separada do commit/push. Este documento descreve o código; não confirma que um servidor foi atualizado.
