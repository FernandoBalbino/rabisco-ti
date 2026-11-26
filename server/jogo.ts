// Regras do jogo, sem rede. O relógio é injetável para os testes.
import { randomBytes, randomInt } from 'node:crypto';
import { avaliar, bloqueado, dicaDe, letrasDe } from '../shared/palpite.ts';
import { PECA, PECAS } from '../shared/pecas.ts';
import type { Balao, Entrada, Fase, FimRodada, Op, Publico, Traco } from '../shared/protocolo.ts';
import {
  ALTURA, CONFIG_PADRAO, ESCOLHA_MS, INTERVALOS, LARGURA, MAX_JOGADORES, MAX_NOME, MAX_PALPITE, MAX_PONTOS_DESENHISTA,
  MINUTOS, PONTOS_DESENHISTA, RODADAS, SORTEIO_MS, TODOS_ACERTARAM_MS, TONS, pontosAcerto, type Config,
} from '../shared/regras.ts';

export class ErroJogo extends Error {}

export interface Jogador {
  id: string;
  token: string;
  nome: string;
  tom: number;
  pontos: number;
  online: boolean;
  mudo: boolean;
  desenhos: number;
  proximoEm: number;
}

export interface Sala {
  code: string;
  profToken: string;
  mesaToken: string | null;
  mesaOnline: boolean; // atualizado pela camada de rede
  pedidosMesa: Map<string, number>; // id do socket → número que aparece na mesa
  tocada: number;
  config: Config;
  fase: Fase;
  rodada: number;
  fimEm: number;
  jogadores: Map<string, Jogador>;
  entraram: number;
  desenhista: string | null;
  anterior: string | null;
  opcoes: string[];
  peca: string | null;
  usadas: Set<string>;
  dicas: number;
  exemplos: boolean;
  acertos: { id: string; pontos: number }[];
  pontosDesenhista: number;
  baloes: Map<string, Balao>;
  quadro: Entrada[];
  pontosQuadro: number;
  fim: FimRodada | null;
}

const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const token = () => randomBytes(12).toString('base64url');
const limpar = (s: unknown, max: number) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const sortearDe = <T,>(xs: T[]) => xs[randomInt(xs.length)];
const MAX_PONTOS_QUADRO = 400_000; // números (x, y) guardados por rodada: trava contra abuso

export class Jogo {
  salas = new Map<string, Sala>();
  agora: () => number;
  constructor(agora: () => number = Date.now) {
    this.agora = agora;
  }

  criar(config?: Partial<Config>): Sala {
    let code = '';
    do code = Array.from({ length: 4 }, () => LETRAS[randomInt(LETRAS.length)]).join('');
    while (this.salas.has(code));
    const sala: Sala = {
      code, profToken: token(), mesaToken: null, mesaOnline: false, pedidosMesa: new Map(), tocada: this.agora(),
      config: { ...CONFIG_PADRAO }, fase: 'espera', rodada: 0, fimEm: 0, jogadores: new Map(), entraram: 0,
      desenhista: null, anterior: null, opcoes: [], peca: null, usadas: new Set(), dicas: 0, exemplos: false,
      acertos: [], pontosDesenhista: 0, baloes: new Map(), quadro: [], pontosQuadro: 0, fim: null,
    };
    if (config) this.configurar(sala, config);
    this.salas.set(code, sala);
    return sala;
  }

  sala(code: unknown): Sala {
    const sala = this.salas.get(String(code ?? '').trim().toUpperCase());
    if (!sala) throw new ErroJogo('Sala não encontrada. Confira o código na TV.');
    return sala;
  }

  prof(code: unknown, tk: unknown) {
    const sala = this.sala(code);
    if (sala.profToken !== tk) throw new ErroJogo('Esta sala foi aberta em outro computador.');
    return sala;
  }

  tocar(sala: Sala) {
    sala.tocada = this.agora();
  }

