// Real/game dates: Regras do Jogo, slide 20. X reference: user-defined 30 OUT.
const days = new Map([
  ['2026-10-29', ['2026-10-29', -1]],
  ['2026-10-30', ['2026-10-30', 0]],
  ['2026-11-03', ['2026-10-31', 1]],
  ['2026-11-04', ['2026-11-01', 2]],
  ['2026-11-05', ['2026-11-02', 3]],
]);
const dateParts = new Intl.DateTimeFormat('en-CA', {
  timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'
});
const gameDateLabel = new Intl.DateTimeFormat('pt-BR', {
  timeZone:'UTC',day:'2-digit',month:'short',year:'numeric'
});
export function gameCalendar(now = new Date()) {
  const parts=Object.fromEntries(dateParts.formatToParts(now).map(p=>[p.type,p.value]));
  const realDate=`${parts.year}-${parts.month}-${parts.day}`;
  const entry=days.get(realDate);
  if (!entry) {
    const day=realDate<'2026-10-29'?'Pré-jogo':realDate>'2026-11-05'?'Encerrado':'Pausa';
    return {day,time:'—:—',title:day==='Pausa'?'Sem jornada de jogo prevista nas Regras.':'Fora das jornadas previstas nas Regras.'};
  }
  const [gameDate,offset]=entry;
  const day=offset===0?'X':offset<0?`X−${-offset}`:`X+${offset}`;
  return {day,time:'—:—',title:`${gameDateLabel.format(new Date(gameDate+'T12:00:00Z'))} · ${day} · Referência X: 30 OUT 2026`};
}
