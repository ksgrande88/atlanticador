# Validação para MVP 1.0 — 29 OUT 2026

Executada localmente após autorização do usuário, sobre a versão 0.9 (`00b3dc8`). Correções desta rodada ainda não publicadas no RPi. Nenhum teste destrutivo usou a base operacional: os servidores de teste receberam contas sintéticas e diretórios temporários. A prova cartográfica usou cópias privadas dos KMZ em `output/validation-1.0/official-fixture`.

## Resultado

- 74 testes Python e 69 testes JavaScript aprovados.
- 17 roteiros de navegador, incluindo seis cenários integrados novos; resultados detalhados em `output/validation-1.0/final-report.json` e logs adjacentes.
- Fluxos: cadastro e segregação de fontes, login/card, seleção por clique/área e modificadores, desfazer, movimento/prévia, desenhos contínuos, cores OK/X, efeitos e aprovações, agendamento, degradação/recuperação, Cfm, histórico público, marca D, exportações e painéis desktop/celular.
- KMZ reais copiados: 12.882 feições renderizadas; catálogo operacional Azul 446, Vermelho 524, DIREx 1.480; zero espelhos duplicados; zero erros JavaScript.
- Inspeção visual dos painéis desktop e celular registrada nas capturas de `output/test-effects`.

## Falhas corrigidas

1. Bundle do motor de calungas corrompido por normalização textual anterior. Restaurado byte a byte da referência original; protegida sua preservação em `.gitattributes`. Não normalizar esse arquivo com `splitlines()`.
2. Fechamento manual comparava versões dos originais com hash dos KMZ indexados. Agora valida as versões apresentadas e entrega ao fechamento os hashes dos bytes efetivos.
3. Degradação e recuperação sucessivas da mesma feição eram recusadas no mesmo efeito. Operações quantitativas são aplicadas na ordem; trocar o estado substitui a proposta de estado anterior.
4. Desfazer seleção por área revertia somente um dos itens. A área inteira constitui uma operação de seleção.
5. Prévia do mapa compartilhava a referência mutável da lista de efeitos e podia deixar de detectar alterações. O mapa mantém uma cópia independente.
6. A camada de inimigos confirmados podia iniciar desligada. Agora entra na visibilidade inicial do partido receptor; continua suprimida como duplicação na visão geral DIREx.
7. Marca D recebeu proporção própria para evitar alargamento.

Testes antigos foram ajustados às regras já aprovadas (destruição irreversível, Rcp independente, novos rótulos, painéis recolhíveis e rodapé compacto), preservando verificações funcionais.

## Limites e próxima etapa

A rodada valida a implementação local; não equivale a ensaio com centenas de usuários simultâneos nem à execução integral no RPi. A implantação 0.9 anterior foi confirmada pelo usuário com serviço ativo e HTTP 200. Esta rodada não reiniciou o túnel, não atualizou o aparelho e não alterou permissões no Drive.

Ajustes finais, identificação da versão MVP 1.0, commit/push e implantação final permanecem como etapa de fechamento.


## Fechamento final autorizado — 29 OUT 2026

Após os ajustes de efeitos e de acesso: 94 testes Python, 72 testes JavaScript, 19 roteiros de navegador e dois fluxos novos integrados de ingresso/bloqueios passaram. A rodada final inclui card de redirecionamento, cards dos partidos, troca obrigatória de senha, relatório CSV e liberação nominal. Rótulos da interface e metadados do pacote atualizados para versão 1.0. Histórico e instruções completos em TESTE-RPI-1.0.md.

O commit/push foi autorizado pelo usuário. A instalação no RPi5 foi tentada, mas a autenticação SSH recusou a conexão automática; a disponibilidade de rede não equivale a credencial de administração. Não houve atualização nem reinício do RPi nesta tentativa. O endereço do túnel foi preservado.
