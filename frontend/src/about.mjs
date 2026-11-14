const trigger = document.getElementById('open-about');
const dialog = document.createElement('dialog');
dialog.id = 'about-dialog';
dialog.classList.add('metal');
dialog.setAttribute('aria-labelledby', 'about-title');
dialog.innerHTML = `
 <header class="about-heading"><div><span class="about-eyebrow">DIREx · Exercício AZUVER/2026</span><h2 id="about-title">Sobre o ATLANTICADOR</h2></div><button type="button" aria-label="Fechar Sobre" title="Fechar Sobre"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6 18 18M18 6 6 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button></header>
 <div class="about-body">
  <p>ATLANTICADOR é uma plataforma de consciência situacional criada pela DIREx do Exercício AZUVER/2026 para arbitrar o confronto entre EM Cj Az e Vm (Ni Op), bem como as FTC, F Cj Gu Ciber, F Cj Op Esp e CLTO (Ni Tat).</p>
  <p>Inicialmente baseado na extração de dados no formato KMZ (Google Earth) dos partidos via link de rede automatizado, evoluiu para permitir a DIREx observar a situação de cada partido, implementar alterações, criar Problemas Miltares Simulados e controlar a situação geral em uma ferramenta atualizada de acesso a todos.</p>
  <p>Foram criados perfis diferenciados para tutores, DIREx e os partidos, bem como perfis individualizados para Adj de Célula DIREx/Sç EM, Ch Célula/Sç, SCh DIREx/ChEM e Ch DIREx/Cmt. Todas alterações necessitam de dupla aprovação para tomar efeito.</p>
  <p>Também foi criado um módulo de simulação de confrontos, que oferece opção de executar simulações múltiplas com 4 diferentes motores de simulação de degradação, do mais conservador ao mais randomizado: iniciando pelo DAMEPLAN, outra opção inclui o motor do SACI/CombaTer, a terceira é o simulador chamado SBE criado por alunos do CCEM 2024/2025 e um customizado Atlanticador com bastante aleatoriedade nos confrontos. Esses motores necessitam do levantamento do poder de combate com base nas várias células da DIREx e permitem lançar os efeitos da rodada de confronto em bloco na visualização da carta.</p>
  <p>O software tem estrutura para rodar em ambiente de navegador (HTML, JavaScript) e necessita de backend rodando servidor (Python, SQL).</p>
  <footer class="about-credit">Autor: Maj Casagrande<br>Aluno CCEM 25/26<br><a href="mailto:ksgrande88@gmail.com">ksgrande88@gmail.com</a><br><a href="tel:+5548991759586">+5548991759586</a></footer>
 </div>`;
document.body.append(dialog);
trigger.addEventListener('click', () => { dialog.showModal(); dialog.querySelector('button').focus(); });
dialog.querySelector('button').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => trigger.focus());
dialog.addEventListener('keydown', event => {
 if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); dialog.close(); }
});
dialog.addEventListener('click', event => {
 if (event.target !== dialog) return;
 const box = dialog.getBoundingClientRect();
 if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
});
