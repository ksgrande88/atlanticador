> **Fluxo DIREx atualizado — 28 OUT:** Editar abre a box Efeitos ao lado de Camadas. Efeitos são compartilhados pela célula, recebem dois checks e entram em vigor na aprovação final ou no GDH real programado. A proposta da chefia já leva o primeiro check. Esta regra substitui a efetivação manual separada do fluxo anterior. Consulte [Efeitos da DIREx](EFEITOS-DIREX.md). Implementação local; sem commit/push e sem atualização do RPi nesta etapa.

> **Acesso por partido — 28 OUT:** CPF aplicado às correspondências nominais confirmadas e nove tutores habilitados: 151 contas habilitadas no total. Azul recebe somente Azul; Vermelho, somente Vermelho; DIREx/tutores, visão geral. Consulta anterior ao fechamento está autorizada apenas para testes locais com `--allow-party-preview` em loopback. O serviço do RPi permanece sem esta atualização. Consulte [Cadastro e perfis](PERFIS.md).

# ATLANTICADOR — passagem para novo sandbox

Estado consolidado em **28 OUT 2026**, com o código da etapa publicado no GitHub no commit `bb4276f`. Este documento permite continuar sem recuperar toda a conversa. As regras completas e a operação estão em [TESTE-RPI-1.0.md](TESTE-RPI-1.0.md).

## Onde trabalhar e como interpretar o estado

- Repositório Windows: `D:\Dropbox\Adriano\python\atlanticador`.
- Repositório GitHub: `https://github.com/ksgrande88/atlanticador`, branch `main`.
- O usuário confirmou expressamente que **pedir “commit” inclui criar o commit e enviá-lo ao GitHub** neste projeto. O commit de implementação `bb4276f` foi publicado em `origin/main`; a instalação no RPi ainda precisa ser atualizada e verificada.
- Commit publicado da implementação desta etapa: `bb4276f` (substitui `c86f875` como referência anterior). A documentação de encerramento pode ter commit posterior. Consultar `git status --short --branch` e `git log -3 --oneline` no novo ambiente, em vez de presumir que o HEAD do RPi acompanha o Windows.
- Regra de trabalho: executar e testar alterações locais; aguardar o usuário pedir commit. Quando ele pedir, criar o commit e fazer push no GitHub, conforme confirmação expressa nesta conversa. Não solicitar outra confirmação apenas por se tratar do push correspondente. Atualização do RPi é uma etapa separada.
- Dados reais continuam **abertos, com zero eventos**, conforme verificação local antes do commit. Não fechar a situação real nem efetivar eventos para testar a interface.

## O que foi reunido nesta entrega

### Três fontes e composição da carta

A aplicação recebe Azul, Vermelho e DIREx. Na árvore conjunta, a ordem é Azul → Vermelho → DIREx; no desenho, a referência comum fica abaixo das sobreposições dos partidos. A documentação repetida dos partidos é ocultada na aba conjunta, mas permanece nas suas abas próprias. A seleção volta em cada abertura a Mov Man dos dois partidos e Limites e Áreas da DIREx; atualizações durante a sessão preservam as escolhas do usuário.

O KMZ DIREx no Drive já foi criado e publicado **antes do commit do código**. Tem 1.396 feições de referência e 84 na pasta Pontos de Interesse, total de 1.480. A pasta nova admite repetição temática e começa desmarcada. O Google Earth de acompanhamento por NetworkLinks é outro arquivo; não confundir com essa fonte.

Os contornos escuros do Vermelho ficam acima dos halos brancos. Na visão conjunta, os símbolos terrestres próprios do Vermelho recebem moldura de inimigo, em losango vermelho; o Azul mantém os calungas azuis. Nas abas próprias, os símbolos originais permanecem.

### Exportar

O submenu contém duas ferramentas:

1. **Imagem do mapa:** PNG e GeoTIFF em resolução elevada, com opção de desenhar um retângulo de recorte; KMZ das camadas visíveis ou selecionadas, com símbolos incorporados.
2. **Lista de coordenadas:** CSV dos pontos visíveis — tropas, eventos e locais de interesse — com nome, fonte, caminho, GEO e UTM; não inclui linhas/áreas. Pode restringir ao enquadramento.

As exportações respeitam aba, busca, visibilidade dos ancestrais e opacidade. A dispersão em estrela não muda as coordenadas exportadas. PNG/GeoTIFF capturam a apresentação; aumentar a resolução melhora os vetores, sem inventar detalhe dos mapas-base. O GeoTIFF preserva EPSG:3857 e rotação. O KMZ mantém a condição oficial e seu selo quando houver efeitos efetivados.

