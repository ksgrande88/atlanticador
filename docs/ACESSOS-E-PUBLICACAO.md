# Acessos e publicação

Referência de organização em 31 OUT 2026. Os dois links divulgados são preservados.

## Fonte e hospedagem

O card DIREx é a página de documentos e recursos da direção; o mapa ATLANTICADOR
é outra função. A implementação atual reúne ambos no repositório
`ksgrande88/atlanticador`: `frontend/direx.html` contém o card e
`frontend/viewer.html` contém o mapa. O Raspberry serve essas páginas e o backend
Python. O GitHub armazena o código; publicar um commit não atualiza o Raspberry.

O serviço mantém as regras de login e de acesso por partido. A unificação dos
endereços não torna o card público nem altera permissões.

## Caminhos mantidos

| Entrada | Caminho |
|---|---|
| `https://bit.ly/direx-card` | GitHub Pages do Card-DIREx → Cloudflare → Raspberry |
| `https://bit.ly/direx-card-altn` | IPv6 → Raspberry |

Os dois caminhos chegam à mesma aplicação. Cloudflare permanece como acesso
principal para os computadores da ECEME sem IPv6. O alternativo exige
conectividade IPv6 do visitante. Ambos dependem do Raspberry; não são servidores
redundantes.

O repositório `ksgrande88/Card-DIREx` permanece como ponte necessária no acesso
principal. Contém somente o encaminhamento para Cloudflare, sem uma segunda
cópia editável do card. Alterações de conteúdo do card são feitas apenas em
`frontend/direx.html` do ATLANTICADOR e publicadas no Raspberry.

Não há troca de destino pendente no Bitly: a conta não permite essa alteração,
conforme informado pelo usuário. A unificação mantém uma fonte do card e do
aplicativo, preservando os dois caminhos de entrada existentes.

### Manutenção do encaminhamento

O Quick Tunnel usa endereço temporário, que pode mudar quando reiniciado.
Consultar a URL vigente no Raspberry, sem reiniciar o túnel:

```bash
journalctl -u atlanticador-tunnel -b --no-pager | grep 'https://.*trycloudflare.com' | tail -n 1
```

Enquanto não houver endereço estável, uma mudança do túnel exige atualizar somente
o destino em `index.html` do Card-DIREx: meta refresh, script e link de entrada.
Aguardar a publicação do GitHub Pages e verificar o Bitly principal até a tela de
acesso. O Bitly continua apontando para o mesmo endereço do GitHub Pages.
Uma mudança de conteúdo do card não exige alterar esse encaminhamento.

Mudanças no IPv6 público podem exigir manutenção própria do acesso alternativo;
o destino atual do Bitly não pode ser corrigido pela edição do GitHub Pages.
Domínio próprio e túnel nomeado são uma etapa separada; não foram configurados
nesta entrega.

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


## Entrada dos tutores — 02 NOV 2026

A página inicial apresenta TUTORES antes de DIREx, Azul e Vermelho. Os emblemas
EGN e ECEME ficam lado a lado, com ECEMAR centralizada abaixo. A entrada
`/tutores` mostra instruções e usa a autenticação existente: somente contas
habilitadas ingressam; a senha temporária exige troca antes de liberar os dados.

O tutor segue diretamente para `/mapa`, inicialmente com a visão DIREx aberta.
Seu perfil continua `tutor` e somente leitura, com consulta às três fontes. Isso
não concede autoridade de edição ou acesso ao card de pastas: `/direx` e
`/direx.html` redirecionam o tutor ao mapa. A DIREx mantém seu card de documentos,
com ATLANTICADOR como terceiro acesso direto, fora de Cartas/KMZ.

A composição usa os emblemas já existentes na aplicação. Não altera cadastros,
senhas, aprovações de contas ou dados do exercício. O endereço temporário continua
sendo mantido somente no redirecionamento do repositório Card-DIREx.
