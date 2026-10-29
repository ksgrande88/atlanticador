# Instruções de trabalho — ATLANTICADOR

## Testes

Regra expressa do usuário, de 29 OUT 2026:

- Não executar todos os testes a cada alteração. A suíte completa fica para a etapa de commit.
- Alterações estéticas recebem somente a conferência visual pertinente, sem suíte automatizada por padrão.
- Implementações funcionais complexas, antes de commit, usam os dez testes principais de `docs/TESTES-RAPIDOS.md`, executáveis por `python3 tests/run_smoke.py`.
- Em falhas, repetir apenas o teste dirigido necessário. Não transformar os dez testes em dez suítes, nem acrescentar todos os roteiros de navegador por rotina.
- Para mudanças de interface, escolher conferências dirigidas ao comportamento alterado; se compuser dez cenários específicos, substituir os menos pertinentes em vez de ampliar a bateria.

## Git e dados operacionais

- Aguardar o usuário pedir commit. Conforme sua convenção, esse pedido inclui commit e push ao GitHub. Atualização do RPi é uma etapa separada.
- Preservar alterações existentes de outros trabalhos no mesmo checkout.
- Não executar testes em dados operacionais reais; não fechar a situação nem efetivar eventos reais para testar.
- Não adicionar ao Git cadastros, CPFs, senhas, tokens, bancos, KMZ operacionais ou PDFs privados de apoio.
