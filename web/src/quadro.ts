// Motor do quadro, igual na mesa e na TV: a mesma lista de operações dá o mesmo desenho dos dois lados.
// Lápis e borracha são traços (a borracha pinta de branco); balde, formas, desfazer e limpar são operações.
import type { Entrada, Forma, Op, Traco } from '../../shared/protocolo.ts';
import { ALTURA, LARGURA } from '../../shared/regras.ts';

type Item = Traco | Exclude<Op, { t: 'u' }>;
const ehTraco = (e: Entrada): e is Traco => !('t' in e);

export class Quadro {
  itens: Item[] = [];
  ctx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    canvas.width = LARGURA;
    canvas.height = ALTURA;
    this.ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    this.redesenhar();
  }

  // Pedaço de traço: emenda no último item se for o mesmo traço, senão começa outro.
  traco(t: Traco) {
    const ultimo = this.itens.at(-1);
    if (ultimo && ehTraco(ultimo) && ultimo.i === t.i) {
      const de = ultimo.p.length;
      ultimo.p.push(...t.p);
      linha(this.ctx, ultimo, de);
    } else {
      const novo = { i: t.i, c: t.c, w: t.w, p: [...t.p] };
      this.itens.push(novo);
      linha(this.ctx, novo, 0);
    }
  }

  op(o: Op) {
    if (o.t === 'u') {
      if (this.itens.pop()) this.redesenhar();
      return;
    }
    this.itens.push(o);
    desenhar(this.ctx, o);
  }

  carregar(log: Entrada[]) {
    this.itens = [];
    for (const e of log) {
      const u = this.itens.at(-1);
      if (ehTraco(e)) {
        if (u && ehTraco(u) && u.i === e.i) u.p.push(...e.p);
        else this.itens.push({ ...e, p: [...e.p] });
      } else if (e.t === 'u') this.itens.pop();
      else this.itens.push(e);
    }
    this.redesenhar();
  }

  zerar() {
    this.itens = [];
    this.redesenhar();
  }

  get vazio() {
    const u = this.itens.at(-1);
    return !u || (!ehTraco(u) && u.t === 'x');
  }

  redesenhar() {
    branco(this.ctx);
    let ini = 0;
    for (let k = this.itens.length - 1; k >= 0; k--) {
      const it = this.itens[k];
      if (!ehTraco(it) && it.t === 'x') {
        ini = k + 1;
        break;
      }
    }
    for (let k = ini; k < this.itens.length; k++) desenhar(this.ctx, this.itens[k]);
  }
}

function branco(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, LARGURA, ALTURA);
}

function pincel(ctx: CanvasRenderingContext2D, c: string, w: number) {
  ctx.strokeStyle = c;
  ctx.fillStyle = c;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

// Desenha o traço a partir do número `de` (posição em p). Um ponto só vira bolinha.
function linha(ctx: CanvasRenderingContext2D, t: Traco, de: number) {
  const p = t.p;
  pincel(ctx, t.c, t.w);
  if (p.length === 2) {
    ctx.beginPath();
    ctx.arc(p[0], p[1], t.w / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const ini = Math.max(0, de - 2);
  ctx.beginPath();
  ctx.moveTo(p[ini], p[ini + 1]);
  for (let k = ini + 2; k < p.length; k += 2) ctx.lineTo(p[k], p[k + 1]);
  ctx.stroke();
}

export function forma(ctx: CanvasRenderingContext2D, f: Forma) {
  const [x1, y1, x2, y2] = f.a;
  pincel(ctx, f.c, f.w);
  ctx.beginPath();
  if (f.t === 'l') {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  } else if (f.t === 'r') ctx.rect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
  else ctx.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function desenhar(ctx: CanvasRenderingContext2D, it: Item) {
  if (ehTraco(it)) linha(ctx, it, 0);
  else if (it.t === 'x') branco(ctx);
  else if (it.t === 'f') balde(ctx, Math.floor(it.x), Math.floor(it.y), it.c);
  else forma(ctx, it);
}

export function previa(ctx: CanvasRenderingContext2D, f: Forma | null) {
  ctx.clearRect(0, 0, LARGURA, ALTURA);
  if (f) forma(ctx, f);
}

// Balde: preenchimento por linhas com tolerância (as bordas dos traços são suavizadas) e 1 px a mais
// para cobrir o contorno claro que sobraria.
function balde(ctx: CanvasRenderingContext2D, x0: number, y0: number, cor: string) {
  const W = LARGURA;
  const H = ALTURA;
  if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= H) return;
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  const r = parseInt(cor.slice(1, 3), 16);
  const g = parseInt(cor.slice(3, 5), 16);
  const b = parseInt(cor.slice(5, 7), 16);
  const i0 = (y0 * W + x0) * 4;
  const [sr, sg, sb] = [d[i0], d[i0 + 1], d[i0 + 2]];
  if (sr === r && sg === g && sb === b) return;
  const TOL = 60 * 60;
  const marca = new Uint8Array(W * H);
  const igual = (i: number) => {
    if (marca[i]) return false;
    const k = i * 4;
    const dr = d[k] - sr, dg = d[k + 1] - sg, db = d[k + 2] - sb;
    return dr * dr + dg * dg + db * db <= TOL;
  };
  const pilha = [x0, y0];
  while (pilha.length) {
    const y = pilha.pop()!;
    const x = pilha.pop()!;
    const lin = y * W;
    if (!igual(lin + x)) continue;
    let xe = x;
    while (xe > 0 && igual(lin + xe - 1)) xe--;
    let xd = x;
    while (xd < W - 1 && igual(lin + xd + 1)) xd++;
    for (let xi = xe; xi <= xd; xi++) marca[lin + xi] = 1;
    for (const ny of [y - 1, y + 1]) {
      if (ny < 0 || ny >= H) continue;
      let dentro = false;
      for (let xi = xe; xi <= xd; xi++) {
        if (igual(ny * W + xi)) {
          if (!dentro) pilha.push(xi, ny);
          dentro = true;
        } else dentro = false;
      }
    }
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const pinta = marca[i] || (x > 0 && marca[i - 1]) || (x < W - 1 && marca[i + 1]) || (y > 0 && marca[i - W]) || (y < H - 1 && marca[i + W]);
      if (!pinta) continue;
      const k = i * 4;
      d[k] = r;
      d[k + 1] = g;
      d[k + 2] = b;
      d[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

// Miniatura JPEG do quadro (galeria do fim e revelação na TV).
export function miniatura(canvas: HTMLCanvasElement, largura = 480) {
  const c = document.createElement('canvas');
  c.width = largura;
  c.height = Math.round((largura * ALTURA) / LARGURA);
  c.getContext('2d')!.drawImage(canvas, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82);
}
