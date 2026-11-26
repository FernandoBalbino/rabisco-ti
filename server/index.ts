// Servidor de tempo real (Render free). Só repassa mensagens pequenas; as telas ficam no GitHub Pages.
// O desenho vai da mesa só para a TV do professor: os Chromebooks dos alunos não recebem traços.
import { randomBytes, randomInt } from 'node:crypto';
import { createServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import type { ClientEvents, Forma, ServerEvents } from '../shared/protocolo.ts';
import { OCIOSO_MS } from '../shared/regras.ts';
import { ErroJogo, Jogo, copiaOp, type Sala } from './jogo.ts';

type Auth = { code: string; papel: 'prof' } | { code: string; papel: 'mesa' } | { code: string; papel: 'aluno'; id: string };
type Data = { auth?: Auth; pedido?: string; desde: number };
type Sock = Socket<ClientEvents, ServerEvents, Record<string, never>, Data>;

export function criarServidor(origens: string[], agora?: () => number) {
  const http = createServer((req, res) => {
    if (req.url?.startsWith('/health')) {
      res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
      res.end(JSON.stringify({ ok: true, salas: jogo.salas.size }));
      return;
    }
    res.writeHead(404).end();
  });
  const io = new Server<ClientEvents, ServerEvents, Record<string, never>, Data>(http, {
    cors: { origin: origens, methods: ['GET', 'POST'] },
    allowRequest: (req, cb) => cb(null, !req.headers.origin || origens.includes(req.headers.origin)),
    maxHttpBufferSize: 64 * 1024,
    perMessageDeflate: false,
    serveClient: false,
  });
  const jogo = new Jogo(agora);
  const tv = (code: string) => `${code}:tv`;
  const socketsDa = (code: string) =>
    [...(io.sockets.adapter.rooms.get(code) ?? [])].map((id) => io.sockets.sockets.get(id)).filter((s): s is Sock => !!s);

  // Cada tela recebe a sua versão do estado (a palavra só vai para quem desenha).
  // Várias mudanças no mesmo instante viram um envio só.
  const pendentes = new Set<string>();
  const avisar = (sala: Sala) => {
    if (pendentes.has(sala.code)) return;
    pendentes.add(sala.code);
    queueMicrotask(() => {
      pendentes.delete(sala.code);
      if (!jogo.salas.has(sala.code)) return;
      for (const s of socketsDa(sala.code)) {
        const a = s.data.auth;
        if (a) s.emit('estado', jogo.view(sala, a.papel, a.papel === 'aluno' ? a.id : undefined));
      }
    });
  };
  const atualizarMesa = (sala: Sala) => {
    const antes = sala.mesaOnline;
    sala.mesaOnline = socketsDa(sala.code).some((s) => s.data.auth?.papel === 'mesa');
    if (antes !== sala.mesaOnline) avisar(sala);
  };

  setInterval(() => {
    for (const sala of jogo.salas.values()) if (jogo.tick(sala)) avisar(sala);
  }, 200).unref();

  // Sala parada há muito tempo: desconecta todos para o Render free poder dormir. As telas mostram "Continuar".
  setInterval(() => {
    const now = Date.now();
    jogo.limpar();
    for (const sala of jogo.salas.values()) {
      if (now - sala.tocada < OCIOSO_MS) continue;
      io.to(sala.code).emit('ocioso');
      io.in(sala.code).disconnectSockets(true);
    }
    for (const s of io.sockets.sockets.values()) if (!s.data.auth && !s.data.pedido && now - s.data.desde > 10 * 60_000) s.disconnect(true);
  }, 60_000).unref();

  const responder = <T extends object>(cb: unknown, fn: () => T) => {
    if (typeof cb !== 'function') return;
    try {
      cb({ ok: true, ...fn() });
    } catch (err) {
      cb({ ok: false, error: err instanceof ErroJogo ? err.message : 'Erro inesperado. Tente de novo.' });
      if (!(err instanceof ErroJogo)) console.error(err);
    }
  };

  const desenhaAqui = (s: Sock, sala: Sala) => {
    const a = s.data.auth;
    return a?.papel === 'mesa' || (a?.papel === 'aluno' && a.id === sala.desenhista && !sala.mesaOnline);
  };

  const entrarNaSala = (s: Sock, sala: Sala, auth: Auth) => {
    s.data.auth = auth;
    s.join(sala.code);
    if (auth.papel === 'prof') s.join(tv(sala.code));
    if (auth.papel === 'mesa') atualizarMesa(sala);
    s.emit('estado', jogo.view(sala, auth.papel, auth.papel === 'aluno' ? auth.id : undefined));
    // Recarregou no meio da rodada: recebe o desenho inteiro de novo.
    const precisa = auth.papel === 'prof' ? sala.fase === 'desenho' || sala.fase === 'revelacao' : sala.fase === 'desenho' && desenhaAqui(s, sala);
    if (precisa && sala.quadro.length) s.emit('quadro', sala.quadro);
  };

  const sairDaSala = (s: Sock) => {
    const a = s.data.auth;
    if (!a) return;
    s.leave(a.code);
    s.leave(tv(a.code));
    s.data.auth = undefined;
  };

  io.on('connection', (socket: Sock) => {
    socket.data.desde = Date.now();
    const daSala = () => {
      const a = socket.data.auth;
      if (!a) throw new ErroJogo('Entre em uma sala primeiro.');
      return { a, sala: jogo.sala(a.code) };
    };

    socket.on('prof:criar', (p, cb) =>
      responder(cb, () => {
        const sala = jogo.criar(p?.config);
        entrarNaSala(socket, sala, { code: sala.code, papel: 'prof' });
        return { code: sala.code, token: sala.profToken };
      }));

    socket.on('prof:retomar', (p, cb) =>
      responder(cb, () => {
        const sala = jogo.prof(p?.code, p?.token);
        jogo.tocar(sala);
        entrarNaSala(socket, sala, { code: sala.code, papel: 'prof' });
        return {};
      }));

    socket.on('prof:acao', (p, cb) =>
      responder(cb, () => {
        const { a, sala } = daSala();
        if (a.papel !== 'prof') throw new ErroJogo('Só o professor pode fazer isso.');
        jogo.tocar(sala);
        switch (p?.acao) {
          case 'config': jogo.configurar(sala, p.config ?? {}); break;
          case 'sortear': jogo.sortear(sala); break;
          case 'sortearOutro': jogo.sortear(sala); break;
          case 'escolherDesenhista': jogo.sortear(sala, p.id); break;
          case 'dica': jogo.dica(sala); break;
          case 'exemplos': jogo.alternarExemplos(sala); break;
          case 'encerrar': jogo.encerrar(sala); break;
          case 'final': jogo.finalizar(sala); break;
          case 'reiniciar': jogo.reiniciar(sala); break;
          case 'mudo': jogo.alternarMudo(sala, p.id); io.to(tv(sala.code)).emit('balao', { id: String(p.id), balao: null }); break;
          case 'apagar': jogo.apagarBalao(sala, p.id); io.to(tv(sala.code)).emit('balao', { id: String(p.id), balao: null }); break;
          case 'remover': {
            const j = jogo.remover(sala, p.id);
            for (const s of socketsDa(sala.code)) {
              const sa = s.data.auth;
              if (sa?.papel === 'aluno' && sa.id === j.id) {
                s.emit('removido');
                sairDaSala(s);
              }
            }
            break;
          }
          case 'aprovarMesa': {
            const sid = String(p.id);
            const alvo = io.sockets.sockets.get(sid);
            if (!sala.pedidosMesa.has(sid) || !alvo) throw new ErroJogo('Esse pedido já saiu da fila.');
            sala.pedidosMesa.clear();
            sala.mesaToken = randomBytes(12).toString('base64url');
            for (const s of socketsDa(sala.code)) if (s.data.auth?.papel === 'mesa') (s.emit('removido'), sairDaSala(s));
            alvo.data.pedido = undefined;
            alvo.emit('mesa:aprovada', { token: sala.mesaToken });
            entrarNaSala(alvo, sala, { code: sala.code, papel: 'mesa' });
            atualizarMesa(sala);
            break;
          }
          case 'recusarMesa': {
            const sid = String(p.id);
            sala.pedidosMesa.delete(sid);
            io.sockets.sockets.get(sid)?.emit('mesa:recusada');
            break;
          }
          default: throw new ErroJogo('Ação desconhecida.');
        }
        avisar(sala);
        return {};
      }));

    socket.on('aluno:entrar', (p, cb) =>
      responder(cb, () => {
        const { sala, jogador } = jogo.entrar(p?.code, p?.nome);
        entrarNaSala(socket, sala, { code: sala.code, papel: 'aluno', id: jogador.id });
        avisar(sala);
        return { id: jogador.id, token: jogador.token };
      }));

    socket.on('aluno:retomar', (p, cb) =>
      responder(cb, () => {
        const { sala, jogador } = jogo.retomar(p?.code, p?.token);
        entrarNaSala(socket, sala, { code: sala.code, papel: 'aluno', id: jogador.id });
        avisar(sala);
        return { id: jogador.id };
      }));

    socket.on('aluno:palpite', (p, cb) =>
      responder(cb, () => {
        const { a, sala } = daSala();
        if (a.papel !== 'aluno') throw new ErroJogo('Só alunos mandam palpites.');
        const r = jogo.palpite(sala, a.id, p?.texto);
        io.to(tv(sala.code)).emit('balao', { id: a.id, balao: r.balao });
        if (r.resultado === 'certo') avisar(sala);
        return { resultado: r.resultado, pontos: r.pontos, proximoEm: r.proximoEm };
      }));

    // Mesa de desenho: pede para entrar e o professor aprova na TV conferindo o número que aparece nela.
    socket.on('mesa:pedir', (p, cb) =>
      responder(cb, () => {
        const sala = jogo.sala(p?.code);
        if (sala.pedidosMesa.size >= 6) throw new ErroJogo('Muitos pedidos de mesa. Peça ao professor para recusar os outros.');
        const usados = new Set(sala.pedidosMesa.values());
        let numero: number;
        do numero = randomInt(10, 100);
        while (usados.has(numero));
        sala.pedidosMesa.set(socket.id, numero);
        socket.data.pedido = sala.code;
        avisar(sala);
        return { numero };
      }));

    socket.on('mesa:retomar', (p, cb) =>
      responder(cb, () => {
        const sala = jogo.sala(p?.code);
        if (!sala.mesaToken || sala.mesaToken !== p?.token) throw new ErroJogo('Esta mesa foi desconectada. Conecte de novo.');
        entrarNaSala(socket, sala, { code: sala.code, papel: 'mesa' });
        return {};
      }));

    socket.on('desenho:escolher', (p, cb) =>
      responder(cb, () => {
        const { sala } = daSala();
        if (!desenhaAqui(socket, sala)) throw new ErroJogo('Só quem desenha escolhe a peça.');
        jogo.escolherPeca(sala, p?.peca);
        avisar(sala);
        return {};
      }));

    // Traços: sem confirmação e sem estado, só repassa para a TV. É o caminho mais usado, então fica curto.
    const salaDoDesenho = () => {
      const a = socket.data.auth;
      const sala = a && jogo.salas.get(a.code);
      return sala && desenhaAqui(socket, sala) ? sala : null;
    };
    socket.on('desenho:traco', (t) => {
      const sala = salaDoDesenho();
      if (sala && jogo.traco(sala, t)) socket.to(tv(sala.code)).emit('traco', { i: t.i, c: t.c, w: t.w, p: t.p });
    });
    socket.on('desenho:op', (o) => {
      const sala = salaDoDesenho();
      if (sala && jogo.op(sala, o)) socket.to(tv(sala.code)).emit('op', copiaOp(o));
    });
    socket.on('desenho:previa', (f: Forma | null) => {
      const sala = salaDoDesenho();
      if (!sala || sala.fase !== 'desenho') return;
      const ok = f === null || (f && ['l', 'r', 'o'].includes(f.t) && Array.isArray(f.a) && f.a.length === 4 && f.a.every(Number.isFinite));
      if (ok) socket.volatile.to(tv(sala.code)).emit('previa', f && { t: f.t, c: String(f.c).slice(0, 7), w: Number(f.w) || 4, a: f.a });
    });

    socket.on('disconnect', () => {
      const code = socket.data.pedido;
      const pend = code && jogo.salas.get(code);
      if (pend && pend.pedidosMesa.delete(socket.id)) avisar(pend);
      const a = socket.data.auth;
      const sala = a && jogo.salas.get(a.code);
      if (!a || !sala) return;
      if (a.papel === 'mesa') atualizarMesa(sala);
      if (a.papel !== 'aluno') return;
      const j = sala.jogadores.get(a.id);
      // Outra aba do mesmo aluno ainda conectada? Então continua online.
      if (j && !socketsDa(sala.code).some((s) => s.id !== socket.id && s.data.auth?.papel === 'aluno' && s.data.auth.id === a.id)) {
        j.online = false;
        avisar(sala);
      }
    });
  });

  return { http, io, jogo };
}

if (import.meta.main) {
  const origens = (process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173').split(',').map((s) => s.trim());
  const porta = Number(process.env.PORT ?? 3000);
  criarServidor(origens).http.listen(porta, () => console.log(`Rabisco TI: servidor na porta ${porta} (origens: ${origens.join(', ')})`));
}
