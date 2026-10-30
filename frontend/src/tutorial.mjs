// Visual viewer based on the native lightbox in ksgrande88/MonitorFPV.
const slides = [
  [
    "Interface e camadas",
    "O menu superior reúne os modos e as principais funções. No painel Camadas, localize, organize e controle as informações do mapa. Use Tamanho para ajustar os símbolos e Transparência para ajustar linhas e áreas."
  ],
  [
    "Menu superior e Exportar",
    "No menu superior, selecione Exportar para acessar as opções de saída e preparar as informações do mapa para uso fora do ATLANTICADOR."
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
    "Em Degradação, ajuste a degradação ou recuperação das tropas. Em Estado, selecione a condição desejada para os elementos afetados e inclua a alteração no efeito."
  ],
  [
    "Enviar para aprovação",
    "Confira as alterações e selecione Enviar para aprovação. O efeito seguirá para as confirmações do Ch Seç e do Cmt antes da aplicação à situação oficial."
  ]
];
const trigger = document.getElementById('open-tutorial');
const dialog = document.createElement('dialog');
dialog.id = 'tutorial-dialog';
dialog.setAttribute('aria-labelledby', 'tutorial-title');
dialog.innerHTML = `<div class="tutorial-toolbar"><h2 id="tutorial-title">Tutorial</h2><button type="button" id="tutorial-zoom" aria-label="Ampliar imagem" aria-pressed="false">+</button><button type="button" id="tutorial-close" aria-label="Fechar tutorial">×</button></div><div class="tutorial-stage"><button type="button" id="tutorial-prev" aria-label="Imagem anterior">‹</button><div class="tutorial-media" tabindex="0" aria-label="Imagem do tutorial; clique para ampliar"><img id="tutorial-image" alt=""></div><button type="button" id="tutorial-next" aria-label="Próxima imagem">›</button></div><div class="tutorial-copy" aria-live="polite" aria-atomic="true"><span id="tutorial-count"></span><h3 id="tutorial-heading"></h3><p id="tutorial-caption"></p></div>`;
document.body.append(dialog);
const find = id => dialog.querySelector('#tutorial-' + id);
const media = dialog.querySelector('.tutorial-media');
let current = 0;
function zoom(value) {
 media.classList.toggle('is-zoomed', value);
 find('zoom').textContent = value ? '−' : '+';
 find('zoom').setAttribute('aria-label', value ? 'Reduzir imagem' : 'Ampliar imagem');
 find('zoom').setAttribute('aria-pressed', String(value));
 media.scrollTop = media.scrollLeft = 0;
}
function show(index) {
 current = (index + slides.length) % slides.length;
 const [title, caption] = slides[current];
 find('image').src = new URL('../assets/tutorial/' + (current + 1) + '.jpg', import.meta.url).href;
 find('image').alt = title;
 find('count').textContent = (current + 1) + ' / ' + slides.length;
 find('heading').textContent = title;
 find('caption').textContent = caption;
 zoom(false);
}
trigger.addEventListener('click', () => { show(0); dialog.showModal(); find('close').focus(); });
find('close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => { zoom(false); trigger.focus(); });
find('prev').addEventListener('click', () => show(current - 1));
find('next').addEventListener('click', () => show(current + 1));
find('zoom').addEventListener('click', () => zoom(!media.classList.contains('is-zoomed')));
find('image').addEventListener('click', () => zoom(!media.classList.contains('is-zoomed')));
dialog.addEventListener('keydown', event => {
 if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); dialog.close(); }
 if (!media.classList.contains('is-zoomed') && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
  event.preventDefault(); event.stopPropagation(); show(current + (event.key === 'ArrowLeft' ? -1 : 1));
 }
});
dialog.addEventListener('click', event => {
 if (event.target !== dialog) return;
 const box = dialog.getBoundingClientRect();
 if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
});
