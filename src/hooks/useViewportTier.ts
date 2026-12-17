import { useEffect, useState } from 'react';

/**
 * Faixas de layout pelo tamanho EXATO da tela (largura real em px):
 *  - xs: < 360px   celular pequeno  → Pedir só ícone, sem equalizador/volume
 *  - sm: 360–430px celular padrão   → Pedir compacto, título com mais espaço
 *  - md: 431–768px celular grande/tablet → Pedir completo, equalizador, volume (≥600px)
 *  - lg: > 768px   desktop          → layout completo atual
 *
 * A largura real manda; o navegador (user agent) só entra em ajustes
 * seguros e pontuais (ex.: safe-area do iOS via env(), que já é CSS).
 */
export type ViewportTier = 'xs' | 'sm' | 'md' | 'lg';

const QUERIES: Array<{ tier: ViewportTier; query: string }> = [
  { tier: 'xs', query: '(max-width: 359px)' },
  { tier: 'sm', query: '(min-width: 360px) and (max-width: 430px)' },
  { tier: 'md', query: '(min-width: 431px) and (max-width: 768px)' },
  { tier: 'lg', query: '(min-width: 769px)' },
];

function currentTier(): ViewportTier {
  if (typeof window === 'undefined') return 'lg';
  for (const { tier, query } of QUERIES) {
    if (window.matchMedia(query).matches) return tier;
  }
  return 'lg';
}

export function useViewportTier(): ViewportTier {
  const [tier, setTier] = useState<ViewportTier>(currentTier);

  useEffect(() => {
    const lists = QUERIES.map(({ query }) => window.matchMedia(query));
    const onChange = () => setTier(currentTier());
    lists.forEach((mql) => mql.addEventListener('change', onChange));
    onChange();
    return () => lists.forEach((mql) => mql.removeEventListener('change', onChange));
  }, []);

  return tier;
}

/** true quando a tela tem pelo menos `px` de largura (reage a resize/rotação). */
export function useMinWidth(px: number): boolean {
  const [matches, setMatches] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(`(min-width: ${px}px)`).matches,
  );

  useEffect(() => {
    const mql = window.matchMedia(`(min-width: ${px}px)`);
    const onChange = () => setMatches(mql.matches);
    mql.addEventListener('change', onChange);
    onChange();
    return () => mql.removeEventListener('change', onChange);
  }, [px]);

  return matches;
}
