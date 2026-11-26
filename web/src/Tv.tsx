// TV: o notebook do professor espelhado. A folha do desenho no meio, a turma dos dois lados com os balões de palpite.
// Os controles do professor ficam pequenos no canto da folha (doca), para não chamar a atenção da turma.
import confetti from 'canvas-confetti';
import {
  Ban, Check, Flag, Flame, ImageIcon, Lightbulb, MessageSquareOff, Pencil, Settings2, SkipForward, UserMinus, UserRoundCheck, Volume2, VolumeX,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { PECA } from '../../shared/pecas.ts';
import type { Balao, JogadorPub, Publico } from '../../shared/protocolo.ts';
import { ESCOLHA_MS, INTERVALOS, MINUTOS, SORTEIO_MS, type Config } from '../../shared/regras.ts';
import { acao, agoraServidor, imagem, reduzMovimento, socket, useAviso, useBaloes, useTick } from './net.ts';
import { Quadro, miniatura, previa } from './quadro.ts';
import { alternarMudo, tocar, useMudo } from './som.ts';
import { Avatar, Digitando, Marca, Pensando, Relogio, nomeCurto } from './ui.tsx';

const ENDERECO = `${location.host}${import.meta.env.BASE_URL}`.replace(/\/$/, '');

// Galeria do fim: miniatura de cada desenho, guardada na aba (sobrevive a recarregar a TV).
type Foto = { rodada: number; peca: string; autor: string; img: string };
let galeria: Foto[] = [];
let galeriaSala = '';
const ouvintesGaleria = new Set<() => void>();
const carregarGaleria = (code: string) => {
  if (galeriaSala === code) return;
  galeriaSala = code;
  try {
    galeria = JSON.parse(sessionStorage.getItem(`rabisco-ti:galeria:${code}`) ?? '[]');
  } catch {
    galeria = [];
  }
};
const guardarFoto = (f: Foto) => {
  galeria = [...galeria.filter((x) => x.rodada !== f.rodada), f].sort((a, b) => a.rodada - b.rodada);
  try {
    sessionStorage.setItem(`rabisco-ti:galeria:${galeriaSala}`, JSON.stringify(galeria));
  } catch { /* sem espaço: a galeria fica só na memória */ }
  ouvintesGaleria.forEach((x) => x());
};
const useGaleria = () => useSyncExternalStore((f) => (ouvintesGaleria.add(f), () => void ouvintesGaleria.delete(f)), () => galeria);

export default function Tv({ sala }: { sala: Publico }) {
  carregarGaleria(sala.code);
  const baloes = useBaloes();
  const aviso = useAviso();
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const nomeDe = (id: string | null) => sala.jogadores.find((j) => j.id === id)?.nome ?? '';
  useEfeitos(sala, baloes);

  const metade = Math.ceil(sala.jogadores.length / 2);
  const esq = sala.jogadores.slice(0, metade);
  const dir = sala.jogadores.slice(metade);
  const linhas = Math.max(metade, 1);

  let cena: React.ReactNode = null;
  if (sala.fase === 'espera') cena = <Entrada sala={sala} />;
  if (sala.fase === 'sorteio') cena = <Roleta sala={sala} />;
  if (sala.fase === 'escolha') cena = <Escolhendo sala={sala} />;
  if (sala.fase === 'revelacao') cena = <Revelacao sala={sala} />;
  if (sala.fase === 'final') cena = <Final sala={sala} />;

  return (
    <div className="tv">
      <Topo sala={sala} />
      {sala.fase === 'desenho' && <BipeFinal fimEm={sala.fimEm} />}
      <main className="tv-palco">
        <Plateia lado="esq" jogadores={esq} linhas={linhas} sala={sala} baloes={baloes} onMenu={setMenu} />
        <div className="folha">
          <QuadroTv sala={sala} autor={nomeDe(sala.desenhista)} />
          {cena}
          <Doca sala={sala} key={sala.fase} />
        </div>
        <Plateia lado="dir" jogadores={dir} linhas={linhas} sala={sala} baloes={baloes} onMenu={setMenu} />
      </main>
      {menu && <MenuAluno sala={sala} alvo={menu} balao={baloes[menu.id]} fechar={() => setMenu(null)} />}
      {aviso && <div className="aviso" role="status" key={aviso.id}>{aviso.texto}</div>}
    </div>
  );
}

// Sons e confete a partir do que mudou no estado (entrou aluno, mudou de fase, palpite, acerto, dica, fim do tempo).
function useEfeitos(sala: Publico, baloes: Record<string, Balao>) {
  const antes = useRef({ jogadores: sala.jogadores.length, fase: sala.fase, dicas: sala.dicas, baloes });
  useEffect(() => {
    const a = antes.current;
    if (sala.jogadores.length > a.jogadores && sala.fase === 'espera') tocar('entrou');
    if (sala.fase !== a.fase) {
      if (sala.fase === 'desenho') tocar('escolheu');
      if (sala.fase === 'revelacao') tocar('fim');
      if (sala.fase === 'final') tocar('fanfarra');
    }
    if (sala.dicas > a.dicas) tocar('dica');
    for (const [id, b] of Object.entries(baloes)) {
      if (a.baloes[id]?.em === b.em) continue;
      if (b.tipo === 'certo') {
        tocar('acerto');
        const el = document.querySelector(`[data-pessoa="${id}"]`);
        const r = el?.getBoundingClientRect();
        if (r) confetti({
          particleCount: 46, spread: 70, startVelocity: 28, scalar: 0.8, ticks: 120, disableForReducedMotion: true,
          origin: { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight }, colors: ['#1e7b4f', '#34d399', '#facc15', '#1b6c80'],
        });
      } else tocar(b.tipo === 'quase' ? 'quase' : 'palpite');
    }
    antes.current = { jogadores: sala.jogadores.length, fase: sala.fase, dicas: sala.dicas, baloes };
  }, [sala, baloes]);
}

// Últimos 10 segundos: um bipe por segundo (componente próprio para o relógio não redesenhar a TV inteira).
function BipeFinal({ fimEm }: { fimEm: number }) {
  const agora = useTick(250);
  const ultimo = useRef(0);
  useEffect(() => {
    const s = Math.ceil((fimEm - agora) / 1000);
    if (s > 0 && s <= 10 && s !== ultimo.current) {
      ultimo.current = s;
      tocar('relogio');
    }
  }, [agora, fimEm]);
  return null;
}

function Topo({ sala }: { sala: Publico }) {
  const d = sala.jogadores.find((j) => j.id === sala.desenhista);
  const nome = d ? nomeCurto(d.nome) : '';
  const palpitam = sala.jogadores.filter((j) => j.online && j.id !== sala.desenhista);
  const acertaram = sala.jogadores.filter((j) => j.acertou !== null).length;
  const status: Record<string, string> = {
    espera: sala.jogadores.length ? `${sala.jogadores.length} ${sala.jogadores.length === 1 ? 'aluno entrou' : 'alunos entraram'}` : 'Esperando a turma entrar',
    sorteio: 'Sorteando quem vai desenhar…',
    escolha: `${nome} está escolhendo a peça`,
    desenho: `O que ${nome} está desenhando?`,
    revelacao: 'Fim da rodada',
    final: 'Fim de jogo!',
  };
  return (
    <header className="tv-topo">
      <div style={{ display: 'flex', alignItems: 'baseline' }}>
        <Marca tamanho={26} />
        {sala.rodada > 0 && <span className="tv-rodada num">Rodada {sala.rodada} de {sala.total}</span>}
      </div>
      <div className="tv-status" aria-live="polite">
        {sala.dica ? <Dica dica={sala.dica} /> : <Digitando texto={status[sala.fase]} />}
      </div>
      <div className="tv-topo-dir">
        {sala.fase === 'desenho' && (
          <span className="quem-desenha num" style={{ color: 'var(--positive)' }}>
            <Check size={20} /> {acertaram} de {palpitam.length}
          </span>
        )}
        {d && (sala.fase === 'desenho' || sala.fase === 'escolha') && (
          <span className="quem-desenha">
            <Avatar nome={d.nome} tom={d.tom} tamanho={36} />
            <span>{nome}<small>desenhando</small></span>
          </span>
        )}
        {(sala.fase === 'desenho' || sala.fase === 'escolha') && sala.fimEm > 0 && (
          <Relogio fimEm={sala.fimEm} totalMs={sala.fase === 'escolha' ? ESCOLHA_MS : sala.config.minutos * 60_000} />
        )}
      </div>
    </header>
  );
}

function Dica({ dica }: { dica: string }) {
  const anterior = useRef(dica);
  const novas = useMemo(() => {
    const a = anterior.current;
    anterior.current = dica;
    return [...dica].map((ch, i) => ch !== '_' && a[i] === '_');
  }, [dica]);
  return (
    <span className="dica" aria-label={`Dica: ${dica.replaceAll('_', ' tracinho ')}`}>
      {[...dica].map((ch, i) => (
        <span key={i} className={ch === ' ' ? 'vao' : ch === '-' ? 'hif' : novas[i] ? 'nova' : ''}>{ch === '_' || ch === ' ' ? '' : ch.toUpperCase()}</span>
      ))}
    </span>
  );
}

function Plateia({ lado, jogadores, linhas, sala, baloes, onMenu }: {
  lado: 'esq' | 'dir'; jogadores: JogadorPub[]; linhas: number; sala: Publico; baloes: Record<string, Balao>;
  onMenu: (m: { id: string; x: number; y: number }) => void;
}) {
  return (
    <section className={`plateia ${lado}`} style={{ '--n': linhas } as React.CSSProperties} aria-label={lado === 'esq' ? 'Turma, lado esquerdo' : 'Turma, lado direito'}>
      {jogadores.map((j) => (
        <Pessoa key={j.id} j={j} sala={sala} balao={baloes[j.id]} onMenu={onMenu} />
      ))}
    </section>
  );
}

function Pessoa({ j, sala, balao, onMenu }: { j: JogadorPub; sala: Publico; balao?: Balao; onMenu: (m: { id: string; x: number; y: number }) => void }) {
  const desenha = j.id === sala.desenhista && (sala.fase === 'desenho' || sala.fase === 'escolha' || sala.fase === 'sorteio');
  const ganho = sala.fim?.acertos.find((a) => a.id === j.id)?.pontos ?? (sala.fim?.desenhista === j.id ? sala.fim.pontosDesenhista : 0);
  let fala: React.ReactNode = null;
  if (sala.fase === 'desenho') {
    if (j.id === sala.desenhista) fala = <span className="balao desenhando"><Pencil size="0.8em" /> desenhando</span>;
    else if (j.acertou !== null)
      fala = <span className="balao certo novo"><Check size="0.85em" strokeWidth={3} /> Acertou! <span className="ordem">{j.acertou + 1}º</span></span>;
    else if (balao?.tipo === 'quase') fala = <span className="balao quase novo" key={balao.em}><Flame size="0.8em" /> Quase!</span>;
    else if (balao?.tipo === 'palpite')
      fala = <BalaoPalpite balao={balao} />;
  } else if (sala.fase === 'escolha' && desenha) fala = <span className="balao desenhando"><Pencil size="0.8em" /> escolhendo</span>;
  else if ((sala.fase === 'revelacao' || sala.fase === 'final') && sala.rodada > 0)
    fala = <span className={`balao${ganho && sala.fase === 'revelacao' ? ' certo' : ' vazio'}`}>{ganho && sala.fase === 'revelacao' ? `+${ganho} · ` : ''}{j.pontos} pts</span>;

  return (
    <button
      type="button" data-pessoa={j.id}
      className={`pessoa entrou${!j.online ? ' offline' : ''}${j.acertou !== null && sala.fase === 'desenho' ? ' acertou' : ''}${desenha ? ' desenha' : ''}`}
      onClick={(e) => onMenu({ id: j.id, x: e.clientX, y: e.clientY })}
      aria-label={`${j.nome}${j.online ? '' : ' (desconectado)'}. Abrir opções`}
    >
      <Avatar nome={j.nome} tom={j.tom} />
      <span className="pessoa-corpo">
        <span className="pessoa-nome">{nomeCurto(j.nome)} {j.mudo && <span className="mudo-tag" title="Palpites pausados"><MessageSquareOff size="1em" /></span>}</span>
        {fala}
      </span>
    </button>
  );
}

// O balão continua o mesmo entre um palpite e outro: o texto velho é apagado e o novo é digitado, com um "pulo".
function BalaoPalpite({ balao }: { balao: Balao }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (reduzMovimento()) return;
    ref.current?.animate([{ transform: 'scale(0.84)' }, { transform: 'scale(1.04)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' });
    ref.current?.animate([{ borderColor: '#1b6c80', backgroundColor: '#e2f0f3' }, { borderColor: '#1b6c80', backgroundColor: '#e2f0f3', offset: 0.5 }, {}], { duration: 3200, easing: 'ease-out' });
  }, [balao.em]);
  return <span className="balao" ref={ref}><span className="balao-texto"><Digitando texto={balao.texto} /></span></span>;
}

