import { useEffect, useRef, useState } from 'react';
import { HelpCircle, Sparkles } from 'lucide-react';

/**
 * Perguntas do Musinho (pedido do Julio, 2026-12-21).
 * Mostra as perguntas que o DJ Musinho faz para o Julio e o Muse, com as
 * respostas aprovadas. Leitura unica quando a secao entra na tela
 * (IntersectionObserver) — nada de varredura em sessao longa.
 * Fonte: /api/radio-status/perguntas-musinho (VM, somente leitura).
 */

const API =
  'https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/api/radio-status/perguntas-musinho';

type QA = { data: string; pergunta: string; tentou: string; resposta: string };

function dataBonita(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function PerguntasMusinho() {
  const [itens, setItens] = useState<QA[] | null>(null);
  const ref = useRef<HTMLElement | null>(null);
  const buscou = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !buscou.current) {
          buscou.current = true;
          io.disconnect();
          fetch(API)
            .then((r) => r.json())
            .then((j) => setItens(Array.isArray(j?.perguntas) ? j.perguntas : []))
            .catch(() => setItens([]));
        }
      },
      { rootMargin: '200px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section id="perguntas-musinho" ref={ref} className="py-20 sm:py-28">
      <div className="container-rock">
        <p className="section-eyebrow">O DJ que aprende</p>
        <h2 className="section-title mt-2">PERGUNTAS DO MUSINHO</h2>
        <p className="mt-4 max-w-3xl text-lg text-white/70">
          O Musinho, nosso DJ de inteligência artificial, aprende perguntando. Aqui ficam as
          perguntas dele e as respostas do Julio e do Muse — do jeito que foram respondidas.
        </p>

        {itens === null && (
          <p className="mt-8 text-white/50">Carregando as perguntas do Musinho…</p>
        )}
        {itens !== null && itens.length === 0 && (
          <p className="mt-8 text-white/50">Nenhuma pergunta publicada ainda.</p>
        )}

        <div className="mt-10 space-y-6">
          {(itens ?? []).map((qa, i) => (
            <article
              key={i}
              className="rounded-2xl border border-white/10 bg-white/5 p-6 shadow-metal"
            >
              <div className="flex items-start gap-3">
                <span className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rock-gold/40 bg-rock-gold/10 text-rock-gold">
                  <HelpCircle className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm uppercase tracking-wide text-white/40">
                    Musinho perguntou{qa.data ? ` · ${dataBonita(qa.data)}` : ''}
                  </p>
                  <p className="mt-1 text-xl font-semibold text-white">{qa.pergunta}</p>
                  {qa.tentou && (
                    <p className="mt-2 text-sm text-white/50">
                      Ele já tinha tentado: {qa.tentou}
                    </p>
                  )}
                </div>
              </div>
              {qa.resposta && (
                <div className="mt-5 flex items-start gap-3 border-t border-white/10 pt-5">
                  <span className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rock-red/40 bg-rock-red/10 text-rock-red">
                    <Sparkles className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm uppercase tracking-wide text-white/40">
                      Julio e Muse responderam
                    </p>
                    {qa.resposta
                      .split('\n')
                      .filter((l) => l.trim())
                      .map((l, j) => (
                        <p key={j} className="mt-2 text-white/75">
                          {l}
                        </p>
                      ))}
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>

        <p className="mt-10 text-sm text-white/40">
          Rádio Tatuapé FM, criada por Julio Cesar Campos Machado — o Musinho aprende com os
          ouvintes e com as perguntas que faz.
        </p>
      </div>
    </section>
  );
}
