// Partida de ponta a ponta com prints: TV (1366×768), mesa de desenho, dois alunos de verdade (Chromebook) e alunos-robô.
// Uso local (servidor e Vite rodando): node scripts/e2e.ts
// Em produção:
//   E2E_URL=https://fernandobalbino.github.io/rabisco-ti/ SERVER_URL=https://rabisco-ti.onrender.com OUT=qa-evidence/producao node scripts/e2e.ts
import { chromium, type Page } from 'playwright';
import { io, type Socket } from 'socket.io-client';
import { mkdirSync } from 'node:fs';
import { PECAS } from '../shared/pecas.ts';
import type { ClientEvents, ServerEvents } from '../shared/protocolo.ts';

const URL = process.env.E2E_URL ?? 'http://localhost:5173/rabisco-ti/';
const SERVER = process.env.SERVER_URL ?? 'http://localhost:3000';
const OUT = process.env.OUT ?? 'qa-evidence';
mkdirSync(OUT, { recursive: true });

type S = Socket<ServerEvents, ClientEvents>;
const passo = (msg: string) => console.log('•', msg);
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));
const emitir = <T,>(s: S, ev: keyof ClientEvents, p: unknown) =>
  new Promise<T>((ok) => (s.emit as (...a: unknown[]) => void)(ev, p, (r: T) => ok(r)));
const conectar = () =>
  new Promise<S>((ok) => {
    const s: S = io(SERVER, { transports: ['websocket'], extraHeaders: { origin: new globalThis.URL(URL).origin } });
    s.on('connect', () => ok(s));
  });

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
const erros: string[] = [];
const abrir = async (w: number, h: number) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && erros.push(m.text()));
  page.on('dialog', (d) => d.accept());
  return page;
};
const foto = (p: Page, nome: string) => p.screenshot({ path: `${OUT}/${nome}.png` });

// TV: cria a sala com 3 min de desenho e 5 s entre palpites.
const tv = await abrir(1366, 768);
await tv.goto(`${URL}#professor`);
await tv.getByRole('button', { name: '5 s', exact: true }).click();
await foto(tv, '00-criar-sala');
await tv.getByRole('button', { name: 'Criar sala' }).click();
const codigoEl = tv.locator('.codigo');
await codigoEl.waitFor();
const code = ((await codigoEl.getAttribute('aria-label')) ?? '').replace(/[^A-Z]/g, '').slice(-4);
passo(`sala ${code}`);

// Mesa: pede para entrar e a TV aprova conferindo o número.
const mesa = await abrir(1366, 768);
await mesa.goto(`${URL}#mesa`);
await mesa.getByLabel('Código da sala').fill(code);
await mesa.getByRole('button', { name: 'Conectar mesa' }).click();
const numero = ((await mesa.locator('.codigo').getAttribute('aria-label')) ?? '').replace(/\D/g, '');
await foto(mesa, '01-mesa-numero');
await tv.locator('.pedido').waitFor();
if (!(await tv.locator('.pedido').innerText()).includes(numero)) throw new Error('número da mesa não bate');
await foto(tv, '02-tv-pedido-mesa');
await tv.getByRole('button', { name: 'Aprovar' }).click();
await mesa.getByText('Mesa de desenho pronta').waitFor();
passo('mesa aprovada');

// Dois alunos de verdade e dez robôs.
const alunos: Page[] = [];
for (const nome of ['Ana Clara', 'Bruno Lima']) {
  const p = await abrir(1366, 768);
  await p.goto(URL);
  await p.getByLabel('Código da sala').fill(code);
  await p.getByLabel('Seu nome').fill(nome);
  await p.getByRole('button', { name: 'Entrar' }).click();
  await p.getByText(`Você está na sala ${code}`).waitFor();
  alunos.push(p);
}
const NOMES = ['Caio Souza', 'Duda Reis', 'Enzo Prado', 'Gabi Torres', 'Heitor Melo', 'Iris Costa', 'João Pedro', 'Lara Dias', 'Maya Rocha', 'Nina Alves'];
const robos: { nome: string; s: S }[] = [];
for (const nome of NOMES) {
  const s = await conectar();
  const r = await emitir<{ ok: boolean }>(s, 'aluno:entrar', { code, nome });
  if (!r.ok) throw new Error(`robô ${nome} não entrou: ${JSON.stringify(r)}`);
  robos.push({ nome, s });
}
await esperar(800);
await foto(tv, '03-tv-sala-de-espera');
await foto(alunos[0], '04-aluno-esperando');
await foto(mesa, '05-mesa-pronta');

// Sorteio: escolhe um robô para desenhar (os alunos de verdade ficam palpitando).
await tv.locator('[data-pessoa]').filter({ hasText: 'Caio' }).click();
await tv.getByRole('menuitem', { name: 'Escolher para desenhar' }).click();
await esperar(1500);
await foto(tv, '06-tv-roleta-girando');
await esperar(2800);
await foto(tv, '07-tv-sorteado');
await mesa.getByText('Qual peça você quer desenhar?').waitFor({ timeout: 8000 });
await foto(mesa, '08-mesa-escolha');
await foto(tv, '09-tv-escolhendo');
await foto(alunos[0], '10-aluno-escolhendo');
await mesa.locator('.opcao').first().click();
await mesa.getByText('Desenhe:').waitFor();
const palavra = await mesa.locator('.mesa-palavra b').innerText();
const peca = PECAS.find((p) => p.nome === palavra)!;
passo(`peça: ${peca.nome}`);

