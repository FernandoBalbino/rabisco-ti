// Chromebook do aluno: só o campo de palpite. O desenho e os palpites da turma aparecem na TV.
import { Check, Monitor, Send } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Resultado } from '../../shared/palpite.ts';
import { PECA } from '../../shared/pecas.ts';
import type { Publico } from '../../shared/protocolo.ts';
import { MAX_PALPITE, pontosAcerto } from '../../shared/regras.ts';
import Mesa from './Mesa.tsx';
import { enviar, imagem, useTick } from './net.ts';
import { Avatar, Marca } from './ui.tsx';

export default function Aluno({ sala }: { sala: Publico }) {
  if (sala.desenhar) return <Mesa sala={sala} papel="aluno" />;
  const eu = sala.jogadores.find((j) => j.id === sala.eu?.id);
  const desenhista = sala.jogadores.find((j) => j.id === sala.desenhista);
  const souEu = !!eu && eu.id === sala.desenhista;
  const fim = sala.fim ? PECA.get(sala.fim.peca) : null;

  let corpo: React.ReactNode;
  if (sala.fase === 'espera') {
    corpo = (
      <>
        <h1>Você está na sala {sala.code}</h1>
        <OlheTv texto="Quando o professor sortear quem desenha, o jogo começa." />
      </>
    );
  } else if (sala.fase === 'sorteio') {
    corpo = (
      <>
        <h1>Sorteando quem vai desenhar…</h1>
        <OlheTv texto="O nome sorteado aparece na TV." />
      </>
    );
  } else if (sala.fase === 'escolha' || (sala.fase === 'desenho' && souEu)) {
    corpo = souEu ? (
      <>
        <h1>Você vai desenhar!</h1>
        <p>Vá até a mesa de desenho, ao lado da TV. Leve só você: o mouse já está lá.</p>
      </>
    ) : (
      <>
        <h1>{desenhista?.nome ?? 'O sorteado'} está escolhendo a peça</h1>
        <OlheTv texto="Fique de olho na TV: o desenho aparece lá." />
      </>
    );
  } else if (sala.fase === 'desenho') {
    corpo = <Palpites sala={sala} key={sala.rodada} />;
  } else if (sala.fase === 'revelacao' && fim) {
    const ganho = sala.fim!.acertos.find((a) => a.id === eu?.id)?.pontos ?? (sala.fim!.desenhista === eu?.id ? sala.fim!.pontosDesenhista : 0);
    corpo = (
      <>
        <div className="resposta-era">
          <img src={imagem(fim.fotos[0].arquivo)} alt="" />
          <div>
            <span className="suave">A resposta era</span>
            <b>{fim.nome}</b>
            <span className="suave">{fim.categoria}</span>
          </div>
        </div>
        <p>{ganho ? `Você ganhou ${ganho} pontos nesta rodada.` : 'Nesta rodada você não pontuou.'} Aguarde o próximo sorteio.</p>
      </>
    );
  } else {
    const ordem = [...sala.jogadores].sort((a, b) => b.pontos - a.pontos).findIndex((j) => j.id === eu?.id) + 1;
    corpo = (
      <>
        <h1>Fim de jogo!</h1>
        <p>Você ficou em {ordem}º lugar, com {eu?.pontos ?? 0} pontos. Veja o pódio e a galeria na TV.</p>
      </>
    );
  }

  return (
    <div className="aluno">
      <header className="aluno-topo">
        <Marca />
        {eu && (
          <span className="aluno-eu">
            <Avatar nome={eu.nome} tom={eu.tom} />
            {eu.nome}
            <span className="suave num">{eu.pontos} pts</span>
          </span>
        )}
      </header>
      <main className="aluno-meio">
        <div className="aluno-folha">{corpo}</div>
      </main>
    </div>
  );
}

function OlheTv({ texto }: { texto: string }) {
  return (
    <div className="olhe-tv">
      <Monitor size={26} />
      <span>Olhe para a TV. {texto}</span>
    </div>
  );
}

