import test from 'node:test';
import assert from 'node:assert/strict';
import {gameCalendar} from '../frontend/src/game-calendar.mjs';

test('jornadas e referências X seguem o slide 20 das Regras', () => {
  for (const [date,day] of [['2026-10-29','D−2'],['2026-10-30','D−1'],['2026-11-03','D+1'],['2026-11-04','D+2'],['2026-11-05','D+3']]) {
    assert.equal(gameCalendar(new Date(date+'T12:00:00-03:00')).day, day);
  }
});
test('intervalos sem jornada não avançam o relógio simulado', () => {
  for (const [date,day] of [['2026-10-28','Pré-jogo'],['2026-10-31','Pausa'],['2026-11-01','Pausa'],['2026-11-02','Pausa'],['2026-11-06','Encerrado']]) {
    const value=gameCalendar(new Date(date+'T12:00:00-03:00'));
    assert.equal(value.day, day);
    assert.equal(value.time, '00:00');
  }
});
test('relógio 3× entre 08h e 16h, com limites e minutos', () => {
  for (const [real,time] of [['00:00','00:00'],['07:59','00:00'],['08:00','00:00'],['08:01','00:03'],['09:00','03:00'],['12:00','12:00'],['15:00','21:00'],['15:59','23:57'],['16:00','00:00'],['23:59','00:00']]) {
    assert.equal(gameCalendar(new Date('2026-10-30T'+real+':00-03:00')).time, time, real);
  }
});
test('dia e hora independem do fuso do computador do visitante', () => {
  assert.equal(gameCalendar(new Date('2026-10-30T02:59:00Z')).day, 'D−2');
  assert.equal(gameCalendar(new Date('2026-10-30T03:00:00Z')).day, 'D−1');
  assert.equal(gameCalendar(new Date('2026-10-30T12:00:00Z')).time, '03:00');
});