### Editar — situação oficial

Implementado um fluxo próprio, sem ativar a edição direta antiga:

- Situação oficial e fechamento manual dos KMZ.
- Novo evento com modelo deflagrador extensível, GDH, descrição interna, resumo público opcional, vários alvos e meios empregados.
- Propostas e decisões, com devolução/rejeição, aprovação e efetivação separadas.
- Histórico por elemento, acessível por busca, clique no selo ou duplo clique na feição.
- Administração funcional e fila do espelho DIREx.

Importar e Mão Divina continuam inativos. O cabeçalho indica Versão 0.5 / Situação e eventos; isso não constitui aceite final da versão 1.0.

## Regras operacionais já confirmadas pelo usuário

### Fechamento e fonte oficial

O fechamento está previsto para a noite de **29 OUT**, mas é **manual**, exclusivo do SCh/Ch DIREx. Compara as versões das três fontes e exige confirmação digitada. Não é reversível pela interface. Arquiva os originais e deixa de incorporar alterações posteriores dos arquivos dos partidos nesta instalação.

Antes do fechamento, o servidor consulta o Drive a cada 60 s e o navegador consulta versões a cada 15 s. Depois, o navegador mantém a consulta de 15 s, mas recebe a situação oficial derivada dos eventos efetivados. O aplicativo não altera por conta própria as permissões dos arquivos no Drive.

### Funções e aprovação

Funções: Adjunto de Célula, Chefe de Célula, SCh DIREx, Ch DIREx; tutores ficam em consulta geral. As atribuições nominais foram extraídas do organograma fornecido. MATOZO = Ch DIREx; CARNEIRO = SCh DIREx; CASAGRANDE = adjunto da coordenação, sem privilégio adicional de teste.

- Adjunto → Chefe da própria célula → SCh ou Ch DIREx.
- Chefe de célula → SCh ou Ch DIREx.
- Pelo menos duas pessoas distintas. Autor não aprova a própria proposta. Na revisão em três etapas, revisor da célula e aprovador final são pessoas diferentes.
- SCh/Ch podem suprir revisão de célula, preservando a separação da aprovação final.
- Só **efetivar** altera a situação; aprovação final deixa o evento aguardando efetivação.

Funções e células podem ser corrigidas pela direção com registro nominal. Células sem chefia explícita no documento não receberam uma chefia inventada. Conferir essas atribuições antes do fechamento operacional.

### Efeitos e desconflito

Ações: mover, degradar, destruir, neutralizar e recuperar. O movimento é informado por latitude/longitude de destino; ainda não existe seletor de destino por clique/arrasto nesse formulário.

Degradação é adicional e acumulada de 0–100%; destruição é condição explícita distinta. Neutralização bloqueia movimento e emprego de meios, não expira e exige recuperação efetivada em outro evento. Recuperar define a degradação residual de 0–99%. Correções e recuperações preservam os registros anteriores.

Cada alvo e meio empregado guarda a revisão usada na proposta. Se a situação mudar, a proposta precisa ser revista. Propostas pendentes sobre os mesmos elementos são relacionadas e exigem conferência explícita e fundamento antes da efetivação. Todos os efeitos entram em uma única transação; um conflito impede o conjunto. O sistema não infere os meios empregados a partir de texto livre: o proponente deve identificá-los no formulário.

Todos os horários são **reais de Brasília**, inclusive o GDH do evento; não confundir com a hora acelerada do jogo. Registro, aprovação e efetivação têm horários próprios. O histórico guarda pessoas, funções, decisões, motivos, devoluções e versões anteriores.

Os selos são amarelos com preto: Degrad N%, Destruído ou Neutralizado, sem substituir a identificação do calunga nem usar azul/vermelho para dano. X e hachuras sobre o símbolo permanecem uma proposta visual a validar.

### Partidos

O servidor segrega KMZ, fontes, manifestos e ícones por partido. Partidos só recebem os próprios efeitos efetivados e o resumo público; não recebem propostas nem tramitação nominal interna. Contas de partidos reais ainda não foram provisionadas: a segregação foi testada com contas fictícias. Login de partido exige conta habilitada e fechamento realizado.

## Pendência principal: publicação no Drive

O usuário confirmou que **não possui credencial de escrita** e autorizou preparar a fila para configurar a integração depois.