// Desenho na mesa: retângulo, círculo, rabisco e balde.
const folha = mesa.locator('.folha canvas').nth(1);
const caixa = (await folha.boundingBox())!;
const em = (fx: number, fy: number) => [caixa.x + caixa.width * fx, caixa.y + caixa.height * fy] as const;
const arrastar = async (de: readonly [number, number], ate: readonly [number, number], passos = 18) => {
  await mesa.mouse.move(...de);
  await mesa.mouse.down();
  await mesa.mouse.move(...ate, { steps: passos });
  await mesa.mouse.up();
};
await mesa.getByRole('button', { name: 'Retângulo' }).click();
await mesa.getByRole('button', { name: 'Espessura 3' }).click();
await arrastar(em(0.15, 0.3), em(0.85, 0.7));
await mesa.getByRole('button', { name: 'verde-escuro' }).click();
await mesa.getByRole('button', { name: 'Balde de tinta' }).click();
await mesa.mouse.click(...em(0.5, 0.5));
await mesa.getByRole('button', { name: 'dourado' }).click();
await mesa.getByRole('button', { name: 'Retângulo' }).click();
for (const x of [0.22, 0.38, 0.54, 0.7]) await arrastar(em(x, 0.38), em(x + 0.1, 0.55), 6);
await mesa.getByRole('button', { name: 'Lápis' }).click();
await mesa.getByRole('button', { name: 'preto' }).click();
await mesa.mouse.move(...em(0.15, 0.78));
await mesa.mouse.down();
for (let k = 0; k <= 40; k++) await mesa.mouse.move(...em(0.15 + k * 0.0175, 0.78 + Math.sin(k / 3) * 0.03));
await mesa.mouse.up();
await mesa.getByRole('button', { name: 'Círculo' }).click();
await arrastar(em(0.78, 0.08), em(0.92, 0.22));
await esperar(500);
await foto(mesa, '11-mesa-desenhando');
await foto(tv, '12-tv-desenho-ao-vivo');

// Palpites: robôs erram, um aluno chega perto, o outro acerta.
const chutes = ['teclado', 'monitor', 'placa', 'caixa de som', 'um processador', 'webcam?', 'roteador wifi', 'nobreak', 'fonte', 'pen drive'];
for (const [i, r] of robos.slice(1).entries()) {
  const ch = chutes[i] === peca.aceitas[0] ? 'mouse' : chutes[i];
  await emitir(r.s, 'aluno:palpite', { texto: ch });
  await esperar(120);
}
const palpitar = async (p: Page, texto: string) => {
  await p.getByLabel('Seu palpite').fill(texto);
  await p.getByRole('button', { name: 'Enviar' }).click();
};
await palpitar(alunos[1], `${peca.nome.split(/[ -]/)[0]} azul`);
await palpitar(alunos[0], 'banana');
await esperar(700);
await foto(tv, '13-tv-baloes');
await foto(alunos[0], '14-aluno-errou-cooldown');
await foto(alunos[1], '15-aluno-perto');

// Professor: duas dicas (tecla D) e libera os exemplos (tecla E).
await tv.keyboard.press('d');
await esperar(300);
await tv.keyboard.press('d');
await tv.keyboard.press('e');
await esperar(800);
await foto(tv, '16-tv-dica');
await foto(mesa, '17-mesa-exemplos');

await esperar(5200);
await palpitar(alunos[0], peca.aceitas[0]);
await emitir(robos[3].s, 'aluno:palpite', { texto: peca.aceitas[0] });
await esperar(900);
await foto(tv, '18-tv-acertou');
await foto(alunos[0], '19-aluno-acertou');
// Um robô troca de palpite: o balão apaga e digita o novo.
await emitir(robos[5].s, 'aluno:palpite', { texto: 'gabinete gamer' });
await esperar(60);
await foto(tv, '20-tv-troca-palpite');

// Fim da rodada pelo professor (doca), revelação e pódio.
await tv.locator('.doca').hover();
await foto(tv, '21-tv-doca');
await tv.getByRole('button', { name: 'Encerrar esta rodada' }).click();
await tv.locator('.revela').waitFor();
await esperar(900);
await foto(tv, '22-tv-revelacao');
await foto(alunos[1], '23-aluno-revelacao');
await foto(mesa, '24-mesa-revelacao');
await tv.locator('.doca').hover();
await tv.getByRole('button', { name: 'Ajustes de tempo' }).click();
await foto(tv, '25-tv-ajustes');
await tv.getByRole('button', { name: 'Encerrar o jogo' }).click();
await tv.locator('.final').waitFor();
await esperar(2200);
await foto(tv, '26-tv-podio');
await foto(alunos[0], '27-aluno-final');

// Aluno no celular/Chromebook pequeno e tela inicial estreita.
const cel = await abrir(412, 860);
await cel.goto(URL);
await foto(cel, '28-inicio-estreito');

for (const r of robos) r.s.disconnect();
await browser.close();
if (erros.length) {
  console.error('Erros no console:\n' + erros.join('\n'));
  process.exit(1);
}
passo(`ok, prints em ${OUT}/`);