function QuadroTv({ sala, autor }: { sala: Publico; autor: string }) {
  const base = useRef<HTMLCanvasElement>(null);
  const topo = useRef<HTMLCanvasElement>(null);
  const quadro = useRef<Quadro | null>(null);
  const [vazio, setVazio] = useState(true);
  const ref = useRef({ sala, autor });
  ref.current = { sala, autor };

  const foto = () => {
    const s = ref.current.sala;
    const peca = s.fim?.peca;
    if (!peca || !base.current) return;
    guardarFoto({ rodada: s.rodada, peca, autor: ref.current.autor, img: miniatura(base.current) });
  };

  useEffect(() => {
    const q = new Quadro(base.current!);
    quadro.current = q;
    const t = topo.current!;
    t.width = base.current!.width;
    t.height = base.current!.height;
    const ctxTopo = t.getContext('2d')!;
    const marcar = () => setVazio(q.vazio);
    const onTraco = (x: Parameters<Quadro['traco']>[0]) => (q.traco(x), marcar());
    // A prévia da forma é volátil (pode se perder): a forma definitiva sempre limpa a camada de prévia.
    const onOp = (o: Parameters<Quadro['op']>[0]) => {
      if (o.t === 'l' || o.t === 'r' || o.t === 'o') previa(ctxTopo, null);
      q.op(o);
      marcar();
    };
    const onPrevia = (f: Parameters<typeof previa>[1]) => previa(ctxTopo, f);
    const onQuadro = (log: Parameters<Quadro['carregar']>[0]) => {
      q.carregar(log);
      marcar();
      if (ref.current.sala.fase === 'revelacao') foto();
    };
    socket.on('traco', onTraco);
    socket.on('op', onOp);
    socket.on('previa', onPrevia);
    socket.on('quadro', onQuadro);
    return () => {
      socket.off('traco', onTraco);
      socket.off('op', onOp);
      socket.off('previa', onPrevia);
      socket.off('quadro', onQuadro);
    };
  }, []);

  // Rodada nova: folha em branco. Fim do desenho: guarda a miniatura para a revelação e a galeria.
  const fase = useRef(sala.fase);
  useEffect(() => {
    if (sala.fase === 'desenho' && fase.current !== 'desenho') {
      quadro.current?.zerar();
      setVazio(true);
    }
    if (sala.fase === 'revelacao' && fase.current === 'desenho') {
      previa(topo.current!.getContext('2d')!, null);
      foto();
    }
    fase.current = sala.fase;
  }, [sala.fase, sala.rodada]);

  return (
    <>
      <canvas ref={base} aria-label="Desenho ao vivo" />
      <canvas ref={topo} className="camada" aria-hidden="true" />
      {sala.fase === 'desenho' && vazio && (
        <div className="vazio-desenho"><span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>{nomeCurto(autor)} está pensando <Pensando /></span></div>
      )}
    </>
  );
}

