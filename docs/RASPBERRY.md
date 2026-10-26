# Abrir, atualizar e desligar no Raspberry

Configuração usada no primeiro teste: Raspberry Pi 5 com 2 GB, cartão microSD, sistema de 64 bits identificando-se como Debian 13 (trixie), hostname `rpi5`, Python e Git. O mapa respondeu bem no teste manual; isso ainda não mede a capacidade para 300 acessos.

O Raspberry serve os arquivos e o navegador do laptop desenha o mapa. Os rascunhos permanecem naquele navegador. Este servidor ainda não contém banco de dados, aprovação, autenticação ou sincronização entre pessoas.

## Abrir

No PowerShell do Windows:

```powershell
ssh ksgrande88@192.168.100.123
```

Esse foi o IP obtido no teste; pode mudar conforme o roteador. `ssh ksgrande88@rpi5.local` é uma alternativa quando a resolução local estiver funcionando. Laptop no Wi-Fi 5 GHz e Raspberry no 2,4 GHz podem comunicar-se se estiverem na mesma rede e não houver isolamento entre clientes.

Quando aparecer `ksgrande88@rpi5`, executar:

```bash
cd ~/atlanticador
python3 serve.py
```

Deixar essa janela aberta. Em **outra janela do PowerShell**:

```powershell
ssh -N -L 8787:127.0.0.1:8787 ksgrande88@192.168.100.123
```

Deixar também essa janela aberta e abrir **http://localhost:8787/** no laptop. O comando do túnel pode ficar sem mostrar texto: isso é normal. Se o túnel cair, a página já carregada pode continuar respondendo, mas não comprova que o servidor está acessível.

## Atualizar o projeto

Salvar qualquer rascunho importante pelo botão Trabalho local antes de recarregar. Na janela SSH que executa o servidor, pressionar Ctrl+C e executar:

```bash
cd ~/atlanticador
git pull --ff-only origin main
python3 serve.py
```

No navegador, usar Ctrl+F5. Se a conexão caiu, reconectar por SSH antes. Não é preciso repetir o login do GitHub se a credencial já estiver válida. Se o Git informar alterações locais ou conflito, preservar os arquivos e investigar; não usar reset forçado para atualizar.

## Desligar

Executar **dentro da sessão SSH do Raspberry**:

```bash
sudo poweroff
```

A senha é a do usuário do Raspberry. Ao desligar, a conexão SSH se encerra. Se aparecer `PS C:\Users\Adriano>`, o terminal está no Windows: reconectar antes de executar comandos Linux. Não habilitar sudo do Windows para desligar o Raspberry. Uma conexão encerrada com `Connection reset`, sozinha, não comprova que ele desligou.

## Limites da instalação atual

O comando `python3 serve.py` termina quando seu processo é encerrado; não é um serviço automático. O túnel depende do laptop e fecha se a sessão/conectividade cair. Inicialização automática, endereço estável e acesso compartilhado ficam para uma etapa própria de deployment. Não há encaminhamento de portas do roteador nesta configuração.
