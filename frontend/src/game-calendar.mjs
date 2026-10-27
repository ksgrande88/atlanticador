// Real/game dates and X references: Regras do Jogo, slide 20.
const days = new Map([
  ['2026-10-29', ['2026-10-29', -2]],
  ['2026-10-30', ['2026-10-30', -1]],
  ['2026-11-03', ['2026-10-31', 1]],
  ['2026-11-04', ['2026-11-01', 2]],
  ['2026-11-05', ['2026-11-02', 3]],
]);
const dateParts = new Intl.DateTimeFormat('en-CA', {
  timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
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
    const realMinutes=Number(parts.hour)*60+Number(parts.minute);
  const gameMinutes=realMinutes>=480&&realMinutes<960?(realMinutes-480)*3:0;
  const time=`${String(Math.floor(gameMinutes/60)).padStart(2,'0')}:${String(gameMinutes%60).padStart(2,'0')}`;
  return {day,time,title:day==='Pausa'?'Sem jornada de jogo prevista nas Regras.':'Fora das jornadas previstas nas Regras.'};
  }
  const [gameDate,offset]=entry;
  const day=offset===0?'X':offset<0?`X−${-offset}`:`X+${offset}`;
  const realMinutes=Number(parts.hour)*60+Number(parts.minute);
  const gameMinutes=realMinutes>=480&&realMinutes<960?(realMinutes-480)*3:0;
  const time=`${String(Math.floor(gameMinutes/60)).padStart(2,'0')}:${String(gameMinutes%60).padStart(2,'0')}`;
  return {day,time,title:`${gameDateLabel.format(new Date(gameDate+'T12:00:00Z'))} · ${day} · Referências das Regras do Jogo, slide 20`};
}
