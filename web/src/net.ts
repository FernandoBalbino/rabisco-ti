// Conexão com o servidor e estado da sala compartilhado entre as telas.
// A conexão só abre quando precisa: a página inicial não acorda o Render à toa.
import { io, type Socket } from 'socket.io-client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { Ack, Balao, ClientEvents, ProfAcao, Publico, ServerEvents } from '../../shared/protocolo.ts';
import type { Config } from '../../shared/regras.ts';

export const SERVER_URL: string = import.meta.env.VITE_SERVER_URL || `${location.protocol}//${location.hostname}:3000`;

export const socket: Socket<ServerEvents, ClientEvents> = io(SERVER_URL, {
  transports: ['websocket', 'polling'],
  reconnectionDelayMax: 4000,
  autoConnect: false,
});
export const acordar = () => {
  if (!socket.connected && !socket.active) socket.connect();
};

let sala: Publico | null = null;
let baloes: Record<string, Balao> = {};
let removido = false;
let ocioso = false;
const offsets: number[] = [];
const ouvintes = new Set<() => void>();
const mudou = () => ouvintes.forEach((f) => f());

// O relógio do servidor manda: a amostra com menor atraso de rede é a de maior diferença.
export const agoraServidor = () => Date.now() + (offsets.length ? Math.max(...offsets) : 0);

socket.on('estado', (s) => {
  offsets.push(s.agora - Date.now());
  if (offsets.length > 12) offsets.shift();
  if (s.baloes) baloes = s.baloes;
  sala = s;
  mudou();
});
socket.on('balao', ({ id, balao }) => {
  baloes = { ...baloes };
  if (balao) baloes[id] = balao;
  else delete baloes[id];
  mudou();
});
socket.on('removido', () => {
  removido = true;
  sala = null;
  salvarSessao(null);
  mudou();
});
socket.on('ocioso', () => {
  ocioso = true;
  mudou();
});

export const limparSala = () => {
  sala = null;
  removido = false;
  mudou();
};
export const reconectar = () => {
  ocioso = false;
  mudou();
  socket.connect();
};

const assinar = (f: () => void) => {
  ouvintes.add(f);
  return () => void ouvintes.delete(f);
};
export const useSala = () => useSyncExternalStore(assinar, () => sala);
export const useBaloes = () => useSyncExternalStore(assinar, () => baloes);
export const useRemovido = () => useSyncExternalStore(assinar, () => removido);
export const useOcioso = () => useSyncExternalStore(assinar, () => ocioso);

let conectado = socket.connected;
socket.on('connect', () => ((conectado = true), mudou()));
socket.on('disconnect', () => ((conectado = false), mudou()));
export const useConectado = () => useSyncExternalStore(assinar, () => conectado);

type AckDe<E extends keyof ClientEvents> = Parameters<ClientEvents[E]> extends [unknown, (res: infer R) => void] ? R : Ack;
export async function enviar<E extends keyof ClientEvents>(evento: E, payload: Parameters<ClientEvents[E]>[0]): Promise<AckDe<E>> {
  acordar();
  try {
    // @ts-expect-error emitWithAck não consegue inferir o tipo do ack genérico
    return await socket.timeout(12000).emitWithAck(evento, payload);
  } catch {
    return { ok: false, error: 'Sem resposta do servidor. Verifique a internet.' } as AckDe<E>;
  }
}

export async function acao(a: ProfAcao, extra: { id?: string; config?: Partial<Config> } = {}) {
  const res = await enviar('prof:acao', { acao: a, ...extra });
  if (!res.ok) avisoProf(res.error);
  return res.ok;
}

// Avisos curtos do professor (aparecem no canto da TV e somem).
let aviso: { texto: string; id: number } | null = null;
export const avisoProf = (texto: string) => {
  aviso = { texto, id: Date.now() };
  mudou();
  setTimeout(() => {
    if (aviso && Date.now() - aviso.id >= 3900) (aviso = null), mudou();
  }, 4000);
};
export const useAviso = () => useSyncExternalStore(assinar, () => aviso);

// Força um novo desenho algumas vezes por segundo (cronômetros).
export function useTick(cada = 250) {
  const [, forcar] = useState(0);
  useEffect(() => {
    const t = setInterval(() => forcar((n) => n + 1), cada);
    return () => clearInterval(t);
  }, [cada]);
  return agoraServidor();
}

// Sessão salva para voltar depois de recarregar a página.
export type Sessao =
  | { papel: 'prof'; code: string; token: string }
  | { papel: 'aluno'; code: string; token: string; id: string }
  | { papel: 'mesa'; code: string; token: string };
const CHAVE = 'rabisco-ti:sessao';
export function carregarSessao(): Sessao | null {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) ?? 'null');
  } catch {
    return null;
  }
}
export function salvarSessao(s: Sessao | null) {
  try {
    if (s) localStorage.setItem(CHAVE, JSON.stringify(s));
    else localStorage.removeItem(CHAVE);
  } catch {
    /* modo anônimo sem storage: a sessão só vale até recarregar */
  }
}

export const imagem = (arquivo: string) => `${import.meta.env.BASE_URL}pecas/${arquivo}.webp`;
export const reduzMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
