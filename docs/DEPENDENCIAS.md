# Dependências incluídas

O editor usa JavaScript simples e bibliotecas locais, sem React e sem etapa de compilação para abrir o aplicativo.

| Biblioteca | Versão | Uso | Licença incluída |
|---|---|---|---|
| Leaflet | 1.9.4 | Mapa, navegação, escala e mosaicos. | [BSD-2-Clause](../frontend/vendor/leaflet/LICENSE) |
| leaflet-rotate | 0.2.8 | Giro do mapa no plano e conversão de coordenadas com rotação. | [GPL-3.0](../frontend/vendor/leaflet-rotate/LICENSE) |
| polygon-clipping | 0.15.7 | União de áreas conectadas, preservando buracos. | [MIT](../frontend/vendor/polygon-clipping/LICENSE) |

Fontes dos arquivos de distribuição:

- `https://unpkg.com/leaflet@1.9.4/dist/leaflet.js`
- `https://unpkg.com/leaflet@1.9.4/dist/leaflet.css`
- `https://unpkg.com/leaflet-rotate@0.2.8/dist/leaflet-rotate-src.js`
- `https://unpkg.com/polygon-clipping@0.15.7/dist/polygon-clipping.umd.min.js`

Os avisos de copyright e arquivos de licença foram preservados. As bibliotecas não são buscadas por CDN na abertura do aplicativo. As fontes de mapas-base continuam externas, com atribuição visível no mapa.

O groundstation é a referência funcional para inserção em duas etapas, menus e histórico. Seus hooks e componentes React foram adaptados em módulos independentes, sem levar a telemetria, a navegação de aeronave ou o empacotamento móvel. O levantamento da origem está em [Reaproveitamento](REAPROVEITAMENTO-GROUNDSTATION.md).

Playwright é opcional e usado somente no desenvolvimento para testes em navegador; não faz parte da execução do editor.
