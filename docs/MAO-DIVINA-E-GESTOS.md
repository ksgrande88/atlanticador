# Mão Divina e gestos do mapa — 31 OUT 2026

## Autoridade excepcional

O botão Mão Divina sai do menu superior. Na caixa de efeitos, abaixo dos controles ordinários, dois botões ocupam toda a largura:

- Mão Divina - Efeito Imediato
- Mão Divina - Anular Efeito

A capacidade `can_divine` é calculada no servidor e permitida apenas para contas DIREx com `admin_demo=true` (o administrador existente), `majcarneiro` exercendo `sch_direx` e `tcmatozo` exercendo `ch_direx`. Outros usuários não recebem os botões e são recusados no servidor, mesmo que enviem a requisição manualmente. A capacidade permite consultar e decidir efeitos de outras células, sem ampliar a edição ordinária desses rascunhos.

## Aplicação imediata

A ação interna `efetivar_admin` é mantida para compatibilidade. A intervenção é explícita, registrada nominalmente e dispensa o fluxo ordinário de duas aprovações. A situação deve estar fechada. Pode aplicar rascunho, devolvido, em aprovação, agendado, em conflito ou negado que ainda seja válido. O agendamento anterior é preservado em `divine_previous_schedule`, e a aplicação ocorre imediatamente. Efeitos já efetivados, anulados ou revertidos não são reaplicados.

Conflitos pendentes continuam exigindo conferência explícita e fundamento. As aprovações normais continuam exigindo duas pessoas distintas. O texto institucional anterior sobre dupla aprovação descreve o fluxo ordinário; Mão Divina passa a ser a exceção administrativa autorizada.

## Anulação

A ação interna `anular_admin` pode encerrar um efeito não efetivado sem alterar o mapa. Em efeito efetivado, recupera a condição anterior das tropas atingidas e remove as adições e camadas criadas pelo próprio efeito. Mantém o registro original, acrescenta auditoria e publica a situação resultante. Faz backup SQLite privado antes da reversão efetiva.

Não sobrescreve alterações posteriores ainda ativas. Havendo dependência, recusa atomicamente e orienta a anular primeiro os efeitos posteriores relacionados. Após anular o mais recente, permite prosseguir em ordem inversa, mesmo com revisões monotônicas maiores, desde que a condição atual corresponda ao resultado do efeito selecionado e não exista intervenção posterior ativa.

Efeitos pendentes que dependam de uma adição impedem removê-la até que a dependência seja resolvida. A revisão esperada continua obrigatória. A anulação mantém histórico e marcações da intervenção DIREx. Efeitos anulados deixam de integrar as prévias de efeitos no mapa.

## Gestos

Duplo clique no fundo ou em feição comum mantém o zoom padrão do Leaflet. Sobre calunga, impede esse zoom e preserva a consulta de histórico quando houver identidade oficial. Modos de desenho/seleção de efeitos continuam controlando seus próprios gestos.

A abertura em estrela aceita somente símbolos marcados como calunga ou com moldura militar reconhecida. Marcadores comuns, textos, linhas e áreas não entram no agrupamento. Imagens importadas sem marca explícita são avaliadas pela moldura retangular militar já reconhecida pelo aplicativo; uma imagem não reconhecida não é promovida automaticamente a calunga.

## Validação

Limite inicial de dez, ampliado expressamente pelo usuário em cinco créditos: 14 usados, um não usado. Todas as execuções usaram bases e contas fictícias.

1. Sintaxe dos três arquivos Python e quatro módulos JS alterados.
2. Matriz de autorização: três perfis autorizados e negativas de escrita nos demais.
3. Efetivação de outro autor, agendamento futuro, conflitos e manutenção da dupla aprovação ordinária.
4. Anulação de agendado sem modificar o mapa; duplicação recusada; auditoria preservada.
5. Reversão de posições, degradação e confirmação, retirada das próprias adições, backup e KMZ.
6. Recusa atômica de alterações posteriores e dependências.
7. Interface dos três perfis, botões em largura total, ausência no adjunto comum, execução e anulação pela UI, retirada do menu superior.
8. Gestos: execução não concluiu a espera parametrizada do zoom.
9. Repetição apenas do cenário 6 após permitir reversões sucessivas na ordem inversa: aprovado.
10. Repetição do cenário de gestos com espera por animação: mesma falha na espera parametrizada.
11. Diagnóstico dos eventos reais: manipulador ativo, zoom 10→11, sem erro JS.
12. Repetição do gesto: espera da automação continuou inconclusiva.
13. Medição direta confirmou 10→11; a estrela teve três calungas válidas, contrariando a expectativa artificial de exatamente duas; o marcador comum permaneceu fora.
14. Cenário completo de gestos com a expectativa correta: fundo aumenta zoom; calunga suprime; todos os participantes da estrela são calungas e o marcador comum fica de fora. Aprovado.

Sem suíte completa, commit, push, inclusão no PR do Sobre ou implantação no Raspberry nesta etapa.
