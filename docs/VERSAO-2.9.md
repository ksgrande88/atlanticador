# Atlanticador 2.9 — fechamento em 4 de dezembro de 2026

Esta versão consolida a edição cartográfica e as melhorias de interface testadas no Raspberry. Não implementa a distribuição da versão 3 e não remove contas, KMZ, propostas ou efeitos operacionais.

## Entrega

- Boxes coordenadas, com borda metálica, recolhimento por ícone e ausência de sobreposição.
- Editar separado de Efeitos; camadas privadas identificadas e publicação por cópia sujeita às aprovações existentes.
- Seleção, transformação por bordas/cantos, Alt para sobreposição, giro com centro móvel, vértices e círculos, corte com mira e suavização reversível.
- Carrossel com 44 modelos, incluindo Manobra, Mobilidade e medidas de Coor Fogos.
- Calungas privadas e Texto com contorno de contraste, negrito e entrelinhas.
- Exportação de camadas em JPG, PNG, GeoTIFF e KMZ e medições de distâncias, raios e áreas.
- Tutorial revisto com navegação fixa e rolagem apenas no texto.

## Validação e publicação

- JavaScript: 112 testes aprovados.
- Python: 278 testes, sem falhas; três verificações opcionais de navegador puladas na descoberta Python, cobertas pelos roteiros dedicados.
- Navegador: bateria de 45 roteiros autossuficientes, com bases temporárias; inclui edição, autenticação, permissões, aprovação, confronto, importação, exportação e tutorial. Falhas encontradas foram corrigidas e os roteiros afetados repetidos.
- O roteiro adicional de snapshot operacional não integra a bateria: exige entrada privada explícita e não foi executado contra dados reais.
- Revisão final corrigiu a classificação de textos e pontos de comando, validação de geometria, fechamento de diálogo por Esc e seleção de vértices em feições sobrepostas.
- Publicação prevista na branch main e na marca v2.9; atualização do Raspberry com cópia de segurança e conferência independente de versão, commit, serviço e HTTPS. A confirmação efetiva da implantação acompanha a entrega.

Todos os testes usam dados e contas fictícios. Nenhuma suíte é executada contra os dados operacionais. Código distribuível permanece separado de credenciais, cadastros e arquivos privados.

## Próxima versão

A versão 3 preparará a distribuição no Caranguejômetro, por ZIP e repositório, com orientação para IA e instalação no computador do administrador ou na TI. A abertura oferecerá novo cenário independente ou exploração do legado AZUVER 2026. Dados privados não serão distribuídos. Essa transição não integra a 2.9.