  configurar(sala: Sala, c: Partial<Config>) {
    if (c.minutos !== undefined) {
      if (!MINUTOS.includes(c.minutos as never)) throw new ErroJogo('Tempo de desenho inválido.');
      sala.config.minutos = c.minutos; // vale a partir do próximo desenho
    }
    if (c.intervalo !== undefined) {
      if (!INTERVALOS.includes(c.intervalo as never)) throw new ErroJogo('Intervalo inválido.');
      sala.config.intervalo = c.intervalo;
    }
  }

  entrar(code: unknown, nomeBruto: unknown) {
    const sala = this.sala(code);
    const nome = limpar(nomeBruto, MAX_NOME);
    if (nome.length < 2) throw new ErroJogo('Digite seu nome (pelo menos 2 letras).');
    if (bloqueado(nome)) throw new ErroJogo('Esse nome não pode. Use seu nome de verdade.');
    if (sala.jogadores.size >= MAX_JOGADORES) throw new ErroJogo('A sala está cheia.');
    if ([...sala.jogadores.values()].some((j) => j.nome.toLowerCase() === nome.toLowerCase()))
      throw new ErroJogo('Já tem alguém com esse nome. Acrescente o sobrenome.');
    const j: Jogador = {
      id: token().slice(0, 8), token: token(), nome, tom: sala.entraram++ % TONS.length, pontos: 0, online: true, mudo: false,
      desenhos: 0, proximoEm: 0,
    };
    sala.jogadores.set(j.id, j);
    this.tocar(sala);
    return { sala, jogador: j };
  }

  retomar(code: unknown, tk: unknown) {
    const sala = this.sala(code);
    const j = [...sala.jogadores.values()].find((x) => x.token === tk);
    if (!j) throw new ErroJogo('Você saiu desta sala. Entre de novo.');
    j.online = true;
    return { sala, jogador: j };
  }

  // Sorteia o desenhista. Na espera ou na revelação abre uma rodada nova; no sorteio/escolha troca o sorteado.
  sortear(sala: Sala, escolhido?: string) {
    const trocar = sala.fase === 'sorteio' || sala.fase === 'escolha';
    if (!trocar && sala.fase !== 'espera' && sala.fase !== 'revelacao') throw new ErroJogo('Termine a rodada antes de sortear.');
    if (!trocar && sala.rodada >= RODADAS) throw new ErroJogo(`As ${RODADAS} rodadas acabaram.`);
    const online = [...sala.jogadores.values()].filter((j) => j.online);
    let pool: Jogador[];
    if (escolhido) {
      const j = sala.jogadores.get(escolhido);
      if (!j?.online) throw new ErroJogo('Esse aluno não está conectado.');
      pool = [j];
    } else {
      pool = online.filter((j) => !(trocar && j.id === sala.desenhista));
      if (pool.length > 1) pool = pool.filter((j) => j.id !== sala.anterior);
      const menos = Math.min(...pool.map((j) => j.desenhos));
      pool = pool.filter((j) => j.desenhos === menos);
    }
    if (!pool.length) throw new ErroJogo(online.length ? 'Não há outro aluno conectado para sortear.' : 'Nenhum aluno conectado ainda.');
    if (!trocar) sala.rodada++;
    const livres = PECAS.filter((p) => !sala.usadas.has(p.id)).map((p) => p.id);
    const opcoes: string[] = [];
    while (opcoes.length < 2 && opcoes.length < livres.length) {
      const p = sortearDe(livres.filter((x) => !opcoes.includes(x)));
      opcoes.push(p);
    }
    Object.assign(sala, {
      desenhista: sortearDe(pool).id, opcoes, peca: null, fase: 'sorteio', fimEm: this.agora() + SORTEIO_MS, exemplos: false,
    });
    this.tocar(sala);
  }

