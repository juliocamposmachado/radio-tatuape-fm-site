import { useEffect, useState } from 'react';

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
    const t = setInterval(buscar, 120000);
    return () => { vivo = false; clearInterval(t); };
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
            <div key={i} className="mt-3 border-l-2 border-sky-400/60 pl-3">
              <p className="text-sm text-zinc-100">“{q.pergunta}”</p>
              <p className="text-[11px] text-zinc-500">{q.quando.replace('T', ' ')}</p>
              {q.resposta && (
                <details className="mt-1">
                  <summary className="cursor-pointer text-xs font-semibold text-sky-300">Ver a resposta do Julio + Muse</summary>
                  <p className="mt-1 whitespace-pre-line text-sm text-zinc-300">{q.resposta}</p>
                </details>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
