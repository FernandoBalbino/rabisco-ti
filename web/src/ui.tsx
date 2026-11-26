// Peças pequenas de interface usadas nas três telas.
import { useEffect, useRef, useState } from 'react';
import { TONS, fmtRelogio, iniciais } from '../../shared/regras.ts';
import { reduzMovimento, useTick } from './net.ts';

export function Marca({ tamanho = 22 }: { tamanho?: number }) {
  return (
    <span className="marca">
      <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        <path d="M3 17c2.5-6 4.5-9 6-9s1 6 2.5 6S15 6 17 6s1 9 4 9" />
      </svg>
      Rabisco TI
    </span>
  );
}

export function Avatar({ nome, tom, tamanho }: { nome: string; tom: number; tamanho?: number }) {
  const t = TONS[tom % TONS.length];
  const style = { background: t.fundo, color: t.tinta, ...(tamanho ? { '--av': `${tamanho}px` } : {}) } as React.CSSProperties;
  return <span className="avatar" style={style} aria-hidden="true">{iniciais(nome)}</span>;
}

export const nomeCurto = (nome: string) => {
  const p = nome.trim().split(/\s+/);
  return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : p[0];
};

// Troca um texto pelo outro apagando e digitando letra a letra (efeito de digitação dos balões e do status).
export function Digitando({ texto, cursor = true }: { texto: string; cursor?: boolean }) {
  const [mostra, setMostra] = useState(texto);
  const [ativo, setAtivo] = useState(false);
  const atual = useRef(texto);
  useEffect(() => {
    if (atual.current === texto) return;
    if (reduzMovimento()) {
      atual.current = texto;
      setMostra(texto);
      return;
    }
    let s = atual.current;
    let comum = 0;
    while (comum < s.length && comum < texto.length && s[comum] === texto[comum]) comum++;
    setAtivo(true);
    let t = 0;
    let apagando = s.length > comum;
    const passo = () => {
      if (apagando) {
        s = s.slice(0, -1);
        apagando = s.length > comum;
      } else if (s.length < texto.length) s = texto.slice(0, s.length + 1);
      else return setAtivo(false);
      atual.current = s;
      setMostra(s);
      t = window.setTimeout(passo, apagando ? 18 : 38);
    };
    t = window.setTimeout(passo, 30);
    return () => clearTimeout(t);
  }, [texto]);
  return (
    <>
      {mostra}
      {cursor && ativo && <i className="cursor" aria-hidden="true" />}
    </>
  );
}

export function Relogio({ fimEm, totalMs }: { fimEm: number; totalMs: number }) {
  const agora = useTick(250);
  const resta = Math.max(0, fimEm - agora);
  const r = 20;
  const c = 2 * Math.PI * r;
  return (
    <div className={`relogio${resta <= 10_000 ? ' fim' : ''}`} role="timer" aria-label={`Faltam ${fmtRelogio(resta)}`}>
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle className="trilho" cx="24" cy="24" r={r} />
        <circle className="arco" cx="24" cy="24" r={r} strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, resta / totalMs))} strokeLinecap="round" />
      </svg>
      <b className="num">{fmtRelogio(resta)}</b>
    </div>
  );
}

export function Pensando() {
  return <span className="pensando" aria-hidden="true"><i /><i /><i /></span>;
}
