# Menu comum e consulta de Carta Situação — 3 NOV 2026

Base GitHub: `9f9c2e46376aa19b1def396285e42d72b89ea3ee`.

## Entrega

- Confronto permanece visível e desabilitado quando não há permissão. Falha ao verificar permissão mantém o botão desabilitado.
- Carta Situação consulta confrontos pela tela existente, sem simular, editar, criar, responder, aprovar ou usar Mão Divina.
- Partidos mantêm Editar para propostas quando sua atribuição é reconhecida; leitores não ganham edição. Importar e Confronto ficam desabilitados; Exportar, Tutorial e Sobre permanecem disponíveis.
- Hierarquia preservada por decisão expressa do usuário: TO/FTC com duas aprovações distintas, chefia e ChEM/Cmt; Ciber/Op Esp/CLTO com uma aprovação superior. Propostas não alteram o mapa; apenas células destinatárias e direção as recebem depois do envio autorizado.
- Nenhuma mudança nos modelos de degradação, cadastros, senhas ou dados operacionais.

## Verificação

- Suíte Python completa: 200 testes, sem falhas, três pulados por condições opcionais.
- JavaScript: 82 testes aprovados.
- Dez testes principais: aprovados.
- Regressão de navegador completa: 30 roteiros executados; resultados consolidados com 24 aprovados e seis falhas já reproduzíveis na cópia da base anterior.
- Os roteiros específicos de Confronto (incluindo GARCIA), propostas dos partidos e perfil administrativo de partido passaram. Capturas desktop/mobile conferidas em dados fictícios.

Falhas herdadas registradas, sem ampliar o escopo desta mudança:

1. `effect-controls-browser-check.mjs`: seletor `.effects-list` ambíguo entre Efeitos e Confronto. Na primeira execução também ocorreu timeout do cenário de resposta HTTP 502; na repetição dirigida chegou à mesma falha de seletor da base.
2. `effects-browser-check.mjs`: asserção da exportação SVG/PNG da calunga.
3. `situation-browser-check.mjs`: importa o mesmo roteiro de Efeitos e repete sua falha.
4. `import-access-cycle-browser-check.mjs`: erro de parsing HTTP em requisição HEAD com redirecionamento/Connection close no runtime de teste.
5. `map-export-browser-check.mjs`: depende de imagem sintética num caminho absoluto de Windows ausente neste ambiente.
6. `viewer-browser-check.mjs`: asserção na linha 31, também reproduzida sem as alterações da entrega.

A execução usou dados descartáveis e Chrome Headless Shell 156.0.8078.79. Não houve execução de testes sobre a base real.

## Implantação e limpeza operacional

GitHub, checkout do computador e RPi são etapas distintas. O acesso SSH ao RPi via Tailscale e IPv6 direto estava indisponível nesta sessão. A atualização do servidor e a anulação/retirada dos testes das filas dependem de acesso à instalação real; não foram executadas como parte desta validação. A limpeza deve identificar os registros de teste, preservar auditoria e respeitar dependências de efeitos posteriores. Não apagar tabelas nem reconstruir a base oficial.