export function Ajustes({ config, mudar }: { config: Config; mudar: (c: Partial<Config>) => void }) {
  return (
    <div className="ajustes">
      <span className="rotulo">Tempo de cada desenho</span>
      <div className="chips" role="group" aria-label="Tempo de cada desenho">
        {MINUTOS.map((m) => <button key={m} type="button" className="chip num" aria-pressed={config.minutos === m} onClick={() => mudar({ minutos: m })}>{m} min</button>)}
      </div>
      <span className="rotulo">Intervalo entre palpites</span>
      <div className="chips" role="group" aria-label="Intervalo entre palpites">
        {INTERVALOS.map((s) => <button key={s} type="button" className="chip num" aria-pressed={config.intervalo === s} onClick={() => mudar({ intervalo: s })}>{s} s</button>)}
      </div>
    </div>
  );
}

function Entrada({ sala }: { sala: Publico }) {
  const online = sala.jogadores.filter((j) => j.online).length;
  return (
    <div className="cena">
      <h2>Entre no jogo pelo Chromebook</h2>
      <p className="entrar-url">Abra <b>{ENDERECO}</b> e digite o código</p>
      <div className="codigo" aria-label={`Código da sala: ${sala.code.split('').join(' ')}`}>
        {sala.code.split('').map((l, i) => <span key={i}>{l}</span>)}
      </div>
      <Ajustes config={sala.config} mudar={(config) => acao('config', { config })} />
      <MesaStatus sala={sala} />
      <button type="button" className="btn primario grande" disabled={!online} onClick={() => acao('sortear')}>
        Sortear quem desenha
      </button>
    </div>
  );
}