Já existem snapshots locais, backups datados e uma fila SQLite persistente para cada versão do espelho DIREx. A direção pode baixar cada versão em Editar → Funções e publicação. **Não existe consumidor de upload para essa fila e não ocorreu publicação automática no Drive.** Não marcar um trabalho como publicado apenas porque o arquivo local foi gerado ou baixado.

Próximo trabalho:

1. Definir e configurar a autorização de escrita no RPi, mantendo credenciais fora do Git e do navegador.
2. Implementar o consumidor da fila, com tentativas, registro de sucesso/falha e retomada sem perda das versões.
3. Atualizar o **mesmo ID DIREx** e preservar os backups, em vez de criar novos arquivos vigentes a cada evento.
4. Confirmar por download e hash a versão efetivamente publicada.
5. Ensaiar falhas de rede, reinício e repetição de uma tentativa em dados de teste, antes de ativar a situação oficial.

## Arquivos importantes para continuar

| Arquivo | Responsabilidade |
|---|---|
| `serve.py` | Autenticação e rotas do controle; origem/CSRF, limites e segregação das fontes. |
| `auth.py` | Cadastro privado, hashes, sessões e liberação condicional das contas de partidos. |
| `sources.py` | Fontes Drive/cache; passa a servir snapshots oficiais após fechamento. |
| `function_roles.py` | Atribuições iniciais de função/célula pelo organograma; não contém senhas. |
| `situation.py` | SQLite, regras de eventos/aprovação, conflitos, transações, histórico e fila. |
| `official_kmz.py` | IDs estáveis, geometrias atualizadas, selos PNG e espelho DIREx. |
| `frontend/src/situation-ui.mjs` | Todas as telas novas do menu Editar. |
| `frontend/src/kml.mjs` | Leitura dos atributos oficiais; omite selos auxiliares e cópias do espelho no mapa web. |
| `frontend/src/renderer.mjs` | Desenho dos selos e identificação para abrir histórico. |
| `frontend/src/source-view.mjs` | Visão por aba, referência repetida e seleção inicial. |
| `frontend/src/map-export*.mjs`, `map-crop.mjs`, `point-export.mjs` | Imagem/KMZ, recorte e CSV. |
| `frontend/assets/status/` | 102 PNG de selos, gerados no desenvolvimento; servidor dispensa Pillow. |
| `docs/TESTE-RPI-1.0.md` | Referência completa de decisões, limites e operação. |

As rotas de controle ficam em `/api/control/`: `status`, `elements`, `events`, `roles`, `triggers`, `freeze`, `publication/{id}`, `events/{id}/revise` e `events/{id}/decision`. Escritas exigem sessão, origem válida e CSRF. O estado oficial é verificado no servidor; desabilitar um botão não é a barreira de autorização.

## Dados privados e recuperação

- `data/accounts.json`: hashes das contas, fora do Git.
- `data/sources.json`: configuração privada das fontes.
- `data/situation.sqlite3`: funções, situação, eventos, auditoria, snapshots e fila; não substituir por um banco vazio ao atualizar.
- `data/situation-backups/`: originais do fechamento e cópias datadas dos KMZ oficiais.
- `data/kmz-cache/`, `data/icon-cache/`: caches privados.

As cópias KMZ não substituem backup da base SQLite: somente a base contém a tramitação e a fila. Os registros de auditoria recusam UPDATE/DELETE por gatilhos SQLite; isso não equivale a uma assinatura criptográfica contra um administrador com acesso ao arquivo. Uma falha de geração pode deixar uma cópia órfã no diretório de backups, mas ela não se torna a versão corrente.

Os três PDFs de apoio em `docs` permanecem locais e **não entram no commit**: organograma, FTC Azul e `em cj.pdf`. Não adicionar planilhas, CPFs, senhas, tokens, bancos, KMZ operacionais ou capturas de testes ao Git. `output/` está ignorado.

## Testes e limites da validação

Passaram ao encerrar a implementação:

- **34 testes Python:** servidor/autenticação e regras oficiais, autoaprovação, funções, conflitos, atomicidade multialvo, duas efetivações concorrentes, recuperação, emprego bloqueado, persistência e auditoria.
- **67 testes de lógica JavaScript:** camadas, estilos, exportações, grade, dispersão e atributos/selos oficiais no KML exportado.
- **24 fluxos do visualizador** em navegador.
- **9 verificações do controle oficial** em navegador: fechamento, três responsáveis, efetivação separada, selo, histórico nominal, partido segregado, CSRF, fila e celular.
- Exportação CSV, PNG, GeoTIFF, KMZ e recorte, incluindo matriz girada e conferência de tamanhos/rodapé.
- Cópias dos KMZ completos: fechamento isolado em cerca de 5 s no Windows; catálogo de 446 elementos Azul, 524 Vermelho e 1.480 DIREx. Leitura dos três snapshots no navegador, sem duplicação da pasta Situação Oficial e sem erro JavaScript. Esse número não mede desempenho do RPi.