  escolherPeca(sala: Sala, id: unknown) {
    if (sala.fase !== 'escolha') throw new ErroJogo('Agora não é hora de escolher.');
    const peca = sala.opcoes.find((p) => p === id);
    if (!peca) throw new ErroJogo('Escolha uma das peças da tela.');
    const desenhista = sala.jogadores.get(sala.desenhista ?? '');
    if (desenhista) desenhista.desenhos++;
    sala.usadas.add(peca);
    Object.assign(sala, {
      peca, fase: 'desenho', fimEm: this.agora() + sala.config.minutos * 60_000, dicas: 0, acertos: [], pontosDesenhista: 0,
      quadro: [], pontosQuadro: 0, fim: null, anterior: sala.desenhista,
    });
    sala.baloes.clear();
    this.tocar(sala);
  }

  // Avança as fases que dependem do relógio. Devolve true se algo mudou.
  tick(sala: Sala): boolean {
    const now = this.agora();
    if (!sala.fimEm || now < sala.fimEm) return false;
    if (sala.fase === 'sorteio') {
      Object.assign(sala, { fase: 'escolha', fimEm: now + ESCOLHA_MS });
      return true;
    }
    if (sala.fase === 'escolha') {
      this.escolherPeca(sala, sala.opcoes[0]);
      return true;
    }
    if (sala.fase === 'desenho') {
      this.encerrar(sala);
      return true;
    }
    return false;
  }

  palpite(sala: Sala, id: string, bruto: unknown) {
    const now = this.agora();
    const j = sala.jogadores.get(id);
    if (!j) throw new ErroJogo('Você saiu desta sala.');
    if (sala.fase !== 'desenho' || !sala.peca) throw new ErroJogo('Espere o desenho começar.');
    if (id === sala.desenhista) throw new ErroJogo('Você é quem está desenhando!');
    if (sala.acertos.some((a) => a.id === id)) throw new ErroJogo('Você já acertou! Aguarde a próxima rodada.');
    if (j.mudo) throw new ErroJogo('O professor pausou seus palpites.');
    if (now < j.proximoEm) throw new ErroJogo(`Espere ${Math.ceil((j.proximoEm - now) / 1000)} s para mandar outro palpite.`);
    const texto = limpar(bruto, MAX_PALPITE);
    if (!texto) throw new ErroJogo('Digite um palpite.');
    j.proximoEm = now + sala.config.intervalo * 1000;
    if (bloqueado(texto)) throw new ErroJogo('Palpite bloqueado pelo filtro de palavras.');
    this.tocar(sala);

    const resultado = avaliar(texto, PECA.get(sala.peca)!);
    let pontos = 0;
    let balao: Balao;
    if (resultado === 'certo') {
      const ordem = sala.acertos.length;
      pontos = pontosAcerto(ordem);
      j.pontos += pontos;
      sala.acertos.push({ id, pontos });
      const d = sala.jogadores.get(sala.desenhista ?? '');
      const extra = Math.min(PONTOS_DESENHISTA, MAX_PONTOS_DESENHISTA - sala.pontosDesenhista);
      if (d && extra > 0) {
        d.pontos += extra;
        sala.pontosDesenhista += extra;
      }
      balao = { texto: '', tipo: 'certo', ordem, em: now };
      const faltam = [...sala.jogadores.values()].some(
        (x) => x.online && x.id !== sala.desenhista && !sala.acertos.some((a) => a.id === x.id),
      );
      if (!faltam) sala.fimEm = Math.min(sala.fimEm, now + TODOS_ACERTARAM_MS);
    } else {
      // "Quase" (erro de digitação) não aparece escrito na TV: seria a resposta para a sala inteira.
      balao = { texto: resultado === 'quase' ? '' : texto, tipo: resultado === 'quase' ? 'quase' : 'palpite', em: now };
    }
    sala.baloes.set(id, balao);
    return { resultado, pontos, proximoEm: j.proximoEm, balao };
  }

