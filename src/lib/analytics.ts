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

// País aproximado da audiência (Julio, 2026-12-23 22:59): só com o
// consentimento acima, usando o que o navegador já informa — fuso
// horário e idioma. Se a geolocalização já estiver concedida pelo
// visitante, o país é derivado NO APARELHO por caixa grosseira e as
// coordenadas são descartadas: nunca saem daqui, nem cidade nem IP.
const FUSO_PAIS: Record<string, string> = {
  'America/Sao_Paulo': 'BR', 'America/Fortaleza': 'BR', 'America/Recife': 'BR',
  'America/Bahia': 'BR', 'America/Belem': 'BR', 'America/Manaus': 'BR',
  'America/Cuiaba': 'BR', 'America/Campo_Grande': 'BR', 'America/Porto_Velho': 'BR',
  'America/Boa_Vista': 'BR', 'America/Rio_Branco': 'BR', 'America/Noronha': 'BR',
  'America/Araguaina': 'BR', 'America/Maceio': 'BR', 'America/Santarem': 'BR',
  'Europe/Lisbon': 'PT', 'Atlantic/Madeira': 'PT', 'Atlantic/Azores': 'PT',
  'Europe/Madrid': 'ES', 'Europe/Paris': 'FR', 'Europe/Berlin': 'DE',
  'Europe/Rome': 'IT', 'Europe/London': 'GB', 'Europe/Dublin': 'IE',
  'Europe/Amsterdam': 'NL', 'Europe/Brussels': 'BE', 'Europe/Zurich': 'CH',
  'Europe/Vienna': 'AT', 'Europe/Warsaw': 'PL', 'Europe/Prague': 'CZ',
  'Europe/Stockholm': 'SE', 'Europe/Oslo': 'NO', 'Europe/Copenhagen': 'DK',
  'Europe/Helsinki': 'FI', 'Europe/Athens': 'GR', 'Europe/Bucharest': 'RO',
  'Europe/Budapest': 'HU', 'Europe/Moscow': 'RU', 'Europe/Kyiv': 'UA',
  'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US',
  'America/Los_Angeles': 'US', 'America/Phoenix': 'US', 'America/Anchorage': 'US',
  'Pacific/Honolulu': 'US', 'America/Toronto': 'CA', 'America/Vancouver': 'CA',
  'America/Mexico_City': 'MX', 'America/Argentina/Buenos_Aires': 'AR',
  'America/Argentina/Cordoba': 'AR', 'America/Santiago': 'CL',
  'America/Lima': 'PE', 'America/Bogota': 'CO', 'America/Caracas': 'VE',
  'America/Montevideo': 'UY', 'America/Asuncion': 'PY', 'America/La_Paz': 'BO',
  'America/Guayaquil': 'EC', 'America/Panama': 'PA', 'America/Havana': 'CU',
  'Africa/Luanda': 'AO', 'Africa/Maputo': 'MZ', 'Africa/Cairo': 'EG',
  'Africa/Johannesburg': 'ZA', 'Asia/Tokyo': 'JP', 'Asia/Shanghai': 'CN',
  'Asia/Kolkata': 'IN', 'Australia/Sydney': 'AU', 'Pacific/Auckland': 'NZ',
};

// Caixas grosseiras (lat/lon) só para derivar o país no aparelho
// quando a geolocalização já foi concedida. Coordenada não é enviada.
const CAIXAS_PAIS: Array<[string, number, number, number, number]> = [
  // codigo, latMin, latMax, lonMin, lonMax
  ['BR', -34, 6, -74, -34], ['PT', 36, 42.5, -10, -6], ['ES', 35, 44, -10, 4],
  ['AR', -55, -21, -74, -53], ['UY', -35, -30, -58.5, -53], ['PY', -27.5, -19, -63, -54],
  ['CL', -56, -17, -76, -66], ['PE', -19, 0, -82, -68], ['CO', -5, 13, -79, -66],
  ['MX', 14, 33, -118, -86], ['US', 18, 72, -172, -66], ['CA', 41, 84, -141, -52],
  ['GB', 49, 61, -9, 2], ['FR', 41, 51.5, -5.5, 10], ['DE', 47, 55, 5.5, 15.5],
  ['IT', 35, 47.5, 6.5, 19], ['AO', -18, -4, 11, 18.5], ['MZ', -27, -10, 32, 41],
  ['JP', 30, 46, 129, 146], ['AU', -39, -10, 112, 154],
];

function nomeDoPais(codigo: string): string {
  try {
    return new Intl.DisplayNames(['pt-BR'], { type: 'region' }).of(codigo) || codigo;
  } catch {
    return codigo;
  }
}

function paisPorFusoIdioma(): string {
  try {
    const fuso = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (FUSO_PAIS[fuso]) return FUSO_PAIS[fuso];
  } catch {
    // segue para o idioma
  }
  const idioma = navigator.language || '';
  const regiao = idioma.split('-')[1]?.toUpperCase() || '';
  return /^[A-Z]{2}$/.test(regiao) ? regiao : '';
}

async function paisDaAudiencia(): Promise<{ codigo: string; fonte: string } | null> {
  // Geolocalização só se JÁ concedida (não pede de novo aqui):
  // deriva o país no aparelho e descarta as coordenadas.
  try {
    const permissao = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
    if (permissao?.state === 'granted' && navigator.geolocation) {
      const pos = await new Promise<GeolocationPosition | null>((resolve) => {
        navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), {
          timeout: 4000,
          maximumAge: 3600000,
        });
      });
      if (pos) {
        const { latitude, longitude } = pos.coords;
        const caixa = CAIXAS_PAIS.find(
          ([, laMin, laMax, loMin, loMax]) =>
            latitude >= laMin && latitude <= laMax && longitude >= loMin && longitude <= loMax,
        );
        if (caixa) return { codigo: caixa[0], fonte: 'geolocalizacao' };
      }
    }
  } catch {
    // sem geolocalização: fuso/idioma, declarado aproximado
  }
  const codigo = paisPorFusoIdioma();
  return codigo ? { codigo, fonte: 'fuso_idioma' } : null;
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

  // Localização da audiência: 1 vez por sessão, só o país aproximado
  // para o histórico/contador público (sem IP, sem local da pessoa).
  try {
    if (!sessionStorage.getItem('tatuape-audiencia-pais')) {
      sessionStorage.setItem('tatuape-audiencia-pais', '1');
      paisDaAudiencia()
        .then((pais) => {
          if (!pais) return;
          registrar('audiencia_pais', {
            pais_codigo: pais.codigo,
            pais_nome: nomeDoPais(pais.codigo),
            fonte: pais.fonte,
            aproximado: true,
          });
          enviar();
        })
        .catch(() => undefined);
    }
  } catch {
    // sem sessionStorage: contador segue sem esta visita
  }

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
    registrar('heartbeat', {
      segundos: Math.round((Date.now() - inicio) / 1000),
      faixa: faixaAtual,
      inativo_s: Math.round((Date.now() - ultimaAtividade) / 1000),
    });
    enviar();
  };

  window.setInterval(heartbeat, 30000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) enviar();
  });
  window.addEventListener('pagehide', enviar);
}
