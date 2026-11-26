import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ErroJogo, Jogo } from '../server/jogo.ts';
import { PECA } from '../shared/pecas.ts';
import { ESCOLHA_MS, RODADAS, SORTEIO_MS, TODOS_ACERTARAM_MS } from '../shared/regras.ts';

const relogio = () => {
  let t = 1_000_000;
  return { agora: () => t, andar: (ms: number) => (t += ms) };
};
const montar = (n = 3) => {
  const r = relogio();
  const jogo = new Jogo(r.agora);
  const sala = jogo.criar({ minutos: 3, intervalo: 10 });
  const ids = Array.from({ length: n }, (_, i) => jogo.entrar(sala.code, `Aluno ${i + 1}`).jogador.id);
  return { r, jogo, sala, ids };
};
const iniciarRodada = (m: ReturnType<typeof montar>) => {
  m.jogo.sortear(m.sala);
  m.r.andar(SORTEIO_MS);
  assert.ok(m.jogo.tick(m.sala));
  assert.equal(m.sala.fase, 'escolha');
  m.jogo.escolherPeca(m.sala, m.sala.opcoes[1]);
  return PECA.get(m.sala.peca!)!;
};

test('rodada: sorteio, escolha, palpites com intervalo, todos acertam e acaba', () => {
  const m = montar(3);
  const peca = iniciarRodada(m);
  assert.equal(m.sala.fase, 'desenho');
  const [a, b] = m.ids.filter((id) => id !== m.sala.desenhista);
  assert.throws(() => m.jogo.palpite(m.sala, m.sala.desenhista!, peca.nome), ErroJogo);
  assert.equal(m.jogo.palpite(m.sala, a, 'banana').resultado, 'errado');
  assert.equal(m.sala.baloes.get(a)?.texto, 'banana');
  assert.throws(() => m.jogo.palpite(m.sala, a, peca.nome), /Espere 10 s/);
  m.r.andar(10_000);
  const certo = m.jogo.palpite(m.sala, a, peca.aceitas[0]);
  assert.deepEqual([certo.resultado, certo.pontos], ['certo', 10]);
  assert.equal(m.sala.baloes.get(a)?.texto, '', 'a resposta certa nunca vai para a TV');
  assert.equal(m.jogo.palpite(m.sala, b, peca.aceitas[0]).pontos, 9);
  assert.equal(m.sala.jogadores.get(m.sala.desenhista!)!.pontos, 4);
  m.r.andar(TODOS_ACERTARAM_MS);
  assert.ok(m.jogo.tick(m.sala));
  assert.equal(m.sala.fase, 'revelacao');
  assert.equal(m.sala.fim?.acertos.length, 2);
});

test('"quase" não mostra o texto na TV; o professor muda o intervalo', () => {
  const m = montar(2);
  const peca = iniciarRodada(m);
  const a = m.ids.find((id) => id !== m.sala.desenhista)!;
  m.jogo.configurar(m.sala, { intervalo: 20 });
  const r = m.jogo.palpite(m.sala, a, peca.aceitas[0] + 'x');
  assert.equal(r.resultado, 'quase');
  assert.equal(m.sala.baloes.get(a)?.texto, '');
  assert.equal(r.proximoEm - m.r.agora(), 20_000);
  assert.throws(() => m.jogo.configurar(m.sala, { intervalo: 7 }), ErroJogo);
});

test('escolha some sozinha no tempo; tempo do desenho acaba a rodada', () => {
  const m = montar(2);
  m.jogo.sortear(m.sala);
  m.r.andar(SORTEIO_MS);
  m.jogo.tick(m.sala);
  const primeira = m.sala.opcoes[0];
  m.r.andar(ESCOLHA_MS);
  m.jogo.tick(m.sala);
  assert.equal(m.sala.peca, primeira);
  m.r.andar(3 * 60_000);
  m.jogo.tick(m.sala);
  assert.equal(m.sala.fase, 'revelacao');
});

test('20 rodadas sem repetir peça, sempre com 2 opções; depois só o pódio', () => {
  const m = montar(4);
  const vistas = new Set<string>();
  for (let i = 0; i < RODADAS; i++) {
    m.jogo.sortear(m.sala);
    assert.equal(m.sala.opcoes.length, 2);
    m.r.andar(SORTEIO_MS);
    m.jogo.tick(m.sala);
    m.jogo.escolherPeca(m.sala, m.sala.opcoes[0]);
    assert.ok(!vistas.has(m.sala.peca!));
    vistas.add(m.sala.peca!);
    m.jogo.encerrar(m.sala);
  }
  assert.throws(() => m.jogo.sortear(m.sala), /acabaram/);
  const desenhos = [...m.sala.jogadores.values()].map((j) => j.desenhos);
  assert.ok(Math.max(...desenhos) - Math.min(...desenhos) <= 1, 'o sorteio reveza os desenhistas');
  m.jogo.finalizar(m.sala);
  assert.equal(m.sala.fase, 'final');
});

test('trocar o sorteado não gasta rodada; remover o sorteado desfaz o sorteio', () => {
  const m = montar(3);
  m.jogo.sortear(m.sala);
  const primeiro = m.sala.desenhista;
  m.jogo.sortear(m.sala);
  assert.equal(m.sala.rodada, 1);
  assert.notEqual(m.sala.desenhista, primeiro);
  m.jogo.remover(m.sala, m.sala.desenhista);
  assert.deepEqual([m.sala.fase, m.sala.rodada], ['espera', 0]);
});

test('a palavra só vai para quem desenha; dica revela letra a letra', () => {
  const m = montar(2);
  const peca = iniciarRodada(m);
  const aluno = m.ids.find((id) => id !== m.sala.desenhista)!;
  assert.equal(m.jogo.view(m.sala, 'prof').segredo, undefined);
  assert.equal(m.jogo.view(m.sala, 'aluno', aluno).segredo, undefined);
  assert.equal(m.jogo.view(m.sala, 'aluno', m.sala.desenhista!).segredo?.peca, peca.id, 'sem mesa, o próprio aluno desenha');
  m.sala.mesaOnline = true;
  assert.equal(m.jogo.view(m.sala, 'aluno', m.sala.desenhista!).segredo, undefined);
  assert.equal(m.jogo.view(m.sala, 'mesa').segredo?.peca, peca.id);
  assert.equal(m.jogo.view(m.sala, 'prof').dica, null);
  m.jogo.dica(m.sala);
  assert.equal(m.jogo.view(m.sala, 'prof').dica?.[0], peca.nome[0]);
});

test('traços inválidos ficam de fora e o mesmo traço é emendado', () => {
  const m = montar(2);
  iniciarRodada(m);
  assert.ok(m.jogo.traco(m.sala, { i: 7, c: '#111111', w: 8, p: [10, 10, 20, 20] }));
  assert.ok(m.jogo.traco(m.sala, { i: 7, c: '#111111', w: 8, p: [30, 30] }));
  assert.equal(m.sala.quadro.length, 1);
  assert.ok(!m.jogo.traco(m.sala, { i: 8, c: 'red', w: 8, p: [1, 1] }));
  assert.ok(!m.jogo.traco(m.sala, { i: 8, c: '#000000', w: 8, p: [1] }));
  assert.ok(!m.jogo.op(m.sala, { t: 'f', c: '#000000', x: 99999, y: 1 }));
  assert.ok(m.jogo.op(m.sala, { t: 'u' }));
});
