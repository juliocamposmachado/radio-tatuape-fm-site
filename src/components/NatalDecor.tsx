/**
 * Decoração de Natal da Rádio Tatuapé FM (pedido do Julio, 2026-12-19):
 * fileira de luzinhas LED no topo do hero, neve leve caindo, gorro de
 * Papai Noel no logo animado e selinho "Feliz Natal".
 *
 * É sazonal e isolado de propósito: para remover depois do Natal,
 * basta apagar este arquivo e as linhas de import/uso em Hero.tsx e
 * AnimatedLogo.tsx (ou trocar NATAL_ATIVO para false).
 * Só CSS (opacity/transform), sem biblioteca e sem rAF: desempenho
 * primeiro. Respeita prefers-reduced-motion (ver index.css).
 */
// Natal passou (Julio aprovou a correção da vitrine em 2027-01-01):
// decoração desligada — luzinhas sobre "SÃO PAULO • BRASIL", selinho
// "Feliz Natal", neve e gorro somem. Para o próximo Natal, voltar
// para true.
export const NATAL_ATIVO = false;

const CORES_LED = ['#ff3b30', '#ffc21e', '#2ecc71', '#3d9bff'];

/** Fileira de luzinhas LED pendurada no topo do hero, piscando em sequência. */
export function NatalLuzinhas() {
  if (!NATAL_ATIVO) return null;
  const total = 28;
  return (
    <div
      className="natal-luzinhas pointer-events-none absolute inset-x-0 top-[58px] z-[3] h-10 sm:top-[76px]"
      aria-hidden="true"
    >
      {/* Fio com caimento (sag) desenhado em SVG leve */}
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 100 10"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0,1 Q12.5,7 25,1 T50,1 T75,1 T100,1"
          fill="none"
          stroke="rgba(255,255,255,0.35)"
          strokeWidth="0.35"
        />
      </svg>
      {Array.from({ length: total }).map((_, i) => {
        const cor = CORES_LED[i % CORES_LED.length];
        const left = (i / (total - 1)) * 100;
        // Acompanha o caimento do fio: desce no meio de cada arco.
        const sag = Math.abs(Math.sin((left / 100) * Math.PI * 4)) * 12;
        return (
          <span
            key={i}
            className="natal-led absolute"
            style={{
              left: `${left}%`,
              top: `${2 + sag}px`,
              transform: 'translateX(-50%)',
              animationDelay: `${(i % 7) * 0.28}s`,
            }}
          >
            <span className="block h-[5px] w-[3px] rounded-[1px] bg-neutral-700" />
            <span
              className="block h-[9px] w-[9px] rounded-full"
              style={{
                background: `radial-gradient(circle at 35% 35%, #ffffff 0%, ${cor} 55%, ${cor} 100%)`,
                boxShadow: `0 0 10px 2px ${cor}cc, 0 0 22px 6px ${cor}55`,
              }}
            />
          </span>
        );
      })}
    </div>
  );
}

/** Neve leve caindo no fundo do hero (poucos flocos, lentos, só CSS). */
export function NatalNeve() {
  if (!NATAL_ATIVO) return null;
  const flocos = [
    { left: 4, size: 5, dur: 16, delay: 0 }, { left: 11, size: 3, dur: 21, delay: 4 },
    { left: 18, size: 6, dur: 18, delay: 8 }, { left: 26, size: 4, dur: 24, delay: 2 },
    { left: 33, size: 5, dur: 17, delay: 11 }, { left: 41, size: 3, dur: 22, delay: 6 },
    { left: 48, size: 6, dur: 19, delay: 1 }, { left: 55, size: 4, dur: 25, delay: 9 },
    { left: 62, size: 5, dur: 16, delay: 5 }, { left: 69, size: 3, dur: 23, delay: 12 },
    { left: 76, size: 6, dur: 18, delay: 3 }, { left: 83, size: 4, dur: 21, delay: 7 },
    { left: 90, size: 5, dur: 17, delay: 10 }, { left: 96, size: 3, dur: 24, delay: 0 },
    { left: 7, size: 4, dur: 20, delay: 13 }, { left: 22, size: 3, dur: 26, delay: 15 },
    { left: 37, size: 5, dur: 15, delay: 14 }, { left: 52, size: 3, dur: 22, delay: 16 },
    { left: 66, size: 4, dur: 19, delay: 17 }, { left: 80, size: 5, dur: 16, delay: 18 },
    { left: 93, size: 4, dur: 23, delay: 19 }, { left: 30, size: 3, dur: 25, delay: 20 },
    { left: 58, size: 5, dur: 18, delay: 21 }, { left: 86, size: 3, dur: 20, delay: 22 },
  ];
  return (
    <div className="pointer-events-none absolute inset-0 z-[3] overflow-hidden" aria-hidden="true">
      {flocos.map((f, i) => (
        <span
          key={i}
          className="natal-floco absolute rounded-full bg-white/80"
          style={{
            left: `${f.left}%`,
            top: '-4%',
            width: f.size,
            height: f.size,
            boxShadow: '0 0 6px rgba(255,255,255,0.55)',
            animationDuration: `${f.dur}s`,
            animationDelay: `${f.delay}s`,
          }}
        />
      ))}
    </div>
  );
}

/** Gorro de Papai Noel no canto do disco do logo (montado no AnimatedLogo). */
export function NatalGorroLogo() {
  if (!NATAL_ATIVO) return null;
  return (
    <svg
      className="natal-gorro pointer-events-none absolute -right-[7%] -top-[9%] z-[2] w-[34%] rotate-[16deg]"
      viewBox="0 0 100 80"
      aria-hidden="true"
    >
      {/* Cone do gorro */}
      <path d="M12 62 C20 30 38 8 66 4 C58 18 56 34 62 50 L70 62 Z" fill="#d92626" />
      <path d="M12 62 C20 30 38 8 66 4 C62 12 60 20 60 28 C44 26 30 40 24 62 Z" fill="#b81f1f" opacity="0.55" />
      {/* Pompom */}
      <circle cx="68" cy="8" r="9" fill="#ffffff" />
      {/* Barra branca */}
      <rect x="6" y="58" width="72" height="14" rx="7" fill="#ffffff" />
    </svg>
  );
}

/** Selinho "Feliz Natal" discreto sob o subtítulo do hero. */
export function NatalSelinho() {
  if (!NATAL_ATIVO) return null;
  return (
    <p className="natal-selinho mt-4 inline-flex items-center gap-2 rounded-full border border-rock-gold/50 bg-black/45 px-4 py-1.5 font-condensed text-sm uppercase tracking-[0.25em] text-rock-gold backdrop-blur-sm animate-fadeUp">
      <span aria-hidden="true">🎄</span> Feliz Natal!
    </p>
  );
}