const RETORNO: Record<Exclude<Resultado, 'certo'>, string> = {
  quase: 'Quase! Confira como se escreve.',
  perto: 'Está perto! Uma palavra do seu palpite faz parte da resposta.',
  errado: 'Não é isso. Olhe o desenho de novo.',
};

function Palpites({ sala }: { sala: Publico }) {
  const eu = sala.jogadores.find((j) => j.id === sala.eu?.id);
  const [texto, setTexto] = useState('');
  const [retorno, setRetorno] = useState<{ tipo: string; msg: string } | null>(null);
  const [meus, setMeus] = useState<{ texto: string; r: Resultado }[]>([]);
  const [proximoEm, setProximoEm] = useState(sala.eu?.proximoEm ?? 0);
  const [enviando, setEnviando] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const agora = useTick(200);
  const espera = Math.max(0, proximoEm - agora);
  const intervalo = sala.config.intervalo * 1000;

  useEffect(() => {
    if (!espera) campo.current?.focus();
  }, [espera]);

  if (eu && eu.acertou !== null) {
    return (
      <>
        <div className="acertei">
          <Check size={36} strokeWidth={3} />
          <b>Você acertou!</b>
          <span>+{pontosAcerto(eu.acertou)} pontos · {eu.acertou + 1}º a acertar</span>
        </div>
        <p>Aguarde a próxima rodada e não conte a resposta para ninguém!</p>
      </>
    );
  }
  if (sala.eu?.mudo) {
    return (
      <>
        <h1>Palpites pausados</h1>
        <p>O professor pausou seus palpites. Fale com ele para voltar a jogar.</p>
      </>
    );
  }

  const mandar = async (e: FormEvent) => {
    e.preventDefault();
    const t = texto.trim();
    if (!t || espera || enviando) return;
    setEnviando(true);
    const r = await enviar('aluno:palpite', { texto: t });
    setEnviando(false);
    if (!r.ok) {
      setRetorno({ tipo: 'bloq', msg: r.error });
      setProximoEm(Date.now() + 1500);
      return;
    }
    setProximoEm(r.proximoEm);
    setTexto('');
    setMeus((m) => [{ texto: t, r: r.resultado }, ...m].slice(0, 8));
    if (r.resultado !== 'certo') setRetorno({ tipo: r.resultado, msg: RETORNO[r.resultado] });
  };

  return (
    <>
      <h1>Qual peça está sendo desenhada?</h1>
      <OlheTv texto="Seu palpite aparece grande lá." />
      <form className="palpite" onSubmit={mandar}>
        <label className="sr" htmlFor="palpite">Seu palpite</label>
        <input
          id="palpite" ref={campo} className="campo" value={texto} maxLength={MAX_PALPITE} autoComplete="off" spellCheck={false}
          placeholder="Ex.: memória RAM" onChange={(e) => setTexto(e.target.value)} disabled={enviando}
        />
        <button type="submit" className="btn primario" disabled={!texto.trim() || !!espera || enviando}>
          {espera > 0 && <i className="carga" style={{ transform: `scaleX(${espera / intervalo})` }} />}
          <Send size={18} /> {espera > 0 ? <span className="num">Enviar em {Math.ceil(espera / 1000)} s</span> : 'Enviar'}
        </button>
      </form>
      <div className={`retorno ${retorno?.tipo ?? ''}`} role="status" aria-live="polite" key={meus.length + (retorno?.msg ?? '')}>
        {retorno?.msg ?? `Você pode mandar um palpite a cada ${sala.config.intervalo} segundos.`}
      </div>
      {meus.length > 0 && (
        <ul className="meus" aria-label="Seus palpites nesta rodada">
          {meus.map((m, i) => <li key={i} className={m.r}>{m.texto}</li>)}
        </ul>
      )}
    </>
  );
}
