const slides = [
  [
    "Conheça o menu",
    "Importar: prepara instituições, cenário, unidades e operadores, conforme sua permissão.\n\nExportar: salva imagens e camadas do mapa.\n\nEditar: cria e ajusta desenhos em camadas privadas.\n\nMedir: consulta distâncias, raios e áreas.\n\nEfeitos: propõe alterações e acompanha sua aprovação e aplicação.\n\nConfronto: reúne pareceres, simulação e decisão sobre um confronto.\n\nTutorial: consulta este guia. Sobre: apresenta a versão e as referências.\n\nAs boxes abrem lado a lado; quando falta espaço, as anteriores recolhem ao ícone. Camadas permanece à esquerda.",
    "menu-superior.png"
  ],
  [
    "Importar: instituições, cenário e unidades",
    "Ch DIREx, SCh DIREx e administradores autorizados da DIREx podem preparar o cenário. Crie as instituições e adicione estados ou países com as cores desejadas. As áreas podem ser combinadas ou ajustadas pelos vértices.\n\nPara incluir tropas em lote, baixe o CSV modelo e preencha partido, unidade, subordinação e localização. Confira a prévia antes de adicionar ao mapa. Gravar na base inicial exige Ch DIREx, cenário independente e base ainda aberta.",
    "importar-inicio.svg"
  ],
  [
    "Importar: operadores",
    "A importação de operadores aparece somente para Ch DIREx, abaixo de Criar unidades.\n\nBaixe o CSV modelo, substitua os exemplos fictícios e confira o arquivo antes de gravar. As credenciais iniciais podem ser baixadas ou impressas em folhas separadas por partido, para entrega individual. As permissões de cada operador seguem o papel e o vínculo cadastrados.",
    "importar-operadores.jpg"
  ],
  [
    "Exportar: mapa ou camadas",
    "Exporte a tela inteira ou delimite uma porção do mapa. Escolha todas as camadas visíveis ou apenas as camadas desejadas.\n\nJPG e PNG geram imagens; GeoTIFF preserva a referência geográfica; KMZ leva as feições para outros visualizadores. PNG sem mapa-base e sem grade mantém o fundo transparente. A lista de coordenadas fica na mesma box.",
    "2.jpg"
  ],
  [
    "Editar: criar e ajustar camadas",
    "Operadores com permissão de edição podem criar desenhos privados. Dê um nome à camada; ela aparece em Camadas com o sufixo “- Menu Editar”. Nova camada inicia outro conjunto sem apagar o anterior.\n\nOs grupos Manobra, Linhas, Pontos, Eixos, Coor Fogos e Mobilidade reúnem os modelos disponíveis. Escolha um desenho no catálogo e posicione-o no mapa. Texto e calungas também podem integrar a camada.\n\nNa seleção, arraste o interior para mover, as bordas para alongar e os cantos para escalar. Alt + clique alcança a feição abaixo; Ctrl e Shift combinam seleções. Editar geometria ajusta vértices ou centro e raio de círculos. F2 renomeia o item selecionado.\n\nA camada é privada do operador neste navegador; desenhar não altera a situação oficial.",
    "editar-inicio.png"
  ],
  [
    "Medir: distâncias, raio e áreas",
    "Todos os usuários com acesso ao mapa podem medir. O resultado aparece na minibox no alto do mapa.\n\nLinha reta mede entre dois extremos ajustáveis; Caminho soma trechos. Raio mede do centro à borda. Área retangular e Área de polígono medem superfícies. Termine caminhos e polígonos com dois cliques ou botão direito. A DIREx pode transformar uma medição de raio em camada circular.",
    "medir-inicio.jpg"
  ],
  [
    "Efeitos: propor mudanças",
    "Efeitos coordena alterações da situação do exercício; Editar prepara desenhos privados.\n\nOperadores autorizados elaboram propostas dentro do seu partido e vínculo. A DIREx revisa e decide sua aplicação. Um efeito pode reunir alterações de tropas e camadas de normas de comando. Rascunhos e propostas em aprovação ainda não são a situação oficial.",
    "3.jpg"
  ],
  [
    "Efeitos: tipos de alteração",
    "Adição inclui tropas; Movimentação altera posições; Degradação ajusta capacidade; Estado registra condições. Normas de comando permite selecionar camadas preparadas em Editar.\n\nCombine as alterações necessárias no mesmo efeito e confira o conjunto antes de enviar.",
    "4.jpg"
  ],
  [
    "Efeitos: inclusão de tropas",
    "Em Adição, monte o símbolo e informe os dados da tropa e sua subordinação. Essa inclusão pertence ao efeito e seguirá seu processo de aprovação.\n\nPara apenas preparar um desenho privado, use Calungas em Editar.",
    "5.jpg"
  ],
  [
    "Efeitos: posicionamento da tropa",
    "Defina a posição no mapa ou pelas coordenadas e confira a identificação antes de incluir a tropa no efeito. A posição do símbolo pode ser deslocada para facilitar a leitura, mantendo a referência da tropa.",
    "6.jpg"
  ],
  [
    "Efeitos: movimentação",
    "Selecione as tropas e indique seus destinos no mapa ou por coordenadas. Confira as movimentações propostas antes de enviar o efeito para aprovação.",
    "7.jpg"
  ],
  [
    "Efeitos: degradação, recuperação e estado",
    "Degradação ajusta a capacidade da tropa; uma recuperação efetiva acrescenta Rcp. Os estados se acumulam: Blq impede movimentação e Ntz impede emprego hostil. Rcp não apaga automaticamente as demais condições.",
    "8.jpg"
  ],
  [
    "Efeitos: enviar para aprovação",
    "Confira descrição, alterações, partido de destino e momento previsto de aplicação. Envie a proposta para aprovação.\n\nNa DIREx, o fluxo normal passa pela chefia responsável e pela aprovação final de SCh DIREx ou Ch DIREx. Propostas iniciadas por um partido passam também pela revisão interna antes de chegar à DIREx.",
    "9.jpg"
  ],
  [
    "Efeitos: fluxo de aprovação",
    "O partido prepara e revisa a proposta antes de encaminhá-la à DIREx. A DIREx revisa e aprova, devolve ou nega.\n\nA aprovação não deve ser confundida com um rascunho salvo: a alteração só integra a situação oficial quando é efetivada, respeitando o momento de aplicação definido.",
    "fluxo-aprovacao.svg"
  ],
  [
    "Efeitos: como ler a situação da tropa",
    "A porcentagem mostra a capacidade remanescente. D identifica alteração realizada pela DIREx. Estados podem aparecer juntos, como Cfm / Ntz. Cfm torna a tropa visível também ao partido inimigo. Rcp registra recuperação sem apagar automaticamente os estados anteriores.",
    "10.svg"
  ],
  [
    "Editar → Efeitos: publicar normas de comando",
    "Os desenhos preparados em Editar permanecem privados até serem incluídos em um efeito.\n\nEm Efeitos, escolha Normas de comando e selecione as camadas. Confira o partido de destino e envie para aprovação. O efeito guarda uma cópia: alterações posteriores na camada privada não mudam essa proposta.\n\nSomente após as aprovações e a efetivação as normas passam a integrar a situação oficial e aparecem para o partido escolhido. O sufixo “- Menu Editar” identifica o trabalho privado; a cópia oficial publicada recebe o nome da camada.",
    [
      "editar-inicio.png",
      "fluxo-aprovacao.svg"
    ]
  ],
  [
    "Confronto: registro e conferência",
    "Crie o registro, descreva o confronto e selecione os itens analisados. Confira escalão e natureza de cada linha antes de confirmar. As avaliações e pareceres ficam no próprio fluxo de Confronto.",
    "confronto-11-12.svg"
  ],
  [
    "Confronto: pareceres",
    "Cada responsável registra o parecer da sua área na DIREx. Consulte as referências e justifique avaliações subjetivas. Se não houver responsável disponível, o operador autorizado de Movimento e Manobra pode usar Bypassar Célula com justificativa.",
    "confronto-13-14.svg"
  ],
  [
    "Confronto: Fogos e simulação",
    "Confira as linhas e respostas de Fogos antes de usar Simular Confronto. Na interface atual, o botão fica em destaque abaixo de Salvar rascunho; a imagem mostra sua disposição anterior.",
    "confronto-15-16.svg"
  ],
  [
    "Confronto: tela de simulação",
    "Compare as colunas DAMEPLAN, CombaTer, SBE adaptado e ATLANTICADOR e consulte a Memória de cálculo.\n\nSalvar simulação atual mantém o rascunho e a janela aberta. Aceitar simulação salva o resultado e abre as opções de reposicionamento. Voltar para confronto descarta mudanças posteriores ao último salvamento. Desfazer simulação retorna ao registro anterior preservando os pareceres.",
    "confronto-17.jpg"
  ],
  [
    "Confronto: decisão final",
    "Após aceitar a simulação, o reposicionamento e as observações são opcionais. Envie para aprovação quando houver alteração efetiva.\n\nConfronto tem sua própria dupla aprovação, independente da fila de Efeitos. Clonar cria outro rascunho com a situação vigente.",
    "confronto-18.jpg"
  ]
];
const trigger = document.getElementById('open-tutorial');
const dialog = document.createElement('dialog');
dialog.id = 'tutorial-dialog';
dialog.setAttribute('aria-labelledby', 'tutorial-title');
dialog.classList.add('metal');
dialog.innerHTML = `<header class="tutorial-toolbar"><h2 id="tutorial-title">Tutorial ATLANTICADOR</h2><button type="button" id="tutorial-zoom" aria-label="Ampliar imagem" aria-pressed="false">+</button><button type="button" id="tutorial-close" aria-label="Fechar tutorial"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6 18 18M18 6 6 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button></header><div class="tutorial-layout"><div class="tutorial-media" tabindex="0" aria-label="Imagem do tutorial; clique para ampliar"><img id="tutorial-image" alt=""></div><aside class="tutorial-copy"><div class="tutorial-text" tabindex="0" aria-label="Texto da etapa" aria-live="polite" aria-atomic="true"><span id="tutorial-count"></span><h3 id="tutorial-heading"></h3><p id="tutorial-caption"></p></div><div class="tutorial-navigation"><label class="tutorial-step-label" for="tutorial-step">Etapa<select id="tutorial-step" aria-label="Ir para uma etapa do tutorial"></select></label><progress id="tutorial-progress" max="10" value="1" aria-label="Progresso do tutorial"></progress><div class="tutorial-arrows"><button type="button" id="tutorial-prev" aria-label="Imagem anterior">‹</button><span>Anterior · Próxima</span><button type="button" id="tutorial-next" aria-label="Próxima imagem">›</button></div><p class="tutorial-hint">← → ou deslize para navegar<br>+ amplia a imagem · Esc fecha</p></div></aside></div>`;

