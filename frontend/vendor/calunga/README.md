# Motor de calungas

Fonte: cópias locais do Portal de Simbologia Militar do Exército (simbologia.eb.mil.br), coletadas em 26 OUT 2026. O motor inclui milsymbol e a adaptação MD33 do portal; os avisos de terceiros presentes no bundle foram preservados.

`dependencies.js` é a cópia do bundle `chunk-vendors.4e5d8119.js`. `engine.js` deriva de `app.820fcaaf.js`, substituindo somente a inicialização Vue pela exposição do motor e da montagem de SIDC; não monta o portal nem acessa serviços externos. `catalog.json` contém os 497 ícones centrais indexados e as opções dos modificadores, sem os exemplos de doutrina ou os SVG adicionais fora do índice.

A interface e a nomenclatura do Atlanticador são adaptações próprias. A origem do motor não certifica todas as combinações como conformes à norma. Os arquivos originais permanecem preservados na pasta de referência do exercício.

O bundle `dependencies.js` deve permanecer idêntico ao original, inclusive seus caracteres de controle dentro de strings. Não aplicar normalização por `splitlines()`, formatação ou limpeza de espaços. `.gitattributes` impede conversão de finais de linha e diff textual nesse arquivo de terceiros.
