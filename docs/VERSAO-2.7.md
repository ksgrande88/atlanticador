# Atlanticador 2.7

Lançamento de 22 de novembro de 2026.

- Boxes laterais de Medir e Exportar, com ícones próprios e opções na própria box.
- Até três boxes abertas, conforme o espaço disponível; a mais antiga recolhe ao ícone quando necessário. Camadas mantém a primeira posição.
- Medições de linha, caminho, raio e áreas com traços pretos e brancos, extremos ajustáveis e conclusão por duplo clique ou botão direito.
- Seleção da organização superior por busca e lista do mesmo partido; subordinação obrigatória nas novas calungas e no modelo CSV. É indicação gráfica, sem criar uma árvore organizacional persistida.
- Modificadores com fonte maior, nomes ajustados e miniaturas dos símbolos.
- Estado da tropa separado da subordinação; identificação e histórico resumido ao passar o ponteiro.
- Tutorial com instituições, cenário, unidades, operadores e medições no início; permissões explicadas.

O importador de operadores existente continua reservado a Ch DIREx. Este lançamento não altera suas colunas, papéis ou o funcionamento de aprovação no SQLite. As bases e calungas legadas da AZUVER são preservadas.

## Verificações

- Suíte Python: 250 testes, com três verificações de navegador executadas separadamente.
- Suíte JavaScript: 87 testes.
- Navegador: cinco medições e persistência do círculo; PNG, GeoTIFF, KMZ, recorte e cancelamento; ciclo de importação e permissões; disposição das boxes e novas imagens do tutorial.

## Raspberry

Publicação no GitHub e implantação no Raspberry são etapas distintas. Usar `tools/deploy_structured.py --update-only`, fixando o commit alvo e o commit atualmente instalado. O procedimento exige backup dos dados e preserva a configuração de serviço e acesso. Só considerar implantado após confirmar o commit remoto, o serviço ativo e a versão servida.