document.body.append(dialog);
const find = id => dialog.querySelector('#tutorial-' + id);
const media = dialog.querySelector('.tutorial-media');
let current = 0;
const step = find('step');
find('progress').max = slides.length;
slides.forEach(([title], index) => step.add(new Option((index + 1) + '. ' + title, String(index))));
step.addEventListener('change', () => show(Number(step.value)));
let touchStart = null, suppressClick = false;
media.addEventListener('pointerdown', event => {
 suppressClick = false;
 if (event.pointerType === 'touch' && !media.classList.contains('is-zoomed')) touchStart = [event.clientX, event.clientY];
});
media.addEventListener('pointerup', event => {
 if (!touchStart) return;
 const dx = event.clientX - touchStart[0], dy = event.clientY - touchStart[1]; touchStart = null;
 if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { suppressClick = true; show(current + (dx < 0 ? 1 : -1)); }
});
media.addEventListener('pointercancel', () => { touchStart = null; });
function zoom(value) {
 media.classList.toggle('is-zoomed', value);
 find('zoom').textContent = value ? '−' : '+';
 find('zoom').setAttribute('aria-label', value ? 'Reduzir imagem' : 'Ampliar imagem');
 find('zoom').setAttribute('aria-pressed', String(value));
 find('image').style.width = value ? Math.max(find('image').naturalWidth, media.clientWidth * 1.8) + 'px' : '';
 media.scrollTop = media.scrollLeft = 0;
}
function show(index) {
 current = Math.max(0, Math.min(slides.length - 1, index));
 const [title, caption, asset] = slides[current];
 const assets=Array.isArray(asset)?asset:[asset];
 media.querySelectorAll('.tutorial-secondary-image').forEach(n=>n.remove());
 media.classList.toggle('is-menu',asset==='menu-superior.png');media.classList.toggle('is-paired',assets.length>1);
 find('image').src = new URL('../assets/tutorial/' + assets[0], import.meta.url).href;
 for(const file of assets.slice(1)){const img=document.createElement('img');img.className='tutorial-secondary-image';img.alt='Fluxo de aprovação';img.src=new URL('../assets/tutorial/'+file,import.meta.url).href;media.append(img);}
 find('image').alt = title;
 find('count').textContent = (current + 1) + ' / ' + slides.length;
 find('heading').textContent = title;
 find('caption').textContent = caption;
 dialog.querySelector('.tutorial-text').scrollTop=0;
 step.value = String(current);
 find('progress').value = current + 1;
 find('prev').disabled = current === 0;
 find('next').disabled = current === slides.length - 1;
 zoom(false);
}
trigger.addEventListener('click', () => { show(0); dialog.showModal(); find('close').focus(); });
find('close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => { zoom(false); trigger.focus(); });
find('prev').addEventListener('click', () => show(current - 1));
find('next').addEventListener('click', () => show(current + 1));
find('zoom').addEventListener('click', () => zoom(!media.classList.contains('is-zoomed')));
find('image').addEventListener('click', () => { if (suppressClick) { suppressClick = false; return; } zoom(!media.classList.contains('is-zoomed')); });
dialog.addEventListener('keydown', event => {
 if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); dialog.close(); }
 if (event.target !== step && !media.classList.contains('is-zoomed') && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
  event.preventDefault(); event.stopPropagation(); show(current + (event.key === 'ArrowLeft' ? -1 : 1));
 }
});
dialog.addEventListener('click', event => {
 if (event.target !== dialog) return;
 const box = dialog.getBoundingClientRect();
 if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
});
