# Tutorial visual — ATLANTICADOR

Acesso pelo botão **Tutorial** no menu superior do mapa (`viewer.html`).

Nove capturas originais em `frontend/assets/tutorial/1.jpg` a `9.jpg`, recuperadas dos anexos fornecidos pelo usuário. O visualizador usa JavaScript e CSS nativos, inspirado no lightbox de `ksgrande88/MonitorFPV`.

- Setas laterais e setas do teclado percorrem as nove telas em ciclo.
- Botão + ou clique na imagem amplia; a área ampliada permite rolagem. Use os botões laterais para mudar de tela durante o zoom.
- Contador, título e legenda acompanham a imagem; trocar de tela restaura o enquadramento.
- Esc, × ou clique no fundo fecham; o foco retorna ao botão Tutorial.
- Dialog modal nativo mantém o foco e bloqueia interação com o mapa; layout adapta-se ao celular.

Conteúdo: interface/camadas/tamanho/transparência; menu e Exportar; conceito de efeitos e duas confirmações Ch Seç → Cmt; caixas que abrem Adição/Movimentação/Degradação/Estado; inclusão de símbolos; posicionamento; movimentação; degradação/recuperação e estado; Enviar para aprovação. A opção administrativa presente na captura 9 não integra as instruções.

## Validação dirigida — 30 OUT 2026

Conferência em Edge headless, com servidor, conta e pasta de dados temporários isolados: abertura pelo menu, carregamento das nove imagens, contador, setas do teclado e botões, retorno circular, zoom por botão e imagem, fechamento por Esc e × e restauração do foco. Capturas inspecionadas em 1440×950 e 390×844; dialog dentro do viewport móvel.

Publicação no GitHub e atualização do Raspberry Pi são etapas distintas.