function MesaStatus({ sala }: { sala: Publico }) {
  return (
    <>
      <div className="mesa-status">
        {sala.mesa ? (
          <span className="ok"><Check size={18} /> Mesa de desenho conectada</span>
        ) : (
          <span>Mesa de desenho: no Chromebook do mouse, abra <b>{ENDERECO}/#mesa</b></span>
        )}
      </div>
      {sala.pedidosMesa?.map((p) => (
        <div className="pedido" key={p.sid}>
          <span>A mesa mostra o número <b className="num">{p.numero}</b>?</span>
          <button type="button" className="btn destaque" onClick={() => acao('aprovarMesa', { id: p.sid })}>Aprovar</button>
          <button type="button" className="btn" onClick={() => acao('recusarMesa', { id: p.sid })}>Recusar</button>
        </div>
      ))}
    </>
  );
}

function Roleta({ sala }: { sala: Publico }) {
  const d = sala.jogadores.find((j) => j.id === sala.desenhista);
  const fita = useMemo(() => {
    const nomes = sala.jogadores.filter((j) => j.online);
    const lista: JogadorPub[] = [];
    for (let i = 0; i < 26; i++) lista.push(nomes[Math.floor(Math.random() * nomes.length)]);
    if (d) lista.push(d);
    return lista;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sala.rodada, sala.desenhista]);
  const ref = useRef<HTMLDivElement>(null);
  const [parou, setParou] = useState(false);

  useEffect(() => {
    setParou(false);
    const el = ref.current;
    if (!el) return;
    const altura = el.parentElement!.getBoundingClientRect().height;
    const total = fita.length - 1;
    const inicio = sala.fimEm - SORTEIO_MS;
    const GIRO = SORTEIO_MS - 1100;
    let raf = 0;
    let ultimo = -1;
    const quadro = () => {
      const t = reduzMovimento() ? 1 : Math.min(1, (agoraServidor() - inicio) / GIRO);
      const pos = (1 - Math.pow(1 - t, 4)) * total;
      el.style.transform = `translateY(${-pos * altura}px)`;
      const k = Math.round(pos);
      if (k !== ultimo && t < 1) tocar('tick', 0.08);
      ultimo = k;
      if (t < 1) raf = requestAnimationFrame(quadro);
      else {
        setParou(true);
        tocar('sorteado');
        confetti({ particleCount: 70, spread: 80, origin: { y: 0.45 }, disableForReducedMotion: true, colors: ['#1b6c80', '#facc15', '#16a34a', '#ec4899'] });
      }
    };
    raf = requestAnimationFrame(quadro);
    return () => cancelAnimationFrame(raf);
  }, [fita, sala.fimEm]);

  return (
    <div className="cena">
      <p className="sorteado-sub">Quem vai desenhar?</p>
      <div className="roleta" aria-live="polite">
        <div className="roleta-fita" ref={ref}>
          {fita.map((j, i) => (
            <div className="roleta-nome" key={i}><Avatar nome={j.nome} tom={j.tom} tamanho={56} /> {j.nome}</div>
          ))}
        </div>
      </div>
      <p className={`sorteado-sub${parou ? ' mostra' : ''}`} style={{ visibility: parou ? 'visible' : 'hidden' }}>
        {sala.mesa ? 'Vá até a mesa de desenho!' : 'Você vai desenhar no seu Chromebook!'}
      </p>
    </div>
  );
}

