# Primeiro mapa — demonstração 0.1

**Registro histórico.** A versão atual já possui editor local: consulte [Editor local 0.2](EDITOR-LOCAL.md). As limitações abaixo descrevem somente a entrega original 0.1.

Esta versão implementa a primeira etapa visual do ATLANTICADOR. Usa apenas nomes, coordenadas e geometrias fictícios. Não contém arquivos do exercício.

## Abrir no Windows

Com Python 3.12 instalado, dê dois cliques em `start-atlanticador.cmd` ou execute, na pasta do projeto:

```powershell
py -3.12 serve.py
```

Abra <http://127.0.0.1:8787>. Mantenha o terminal aberto; Ctrl+C encerra o servidor. Em Linux/macOS, use `python3 serve.py`.

O aplicativo não exige Node nem instalação de pacotes para essa demonstração. O script Python serve apenas a pasta `frontend`, e por padrão aceita conexões somente da própria máquina. Não é o backend operacional definitivo.

## O que funciona

- Mapa Leaflet com zoom, movimentação, escala e coordenadas.
- Mapa-base topográfico, ruas ou sem mapa-base.
- Árvore expansível com camadas, subdivisões e itens.
- Visibilidade individual, por ramo e seleção parcial.
- Busca por nome ou camada, sem exigir acentos.
- Localização de um elemento a partir da árvore e enquadramento do conjunto visível.
- Demonstração das perspectivas Azul, Vermelho e DIREx.
- Retângulos amigos e losangos inimigos conforme a perspectiva.
- Estimativas com preenchimento claro e hachuras em símbolos e áreas.
- Consulta por hover e clique/toque, com identificação de origem.
- Painéis adaptados a computador e celular.

Os símbolos são simplificados para validar a linguagem visual. Ainda não constituem catálogo militar normativo. O hover é uma primeira aproximação; a reprodução do comportamento dos KMZ reais ainda depende da inspeção desses estilos.

## Referências visuais aplicadas

Do Card DIREx: azul e vermelho nos gradientes, contornos metálicos, transparência e hierarquia dos agrupamentos. Do MonitorFPV: controles compactos sobre o mapa e painéis recolhíveis. A composição foi adaptada para manter a carta legível.

Não foram copiados os arquivos de símbolos institucionais, fotos ou os módulos de telemetria do projeto de drone.

## Limites desta entrega

A troca de perspectiva serve apenas para demonstrar a interface. Todos os exemplos estão no navegador. Os filtros locais **não são autorização de acesso**. Não usar esta versão para carregar ou proteger dados operacionais.

Não há login, persistência, importação de KMZ/GeoTIFF, edição, aprovação, relógio do jogo, publicação ou sincronização entre computadores nesta etapa. Não há botões que simulem essas ações como se fossem reais.

Os mapas-base exigem Internet e dependem dos serviços externos. Se o mapa topográfico falhar, escolha Ruas na barra do computador ou no painel de legenda do celular. Os elementos continuam visíveis sem mapa-base. Leaflet 1.9.4 está incluído localmente com sua licença BSD-2-Clause; consulte `frontend/vendor/leaflet/LICENSE`. As atribuições dos mapas aparecem na carta.

Antes de uso amplo, validar política e capacidade das fontes de mapas-base. Esta demonstração não valida carga de 300 acessos.

## Verificação

Para executar os testes das regras de perspectiva, seleção e simbologia, use Node 20 ou superior:

```sh
npm test
```

Os testes não precisam de dependências de npm. O teste visual em navegador deve conferir computador, celular, expansão, seleção de ramo, filtros, hachuras e ausência de erro JavaScript.

Há também uma verificação opcional de integração em Chromium, que simula as imagens dos mapas-base para não depender da rede:

```sh
npm install --no-save playwright
npx playwright install chromium
npm run test:browser
```

Ela exige Python no comando `python`. Se necessário, configure `ATLANTICADOR_PYTHON` com o executável Python da sua máquina. Essas ferramentas são apenas de desenvolvimento; não são necessárias para abrir o mapa.

## Próxima etapa

A próxima ampliação da interface deve considerar o [reaproveitamento funcional dos menus e da inserção de feições do groundstation](REAPROVEITAMENTO-GROUNDSTATION.md). O planejador de waypoints é referência para calungas, linhas e polígonos; essa funcionalidade ainda não está implementada nesta versão de consulta.

Construir o backend com isolamento por função e separar situação publicada de propostas. Só então conectar dados reais e fluxo decisório, mantendo as mesmas regras para KMZ, edição manual e GeoTIFF.
