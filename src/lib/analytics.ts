// Coleta leve de interações — SÓ com consentimento explícito do
// ouvinte (Julio, 2026-12-19 19:56). Eventos em lote a cada 30s para
// a VM (analytics-api). Nada de dado pessoal além do lead já
// consentido. Carregado sob demanda, depois do áudio (calibração).
const ENDPOINT =
  'https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/api/analytics';
const STATUS_URL =
  'https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/api/radio-status';
const CONSENT_KEY = 'tatuape-consent-interacoes-v1';
const LEAD_EMAIL_KEY = 'tatuape-lead-email-v1';

type Evento = { ts: number; tipo: string; dados?: Record<string, unknown> };

let iniciado = false;

function sessaoId(): string {
  try {
    let id = sessionStorage.getItem('tatuape-analytics-sessao');
    if (!id) {
      id = 'web-' + Math.random().toString(36).slice(2, 12);
      sessionStorage.setItem('tatuape-analytics-sessao', id);
    }
    return id;
  } catch {
    return 'web-anon';
  }
}

export function iniciarAnalytics() {
  if (iniciado) return;
  try {
    if (localStorage.getItem(CONSENT_KEY) !== 'sim') return;
  } catch {
    return;
  }
  iniciado = true;
  const sessao = sessaoId();
  const inicio = Date.now();
  let fila: Evento[] = [];
  let ultimaAtividade = Date.now();
  let rolagemMax = 0;
  let faixaAtual = '';

  const registrar = (tipo: string, dados?: Record<string, unknown>) => {
    fila.push({ ts: Date.now(), tipo, dados });
    if (fila.length >= 40) enviar();
  };

  const enviar = () => {
    if (fila.length === 0) return;
    const eventos = fila;
    fila = [];
    let lead = '';
    try {
      lead = localStorage.getItem(LEAD_EMAIL_KEY) || '';
    } catch {
      lead = '';
    }
    const corpo = JSON.stringify({ sessao, lead, eventos });
    // fetch keepalive (sendBeacon com JSON se mostrou não confiável aqui)
    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: corpo,
      keepalive: true,
    }).catch(() => undefined);
  };

  registrar('sessao_inicio', { pagina: location.pathname });

  document.addEventListener(
    'click',
    (e) => {
      ultimaAtividade = Date.now();
      const alvo = (e.target as HTMLElement)?.closest('button, a');
      const rotulo =
        alvo?.getAttribute('aria-label') || alvo?.textContent?.trim().slice(0, 40) || '';
      if (rotulo) registrar('clique', { rotulo });
    },
    { passive: true },
  );

  document.addEventListener(
    'scroll',
    () => {
      ultimaAtividade = Date.now();
      const max = document.documentElement.scrollHeight - innerHeight;
      const pct = max > 0 ? Math.round((scrollY / max) * 100) : 0;
      if (pct > rolagemMax) {
        rolagemMax = pct;
        if (pct >= 25 && pct % 25 < 5) registrar('rolagem', { pct });
      }
    },
    { passive: true },
  );

  const heartbeat = async () => {
    try {
      const r = await fetch(STATUS_URL);
      const d = await r.json();
      const faixa = String(d?.currentSong || '');
      if (faixa && faixa !== faixaAtual) {
        faixaAtual = faixa;
        registrar('faixa', { faixa });
      }
    } catch {
      // sem status: heartbeat segue sem faixa
    }
    // Sinais de satisfação (Julio, 2026-12-20): a altura que o ouvinte
    // colocou e o tempo de tela visível dizem se o som está agradando —
    // medidos sem interferir: só leitura passiva, com consentimento.
    let volume: number | null = null;
    try {
      const el = document.querySelector('audio');
      if (el) volume = Math.round(el.volume * 100) / 100;
    } catch {
      volume = null;
    }
    registrar('heartbeat', {
      segundos: Math.round((Date.now() - inicio) / 1000),
      faixa: faixaAtual,
      inativo_s: Math.round((Date.now() - ultimaAtividade) / 1000),
      volume,
      visivel: !document.hidden,
      tela_cheia: Boolean(document.fullscreenElement),
    });
    enviar();
  };

  window.setInterval(heartbeat, 30000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) enviar();
  });
  window.addEventListener('pagehide', enviar);
}
