const trigger = document.getElementById('open-about');
const dialog = document.createElement('dialog');
dialog.id = 'about-dialog';
dialog.classList.add('metal');
dialog.setAttribute('aria-labelledby', 'about-title');
dialog.innerHTML = `
 <header class="about-heading"><div><span class="about-eyebrow">DIREx · Exercício AZUVER/2026</span><h2 id="about-title">Sobre o ATLANTICADOR</h2></div><button type="button" aria-label="Fechar Sobre" title="Fechar Sobre"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6 18 18M18 6 6 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button></header>
 <div class="about-body">
  <p>ATLANTICADOR é uma plataforma de consciência situacional criada pela DIREx do Exercício AZUVER/2026 para arbitrar confrontos entre os EM Cj Az e Vm (nível operacional), bem como entre as FTC, a F Cj Gu Ciber, a F Cj Op Esp e o CLTO (nível tático).</p>
  <p>Inicialmente baseado na extração de dados dos partidos em formato KMZ (Google Earth), por meio de links de rede automatizados, evoluiu para permitir à DIREx observar a situação de cada partido, implementar alterações e criar Problemas Militares Simulados.</p>
  <p>Possui perfis diferenciados para tutores, DIREx e partidos, com atribuições individualizadas para Adj de Célula DIREx/Sç EM, Ch Célula/Sç, SCh DIREx/Ch EM e Ch DIREx/Cmt. No fluxo normal, as alterações na situação oficial passam por dupla aprovação para serem efetivadas.</p>
  <p>Também possui um módulo de simulação de confrontos, com execução de múltiplas simulações e quatro modelos de degradação: dados médios de planejamento (DAMEPLAN), convenções do SACI/CombaTer, uma adaptação do SBE — Simulador Bagual de Entrevero, criado por alunos do CCEM 2024/2025 — e um modelo próprio do ATLANTICADOR, com variação aleatória nos resultados.</p>
  <p>O software foi estruturado para funcionar em navegador (HTML e JavaScript), com servidor de aplicação e banco de dados (Python e SQL). Foi desenvolvido com auxílio de IA e preparado para replicação, manual ou assistida por IA, para apoiar jogos de guerra do escalão pelotão ao teatro de operações.</p>
  <p>O nome ATLANTICADOR é uma alegoria ao sistema de comando e controle do Exército Brasileiro, o Pacificador, já que a AZUVER se desenvolve em um contexto fictício de operações conjuntas, com um teatro de operações que engloba todo o Atlântico Sul.</p>
  <footer class="about-credit">Autor: Maj Casagrande<br><a href="mailto:ksgrande88@gmail.com">ksgrande88@gmail.com</a><br><a href="tel:+5548991759586">+5548991759586</a></footer>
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