  dica(sala: Sala) {
    if (sala.fase !== 'desenho' || !sala.peca) throw new ErroJogo('A dica só vale durante o desenho.');
    if (sala.dicas >= letrasDe(PECA.get(sala.peca)!.nome)) throw new ErroJogo('Todas as letras já apareceram.');
    sala.dicas++;
    this.tocar(sala);
  }

  alternarExemplos(sala: Sala) {
    if (sala.fase !== 'escolha' && sala.fase !== 'desenho') throw new ErroJogo('Os exemplos valem durante o desenho.');
    sala.exemplos = !sala.exemplos;
    this.tocar(sala);
  }

  encerrar(sala: Sala) {
    if (sala.fase !== 'desenho' || !sala.peca) throw new ErroJogo('Nenhum desenho em andamento.');
    sala.fim = { peca: sala.peca, desenhista: sala.desenhista, acertos: sala.acertos, pontosDesenhista: sala.pontosDesenhista };
    Object.assign(sala, { fase: 'revelacao', fimEm: 0, exemplos: false });
    this.tocar(sala);
  }

  finalizar(sala: Sala) {
    if (sala.fase === 'desenho') this.encerrar(sala);
    if (sala.fase === 'sorteio' || sala.fase === 'escolha') this.desfazerSorteio(sala);
    Object.assign(sala, { fase: 'final', fimEm: 0 });
    this.tocar(sala);
  }

  reiniciar(sala: Sala) {
    for (const j of sala.jogadores.values()) Object.assign(j, { pontos: 0, desenhos: 0, proximoEm: 0 });
    sala.usadas.clear();
    sala.baloes.clear();
    Object.assign(sala, {
      fase: 'espera', rodada: 0, fimEm: 0, desenhista: null, anterior: null, opcoes: [], peca: null, fim: null, quadro: [],
      acertos: [], exemplos: false,
    });
    this.tocar(sala);
  }

  // O sorteado sumiu antes de escolher: volta para onde estava, sem gastar rodada.
  private desfazerSorteio(sala: Sala) {
    sala.rodada--;
    Object.assign(sala, { fase: sala.fim ? 'revelacao' : 'espera', fimEm: 0, desenhista: sala.fim?.desenhista ?? null, opcoes: [] });
  }

  alternarMudo(sala: Sala, id: unknown) {
    const j = sala.jogadores.get(String(id));
    if (!j) throw new ErroJogo('Aluno não encontrado.');
    j.mudo = !j.mudo;
    if (j.mudo) sala.baloes.delete(j.id);
  }

  apagarBalao(sala: Sala, id: unknown) {
    sala.baloes.delete(String(id));
  }

  remover(sala: Sala, id: unknown) {
    const j = sala.jogadores.get(String(id));
    if (!j) throw new ErroJogo('Aluno não encontrado.');
    if (j.id === sala.desenhista) {
      if (sala.fase === 'desenho') this.encerrar(sala);
      else if (sala.fase === 'sorteio' || sala.fase === 'escolha') this.desfazerSorteio(sala);
    }
    sala.jogadores.delete(j.id);
    sala.baloes.delete(j.id);
    return j;
  }

  // Desenho: valida o que vem da rede e guarda o registro (a TV ou a mesa que recarregar recebe tudo de novo).
  traco(sala: Sala, t: Traco): boolean {
    if (sala.fase !== 'desenho' || !validoTraco(t)) return false;
    if (sala.pontosQuadro + t.p.length > MAX_PONTOS_QUADRO) return false;
    sala.pontosQuadro += t.p.length;
    const ultimo = sala.quadro.at(-1);
    if (ultimo && !('t' in ultimo) && ultimo.i === t.i) ultimo.p.push(...t.p);
    else sala.quadro.push({ i: t.i, c: t.c, w: t.w, p: [...t.p] });
    return true;
  }

  op(sala: Sala, o: Op): boolean {
    if (sala.fase !== 'desenho' || !validaOp(o) || sala.quadro.length > 20_000) return false;
    sala.quadro.push(copiaOp(o));
    return true;
  }

