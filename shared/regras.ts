// Constantes do jogo, usadas pelo servidor e pelas telas.

export const RODADAS = 20;
export const MAX_NOME = 16;
export const MAX_PALPITE = 40;
export const MAX_JOGADORES = 45;

export const MINUTOS = [2, 3, 5, 7, 10] as const; // tempo de cada desenho
export const INTERVALOS = [5, 10, 15, 20, 30] as const; // segundos entre um palpite e outro
export interface Config {
  minutos: number;
  intervalo: number;
}
export const CONFIG_PADRAO: Config = { minutos: 3, intervalo: 10 };

export const SORTEIO_MS = 4600; // roleta de nomes na TV (gira ~3,6 s e mostra o sorteado)
export const ESCOLHA_MS = 25_000; // desenhista escolhe a peça; depois disso vai a primeira
export const TODOS_ACERTARAM_MS = 2500; // todo mundo acertou: espera a última comemoração
export const OCIOSO_MS = 30 * 60_000; // sala parada: desconecta para o Render free dormir

// Pontos: 1º acerto 10, 2º 9 … mínimo 5. Desenhista: 2 por acerto, no máximo 10 por rodada.
export const pontosAcerto = (ordem: number) => Math.max(10 - ordem, 5);
export const PONTOS_DESENHISTA = 2;
export const MAX_PONTOS_DESENHISTA = 10;

// Quadro: mesma resolução na mesa e na TV, para o balde pintar igual nos dois lados.
export const LARGURA = 1200;
export const ALTURA = 1000;
export const ESPESSURAS = [4, 8, 14, 24, 40] as const;
export const CORES = [
  '#111111', '#ffffff', '#9ca3af', '#4b5563',
  '#dc2626', '#f97316', '#facc15', '#ca8a04',
  '#16a34a', '#166534', '#2563eb', '#38bdf8',
  '#7c3aed', '#ec4899', '#92400e',
] as const;

// Avatares: iniciais sobre um tom claro, com tinta escura do mesmo tom (legível na TV).
export const TONS: { fundo: string; tinta: string }[] = [
  { fundo: '#dbeafe', tinta: '#1e3a8a' }, { fundo: '#dcfce7', tinta: '#14532d' }, { fundo: '#fee2e2', tinta: '#7f1d1d' },
  { fundo: '#fef3c7', tinta: '#78350f' }, { fundo: '#e0f2fe', tinta: '#0c4a6e' }, { fundo: '#fce7f3', tinta: '#831843' },
  { fundo: '#ccfbf1', tinta: '#134e4a' }, { fundo: '#ffedd5', tinta: '#7c2d12' }, { fundo: '#ecfccb', tinta: '#365314' },
  { fundo: '#e7e5e4', tinta: '#292524' }, { fundo: '#cffafe', tinta: '#164e63' }, { fundo: '#fae8ff', tinta: '#701a75' },
];

export const fmtRelogio = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const iniciais = (nome: string) => {
  const p = nome.trim().split(/\s+/);
  return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : (p[0]?.[1] ?? ''))).toUpperCase();
};
