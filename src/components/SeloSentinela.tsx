/**
 * Selo "Sentinela Anti-Golpe" (pedido do Julio, 2026-12-21).
 * A Sentinela vigia os pagamentos da rádio (Jukebox/OSINT via Mercado
 * Pago), detecta tentativas de fraude (card testing) e gera relatórios
 * de evidência com hashes. O envio ao Mercado Pago/autoridades é
 * decisão do Julio — por isso o texto NÃO afirma envio automático.
 * Texto parametrizado: para trocar a redação, edite as constantes abaixo.
 * Componente isolado: para remover, apague este arquivo e as linhas de
 * uso em Footer.tsx e Jukebox.tsx.
 */
const TITULO = 'Sentinela Anti-Golpe';
const TEXTO =
  'Tentativas de fraude são detectadas e registradas em relatórios de evidência para o Mercado Pago e as autoridades.';
const TEXTO_COMPACTO =
  'Sentinela Anti-Golpe ativa: tentativas de fraude nos pagamentos são detectadas e registradas em relatórios de evidência para o Mercado Pago e as autoridades.';

function Escudo({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label="Escudo da Sentinela Anti-Golpe">
      <defs>
        <linearGradient id="sentinela-escudo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c9a227" />
          <stop offset="55%" stopColor="#e10600" />
          <stop offset="100%" stopColor="#b00500" />
        </linearGradient>
      </defs>
      <path
        d="M24 3 L40 8 V22 C40 33 33 41 24 45 C15 41 8 33 8 22 V8 Z"
        fill="url(#sentinela-escudo)"
        stroke="#c9a227"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M24 7.2 L36.5 11 V22 C36.5 30.6 31.2 37.2 24 40.6 C16.8 37.2 11.5 30.6 11.5 22 V11 Z"
        fill="#0a0a0a"
        opacity="0.35"
      />
      <path
        d="M16.5 24.5 L21.8 29.8 L32 18.5"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="12.4" r="1.7" fill="#c9a227" />
    </svg>
  );
}

export default function SeloSentinela({ compacto = false }: { compacto?: boolean }) {
  if (compacto) {
    return (
      <p className="mt-3 flex items-start gap-2 text-left text-xs leading-relaxed text-white/50">
        <Escudo className="mt-0.5 h-5 w-5 shrink-0" />
        <span>{TEXTO_COMPACTO}</span>
      </p>
    );
  }

  return (
    <div className="mt-12 rounded-3xl border border-white/10 bg-gradient-to-b from-[#161616] to-[#0a0a0a] px-6 py-6 text-center">
      <div className="flex items-center justify-center gap-3">
        <Escudo className="h-11 w-11" />
        <span className="font-display text-2xl tracking-wide text-white">{TITULO}</span>
      </div>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">
        {TEXTO}
      </p>
      <p className="mx-auto mt-2 max-w-xl font-condensed text-sm uppercase tracking-[0.2em] text-rock-gold">
        Pagamentos vigiados 24h
      </p>
    </div>
  );
}