  view(sala: Sala, papel: 'prof' | 'aluno' | 'mesa', id?: string): Publico {
    const peca = sala.peca ? PECA.get(sala.peca)! : null;
    const acertou = new Map(sala.acertos.map((a, i) => [a.id, i]));
    const pub: Publico = {
      code: sala.code, agora: this.agora(), fase: sala.fase, rodada: sala.rodada, total: RODADAS, config: sala.config,
      fimEm: sala.fimEm, desenhista: sala.desenhista, mesa: sala.mesaOnline, exemplos: sala.exemplos,
      dica: peca && sala.dicas > 0 && sala.fase === 'desenho' ? dicaDe(peca.nome, sala.dicas) : null,
      dicas: sala.dicas, letras: peca ? letrasDe(peca.nome) : 0, fim: sala.fase === 'revelacao' || sala.fase === 'final' ? sala.fim : null,
      jogadores: [...sala.jogadores.values()].map((j) => ({
        id: j.id, nome: j.nome, tom: j.tom, pontos: j.pontos, online: j.online, mudo: j.mudo, desenhos: j.desenhos,
        acertou: sala.fase === 'desenho' ? (acertou.get(j.id) ?? null) : null,
      })),
    };
    if (papel === 'prof') {
      pub.baloes = sala.fase === 'desenho' ? Object.fromEntries(sala.baloes) : {};
      pub.pedidosMesa = [...sala.pedidosMesa].map(([sid, numero]) => ({ sid, numero }));
    }
    if (papel === 'aluno' && id) {
      const j = sala.jogadores.get(id);
      pub.eu = { id, proximoEm: j?.proximoEm ?? 0, mudo: j?.mudo ?? false };
    }
    const desenha = papel === 'mesa' || (papel === 'aluno' && id === sala.desenhista && !sala.mesaOnline);
    if (desenha && (sala.fase === 'escolha' || sala.fase === 'desenho')) {
      pub.desenhar = true;
      pub.segredo = { opcoes: sala.opcoes, peca: sala.peca };
    } else if (papel === 'mesa') pub.desenhar = true;
    return pub;
  }

  limpar(maxIdade = 6 * 3600_000) {
    const now = this.agora();
    for (const [code, sala] of this.salas) if (now - sala.tocada > maxIdade) this.salas.delete(code);
  }
}

const cor = (c: unknown) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
const num = (n: unknown, min: number, max: number) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
const largura = (w: unknown) => num(w, 1, 80);
const ponto = (n: unknown, max: number) => num(n, -200, max + 200);

function validoTraco(t: Traco) {
  return !!t && Number.isInteger(t.i) && cor(t.c) && largura(t.w) && Array.isArray(t.p) && t.p.length > 0 && t.p.length <= 800 &&
    t.p.length % 2 === 0 && t.p.every((n, k) => ponto(n, k % 2 ? ALTURA : LARGURA));
}

// Só os campos conhecidos seguem adiante (nada extra pendurado na mensagem chega à TV).
export const copiaOp = (o: Op): Op =>
  o.t === 'u' || o.t === 'x' ? { t: o.t } : o.t === 'f' ? { t: 'f', c: o.c, x: o.x, y: o.y } : { t: o.t, c: o.c, w: o.w, a: [...o.a] };

function validaOp(o: Op) {
  if (!o || typeof o !== 'object') return false;
  switch (o.t) {
    case 'u': case 'x': return true;
    case 'f': return cor(o.c) && num(o.x, 0, LARGURA - 1) && num(o.y, 0, ALTURA - 1);
    case 'l': case 'r': case 'o':
      return cor(o.c) && largura(o.w) && Array.isArray(o.a) && o.a.length === 4 && o.a.every((n, k) => ponto(n, k % 2 ? ALTURA : LARGURA));
    default: return false;
  }
}
