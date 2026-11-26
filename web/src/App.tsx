// Página inicial e escolha do papel: aluno (Chromebook), professor (TV) ou mesa de desenho.
import { RefreshCw, WifiOff } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { CONFIG_PADRAO, MAX_NOME, type Config } from '../../shared/regras.ts';
import Aluno from './Aluno.tsx';
import Mesa from './Mesa.tsx';
import {
  carregarSessao, enviar, imagem, limparSala, reconectar, salvarSessao, socket, acordar, useConectado, useOcioso, useRemovido, useSala, type Sessao,
} from './net.ts';
import Tv, { Ajustes } from './Tv.tsx';
import { Marca } from './ui.tsx';

export default function App() {
  const sala = useSala();
  const removido = useRemovido();
  const ocioso = useOcioso();
  const conectado = useConectado();
  const [sessao, setSessao] = useState<Sessao | null>(carregarSessao);
  const [erro, setErro] = useState('');

  // Ao conectar (ou reconectar), volta para a sala salva.
  useEffect(() => {
    const retomar = async () => {
      const s = carregarSessao();
      if (!s) return;
      const res = s.papel === 'prof'
        ? await enviar('prof:retomar', { code: s.code, token: s.token })
        : s.papel === 'aluno'
          ? await enviar('aluno:retomar', { code: s.code, token: s.token })
          : await enviar('mesa:retomar', { code: s.code, token: s.token });
      if (!res.ok) {
        salvarSessao(null);
        setSessao(null);
        limparSala();
        setErro(res.error);
      }
    };
    socket.on('connect', retomar);
    if (carregarSessao()) acordar();
    return () => void socket.off('connect', retomar);
  }, []);

  const sair = () => {
    salvarSessao(null);
    setSessao(null);
    limparSala();
  };

  if (removido) {
    return (
      <div className="espera-centro">
        <div className="cartao">
          <h1>Você saiu da sala</h1>
          <p className="suave">O professor tirou este aparelho da sala. Se foi engano, entre de novo com o código da TV.</p>
          <button type="button" className="btn primario" onClick={sair}>Voltar ao início</button>
        </div>
      </div>
    );
  }

  if (sessao && sala) {
    return (
      <>
        {sessao.papel === 'prof' ? <Tv sala={sala} /> : sessao.papel === 'mesa' ? <Mesa sala={sala} papel="mesa" /> : <Aluno sala={sala} />}
        {ocioso && (
          <div className="modal">
            <div className="cartao">
              <h2>Pausado para economizar o servidor</h2>
              <p className="suave">Ficou um tempo sem nada acontecer, então a conexão foi desligada.</p>
              <button type="button" className="btn primario" onClick={reconectar}><RefreshCw size={18} /> Continuar</button>
            </div>
          </div>
        )}
        {!ocioso && !conectado && <div className="reconectando"><WifiOff size={18} /> Reconectando…</div>}
      </>
    );
  }

  if (sessao) {
    return (
      <div className="espera-centro">
        <div className="cartao">
          <div className="giro" aria-hidden="true" />
          <h1>Conectando ao servidor…</h1>
          <p className="suave">O servidor gratuito dorme quando ninguém usa. Ele pode levar até 1 minuto para acordar.</p>
          {ocioso && <button type="button" className="btn primario" onClick={reconectar}>Tentar de novo</button>}
          <button type="button" className="btn leve" onClick={sair}>Cancelar</button>
        </div>
      </div>
    );
  }

  return <Inicio erro={erro} aoEntrar={setSessao} />;
}

type Modo = 'aluno' | 'prof' | 'mesa';