Os testes usam contas fictícias e diretórios temporários. Não rodar fechamento ou eventos em `data` real para repetir uma demonstração. Os testes de mapa usam tiles sintéticos ou bloqueiam mapas externos; a conferência dos snapshots completos bloqueou também downloads de ícones externos. Não tratar isso como medição de fluidez com todos os mapas/ícones no RPi. Executar testes de duração de animação isoladamente para evitar disputa de CPU entre navegadores.

Comandos principais:

```bash
python3 -m unittest discover -s tests -p 'test_*.py' -v
npm test
node tests/viewer-browser-check.mjs
node tests/situation-browser-check.mjs
node tests/direx-source-browser-check.mjs
node tests/point-export-browser-check.mjs
node tests/map-export-browser-check.mjs
```

Os testes de navegador precisam de Python, Playwright e Chrome/Chromium. Neste Windows foram usadas as variáveis `ATLANTICADOR_PYTHON`, `ATLANTICADOR_PLAYWRIGHT_MODULE` e `ATLANTICADOR_BROWSER_PATH`. O runtime disponível está em `C:\Users\Adriano\.cache\codex-runtimes\codex-primary-runtime\dependencies`; o alias padrão `python3` do Windows pode não funcionar. O teste opcional `official-snapshot-browser-check.mjs` exige `ATLANTICADOR_OFFICIAL_FIXTURE`, apontando para uma pasta de cópias preparadas, e não prepara nem fecha a base real.

## Teste local e RPi

O servidor local atualizado foi iniciado em `http://localhost:8788/mapa`; a tela de login respondeu 200, e a API de controle sem sessão respondeu 401. Ao trocar de ambiente, conferir se o processo continua ativo; não prometer que ele atravessa o reinício do Windows/sandbox. É preciso entrar novamente após reiniciar o servidor.

RPi: usuário `ksgrande88`, host `rpi5`, endereço Tailscale conhecido `100.72.95.20`. O serviço Atlanticador atende loopback 8787, protegido pelo login; Cloudflare oferece o acesso público. A autenticação SSH do agente não foi configurada: não presumir acesso remoto automatizado. O usuário já conseguiu entrar pelo terminal.

O código já está publicado. Para atualizar a instalação, no RPi:

```bash
cd ~/atlanticador
git status --short --branch
git pull --ff-only origin main
sudo systemctl restart atlanticador
systemctl status atlanticador --no-pager
```

Conferir o branch limpo antes do pull; não forçar se houver alterações remotas a preservar. O cadastro e o banco não vêm pelo Git. Esta entrega muda o servidor Python, portanto precisa reiniciar **atlanticador.service**, não apenas Ctrl+F5. Depois, novo login e recarga do navegador.

**Não reiniciar `atlanticador-tunnel.service` para atualizar código.** O Quick Tunnel troca de URL ao reiniciar. Último link conhecido: `https://increase-dir-causing-ipaq.trycloudflare.com`; não foi revalidado nesta entrega e pode estar diferente. Para consultar o link atual, usar os logs do serviço no RPi. O link no Card-DIREx pertence a outro projeto e deve ser atualizado só se necessário e autorizado.

## Ordem recomendada dos próximos passos

1. Revisar esta passagem e o Markdown principal; conferir HEAD, estado do servidor local e funções da direção.
2. Fazer o usuário experimentar o fluxo completo em uma instalação com dados fictícios, sem fechar a situação real.
3. Configurar e implementar a publicação Drive; validar fila, retomada, backup e atualização no mesmo ID.
4. Atualizar e conferir o RPi com o código publicado, incluindo funcionamento com os KMZ completos. Novas alterações só entram no GitHub quando o usuário pedir commit.
5. No fechamento operacional autorizado, restringir edição dos arquivos dos partidos no Drive, confirmar fontes/funções, salvar backup e fechar manualmente no Atlanticador.
6. Provisionar contas de partidos e testar com cada perfil em sessão separada; conferir que não recebem fonte adversária nem tramitação interna.

Pendências de produto posteriores: facilitar movimento com escolha no mapa, lapidar o fluxo em celular real e validar visualmente X/hachuras. Não confundir essas melhorias com as regras de aprovação já implementadas.
