// Mensagens entre servidor e telas (TV do professor, mesa de desenho e Chromebook do aluno).
import type { Resultado } from './palpite.ts';
import type { Config } from './regras.ts';

export type Fase = 'espera' | 'sorteio' | 'escolha' | 'desenho' | 'revelacao' | 'final';

// Desenho: traço de lápis/borracha chega em pedaços com o mesmo `i`; o resto são operações inteiras.
export interface Traco { i: number; c: string; w: number; p: number[] }
export type Forma = { t: 'l' | 'r' | 'o'; c: string; w: number; a: number[] }; // linha, retângulo, elipse: [x1, y1, x2, y2]
export type Op = Forma | { t: 'f'; c: string; x: number; y: number } | { t: 'u' } | { t: 'x' }; // balde, desfazer, limpar
export type Entrada = Traco | Op;

export interface Balao { texto: string; tipo: 'palpite' | 'quase' | 'certo'; ordem?: number; em: number }

export interface JogadorPub {
  id: string;
  nome: string;
  tom: number;
  pontos: number;
  online: boolean;
  mudo: boolean;
  acertou: number | null; // ordem do acerto na rodada (0 = primeiro)
  desenhos: number;
}

export interface FimRodada { peca: string; desenhista: string | null; acertos: { id: string; pontos: number }[]; pontosDesenhista: number }

export interface Publico {
  code: string;
  agora: number;
  fase: Fase;
  rodada: number;
  total: number;
  config: Config;
  fimEm: number;
  desenhista: string | null;
  jogadores: JogadorPub[];
  mesa: boolean; // mesa de desenho conectada
  exemplos: boolean;
  dica: string | null;
  dicas: number;
  letras: number;
  fim: FimRodada | null; // na revelação e no final: a peça da rodada que acabou
  // Só para a TV:
  baloes?: Record<string, Balao>;
  pedidosMesa?: { sid: string; numero: number }[];
  // Só para o aluno:
  eu?: { id: string; proximoEm: number; mudo: boolean };
  // Só para quem desenha (mesa, ou o próprio aluno quando não há mesa):
  desenhar?: boolean;
  segredo?: { opcoes: string[]; peca: string | null };
}

export type Ack<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string };
type Cb<T extends object = object> = (res: Ack<T>) => void;

export type ProfAcao =
  | 'config' | 'sortear' | 'sortearOutro' | 'escolherDesenhista' | 'dica' | 'exemplos' | 'encerrar' | 'final' | 'reiniciar'
  | 'mudo' | 'apagar' | 'remover' | 'aprovarMesa' | 'recusarMesa';

export interface ClientEvents {
  'prof:criar': (p: { config: Config }, cb: Cb<{ code: string; token: string }>) => void;
  'prof:retomar': (p: { code: string; token: string }, cb: Cb) => void;
  'prof:acao': (p: { acao: ProfAcao; id?: string; config?: Partial<Config> }, cb: Cb) => void;
  'aluno:entrar': (p: { code: string; nome: string }, cb: Cb<{ id: string; token: string }>) => void;
  'aluno:retomar': (p: { code: string; token: string }, cb: Cb<{ id: string }>) => void;
  'aluno:palpite': (p: { texto: string }, cb: Cb<{ resultado: Resultado; pontos: number; proximoEm: number }>) => void;
  'mesa:pedir': (p: { code: string }, cb: Cb<{ numero: number }>) => void;
  'mesa:retomar': (p: { code: string; token: string }, cb: Cb) => void;
  'desenho:escolher': (p: { peca: string }, cb: Cb) => void;
  'desenho:traco': (t: Traco) => void;
  'desenho:op': (o: Op) => void;
  'desenho:previa': (f: Forma | null) => void;
}

export interface ServerEvents {
  estado: (s: Publico) => void;
  balao: (p: { id: string; balao: Balao | null }) => void;
  traco: (t: Traco) => void;
  op: (o: Op) => void;
  previa: (f: Forma | null) => void;
  quadro: (log: Entrada[]) => void;
  removido: () => void;
  'mesa:aprovada': (p: { token: string }) => void;
  'mesa:recusada': () => void;
  ocioso: () => void;
}