function Inicio({ erro, aoEntrar }: { erro: string; aoEntrar: (s: Sessao) => void }) {
  const [modo, setModo] = useState<Modo>(() => (location.hash === '#mesa' ? 'mesa' : location.hash === '#professor' ? 'prof' : 'aluno'));
  const [code, setCode] = useState(() => (new URLSearchParams(location.search).get('sala') ?? '').toUpperCase().slice(0, 4));
  const [nome, setNome] = useState('');
  const [config, setConfig] = useState<Config>(CONFIG_PADRAO);
  const [ocupado, setOcupado] = useState(false);
  const [lento, setLento] = useState(false);
  const [err, setErr] = useState(erro);
  const [numero, setNumero] = useState<number | null>(null);

  useEffect(() => {
    if (!ocupado && numero === null) return setLento(false);
    const t = setTimeout(() => setLento(true), 3500);
    return () => clearTimeout(t);
  }, [ocupado, numero]);

  // Mesa: o professor aprova na TV conferindo o número.
  useEffect(() => {
    const aprovada = ({ token }: { token: string }) => {
      const s: Sessao = { papel: 'mesa', code: code.trim().toUpperCase(), token };
      salvarSessao(s);
      aoEntrar(s);
    };
    const recusada = () => {
      setNumero(null);
      setErr('O professor recusou este pedido. Confira o número e tente de novo.');
    };
    socket.on('mesa:aprovada', aprovada);
    socket.on('mesa:recusada', recusada);
    return () => {
      socket.off('mesa:aprovada', aprovada);
      socket.off('mesa:recusada', recusada);
    };
  }, [code, aoEntrar]);

  const trocar = (m: Modo) => {
    setModo(m);
    setErr('');
    setNumero(null);
    history.replaceState(null, '', m === 'aluno' ? location.pathname + location.search : `#${m === 'prof' ? 'professor' : 'mesa'}`);
  };

  const entrar = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setOcupado(true);
    const c = code.trim().toUpperCase();
    const res = await enviar('aluno:entrar', { code: c, nome });
    setOcupado(false);
    if (!res.ok) return setErr(res.error);
    const s: Sessao = { papel: 'aluno', code: c, token: res.token, id: res.id };
    salvarSessao(s);
    aoEntrar(s);
  };
  const criar = async () => {
    setErr('');
    setOcupado(true);
    const res = await enviar('prof:criar', { config });
    setOcupado(false);
    if (!res.ok) return setErr(res.error);
    const s: Sessao = { papel: 'prof', code: res.code, token: res.token };
    salvarSessao(s);
    aoEntrar(s);
  };
  const pedirMesa = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setOcupado(true);
    const res = await enviar('mesa:pedir', { code: code.trim().toUpperCase() });
    setOcupado(false);
    if (!res.ok) return setErr(res.error);
    setNumero(res.numero);
  };

  const campoCodigo = (
    <div>
      <label className="rotulo" htmlFor="codigo">Código da sala (está na TV)</label>
      <input
        id="codigo" className="campo codigo-campo" value={code} maxLength={4} autoComplete="off" spellCheck={false} placeholder="ABCD" required
        onChange={(e) => setCode(e.target.value.replace(/[^a-z]/gi, '').toUpperCase())}
      />
    </div>
  );

  return (
    <div className="inicio">
      <div className="inicio-folha">
        <section className="inicio-arte">
          <div>
            <Marca tamanho={26} />
            <h1 style={{ marginTop: 28 }}>Desenhe a peça. A turma adivinha.</h1>
            <p>Um aluno desenha uma peça do computador ao lado da TV; o resto da turma manda palpites pelo Chromebook.</p>
          </div>
          <div className="inicio-pecas" aria-hidden="true">
            {['ram-8', 'mouse-simples', 'gpu-media', 'cpu-r5', 'headset', 'roteador'].map((f) => <img key={f} src={imagem(f)} alt="" />)}
          </div>
        </section>

        <section className="inicio-form">
          {modo === 'aluno' && (
            <form onSubmit={entrar} style={{ display: 'contents' }}>
              <h2>Entrar na sala</h2>
              {campoCodigo}
              <div>
                <label className="rotulo" htmlFor="nome">Seu nome</label>
                <input id="nome" className="campo" value={nome} maxLength={MAX_NOME} autoComplete="given-name" placeholder="Nome e sobrenome" required onChange={(e) => setNome(e.target.value)} />
              </div>
              <button type="submit" className="btn primario grande" disabled={ocupado || code.length < 4 || nome.trim().length < 2}>
                {ocupado ? 'Entrando…' : 'Entrar'}
              </button>
            </form>
          )}

          {modo === 'prof' && (
            <div className="inicio-cfg">
              <h2>Criar sala na TV</h2>
              <p className="suave">Abra no notebook que está na TV. Dá para mudar os tempos depois, na sala de espera.</p>
              <Ajustes config={config} mudar={(c) => setConfig((x) => ({ ...x, ...c }))} />
              <button type="button" className="btn primario grande" onClick={criar} disabled={ocupado}>{ocupado ? 'Criando…' : 'Criar sala'}</button>
            </div>
          )}

          {modo === 'mesa' && (numero === null ? (
            <form onSubmit={pedirMesa} style={{ display: 'contents' }}>
              <h2>Mesa de desenho</h2>
              <p className="suave">Use no Chromebook com mouse, ao lado da TV. Quem for sorteado desenha aqui.</p>
              {campoCodigo}
              <button type="submit" className="btn primario grande" disabled={ocupado || code.length < 4}>{ocupado ? 'Conectando…' : 'Conectar mesa'}</button>
            </form>
          ) : (
            <div className="inicio-cfg" style={{ alignItems: 'center', textAlign: 'center' }}>
              <h2>Peça ao professor para aprovar na TV</h2>
              <div className="codigo" aria-label={`Número da mesa: ${numero}`}>
                {String(numero).split('').map((d, i) => <span key={i} className="num">{d}</span>)}
              </div>
              <p className="suave">A TV vai perguntar se a mesa mostra este número.</p>
              <button type="button" className="btn leve" onClick={() => setNumero(null)}>Cancelar</button>
            </div>
          ))}

          {err && <p className="erro" role="alert">{err}</p>}
          {lento && <p className="suave">O servidor gratuito está acordando. Pode levar até 1 minuto na primeira vez.</p>}

          <div className="inicio-outros">
            {modo !== 'aluno' && <button type="button" className="btn leve" onClick={() => trocar('aluno')}>Sou aluno</button>}
            {modo !== 'prof' && <button type="button" className="btn leve" onClick={() => trocar('prof')}>Sou o professor</button>}
            {modo !== 'mesa' && <button type="button" className="btn leve" onClick={() => trocar('mesa')}>Mesa de desenho</button>}
          </div>
        </section>
      </div>
    </div>
  );
}
