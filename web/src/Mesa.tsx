// Mesa de desenho: o Chromebook com mouse ao lado da TV. Também abre no aparelho do próprio sorteado quando não há mesa.
// O traço aparece aqui na hora e vai para a TV em pedaços a cada 30 ms (só os pontos novos).
import { Circle, Eraser, Lock, Minus, PaintBucket, Pencil, Plus, Square, Trash2, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent as PE } from 'react';
import { PECA } from '../../shared/pecas.ts';
import type { Forma, Publico } from '../../shared/protocolo.ts';
import { ALTURA, CORES, ESCOLHA_MS, ESPESSURAS, LARGURA } from '../../shared/regras.ts';
import { enviar, imagem, socket } from './net.ts';
import { Quadro, previa } from './quadro.ts';
import { Rabisco } from './rabiscos.tsx';
import { Avatar, Marca, Relogio } from './ui.tsx';

type Ferramenta = 'lapis' | 'borracha' | 'balde' | 'l' | 'r' | 'o';
const FERRAMENTAS: { id: Ferramenta; nome: string; tecla: string; icone: React.ReactNode }[] = [
  { id: 'lapis', nome: 'Lápis', tecla: 'B', icone: <Pencil size={20} /> },
  { id: 'borracha', nome: 'Borracha', tecla: 'E', icone: <Eraser size={20} /> },
  { id: 'balde', nome: 'Balde de tinta', tecla: 'G', icone: <PaintBucket size={20} /> },
  { id: 'l', nome: 'Linha reta', tecla: 'L', icone: <Minus size={20} style={{ transform: 'rotate(-45deg)' }} /> },
  { id: 'r', nome: 'Retângulo', tecla: 'R', icone: <Square size={20} /> },
  { id: 'o', nome: 'Círculo', tecla: 'O', icone: <Circle size={20} /> },
];
const NOME_COR: Record<string, string> = {
  '#111111': 'preto', '#ffffff': 'branco', '#9ca3af': 'cinza', '#4b5563': 'grafite', '#dc2626': 'vermelho', '#f97316': 'laranja',
  '#facc15': 'amarelo', '#ca8a04': 'dourado', '#16a34a': 'verde', '#166534': 'verde-escuro', '#2563eb': 'azul', '#38bdf8': 'azul-claro',
  '#7c3aed': 'roxo', // taste-skill-ignore: cor de tinta para o aluno, não é destaque da interface
  '#ec4899': 'rosa', '#92400e': 'marrom',
};

export default function Mesa({ sala, papel }: { sala: Publico; papel: 'mesa' | 'aluno' }) {
  const desenhista = sala.jogadores.find((j) => j.id === sala.desenhista);
  const peca = sala.segredo?.peca ? PECA.get(sala.segredo.peca) : null;

  let cena: React.ReactNode = null;
  if (sala.fase === 'escolha' && sala.segredo) cena = <Escolha sala={sala} />;
  else if (sala.fase !== 'desenho' || !peca) cena = <Aguardo sala={sala} papel={papel} />;

  return (
    <div className="mesa">
      <header className="mesa-topo">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Marca />
          {sala.rodada > 0 && <span className="suave num">Rodada {sala.rodada} de {sala.total}</span>}
        </div>
        <div className="mesa-palavra">
          {peca && sala.fase === 'desenho' ? <>Desenhe: <b>{peca.nome}</b></> : desenhista && <span>Vez de <b style={{ fontSize: 18 }}>{desenhista.nome}</b></span>}
        </div>
        <div style={{ justifySelf: 'end', display: 'flex', alignItems: 'center', gap: 12 }}>
          {desenhista && <Avatar nome={desenhista.nome} tom={desenhista.tom} tamanho={32} />}
          {(sala.fase === 'desenho' || sala.fase === 'escolha') && sala.fimEm > 0 && (
            <Relogio fimEm={sala.fimEm} totalMs={sala.fase === 'escolha' ? ESCOLHA_MS : sala.config.minutos * 60_000} />
          )}
        </div>
      </header>
      {cena ?? <Desenho sala={sala} pecaId={peca!.id} />}
    </div>
  );
}

