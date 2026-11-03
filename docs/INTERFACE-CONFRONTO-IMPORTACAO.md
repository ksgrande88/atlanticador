# Interface de Confronto e importação — 2 NOV 2026

A conferência de identificação volta ao pop-up. No Confronto, clique seleciona
somente a tropa atual, Shift adiciona e Ctrl desmarca. A seleção por retângulo
continua disponível nos efeitos; no Confronto foi retirada. Botão do meio e
Espaço + arrasto movimentam o mapa.

Os controles existentes dos partidos passam aos pareceres responsáveis. Movimento
e Manobra tem parecer próprio; Fogos concentra suas linhas de apoio. Os demais
pareceres apresentam seus próprios campos. As respostas são compartilhadas pelo
servidor, preservam autoria, revisão e justificativa de bypass, e ficam separadas
das alterações a efetivar. Alterações de contexto invalidam as respostas anteriores.

Simular Confronto apresenta os resultados, sem o bloco inicial de coeficientes.
A interface exibe DAMEPLAN, CombaTer, SBE adaptado e ATLANTICADOR. A coluna
base doutrinária e a indicação de movimento foram retiradas. Estados permanecem
manuais; nenhuma regra automática de estado foi adicionada.
Foram retirados os dois textos explicativos longos e os checkboxes GE/Ciber SBE.
O módulo `frontend/src/confrontation-models.mjs` não foi alterado.

Importar abre uma janela na interface atual. `/importar` encaminha à mesma tela;
`/editor.html` permanece disponível por compatibilidade, com acesso restrito.
Arquivos KMZ, KML, GeoJSON e rascunhos JSON usam o leitor existente. A inclusão
ocorre em grupo local identificado, na camada escolhida, sem gravar na situação
oficial. Recarregar a página encerra essas inclusões locais. A publicação de
cenários permanece fora deste fluxo.

Validação: testes dirigidos de Confronto, os dez testes principais e roteiro de
navegador para seleção, navegação, pop-up, pareceres, permissões, cancelamento,
persistência, apresentação móvel e importação local. Somente dados descartáveis.


## Ajustes de 3 NOV

- Confronto usa escudo e espada; recolhimento reduz a caixa a um botão compacto.
- O resumo mantém uma única lista de tropas e os blocos laterais de pareceres.
- Histórico de efeitos identifica feições, alterações e decisões em fonte menor.
- Selecionar um efeito enquadra as feições e abre suas camadas. Efeitos em vigor
  destacam os registros atuais sem reaplicar resultados ou movimentações.
- Na efetivação de um confronto, todas as unidades conferidas como Bda/Brigada
  recebem confirmação, pelo mecanismo existente de compartilhamento entre partidos.
  A confirmação não é aplicada no rascunho ou na primeira aprovação, nem duplicada
  quando já está entre as operações. Regimentos não recebem confirmação automática.

Motor numérico e propostas de otimização de banco/cache não foram alterados.
A verificação dirigida usa somente dados descartáveis. A falha pré-existente do
roteiro amplo de exportação de símbolo continua fora deste conjunto de ajustes.
