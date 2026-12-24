// Contador público de audiência por país (Julio, 2026-12-23 22:59):
// visitas consentidas agregadas por país aproximado (fuso/idioma do
// navegador, ou país derivado no aparelho). Sem IP, sem local da
// pessoa, sem identificar ninguém. Lê uma vez, quando o rodapé
// aparece na tela — não pesa a aba nem a transmissão.
import { useEffect, useRef, useState } from 'react';
import { Globe } from 'lucide-react';

const PAISES_URL =
  'https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/api/analytics?paises=1';

type Pais = { codigo: string; nome: string; visitas: number };

export default function AudienciaPaises() {
  const [paises, setPaises] = useState<Pais[] | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const alvo = ref.current;
    if (!alvo) return;
    let buscou = false;
    const buscar = () => {
      if (buscou) return;
      buscou = true;
      fetch(PAISES_URL)
        .then((r) => r.json())
        .then((d) => setPaises(Array.isArray(d?.semana) ? d.semana : []))
        .catch(() => setPaises([]));
    };
    if (!('IntersectionObserver' in window)) {
      buscar();
      return;
    }
    const obs = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) {
          buscar();
          obs.disconnect();
        }
      },
      { rootMargin: '400px' },
    );
    obs.observe(alvo);
    return () => obs.disconnect();
  }, []);

  const principais = (paises || []).slice(0, 4);
  const outros = (paises || []).slice(4).reduce((soma, p) => soma + p.visitas, 0);

  return (
    <div ref={ref} className="mt-10 text-center" data-testid="audiencia-paises">
      <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-white/60">
        <Globe className="h-4 w-4 text-rock-gold" aria-hidden="true" />
        <span className="font-condensed uppercase tracking-[0.2em] text-white/40">
          Audiência mundial por país
        </span>
        <span className="text-white/40">(últimos 7 dias, com permissão)</span>
      </p>
      <p className="mt-2 text-base text-white/70">
        {paises === null ? (
          'Contando visitas consentidas…'
        ) : principais.length === 0 ? (
          'Brasil: 0 · outros: 0'
        ) : (
          <>
            {principais.map((p, i) => (
              <span key={p.codigo}>
                {i > 0 && <span className="text-white/30"> · </span>}
                {p.nome}: <strong className="text-rock-gold">{p.visitas}</strong>
              </span>
            ))}
            <span className="text-white/30"> · </span>
            outros: <strong className="text-rock-gold">{outros}</strong>
          </>
        )}
      </p>
      <p className="mt-1 text-xs text-white/35">
        País aproximado pelo navegador — sem IP e sem o local de ninguém.
      </p>
    </div>
  );
}
