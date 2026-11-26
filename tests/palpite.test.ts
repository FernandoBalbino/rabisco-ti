import assert from 'node:assert/strict';
import { test } from 'node:test';
import { avaliar, bloqueado, chave, dicaDe, letrasDe } from '../shared/palpite.ts';
import { PECA, PECAS } from '../shared/pecas.ts';

const p = (id: string) => PECA.get(id)!;

test('acento, maiúscula, hífen, espaço e palavras vazias não atrapalham', () => {
  assert.equal(avaliar('Memória RAM', p('ram')), 'certo');
  assert.equal(avaliar('memoria ram', p('ram')), 'certo');
  assert.equal(avaliar('é um pente de memória', p('ram')), 'certo');
  assert.equal(avaliar('PLACA MAE', p('placa-mae')), 'certo');
  assert.equal(avaliar('placa-mãe!', p('placa-mae')), 'certo');
  assert.equal(avaliar('pendrive', p('pendrive')), 'certo');
  assert.equal(avaliar('o mouse', p('mouse')), 'certo');
  assert.equal(avaliar('CPU', p('processador')), 'certo');
});

test('erro de digitação é "quase", sigla curta não tem tolerância', () => {
  assert.equal(avaliar('mause', p('mouse')), 'quase');
  assert.equal(avaliar('teclad', p('teclado')), 'quase');
  assert.equal(avaliar('placa de vidio', p('placa-video')), 'quase');
  assert.equal(avaliar('hdd', p('ssd')), 'errado');
});

test('palavra da resposta é "perto"; outra peça é errado', () => {
  assert.equal(avaliar('placa', p('placa-video')), 'perto');
  assert.equal(avaliar('memória', p('ram')), 'perto');
  assert.equal(avaliar('placa de som', p('placa-video')), 'perto');
  assert.equal(avaliar('de', p('placa-video')), 'errado');
  assert.equal(avaliar('teclado', p('mouse')), 'errado');
});

test('nenhuma resposta aceita de uma peça é certa em outra', () => {
  for (const a of PECAS) for (const b of PECAS) if (a !== b) for (const r of a.aceitas)
    assert.notEqual(avaliar(r, b), 'certo', `${r} (${a.id}) não pode valer para ${b.id}`);
  for (const a of PECAS) assert.equal(new Set(a.aceitas.map(chave)).size, a.aceitas.length, `${a.id} tem aceitas repetidas`);
});

test('filtro de palavrões pega palavra inteira e grudada, sem pegar peças', () => {
  assert.ok(bloqueado('seu CARALHO'));
  assert.ok(bloqueado('vaitomarnoporra'));
  assert.ok(!bloqueado('cooler'));
  assert.ok(!bloqueado('computador'));
  for (const x of PECAS) for (const r of x.aceitas) assert.ok(!bloqueado(r), r);
});

test('dica mostra as letras na ordem, mantendo espaço e hífen', () => {
  assert.equal(dicaDe('Placa-mãe', 0), '_____-___');
  assert.equal(dicaDe('Placa-mãe', 6), 'Placa-m__');
  assert.equal(dicaDe('Memória RAM', 8), 'Memória R__');
  assert.equal(letrasDe('Memória RAM'), 10);
});
