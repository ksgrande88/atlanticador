// Visual viewer based on the native lightbox in ksgrande88/MonitorFPV.
const slides = [
  [
    "Interface e camadas",
    "O menu superior reúne as principais funções em boxes. Até três ficam abertas lado a lado, conforme o espaço. Ao abrir mais uma, a mais antiga recolhe ao ícone; clique nele para reabrir. Camadas permanece fixa à esquerda. Nela, organize as informações do mapa e ajuste Tamanho e Transparência."
  ],
  [
    "Menu superior e Exportar",
    "Selecione Exportar para abrir sua box. Escolha PNG para uma imagem, GeoTIFF para uma imagem com posição geográfica ou KMZ para camadas e feições. Em imagens, ajuste a largura e use a tela inteira ou desenhe a porção desejada. Depois, clique em Baixar arquivo. A lista de coordenadas também está disponível na box."
  ],
  [
    "Efeitos e aprovação",
    "Um efeito reúne alterações propostas à situação do exercício. O fluxo de aprovação é Ch Seç → Cmt. A aplicação à situação oficial ocorre somente após as duas confirmações."
  ],
  [
    "Tipos de alteração",
    "Marque as caixas Adição, Movimentação, Degradação e Estado conforme a alteração desejada. Cada caixa abre o respectivo painel de edição."
  ],
  [
    "Inclusão de símbolos militares",
    "Em Adição, escolha o símbolo militar e preencha os dados da tropa. Prepare o símbolo para posicioná-lo no mapa."
  ],
  [
    "Posicionamento e inclusão",
    "Defina a posição do símbolo no mapa ou pelas coordenadas, confira os dados e confirme sua inclusão no efeito."
  ],
  [
    "Movimentação de tropas",
    "Em Movimentação, selecione as tropas, indique o destino no mapa ou informe as coordenadas e adicione a movimentação ao efeito."
  ],
  [
    "Degradação, recuperação e estado",
    "Em Degradação, ajuste a degradação ou recuperação das tropas. Qualquer recuperação efetiva acrescenta Rcp. Em Estado, as marcações se acumulam: Blq impede movimentar; Ntz impede o emprego hostil. Uma anotação Rcp não apaga os demais estados."
  ],
  [
    "Enviar para aprovação",
    "Confira as alterações e selecione Enviar para aprovação. O efeito seguirá para as confirmações do Ch Seç e do Cmt antes da aplicação à situação oficial."
  ]
,
  ["Como ler a situação de uma tropa", "A porcentagem indica a capacidade remanescente após a degradação. D identifica uma alteração realizada pela DIREx. Os estados podem aparecer juntos: Cfm / Ntz significa uma tropa confirmada e neutralizada. Uma tropa confirmada (Cfm) fica visível também para o partido inimigo, mesmo após outras alterações de estado. As siglas se acumulam com / entre elas; qualquer recuperação efetiva acrescenta Rcp sem apagar as anteriores."]
];
// Explicit assets keep existing images stable when new steps are inserted.
slides.forEach((slide,index)=>slide.push(index===9?'10.svg':`${index+1}.jpg`));
slides.splice(9,0,["Fluxo de revisão e aprovação", "O partido prepara a proposta e realiza sua revisão interna. Após a aprovação, o registro segue para revisão e decisão da DIREx. O fluxograma apresenta os responsáveis e os caminhos de aprovação ou descarte antes da aplicação à situação oficial.", "fluxo-aprovacao.svg"]);
slides.push(
 ["Confronto: registro e conferência", "No menu Confronto, crie o registro, preencha sua descrição e selecione os itens que serão analisados. Abra Conferir escalão e natureza, revise os campos de cada linha e marque Conferido antes de confirmar com OK.", "confronto-11-12.svg"],
 ["Pareceres das células", "O painel reúne as respostas de cada célula da DIREx. Abra Responder para preencher e revisar os campos. Quando não houver responsável disponível, o operador autorizado de Movimento e Manobra pode usar Bypassar Célula e registrar a justificativa. Consulte as referências e documente as avaliações subjetivas.", "confronto-13-14.svg"],
 ["Parecer de Fogos e acesso à simulação", "A janela de Fogos permite incluir, revisar e remover linhas do formulário. Confira as respostas registradas e as marcações de conferência. Depois, use Simular Confronto. As imagens mostram a disposição anterior do botão; na interface atual ele aparece em destaque abaixo de Salvar rascunho.", "confronto-15-16.svg"],
 ["Tela de simulação", "A tela reúne as colunas DAMEPLAN, CombaTer, SBE adaptado e ATLANTICADOR, além dos campos de resultado e da Memória de cálculo. Salvar simulação atual guarda o rascunho, mantém a janela aberta e confirma o salvamento no canto direito. Ao reabrir, a mesma rodada e os ajustes salvos são recuperados. Aceitar simulação salva, aceita e abre as opções de reposicionamento. Voltar para confronto descarta mudanças posteriores ao último salvamento. Desfazer simulação, no painel principal, retorna ao registro anterior e preserva os pareceres.", "confronto-17.jpg"],
 ["Conferência final e aprovação", "Depois de aceitar a simulação, reposicionar é opcional e não exige checks individuais. Observações são opcionais. Envie para aprovação quando houver alteração efetiva. O confronto tem sua própria dupla aprovação, independente da fila de Efeitos. Clonar cria um rascunho separado com a situação vigente.", "confronto-18.jpg"]
);
slides.unshift(
 ["Importar: instituições, cenário e unidades", "Quem pode: Ch DIREx, SCh DIREx e administrador autorizado da DIREx. Crie as instituições pelo nome. Em Criar cenário, busque um estado ou país, escolha cor e transparência e adicione. Selecione áreas para unir, subtrair ou fazer a intersecção; Editar ajusta vértices e Criar desenha uma área. Em Criar unidades, baixe o CSV modelo, preencha partido, unidade e localização e confira o lote antes de adicionar ao mapa. Gravar tropas na base inicial exige Ch DIREx, em cenário independente e antes do fechamento.", "importar-inicio.svg"],
 ["Importar operadores: acesso de Ch DIREx", "Somente Ch DIREx pode importar usuários. A seção fica em Importar, abaixo de Criar unidades, e não aparece para as demais funções. Baixe o modelo CSV, substitua ou apague os exemplos fictícios e preencha os operadores reais. Escolha o arquivo, clique em Conferir arquivo e corrija os erros indicados. Depois, use Gravar usuários. Baixe as senhas iniciais ou imprima as folhas separadas por partido e entregue cada acesso ao respectivo operador. Cada pessoa define sua senha no primeiro acesso.", "importar-operadores.jpg"],
 ["Medir: distâncias, raio e áreas", "Todos os usuários com acesso ao mapa podem medir. Linha reta mede entre dois pontos; arraste os extremos para ajustar. Caminho soma os trechos marcados. Termine caminhos e polígonos com dois cliques ou botão direito. Raio mede do centro à borda. Área retangular e Área de polígono medem superfícies. O resultado aparece na minibox no alto do mapa; Desfazer ponto corrige e Fechar encerra. Criar uma camada circular a partir do raio está disponível à DIREx.", "medir-inicio.jpg"]
);
const trigger = document.getElementById('open-tutorial');
const dialog = document.createElement('dialog');
dialog.id = 'tutorial-dialog';
dialog.setAttribute('aria-labelledby', 'tutorial-title');
dialog.classList.add('metal');
dialog.innerHTML = `<header class="tutorial-toolbar"><h2 id="tutorial-title">Tutorial ATLANTICADOR</h2><button type="button" id="tutorial-zoom" aria-label="Ampliar imagem" aria-pressed="false">+</button><button type="button" id="tutorial-close" aria-label="Fechar tutorial"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6 18 18M18 6 6 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button></header><div class="tutorial-layout"><div class="tutorial-media" tabindex="0" aria-label="Imagem do tutorial; clique para ampliar"><img id="tutorial-image" alt=""></div><aside class="tutorial-copy"><div aria-live="polite" aria-atomic="true"><span id="tutorial-count"></span><h3 id="tutorial-heading"></h3><p id="tutorial-caption"></p></div><div class="tutorial-navigation"><label class="tutorial-step-label" for="tutorial-step">Etapa<select id="tutorial-step" aria-label="Ir para uma etapa do tutorial"></select></label><progress id="tutorial-progress" max="10" value="1" aria-label="Progresso do tutorial"></progress><div class="tutorial-arrows"><button type="button" id="tutorial-prev" aria-label="Imagem anterior">‹</button><span>Anterior · Próxima</span><button type="button" id="tutorial-next" aria-label="Próxima imagem">›</button></div><p class="tutorial-hint">← → ou deslize para navegar<br>+ amplia a imagem · Esc fecha</p></div></aside></div>`;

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
 find('image').src = new URL('../assets/tutorial/' + asset, import.meta.url).href;
 find('image').alt = title;
 find('count').textContent = (current + 1) + ' / ' + slides.length;
 find('heading').textContent = title;
 find('caption').textContent = caption;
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
