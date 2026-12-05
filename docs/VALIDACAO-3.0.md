# Validação da versão 3.0

Revisão de fechamento em 4 de dezembro de 2026, com dados fictícios ou cópias higienizadas. Nenhum teste foi executado na base operacional do Raspberry.

## Cobertura

- Python: 286 testes descobertos; 283 passaram na execução principal e os três testes de navegador inicialmente condicionais foram habilitados e passaram separadamente.
- JavaScript: 112 testes passaram.
- Navegador: 76 fluxos dos quatro roteiros principais passaram (editor, modos, camadas/KML e visualizador). O teste de zoom foi atualizado para conferir o passo de meio nível.
- Distribuição: abertura dos dois ambientes, primeiro administrador, novo cenário vazio, visitante sem senha, poderes, separação entre visitantes, F5, alternância e encerramento foram conferidos.
- Recursos finais: relógio automático corrido/expediente, referências de calendário, cópia de coordenadas de ponto/área, camadas criadas explicitamente e diagramação de Sobre, Efeitos e Confronto receberam conferências dirigidas.
- Privacidade: o manifesto e as tabelas do legado são validados; o acervo não contém as tabelas de contas, sessões ou controle de acesso originais. A fila de publicação foi esvaziada. O pacote exclui dados privados de instalações e relatórios de credenciais.

## Acervo de estudo

O legado higienizado possui três fontes, 2.518 elementos oficiais, 97 registros de efeitos, 18 confrontos e 124 snapshots. A quantidade de feições renderizadas também inclui a geometria das bases e não equivale à contagem de elementos oficiais. A instalação limpa de referência carregou 9.320 feições.

O manifesto lista 506 arquivos do acervo. Identificadores técnicos e referências entre bases e versões são validados. A proteção de privacidade preserva sequências numéricas dentro de hashes e identificadores técnicos.

## Instalação e entrega

A entrega final foi ajustada para conter somente o Atlanticador, sem acervo AZUVER, com cadastro inicial direto e dados novos em `scenario-data`. As contagens do legado acima documentam a revisão do modo histórico separado; não indicam conteúdo do ZIP.

O ZIP é construído por `tools/build_distribution.py`, com README próprio de distribuição e instruções para IA. A conferência final inclui extração em pasta nova, verificação do manifesto e abertura no navegador. O relatório da entrega identifica o commit publicado e o SHA-256 do ZIP; esses identificadores não ficam neste documento para evitar uma referência circular ao pacote.

## Limites

As conferências de navegador usam fundos externos bloqueados em parte dos testes, mantendo verificáveis as feições locais. Mapas-base dependem de internet. Shapefile requer as dependências opcionais documentadas. O legado continua identificado como AZUVER 2026 e preserva o histórico higienizado; os poderes livres se limitam à cópia temporária de cada visitante.

A versão distribuível não inclui o cadastro ou as credenciais da AZUVER. A atualização do Raspberry é uma operação separada da publicação da 3.0 no Git e da entrega do ZIP.