function Aguardo({ sala, papel }: { sala: Publico; papel: 'mesa' | 'aluno' }) {
  const desenhista = sala.jogadores.find((j) => j.id === sala.desenhista);
  const fim = sala.fim ? PECA.get(sala.fim.peca) : null;
  let titulo = 'Mesa de desenho pronta';
  let texto = `Conectada à sala ${sala.code}. Quando o professor sortear, o nome de quem vai desenhar aparece aqui.`;
  if (sala.fase === 'sorteio') (titulo = 'Sorteando quem vai desenhar…'), (texto = 'Olhe para a TV.');
  if (sala.fase === 'escolha' && !sala.segredo) (titulo = `${desenhista?.nome ?? 'O sorteado'} vai desenhar`), (texto = 'Aguarde.');
  if (sala.fase === 'revelacao' && fim) (titulo = `Tempo! Era ${fim.nome}.`), (texto = papel === 'mesa' ? 'Deixe a mesa livre para o próximo sorteado.' : 'Volte para o seu lugar.');
  if (sala.fase === 'final') (titulo = 'Fim de jogo!'), (texto = 'Veja o pódio na TV.');
  return (
    <div className="espera-centro">
      <div className="cartao">
        <h1 style={{ fontSize: 30, letterSpacing: '-0.02em' }}>{titulo}</h1>
        <p className="suave" style={{ fontSize: 18 }}>{texto}</p>
        {fim && sala.fase === 'revelacao' && <img src={imagem(fim.fotos[0].arquivo)} alt="" width={180} height={180} style={{ objectFit: 'contain' }} />}
      </div>
    </div>
  );
}

function Escolha({ sala }: { sala: Publico }) {
  const desenhista = sala.jogadores.find((j) => j.id === sala.desenhista);
  const [erro, setErro] = useState('');
  const escolher = async (peca: string) => {
    const r = await enviar('desenho:escolher', { peca });
    if (!r.ok) setErro(r.error);
  };
  return (
    <div className="mesa-corpo" style={{ gridTemplateColumns: '1fr' }}>
      <div className="folha" style={{ maxWidth: '100%', width: '100%', aspectRatio: 'auto' }}>
        <div className="escolha">
          <p className="suave" style={{ fontSize: 18 }}>{desenhista ? `${desenhista.nome}, é a sua vez!` : 'Sua vez!'}</p>
          <h2>Qual peça você quer desenhar?</h2>
          <div className="escolha-opcoes">
            {sala.segredo!.opcoes.map((id) => {
              const p = PECA.get(id)!;
              return (
                <button key={id} type="button" className="opcao" onClick={() => escolher(id)}>
                  <span>{p.categoria}</span>
                  <b>{p.nome}</b>
                </button>
              );
            })}
          </div>
          <p className="suave">Vale desenhar. Não vale escrever letras nem números.</p>
          {erro && <p className="erro">{erro}</p>}
        </div>
      </div>
    </div>
  );
}

