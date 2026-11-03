# Validação do fluxo de Confrontos — 3 NOV 2026

Base: `83167a9`. Entrega: persistência da simulação, salvar/aceitar separados, reposicionamento opcional, Cfm somente para degradação positiva, clonagem independente, bloqueio de resultado inócuo, isolamento de Efeitos/Confrontos e caixa comum de erros por cinco segundos acima da escala.

Validação em cópia isolada, com contas, KMZ e bancos descartáveis. Nenhum confronto operacional foi criado, aprovado ou efetivado para testar.

- Python: 210 casos, sem falhas; três casos opcionais pulados pelas condições existentes da suíte. Após os últimos ajustes, repetidos os testes dirigidos de Confrontos.
- JavaScript: 82 testes aprovados.
- Navegador: 30 roteiros aplicáveis aprovados, incluindo a nova sequência completa de Confrontos. O roteiro opcional `official-snapshot-browser-check.mjs` exige cópias oficiais indicadas por variável de ambiente e não foi executado.
- Conferência visual de Simulação em 1440 × 1000 e 390 × 844; tabela com rolagem própria em tela estreita.
- Erros induzidos com popup aberto: mensagem acima da escala, substituição da anterior e desaparecimento após cinco segundos. Falha de salvamento conserva a janela e permite repetir a ação.
- Salvar e recarregar recupera rodada, parâmetros e ajustes; voltar descarta somente edições não salvas. Zerar degradação remove Cfm automático mesmo após reabertura. Aceitar não exige conferir posições. Resultado inócuo não envia.
- Clone usa base vigente, não reaplica as perdas do original e não copia aceitação/aprovações. Atualização de tropas devolve à preparação e conserva pareceres anteriores no histórico.
- Bateria de regressão inclui efeitos, aprovação, propostas dos partidos, acesso por perfil, editor, importação, exportação, camadas, mapa estruturado, cartografia e desempenho/cache.

Expectativas antigas dos roteiros foram alinhadas à interface já presente na base: importação dentro do mapa, renderização assíncrona das molduras, destaque de efeito em vigor e representação atual da marca D. As verificações de erro passaram a localizar a caixa comum em vez de textos antigos nos painéis.

Publicação: commit/push somente após os resultados acima e conferência do diff. Implantação no Raspberry com backup consistente e verificação do serviço; preservar integralmente o script local não versionado de redefinição de senha e não publicar dados operacionais.


## Ajustes posteriores de interface e cancelamento

Clonar rascunho passou à barra junto de Atualizar lista. Salvar simulação atual mantém a janela aberta, atualiza o último ponto salvo e mostra confirmação à direita. Voltar para confronto integra a mesma fileira de ações. Aceitar simulação tem destaque dourado e indicação de processamento; cliques repetidos e fechamento por Esc são bloqueados enquanto a operação termina. Os botões do mapa/editor têm resposta visual de clique e o login tem estado visual de pressão.

Administração, adjunto/chefia de Movimento e Manobra e Ch/SCh DIREx podem cancelar rascunhos. A nova permissão não libera criação/edição à direção nem cancelamento de confronto já enviado. A matriz de permissões foi verificada no servidor e o cancelamento pela direção foi exercitado no navegador.

Validação deste complemento: 211 casos Python, com três pulados e nenhuma falha; 82 testes JavaScript; roteiros de Confrontos, editor, modos, camadas, visualizador e login aprovados. Simulação conferida em desktop e celular.
