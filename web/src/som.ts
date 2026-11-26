// Sons sintetizados (Web Audio, sem arquivos), só na TV: o Chromebook fica sem som para a sala não virar barulho.
import { useSyncExternalStore } from 'react';

type Nota = [freq: number, inicio: number, dur: number];
const NOTAS = {
  entrou: [[880, 0, 0.06], [1320, 0.06, 0.1]],
  tick: [[1250, 0, 0.025]],
  sorteado: [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.1], [1047, 0.3, 0.32]],
  escolheu: [[392, 0, 0.09], [523, 0.09, 0.09], [784, 0.18, 0.22]],
  palpite: [[1500, 0, 0.035], [1900, 0.035, 0.045]],
  quase: [[740, 0, 0.07], [698, 0.08, 0.12]],
  acerto: [[784, 0, 0.08], [988, 0.08, 0.08], [1319, 0.16, 0.26]],
  dica: [[660, 0, 0.08], [990, 0.08, 0.18]],
  relogio: [[1046, 0, 0.05]],
  fim: [[392, 0, 0.16], [330, 0.16, 0.16], [262, 0.32, 0.34]],
  fanfarra: [[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1047, 0.36, 0.2], [784, 0.56, 0.12], [1047, 0.68, 0.5]],
} satisfies Record<string, Nota[]>;
export type Som = keyof typeof NOTAS;
const QUADRADA = new Set<Som>(['tick', 'palpite', 'relogio']);

const CHAVE = 'rabisco-ti:mudo';
const ouvintes = new Set<() => void>();
let ctx: AudioContext | null = null;
let mudo = (() => {
  try {
    return localStorage.getItem(CHAVE) === '1';
  } catch {
    return false;
  }
})();

export function tocar(nome: Som, volume = 0.14) {
  if (mudo) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime + 0.01;
    for (const [freq, inicio, dur] of NOTAS[nome]) {
      const osc = ctx.createOscillator();
      const ganho = ctx.createGain();
      osc.type = QUADRADA.has(nome) ? 'square' : 'triangle';
      osc.frequency.value = freq;
      const v = QUADRADA.has(nome) ? volume * 0.5 : volume;
      ganho.gain.setValueAtTime(0.0001, t0 + inicio);
      ganho.gain.exponentialRampToValueAtTime(v, t0 + inicio + 0.012);
      ganho.gain.exponentialRampToValueAtTime(0.0001, t0 + inicio + dur);
      osc.connect(ganho).connect(ctx.destination);
      osc.start(t0 + inicio);
      osc.stop(t0 + inicio + dur + 0.02);
    }
  } catch {
    /* navegador sem Web Audio: segue sem som */
  }
}

export function alternarMudo() {
  mudo = !mudo;
  ouvintes.forEach((f) => f());
  try {
    localStorage.setItem(CHAVE, mudo ? '1' : '0');
  } catch { /* sem storage */ }
}

export const useMudo = () => useSyncExternalStore((f) => (ouvintes.add(f), () => void ouvintes.delete(f)), () => mudo);