function Desenho({ sala, pecaId }: { sala: Publico; pecaId: string }) {
  const peca = PECA.get(pecaId)!;
  const base = useRef<HTMLCanvasElement>(null);
  const topo = useRef<HTMLCanvasElement>(null);
  const mira = useRef<HTMLDivElement>(null);
  const quadro = useRef<Quadro | null>(null);
  const [ferr, setFerr] = useState<Ferramenta>('lapis');
  const [cor, setCor] = useState<string>('#111111');
  const [esp, setEsp] = useState(1);
  const [, setVersao] = useState(0); // redesenha os botões desfazer/limpar
  const desfeitos = useRef<number>(0);
  const estado = useRef({ ferr, cor, esp });
  estado.current = { ferr, cor, esp };

  // Quadro novo a cada rodada; se a página recarregar no meio, o servidor manda o desenho de volta.
  useEffect(() => {
    const q = new Quadro(base.current!);
    quadro.current = q;
    const tc = topo.current!;
    tc.width = LARGURA;
    tc.height = ALTURA;
    const recarregar = (log: Parameters<Quadro['carregar']>[0]) => (q.carregar(log), setVersao((v) => v + 1));
    socket.on('quadro', recarregar);
    return () => void socket.off('quadro', recarregar);
  }, [sala.rodada]);

  // Envio em lotes: junta os pontos novos e manda a cada 30 ms enquanto o traço acontece.
  const pendente = useRef<{ i: number; c: string; w: number; p: number[] } | null>(null);
  useEffect(() => {
    const t = setInterval(() => {
      const p = pendente.current;
      if (p && p.p.length) {
        socket.emit('desenho:traco', { i: p.i, c: p.c, w: p.w, p: p.p });
        p.p = [];
      }
    }, 30);
    return () => clearInterval(t);
  }, []);

  const arrasto = useRef<{ x: number; y: number; ultimo: [number, number]; forma?: Forma } | null>(null);
  const ultimaPrevia = useRef(0);

  const ponto = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = topo.current!.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) * LARGURA) / r.width), Math.round(((e.clientY - r.top) * ALTURA) / r.height)];
  };
  const largura = () => ESPESSURAS[estado.current.esp];
  const corAtual = () => (estado.current.ferr === 'borracha' ? '#ffffff' : estado.current.cor);

  const moverMira = (e: PE) => {
    const m = mira.current;
    if (!m) return;
    const r = topo.current!.getBoundingClientRect();
    const d = (largura() * r.width) / LARGURA;
    m.style.width = m.style.height = `${d}px`;
    m.style.transform = `translate(${e.clientX - r.left - d / 2}px, ${e.clientY - r.top - d / 2}px)`;
  };

  const soltarTraco = () => {
    const p = pendente.current;
    if (p?.p.length) socket.emit('desenho:traco', { i: p.i, c: p.c, w: p.w, p: p.p });
    pendente.current = null;
  };

  const down = (e: PE<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const q = quadro.current!;
    const [x, y] = ponto(e);
    const f = estado.current.ferr;
    if (f === 'balde') {
      const op = { t: 'f' as const, c: estado.current.cor, x: Math.max(0, Math.min(LARGURA - 1, x)), y: Math.max(0, Math.min(ALTURA - 1, y)) };
      q.op(op);
      socket.emit('desenho:op', op);
      desfeitos.current = 0;
      setVersao((v) => v + 1);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    arrasto.current = { x, y, ultimo: [x, y] };
    if (f === 'lapis' || f === 'borracha') {
      const t = { i: Math.floor(Math.random() * 2 ** 31), c: corAtual(), w: largura(), p: [x, y] };
      q.traco(t);
      pendente.current = { ...t, p: [x, y] };
    }
  };

  const move = (e: PE<HTMLCanvasElement>) => {
    moverMira(e);
    const a = arrasto.current;
    if (!a) return;
    const f = estado.current.ferr;
    if (f === 'lapis' || f === 'borracha') {
      const pend = pendente.current;
      if (!pend) return;
      const eventos = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent];
      for (const ev of eventos.length ? eventos : [e.nativeEvent]) {
        const [x, y] = ponto(ev);
        if (Math.hypot(x - a.ultimo[0], y - a.ultimo[1]) < 2) continue;
        a.ultimo = [x, y];
        quadro.current!.traco({ i: pend.i, c: pend.c, w: pend.w, p: [x, y] });
        pend.p.push(x, y);
      }
      return;
    }
    let [x, y] = ponto(e);
    if (e.shiftKey && f !== 'l') {
      const lado = Math.max(Math.abs(x - a.x), Math.abs(y - a.y));
      x = a.x + Math.sign(x - a.x || 1) * lado;
      y = a.y + Math.sign(y - a.y || 1) * lado;
    }
    if (f !== 'l' && f !== 'r' && f !== 'o') return;
    const forma: Forma = { t: f, c: estado.current.cor, w: largura(), a: [a.x, a.y, x, y] };
    a.forma = forma;
    previa(topo.current!.getContext('2d')!, forma);
    const agora = performance.now();
    if (agora - ultimaPrevia.current > 40) {
      ultimaPrevia.current = agora;
      socket.emit('desenho:previa', forma);
    }
  };

  const up = () => {
    const a = arrasto.current;
    arrasto.current = null;
    if (!a) return;
    const f = estado.current.ferr;
    if (f === 'lapis' || f === 'borracha') soltarTraco();
    else if (a.forma) {
      previa(topo.current!.getContext('2d')!, null);
      quadro.current!.op(a.forma);
      socket.emit('desenho:op', a.forma);
      socket.emit('desenho:previa', null);
    }
    desfeitos.current = 0;
    setVersao((v) => v + 1);
  };

  const desfazer = () => {
    if (arrasto.current || quadro.current!.itens.length === 0) return;
    quadro.current!.op({ t: 'u' });
    socket.emit('desenho:op', { t: 'u' });
    setVersao((v) => v + 1);
  };
  const limparTudo = () => {
    if (quadro.current!.vazio) return;
    quadro.current!.op({ t: 'x' });
    socket.emit('desenho:op', { t: 'x' });
    setVersao((v) => v + 1);
  };

  // Atalhos: B lápis, E borracha, G balde, L linha, R retângulo, O círculo, [ ] espessura, Ctrl+Z desfazer.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') return e.preventDefault(), desfazer();
      const f = FERRAMENTAS.find((x) => x.tecla.toLowerCase() === e.key.toLowerCase());
      if (f) setFerr(f.id);
      if (e.key === '[') setEsp((n) => Math.max(0, n - 1));
      if (e.key === ']') setEsp((n) => Math.min(ESPESSURAS.length - 1, n + 1));
    };
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  });

  const comMira = ferr === 'lapis' || ferr === 'borracha';
  const vazio = quadro.current?.vazio ?? true;

  return (
    <div className="mesa-corpo">
      <aside className="painel" aria-label="Ferramentas">
        <div>
          <h3>Ferramenta</h3>
          <div className="ferramentas">
            {FERRAMENTAS.map((f) => (
              <button key={f.id} type="button" className="ferr" aria-pressed={ferr === f.id} title={`${f.nome} (${f.tecla})`} aria-label={f.nome} onClick={() => setFerr(f.id)}>
                {f.icone}
              </button>
            ))}
          </div>
        </div>
        <div>
          <h3>Espessura</h3>
          <div className="espessuras">
            {ESPESSURAS.map((w, i) => (
              <button key={w} type="button" className="esp" aria-pressed={esp === i} aria-label={`Espessura ${i + 1}`} title={`Espessura ${i + 1} ( [ e ] )`} onClick={() => setEsp(i)}>
                <i style={{ width: 3 + w * 0.4, height: 3 + w * 0.4 }} />
              </button>
            ))}
          </div>
        </div>
        <div>
          <h3>Cor</h3>
          <div className="cores">
            {CORES.map((c) => (
              <button key={c} type="button" className="cor" style={{ background: c }} aria-pressed={cor === c} aria-label={NOME_COR[c]} title={NOME_COR[c]} onClick={() => (setCor(c), ferr === 'borracha' && setFerr('lapis'))} />
            ))}
            <label className="cor cor-livre" title="Escolher outra cor" aria-pressed={!CORES.includes(cor as never)}>
              <Plus size={16} strokeWidth={3} />
              <input type="color" value={cor} aria-label="Escolher outra cor" onChange={(e) => (setCor(e.target.value), ferr === 'borracha' && setFerr('lapis'))} />
            </label>
          </div>
          <div className="cor-atual" style={{ marginTop: 10 }}>
            <i style={{ background: ferr === 'borracha' ? '#fff' : cor }} /> {ferr === 'borracha' ? 'borracha' : (NOME_COR[cor] ?? cor)}
          </div>
        </div>
        <div className="acoes-desenho">
          <button type="button" className="btn" onClick={desfazer} disabled={!quadro.current?.itens.length} title="Desfazer (Ctrl+Z)"><Undo2 size={16} /> Desfazer</button>
          <button type="button" className="btn" onClick={limparTudo} disabled={vazio} title="Limpar tudo (dá para desfazer)"><Trash2 size={16} /> Limpar</button>
        </div>
      </aside>

      <div className="folha" style={{ cursor: comMira ? 'none' : 'crosshair' }}>
        <canvas ref={base} />
        <canvas
          ref={topo} aria-label={`Quadro de desenho: ${peca.nome}`}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          onPointerEnter={(e) => mira.current && ((mira.current.style.opacity = comMira ? '1' : '0'), moverMira(e))}
          onPointerLeave={() => mira.current && (mira.current.style.opacity = '0')}
        />
        <div ref={mira} className="mira" style={{ opacity: 0 }} />
      </div>

      <aside className="painel" aria-label="A peça">
        <div className="peca-card">
          <span className="pilula">{peca.categoria}</span>
          <h2>{peca.nome}</h2>
          <p>Vale desenhar. Não vale escrever letras nem números.</p>
        </div>
        <div>
          <h3>Exemplos visuais</h3>
          {sala.exemplos ? (
            <>
              <p className="exemplos-aviso" style={{ marginBottom: 8 }}>Só para inspirar: não precisa copiar igual. Um desenho simples já basta.</p>
              <div className="exemplos">
                <figure className="exemplo">
                  <Rabisco peca={peca.id} titulo={`Rabisco simples: ${peca.nome}`} />
                  <figcaption>Jeito simples de desenhar</figcaption>
                </figure>
                {peca.fotos.map((f) => (
                  <figure className="exemplo" key={f.arquivo}>
                    <img src={imagem(f.arquivo)} alt={`${peca.nome}: ${f.legenda}`} loading="lazy" />
                    <figcaption>{f.legenda}</figcaption>
                  </figure>
                ))}
              </div>
            </>
          ) : (
            <div className="trancado">
              <Lock size={22} />
              <span>Os exemplos estão bloqueados. Se não souber como desenhar, peça ajuda ao professor.</span>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

