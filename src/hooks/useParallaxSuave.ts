import { useEffect } from 'react';

/**
 * Parallax suave das seções (Julio, 2026-12-30).
 *
 * Desenho leve de propósito, para o Falkon/QtWebEngine no Lenovo
 * fraco e para o celular:
 * - Um único listener passivo de scroll, estrangulado por
 *   requestAnimationFrame, atualiza uma variável CSS por seção
 *   visível; a camada de brilho de fundo (section::before em
 *   index.css) anda um pouco mais devagar que o conteúdo.
 * - Títulos e olhos de seção entram com subida suave + fade via
 *   IntersectionObserver, uma vez só.
 * - Só transform/opacity. Nada de scroll hijacking.
 * - prefers-reduced-motion ou app desktop: nada se move e o
 *   conteúdo nasce visível (a classe que esconde só entra com JS).
 */
export function useParallaxSuave() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (document.documentElement.dataset.radioDesktopApp === '1') return;
    if (!('IntersectionObserver' in window)) return;

    const raiz = document.documentElement;
    raiz.classList.add('parallax-ativo');

    // Reveal dos títulos: observa os que existem e os que nascem
    // depois (seções lazy), sem varredura contínua.
    const revelar = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          if (entrada.isIntersecting) {
            entrada.target.classList.add('parallax-visivel');
            revelar.unobserve(entrada.target);
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.1 },
    );

    const observarTitulos = (no: ParentNode) => {
      no.querySelectorAll('.section-title, .section-eyebrow').forEach((el) => {
        if (!el.classList.contains('parallax-visivel')) revelar.observe(el);
      });
    };
    observarTitulos(document);

    const mutacoes = new MutationObserver((registros) => {
      for (const registro of registros) {
        registro.addedNodes.forEach((no) => {
          if (no instanceof Element) observarTitulos(no);
        });
      }
    });
    mutacoes.observe(document.body, { childList: true, subtree: true });

    // Parallax do brilho de fundo: deslocamento pequeno e limitado,
    // proporcional à distância do centro da seção ao centro da tela.
    let quadroPendente = false;
    const atualizar = () => {
      quadroPendente = false;
      const centroTela = window.innerHeight / 2;
      document.querySelectorAll<HTMLElement>('main section').forEach((secao) => {
        const caixa = secao.getBoundingClientRect();
        if (caixa.bottom < -80 || caixa.top > window.innerHeight + 80) return;
        const centroSecao = caixa.top + caixa.height / 2;
        const desloc = Math.max(-28, Math.min(28, (centroTela - centroSecao) * 0.045));
        secao.style.setProperty('--parallax-desloc', `${desloc.toFixed(1)}px`);
      });
    };
    const aoRolar = () => {
      if (!quadroPendente) {
        quadroPendente = true;
        window.requestAnimationFrame(atualizar);
      }
    };
    atualizar();
    window.addEventListener('scroll', aoRolar, { passive: true });
    window.addEventListener('resize', aoRolar, { passive: true });

    return () => {
      raiz.classList.remove('parallax-ativo');
      revelar.disconnect();
      mutacoes.disconnect();
      window.removeEventListener('scroll', aoRolar);
      window.removeEventListener('resize', aoRolar);
    };
  }, []);
}
