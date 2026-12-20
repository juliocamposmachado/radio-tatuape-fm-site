import { useCallback, useEffect, useState } from 'react';

/**
 * Musinho e Aprendizado (pedido do Julio, 2026-12-20): exibe, divididos,
 * os registros do ouvido do Musinho (por faixa e por estado) e a memória
 * dele organizada nas 7 fases de cognição. Dados reais da VM via
 * /api/musinho/aprendizado; sem dados, a seção não aparece.
 */

const API = 'https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/api/musinho/aprendizado';

type Faixa = { faixa: string | null; registros: number; alegria: number; vibracao: number; brilho: number; estado: string };
type Dados = {
  registros_ouvido: number;
  faixas_ouvidas: number;
  top_faixas: Faixa[];
  estados: Record<string, number>;
  cognicao: Record<string, number>;
  decisoes_total: number;
  perguntas?: { quando: string; pergunta: string; resposta: string }[];
};

const FASES: [string, string][] = [
  ['percepcao', 'Percepção'],
  ['interpretacao', 'Interpretação'],
  ['planejamento', 'Planejamento'],
  ['decisao', 'Decisão'],
  ['execucao', 'Execução'],
  ['validacao', 'Validação'],
  ['conclusao', 'Conclusão'],
];

export default function AprendizadoMusinho() {
  const [d, setD] = useState<Dados | null>(null);
  useEffect(() => {
    let vivo = true;
    const buscar = () =>
      fetch(API)
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => { if (vivo && j) setD(j); })
        .catch(() => {});
    buscar();
    const aoVoltar = () => { if (!document.hidden) buscar(); };
    document.addEventListener('visibilitychange', aoVoltar);
    return () => { vivo = false; document.removeEventListener('visibilitychange', aoVoltar); };
  }, []);
  if (!d) return null;
  const maxFase = Math.max(1, ...FASES.map(([k]) => d.cognicao[k] ?? 0));
  const maxEstado = Math.max(1, ...Object.values(d.estados));
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10">
      <h2 className="text-2xl font-bold text-white">🤖 Musinho e Aprendizado</h2>
      <p className="mt-1 text-sm text-zinc-400">
        O DJ Musinho ouve a rádio o tempo todo e registra o que percebe. Aqui os registros dele aparecem
        divididos — por faixa, por estado e nas 7 fases da memória dele.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
          <div className="text-3xl font-bold text-white">{d.registros_ouvido.toLocaleString('pt-BR')}</div>
          <div className="text-xs text-zinc-400">registros do ouvido (a cada ~2 segundos)</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
          <div className="text-3xl font-bold text-white">{d.faixas_ouvidas}</div>
          <div className="text-xs text-zinc-400">faixas ouvidas e medidas</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
          <div className="text-3xl font-bold text-white">{d.decisoes_total}</div>
          <div className="text-xs text-zinc-400">decisões registradas</div>
        </div>
      </div>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
          <h3 className="font-semibold text-white">O que ele mais ouviu</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {d.top_faixas.filter((f) => f.faixa).slice(0, 6).map((f) => (
              <li key={f.faixa} className="flex items-center justify-between gap-2">
                <span className="truncate text-zinc-200">{f.faixa}</span>
                <span className="shrink-0 text-xs text-zinc-400">
                  alegria {f.alegria} · vibração {f.vibracao} · {f.estado}
                </span>
              </li>
            ))}
          </ul>
          <h3 className="mt-4 font-semibold text-white">Estados que ele percebeu</h3>
          <div className="mt-2 space-y-1">
            {Object.entries(d.estados).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([e, n]) => (
              <div key={e} className="flex items-center gap-2 text-xs">
                <span className="w-28 shrink-0 text-zinc-300">{e}</span>
                <div className="h-2 flex-1 rounded bg-white/10">
                  <div className="h-2 rounded bg-sky-400" style={{ width: `${(n / maxEstado) * 100}%` }} />
                </div>
                <span className="text-zinc-400">{n.toLocaleString('pt-BR')}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
          <h3 className="font-semibold text-white">A memória dele em 7 fases</h3>
          <p className="mt-1 text-xs text-zinc-400">
            Cada decisão dele é guardada na pasta da fase certa. As fases vazias mostram o que ele ainda está aprendendo.
          </p>
          <div className="mt-3 space-y-2">
            {FASES.map(([k, rotulo]) => (
              <div key={k} className="flex items-center gap-2 text-sm">
                <span className="w-32 shrink-0 text-zinc-200">{rotulo}</span>
                <div className="h-3 flex-1 rounded bg-white/10">
                  <div className="h-3 rounded bg-emerald-400" style={{ width: `${((d.cognicao[k] ?? 0) / maxFase) * 100}%` }} />
                </div>
                <span className="w-10 text-right text-zinc-300">{d.cognicao[k] ?? 0}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      {d.perguntas && d.perguntas.length > 0 && (
        <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-4">
          <h3 className="font-semibold text-white">Perguntas do Musinho — e como respondemos</h3>
          {d.perguntas.map((q, i) => (
            <PerguntaInterativa key={i} pergunta={q.pergunta} quando={q.quando} respostaRadio={q.resposta} />
          ))}
        </div>
      )}
    </section>
  );
}
const API_RESPOSTAS = 'https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/api/musinho/pergunta-respostas';
const CHAVE_RESPONDEU = 'tatuape-respondeu-pergunta-musinho-v1';

type RespostaOuvinte = { id: string; autor: string; texto: string; ts: number };

function PerguntaInterativa({ pergunta, quando, respostaRadio }: { pergunta: string; quando: string; respostaRadio: string }) {
  const [respondeu, setRespondeu] = useState(() => {
    try { return localStorage.getItem(CHAVE_RESPONDEU) === '1'; } catch { return false; }
  });
  const [nome, setNome] = useState(() => {
    try { return JSON.parse(localStorage.getItem('tatuape-usuario-v1') || '{}').apelido ?? ''; } catch { return ''; }
  });
  const [texto, setTexto] = useState('');
  const [aviso, setAviso] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [respostas, setRespostas] = useState<RespostaOuvinte[]>([]);

  const buscarRespostas = useCallback(async () => {
    try {
      const r = await fetch(API_RESPOSTAS);
      if (r.ok) setRespostas((await r.json()).respostas ?? []);
    } catch { /* sem respostas ainda */ }
  }, []);

  useEffect(() => { if (respondeu) buscarRespostas(); }, [respondeu, buscarRespostas]);

  const enviar = async () => {
    if (enviando) return;
    setEnviando(true); setAviso('');
    try {
      const r = await fetch(API_RESPOSTAS, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome, texto, usuario_id: (() => { try { return JSON.parse(localStorage.getItem('tatuape-usuario-v1') || '{}').id ?? ''; } catch { return ''; } })() }),
      });
      const j = await r.json();
      if (j.ok) {
        try { localStorage.setItem(CHAVE_RESPONDEU, '1'); } catch { /* segue sem guardar */ }
        setRespondeu(true); buscarRespostas();
      } else setAviso(j.erro ?? 'Nao consegui enviar agora.');
    } catch { setAviso('Fora do ar agora. Tenta de novo em instantes.'); }
    finally { setEnviando(false); }
  };

  return (
    <div className="mt-3 border-l-2 border-sky-400/60 pl-3">
      <p className="text-sm text-zinc-100">“{pergunta}”</p>
      <p className="text-[11px] text-zinc-500">{quando.replace('T', ' ')}</p>
      {!respondeu ? (
        <div className="mt-2 rounded-lg bg-black/30 p-3">
          <p className="text-sm font-semibold text-white">Qual a sua resposta? Qual resposta você daria?</p>
          <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Seu nome ou apelido" maxLength={30}
            className="mt-2 w-full rounded-lg bg-black/40 px-3 py-2 text-sm text-white placeholder:text-zinc-500" />
          <textarea value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escreve a sua resposta para o Musinho…" maxLength={500} rows={3}
            className="mt-2 w-full rounded-lg bg-black/40 px-3 py-2 text-sm text-white placeholder:text-zinc-500" />
          <button onClick={enviar} disabled={enviando || !nome.trim() || texto.trim().length < 3}
            className="mt-2 rounded-lg bg-sky-500 px-4 py-2 text-sm font-bold text-white disabled:opacity-40">
            {enviando ? 'Enviando…' : 'Responder e ver a resposta da rádio'}
          </button>
          {aviso && <p className="mt-2 text-xs text-amber-300">{aviso}</p>}
        </div>
      ) : (
        <div className="mt-2">
          {respostaRadio && (
            <details open className="rounded-lg bg-black/30 p-3">
              <summary className="cursor-pointer text-xs font-semibold text-sky-300">A resposta que a rádio deu (Julio + Muse)</summary>
              <p className="mt-1 whitespace-pre-line text-sm text-zinc-300">{respostaRadio}</p>
            </details>
          )}
          {respostas.length > 0 && (
            <div className="mt-3">
              <p className="text-xs font-semibold text-zinc-300">O que os ouvintes responderam:</p>
              <div className="mt-1 space-y-1">
                {respostas.map((r) => (
                  <p key={r.id} className="text-sm text-zinc-300"><span className="font-semibold text-white">{r.autor}:</span> {r.texto}</p>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

