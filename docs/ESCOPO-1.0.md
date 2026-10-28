> **Ampliação autorizada em 28 OUT 2026:** o menu Editar passou a incluir controle oficial por eventos após fechamento manual dos KMZ. Aprovações, funções, histórico, segregação dos partidos e fila do espelho DIREx seguem as decisões atuais de [TESTE-RPI-1.0.md](TESTE-RPI-1.0.md). As exclusões abaixo registram o recorte original de 26 OUT e não substituem essa ampliação explícita.

# ATLANTICADOR 1.0 — escopo do MVP

Decisão de 26 de outubro de 2026. Este documento substitui, para a versão 1.0, o escopo ampliado descrito anteriormente no README e nos documentos 0.2–0.4. A versão 1.0 está em implementação e teste; o estado atual está em TESTE-RPI-1.0.md.

## Objetivo

Disponibilizar um link web com login e senha para visualizar os KMZ já produzidos pelos partidos. O usuário pode navegar no mapa, expandir a árvore e mostrar ou esconder camadas e subcamadas autorizadas.

## Acesso

| Perfil | Dados permitidos |
|---|---|
| DIREx | Azul e Vermelho |
| Tutor | Mesmo acesso de visualização da DIREx |
| Azul | Somente os dados do partido Azul |
| Vermelho | Somente os dados do partido Vermelho |

Ocultar camadas é uma preferência de visualização. A autorização deve ocorrer no servidor: o cliente de um partido não pode receber o KMZ, as feições ou os arquivos do outro partido. A interface não permite troca livre de perfil.

## Credenciais

- Login: prefixo do posto seguido do nome de guerra completo, em minúsculas, sem espaços, acentos ou pontuação.
- Prefixos definidos: TC → tc; Maj → maj; CC → cc; CF → cf; CMG → cmg.
- Exemplos: tcmatozo, majcasagrande, majmaicondouglas, majtbandeira.
- Senha: CPF, conforme determinação do usuário. Normalizar para 11 dígitos, preservando zeros iniciais.
- A autenticação é feita no servidor e as senhas são armazenadas por hash com salt, sem enviar a planilha ou a relação de credenciais ao navegador.
- A planilha de origem permanece fora do controle de versão.
- HARTUIQ recebe perfil DIREx, por confirmação explícita do usuário, apesar de constar também no EM Cj Vermelho 1.
- Tutores recebem acesso DIREx e usam a senha específica fornecida pelo usuário, registrada apenas como hash na configuração privada local. CPF não é necessário para esses tutores.
- ARTHUR (Maj Inf) é tutor, confirmado pelo usuário; não confundir com ARTHUR MORAES (Maj Cav).
- Estrangeiros ficam fora do cadastro de acesso por enquanto. A nacionalidade não deve ser inferida apenas pelo nome.
- Cel Av ROCHA usa login celrocha, confirmado pelo usuário.

## Dados de origem

KMZs dos partidos já existentes. O aplicativo lê e apresenta esses dados, preservando a árvore disponível e seus estilos suportados.

Fontes vigentes conferidas em 27 OUT 2026 na pasta 5: KMZ Azul.kmz com 1.810 Placemark e KMZ Vermelho.kmz com 1.873 Placemark. As versões de teste ficam no cache privado do servidor.

KMZ-DIREx-Acompanhamento.kmz contém NetworkLinks para dois arquivos do Drive:
- Azul: 1rFI-TsoW67HshXTbv4zobHVeMLHNOYb0.
- Vermelho: 1RWAlworKyxPQ6ALAc9F6NnmSMGNP_uaO.

O arquivo KMZ-AZUL-Baixar para Operar.kmz usa outro ID: 1Z6Oc0F0HA0eSLQkUJgmjVR7fnSBWOn8h. Confirmar a fonte Azul vigente antes de habilitar atualização automática. A contagem das cópias locais não comprova o conteúdo atual do Drive.

A forma e o intervalo de atualização serão definidos ao conectar as fontes. Não há necessidade de edição dos KMZ dentro da aplicação. Nesta etapa, o servidor consulta os IDs vigentes a cada 60 segundos e o navegador verifica o estado a cada 15 segundos.

## Fora da versão 1.0

Edição de geometrias e símbolos, importação pelo usuário, exportação/composição, propostas, aprovação hierárquica, publicação programada, Mão Divina, mensagens, GeoTIFF e reconhecimento de imagens. O código anterior será preservado no histórico e não integrará os fluxos visíveis do MVP.

## Cadastro levantado

152 pessoas na planilha logins.xlsx:
- 52 com correspondência na DIREx. BONOMINI tem vínculo marcado A CONFIRMAR no PDF.
- 40 do Azul: 26 do EM Cj Azul 3 e 14 da FTC Azul.
- 24 do Vermelho, excluído HARTUIQ por decisão do usuário.
- 36 sem vínculo nos PDFs consultados, pendentes de classificação.

A planilha atual contém apenas TC e Maj. Os PDFs também apresentam pessoas de outros postos e escolas ainda sem CPF cadastrado.

Tutores identificados nos PDFs, com senha própria e dispensados do CPF na planilha: Maj ESCHILETTI, Maj Inf ARTHUR, Cel Av ROCHA e CF BARRETO. Não associar automaticamente ARTHUR (Inf) a ARTHUR MORAES (Cav).

Outras ausências: Maj JEREZ e Maj TORALES, da DIREx; Maj MALAVAUD, da FTC Azul. Os demais nomes sem cadastro constam do relatório de cruzamento.

## Critérios de aceite da 1.0

1. Link HTTPS acessível pelo navegador com autenticação de login/senha.
2. DIREx e tutores visualizam ambos os partidos.
3. Cada partido recebe apenas os dados autorizados, inclusive ao tentar acessar os arquivos e serviços diretamente.
4. Árvore de camadas/subcamadas expansível e visibilidade independente.
5. Carga dos KMZ vigentes e indicação clara da última atualização bem-sucedida.
6. Falha na atualização não substitui silenciosamente os dados válidos por um mapa vazio.
7. Logout encerra o acesso autenticado.
8. Conferência visual dos KMZ reais em computador e celular.
9. Serviço instalado no Raspberry sem interferir nos demais projetos.

## Situação

Em 27 OUT foram implementados autenticação, layout e leitura periódica dos KMZ com preservação do último cache válido. Cadastro privado local: 52 DIREx e quatro tutores, incluindo majcasagrande. Sem contas dos partidos e sem implantação pública. Ver TESTE-RPI-1.0.md para instalação, critérios e limites.
