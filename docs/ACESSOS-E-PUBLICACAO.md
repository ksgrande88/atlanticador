# Acessos e publicação

Referência de organização em 31 OUT 2026. Este documento distingue a situação
verificada da alteração de destino ainda pendente no Bitly.

## Fonte e hospedagem

O card DIREx é a página de documentos e recursos da direção; o mapa ATLANTICADOR
é outra função. A implementação atual reúne ambos no repositório
`ksgrande88/atlanticador`: `frontend/direx.html` contém o card e
`frontend/viewer.html` contém o mapa. O Raspberry serve essas páginas e o backend
Python. O GitHub armazena o código; publicar um commit não atualiza o Raspberry.

O serviço mantém as regras de login e de acesso por partido. A unificação dos
endereços não torna o card público nem altera permissões.

## Caminhos verificados e destino pretendido

| Entrada | Caminho verificado | Caminho pretendido |
|---|---|---|
| `https://bit.ly/direx-card` | GitHub Pages do Card-DIREx → Cloudflare → Raspberry | Cloudflare → Raspberry |
| `https://bit.ly/direx-card-altn` | IPv6 → Raspberry | Manter |

Os dois caminhos chegam à mesma aplicação. Cloudflare permanece como acesso
principal para os computadores da ECEME sem IPv6; retirar o intermediário GitHub
Pages não retira o túnel. O alternativo exige conectividade IPv6 do visitante.
Ambos dependem do Raspberry; não são servidores redundantes.

O repositório `ksgrande88/Card-DIREx` atualmente contém um encaminhamento para
Cloudflare. Preservá-lo para endereços antigos salvos, sem manter nele uma segunda
cópia editável do card. Somente depois de alterar e verificar o Bitly principal
ele deixará de fazer parte do caminho desse link divulgado.

### Pendência externa ao Git

No Bitly, editar somente o destino de `direx-card` para a URL HTTPS vigente do
túnel. Preservar o nome curto e o link alternativo. Verificar antes o túnel ativo
e depois abrir o link curto, conferir a página de acesso e, com sessão DIREx,
o card, o QTS e a entrada do mapa. Conferir também o alternativo.

Essa alteração não é executada por um commit ou pelo merge do PR. Não registrá-la
como concluída antes da verificação. Se a troca de destino não estiver disponível
na conta Bitly, conservar o encaminhamento atual até resolver essa limitação.

O Quick Tunnel usa endereço temporário, que pode mudar quando reiniciado.
Consultar a URL vigente no Raspberry, sem reiniciar o túnel:

```bash
journalctl -u atlanticador-tunnel -b --no-pager | grep 'https://.*trycloudflare.com' | tail -n 1
```

Enquanto não houver endereço estável, uma mudança do túnel exige corrigir o
destino principal e o encaminhamento legado do Card-DIREx. Domínio próprio e
túnel nomeado são uma etapa separada; não foram configurados nesta entrega.

## Um fluxo de publicação

1. Trabalhar em uma branch do repositório ATLANTICADOR e validar as mudanças.
2. Publicar a branch e revisar o PR. Para agrupar mudanças menores, acrescentá-las
   à mesma branch e usar **Squash and merge**, produzindo um commit na `main`.
3. Atualizar uma vez a cópia do Raspberry, depois da integração:

```bash
cd ~/atlanticador
git status --short --branch
git pull --ff-only origin main
```

Se houver mudanças locais ou a cópia estiver em outra branch, interromper a
atualização e reconciliar o estado; não forçar nem descartar arquivos.

Para HTML/CSS/JavaScript, recarregar o navegador com Ctrl+F5. Mudanças no backend
exigem reiniciar somente `atlanticador.service`, conforme
[TESTE-RPI-1.0.md](TESTE-RPI-1.0.md). Não reiniciar Cloudflare ou Caddy para trocar
um link do card. Preservar contas, banco e demais dados operacionais fora do Git.

4. Conferir os dois acessos HTTPS e o comportamento alterado. Para o PR do botão
   Sobre, conferir abertura, fechamento e leitura em desktop e celular.

Os PDFs permanecem no Drive. Substituir o conteúdo de um arquivo preservando seu
ID mantém o botão existente; criar um documento com novo ID requer atualizar o
link em `frontend/direx.html` e seguir o fluxo acima.
