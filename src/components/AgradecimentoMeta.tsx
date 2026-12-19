import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

/**
 * Agradecimento da rádio à Meta (pedido do Julio, 2026-12-19) com o
 * código de resgate dele. Componente isolado e temporário: a campanha
 * do código termina em 2026-12-23 23:59 (America/Sao_Paulo) e o bloco
 * some sozinho depois disso; para remover antes, basta apagar este
 * arquivo e a linha de uso em Footer.tsx.
 */
const CODIGO = '7LMQY9';
const FIM_CAMPANHA = new Date('2026-12-23T23:59:59-03:00').getTime();

export default function AgradecimentoMeta() {
  const [copiado, setCopiado] = useState(false);

  if (Date.now() > FIM_CAMPANHA) return null;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(CODIGO);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2500);
    } catch {
      // Sem acesso à área de transferência: o código fica visível.
    }
  }

  return (
    <div className="mt-12 rounded-3xl border border-white/10 bg-gradient-to-b from-[#101024] to-[#0a0a14] px-6 py-6 text-center">
      {/* Selo tipográfico: símbolo infinito + nome, sem redesenhar o logo oficial */}
      <div className="flex items-center justify-center gap-2.5">
        <svg width="34" height="22" viewBox="0 0 48 30" aria-hidden="true">
          <defs>
            <linearGradient id="meta-loop" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#0082fb" />
              <stop offset="100%" stopColor="#7a5cff" />
            </linearGradient>
          </defs>
          <path
            d="M24 15 C19 7 13 4 9.5 4 C4.5 4 2 8.5 2 15 C2 21.5 4.5 26 9.5 26 C13 26 19 23 24 15 C29 7 35 4 38.5 4 C43.5 4 46 8.5 46 15 C46 21.5 43.5 26 38.5 26 C35 26 29 23 24 15 Z"
            fill="none"
            stroke="url(#meta-loop)"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
        </svg>
        <span className="font-display text-2xl tracking-wide text-white">Meta</span>
      </div>

      <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">
        A Rádio Tatuapé FM agradece à Meta pela inteligência artificial que ajuda a
        manter nossa rádio no ar 24h.
      </p>

      <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">
        Use o código{' '}
        <span className="rounded-md bg-yellow-400 px-2 py-0.5 font-mono font-bold tracking-[0.15em] text-black">
          {CODIGO}
        </span>{' '}
        para resgatar <strong className="text-white">1 bilhão de tokens</strong> no Muse.
      </p>

      <button
        type="button"
        onClick={copiar}
        className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
        aria-label="Copiar código 7LMQY9"
      >
        {copiado ? <Check className="h-4 w-4 text-green-400" /> : <Copy className="h-4 w-4" />}
        {copiado ? 'Copiado!' : 'Copiar código'}
      </button>
    </div>
  );
}