function Escolhendo({ sala }: { sala: Publico }) {
  const d = sala.jogadores.find((j) => j.id === sala.desenhista);
  const agora = useTick(250);
  const falta = Math.max(0, sala.fimEm - agora) / ESCOLHA_MS;
  if (!d) return null;
  return (
    <div className="cena">
      <Avatar nome={d.nome} tom={d.tom} tamanho={96} />
      <h2><Digitando texto={`${d.nome} está escolhendo a peça`} /></h2>
      <Pensando />
      <div className="barra-tempo" aria-hidden="true"><i style={{ transform: `scaleX(${falta})` }} /></div>
      <p>{sala.mesa ? 'Na mesa de desenho, ao lado da TV.' : 'No Chromebook dele(a).'} Enquanto isso, prepare o palpite!</p>
      <button type="button" className="btn leve" onClick={() => acao('sortearOutro')}>Sortear outra pessoa</button>
    </div>
  );
}

function Revelacao({ sala }: { sala: Publico }) {
  const fim = sala.fim!;
  const peca = PECA.get(fim.peca)!;
  const fotos = useGaleria();
  const desenho = fotos.find((f) => f.rodada === sala.rodada);
  const autor = sala.jogadores.find((j) => j.id === fim.desenhista);
  const ultima = sala.rodada >= sala.total;
  return (
    <div className="revela">
      <div>
        <div className="revela-titulo">
          <h2>{peca.nome}</h2>
          <span className="pilula">{peca.categoria}</span>
        </div>
        <p className="revela-sobre">{peca.sobre}</p>
      </div>
      <div className="revela-lado">
        <figure>
          <div className="desenho-mini">{desenho && <img src={desenho.img} alt={`Desenho de ${autor?.nome ?? 'quem desenhou'}`} />}</div>
          <figcaption>Desenho de {autor?.nome ?? '—'}{fim.pontosDesenhista ? ` · +${fim.pontosDesenhista} pts` : ''}</figcaption>
        </figure>
        <figure>
          <div><img src={imagem(peca.fotos[0].arquivo)} alt={peca.nome} /></div>
          <figcaption>A peça de verdade</figcaption>
        </figure>
      </div>
      <div className="revela-pe">
        <div className="acertaram">
          {fim.acertos.length ? (
            <>
              <span className="suave">Acertaram:</span>
              {fim.acertos.map((a, i) => {
                const j = sala.jogadores.find((x) => x.id === a.id);
                return j ? (
                  <span className="tag" key={a.id} style={{ animationDelay: `${i * 70}ms` }}>
                    <Avatar nome={j.nome} tom={j.tom} /> {nomeCurto(j.nome)} +{a.pontos}
                  </span>
                ) : null;
              })}
            </>
          ) : (
            <span className="suave">Ninguém acertou desta vez.</span>
          )}
        </div>
        <button type="button" className="btn primario grande" onClick={() => acao(ultima ? 'final' : 'sortear')}>
          {ultima ? 'Ver o pódio' : 'Sortear o próximo'}
        </button>
      </div>
    </div>
  );
}

