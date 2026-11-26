// Corrige um palpite: certo, quase (erro de digitação), perto (tem uma palavra da resposta) ou errado.
import type { Peca } from './pecas.ts';

export type Resultado = 'certo' | 'quase' | 'perto' | 'errado';

const VAZIAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'o', 'a', 'os', 'as', 'um', 'uma', 'com', 'para', 'pra', 'no', 'na', 'em', 'sem', 'eh', 'e']);

// "Placa-Mãe!" → ["placa", "mae"]
export const palavras = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
// Chave de comparação: sem palavras vazias e sem espaços ("pen drive" = "pendrive", "é um mouse" = "mouse").
export const chave = (s: string) => palavras(s).filter((w) => !VAZIAS.has(w)).join('');

export function distancia(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
// Quantas letras erradas ainda contam como "quase": nenhuma em siglas curtas (HD, SSD, RAM).
const tolerancia = (len: number) => (len >= 8 ? 2 : len >= 4 ? 1 : 0);

export function avaliar(texto: string, peca: Peca): Resultado {
  const k = chave(texto);
  if (!k) return 'errado';
  const aceitas = peca.aceitas.map(chave);
  if (aceitas.includes(k)) return 'certo';
  if (aceitas.some((a) => distancia(k, a) <= tolerancia(a.length))) return 'quase';
  const minhas = palavras(texto).filter((w) => w.length >= 3 && !VAZIAS.has(w));
  const delas = new Set(peca.aceitas.flatMap(palavras));
  if (minhas.some((w) => delas.has(w))) return 'perto';
  return 'errado';
}

// Filtro de palavrões (nome e palpite aparecem grandes na TV). Palavra inteira, sem acento.
const BLOQUEADAS = new Set([
  'porra', 'caralho', 'krl', 'crl', 'merda', 'bosta', 'puta', 'puto', 'putaria', 'fdp', 'pqp', 'vsf', 'tnc', 'vtnc', 'buceta',
  'cu', 'foda', 'foder', 'fodase', 'fodido', 'viado', 'arrombado', 'arrombada', 'cacete', 'corno', 'piranha', 'vagabundo',
  'vagabunda', 'desgraca', 'desgracado', 'otario', 'otaria', 'idiota', 'imbecil', 'babaca', 'retardado', 'retardada', 'pau',
  'rola', 'piroca', 'xoxota', 'xereca', 'punheta', 'safado', 'safada', 'cuzao', 'baitola', 'sapatao', 'macaco',
]);
// Grudadas em outras letras também ("seuburrocaralho").
const DENTRO = ['caralh', 'porra', 'buceta', 'arrombad', 'fodase', 'piroca', 'punhet', 'xoxota', 'desgracad', 'vagabund'];

export const bloqueado = (texto: string) => {
  const ws = palavras(texto);
  const junto = ws.join('');
  return ws.some((w) => BLOQUEADAS.has(w)) || DENTRO.some((p) => junto.includes(p));
};

// Dica: as primeiras `n` letras do nome aparecem, as outras viram "_". Espaço e hífen ficam.
export const dicaDe = (nome: string, n: number) => {
  let letras = 0;
  return [...nome].map((ch) => (/[\p{L}\p{N}]/u.test(ch) ? (letras++ < n ? ch : '_') : ch)).join('');
};
export const letrasDe = (nome: string) => [...nome].filter((ch) => /[\p{L}\p{N}]/u.test(ch)).length;