function Final({ sala }: { sala: Publico }) {
  const ranking = [...sala.jogadores].sort((a, b) => b.pontos - a.pontos);
  const fotos = useGaleria();
  useEffect(() => {
    const t = setTimeout(() => confetti({ particleCount: 160, spread: 110, origin: { y: 0.5 }, disableForReducedMotion: true }), 900);
    return () => clearTimeout(t);
  }, []);
  const podio = [ranking[1], ranking[0], ranking[2]];
  return (
    <div className="final">
      <div className="final-podio">
        <h2>Pódio</h2>
        <div className="podio">
          {podio.map((j, i) => j && (
            <div className={`podio-col p${[2, 1, 3][i]}`} key={j.id}>
              <Avatar nome={j.nome} tom={j.tom} />
              <b>{j.nome}</b>
              <div className="degrau num">{j.pontos}</div>
            </div>
          ))}
        </div>
        <ol className="ranking">
          {ranking.slice(3).map((j, i) => (
            <li key={j.id}><span className="num">{i + 4}º</span><Avatar nome={j.nome} tom={j.tom} tamanho={26} /> <span className="rk-nome">{j.nome}</span> <b className="num">{j.pontos}</b></li>
          ))}
        </ol>
        <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => confirm('Começar outra partida do zero? Os pontos voltam a 0.') && acao('reiniciar')}>
          Jogar de novo
        </button>
      </div>
      <div className="galeria" aria-label="Galeria dos desenhos">
        {fotos.map((f, i) => (
          <figure key={f.rodada} style={{ animationDelay: `${i * 60}ms` }}>
            <img src={f.img} alt={`Desenho de ${f.autor}: ${PECA.get(f.peca)?.nome}`} />
            <figcaption><b>{PECA.get(f.peca)?.nome}</b><span>{f.autor}</span></figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

// Controles do professor: pequenos e apagados no canto da folha (aparecem ao passar o mouse). Atalhos: D dica, E exemplos.
function Doca({ sala }: { sala: Publico }) {
  const mudo = useMudo();
  const [painel, setPainel] = useState(false);
  const desenho = sala.fase === 'desenho';
  const comExemplos = sala.fase === 'desenho' || sala.fase === 'escolha';
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).tagName === 'INPUT') return;
      if (e.key.toLowerCase() === 'd' && desenho) acao('dica');
      if (e.key.toLowerCase() === 'e' && comExemplos) acao('exemplos');
    };
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  }, [desenho, comExemplos]);
  if (sala.fase === 'espera') return null;
  return (
    <div className="doca">
      {desenho && (
        <button type="button" title="Mostrar mais uma letra (D)" aria-label={`Dica: mostrar mais uma letra (${sala.dicas} de ${sala.letras})`} onClick={() => acao('dica')} disabled={sala.dicas >= sala.letras}>
          <Lightbulb size={17} />
          {sala.dicas > 0 && <small className="num">{sala.dicas}</small>}
        </button>
      )}
      {comExemplos && (
        <button type="button" title="Liberar exemplos na mesa (E)" aria-label="Liberar exemplos visuais na mesa de desenho" aria-pressed={sala.exemplos} onClick={() => acao('exemplos')}>
          <ImageIcon size={17} />
        </button>
      )}
      {desenho && (
        <button type="button" title="Encerrar esta rodada" aria-label="Encerrar esta rodada" onClick={() => confirm('Encerrar o desenho agora e mostrar a resposta?') && acao('encerrar')}>
          <SkipForward size={17} />
        </button>
      )}
      <button type="button" title="Ajustes" aria-label="Ajustes de tempo" aria-pressed={painel} onClick={() => setPainel((p) => !p)}>
        <Settings2 size={17} />
      </button>
      <button type="button" title={mudo ? 'Ligar o som' : 'Desligar o som'} aria-label={mudo ? 'Ligar o som' : 'Desligar o som'} onClick={alternarMudo}>
        {mudo ? <VolumeX size={17} /> : <Volume2 size={17} />}
      </button>
      {painel && (
        <div className="doca-painel">
          <Ajustes config={sala.config} mudar={(config) => acao('config', { config })} />
          <span className="suave" style={{ fontSize: 13 }}>O tempo novo vale a partir do próximo desenho.</span>
          <MesaStatus sala={sala} />
          {sala.fase !== 'final' && (
            <button type="button" className="btn" onClick={() => confirm('Encerrar o jogo e mostrar o pódio agora?') && acao('final')}>
              <Flag size={16} /> Encerrar o jogo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function MenuAluno({ sala, alvo, balao, fechar }: { sala: Publico; alvo: { id: string; x: number; y: number }; balao?: Balao; fechar: () => void }) {
  const j = sala.jogadores.find((x) => x.id === alvo.id);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fechar();
    const fora = (e: MouseEvent) => !(e.target as HTMLElement).closest('.menu') && fechar();
    addEventListener('keydown', esc);
    setTimeout(() => addEventListener('click', fora), 0);
    return () => {
      removeEventListener('keydown', esc);
      removeEventListener('click', fora);
    };
  }, [fechar]);
  if (!j) return null;
  const faz = (a: Parameters<typeof acao>[0]) => () => (acao(a, { id: j.id }), fechar());
  const podeDesenhar = j.online && ['espera', 'revelacao', 'sorteio', 'escolha'].includes(sala.fase) && sala.rodada < sala.total;
  const x = Math.min(alvo.x, innerWidth - 240);
  const y = Math.min(alvo.y, innerHeight - 230);
  return (
    <div className="menu" style={{ left: x, top: y }} role="menu">
      <b>{j.nome} · {j.pontos} pts</b>
      {podeDesenhar && <button type="button" role="menuitem" onClick={faz('escolherDesenhista')}><UserRoundCheck size={17} /> Escolher para desenhar</button>}
      {balao && sala.fase === 'desenho' && <button type="button" role="menuitem" onClick={faz('apagar')}><Ban size={17} /> Apagar o balão</button>}
      <button type="button" role="menuitem" onClick={faz('mudo')}><MessageSquareOff size={17} /> {j.mudo ? 'Liberar palpites' : 'Pausar palpites'}</button>
      <button type="button" role="menuitem" className="perigo" onClick={() => confirm(`Remover ${j.nome} da sala?`) && faz('remover')()}><UserMinus size={17} /> Remover da sala</button>
    </div>
  );
}
