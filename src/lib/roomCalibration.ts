/**
 * Equalização Ativa — medição de ambiente (pedido do Julio, 2026-12-21).
 *
 * Cenário: o ouvinte pareia no som de casa, depois vai pro carro.
 * O site detecta a troca de ambiente (fingerprint de saída de áudio +
 * tipo de conexão, SEM microfone) e oferece recalibrar em ~8 segundos,
 * sem parar nem abaixar a música. Perfil conhecido é reaplicado sozinho.
 *
 * Regras duras (Julio):
 * - Este módulo entra 100% via import dinâmico: peso zero no
 *   carregamento inicial da página.
 * - Zero polling/varredura: só eventos reais (devicechange,
 *   visibilitychange, gesto de play/clique). Sessão longa não lê nada.
 * - Microfone só durante a medição, com consentimento explícito;
 *   nenhum áudio é gravado ou enviado — só médias de energia por banda.
 * - Correção limitada a ±6 dB por banda, suavizada; recalibração
 *   automática no máximo 1×/semana por ambiente.
 */

import { bandEnergiesDbFromBins, EMISSION_BAND_FREQS } from '@/lib/emissionMath';

// Frequências das bandas — manter em sincronia com EQ_BANDS em
// src/context/PlayerContext.tsx (120 / 500 / 2500 / 8000 Hz).
export const BAND_FREQS = EMISSION_BAND_FREQS;
export const MAX_CORRECTION_DB = 6;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const PROFILES_KEY = 'tatuape-room-profiles-v1';
const SILENCE_KEY = 'tatuape-room-silence-v1';

export interface RoomProfile {
  id: string;
  nome: string;
  fingerprint: string;
  /** Correção por banda (dB), mesma ordem de BAND_FREQS. */
  correcaoDb: number[];
  /** Assinatura acústica resumida (dB relativos por banda). */
  assinaturaDb: number[];
  criadoEm: number;
  atualizadoEm: number;
}

interface SilenceMap {
  [fingerprint: string]: number; // expira em (epoch ms)
}

// ---------- função pura de correção (testável sem DOM) ----------

/**
 * Correção a partir dos espectros médios por banda (dB).
 * diferenca = captado(mic) − esperado(stream) = coloração de
 * alto-falante + sala. Normaliza pela média (remove o nível geral,
 * que é volume, não timbre) e inverte: onde a sala reforça, corta;
 * onde a sala some, reforça — sempre limitado a ±6 dB e suavizado
 * entre bandas vizinhas para não criar picos artificiais.
 */
export function computeCorrection(streamDb: number[], micDb: number[]): number[] {
  const diff = micDb.map((m, i) => m - (streamDb[i] ?? m));
  const mean = diff.reduce((a, b) => a + b, 0) / diff.length;
  const raw = diff.map((d) => -(d - mean));
  const smooth = raw.map((v, i) => {
    const prev = raw[i - 1] ?? v;
    const next = raw[i + 1] ?? v;
    return 0.5 * v + 0.25 * prev + 0.25 * next;
  });
  return smooth.map((v) =>
    Math.max(-MAX_CORRECTION_DB, Math.min(MAX_CORRECTION_DB, Math.round(v * 10) / 10)),
  );
}

// ---------- armazenamento local ----------

export function loadProfiles(): RoomProfile[] {
  try {
    const raw = window.localStorage.getItem(PROFILES_KEY);
    const parsed = raw ? (JSON.parse(raw) as RoomProfile[]) : [];
    return Array.isArray(parsed) ? parsed.filter((p) => p && p.fingerprint) : [];
  } catch {
    return [];
  }
}

function saveProfiles(profiles: RoomProfile[]): void {
  try {
    window.localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles.slice(-8)));
  } catch {
    /* sem persistência: perfil vale só nesta sessão */
  }
}

export function upsertProfile(profile: RoomProfile): RoomProfile[] {
  const profiles = loadProfiles().filter((p) => p.fingerprint !== profile.fingerprint);
  profiles.push(profile);
  saveProfiles(profiles);
  return profiles;
}

export function findProfile(fingerprint: string): RoomProfile | null {
  return loadProfiles().find((p) => p.fingerprint === fingerprint) ?? null;
}

/** "Agora não" / recusa de microfone: silêncio de 7 dias p/ este ambiente. */
export function silenceFingerprint(fingerprint: string): void {
  try {
    const raw = window.localStorage.getItem(SILENCE_KEY);
    const map = (raw ? JSON.parse(raw) : {}) as SilenceMap;
    map[fingerprint] = Date.now() + WEEK_MS;
    window.localStorage.setItem(SILENCE_KEY, JSON.stringify(map));
  } catch {
    /* ignora */
  }
}

export function isSilenced(fingerprint: string): boolean {
  try {
    const raw = window.localStorage.getItem(SILENCE_KEY);
    if (!raw) return false;
    const map = JSON.parse(raw) as SilenceMap;
    return (map[fingerprint] ?? 0) > Date.now();
  } catch {
    return false;
  }
}

/** Recalibração automática: no máximo 1×/semana por ambiente. */
export function profileStale(profile: RoomProfile): boolean {
  return Date.now() - profile.atualizadoEm > WEEK_MS;
}

// ---------- fingerprint do ambiente (sem microfone) ----------

function hashString(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/**
 * Identidade do ambiente sem abrir microfone: saídas de áudio
 * (ids/labels quando o navegador expõe) + tipo de conexão.
 * Casa (caixa pareada) ≠ carro (Bluetooth do carro) ≠ fone.
 */
export async function hasMicrophone(): Promise<boolean> {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.some((d) => d.kind === 'audioinput');
  } catch {
    return false;
  }
}

export async function environmentFingerprint(): Promise<string> {
  const parts: string[] = [];
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const outputs = devices
      .filter((d) => d.kind === 'audiooutput')
      .map((d) => `${d.deviceId.slice(0, 12)}:${d.label}`)
      .sort();
    parts.push(`out=${outputs.join('|') || 'default'}`);
    const inputs = devices.filter((d) => d.kind === 'audioinput').length;
    parts.push(`in=${inputs}`);
  } catch {
    parts.push('out=unknown');
  }
  const conn = (
    navigator as Navigator & {
      connection?: { type?: string; effectiveType?: string };
    }
  ).connection;
  if (conn) parts.push(`net=${conn.type ?? ''}/${conn.effectiveType ?? ''}`);
  return hashString(parts.join(';'));
}

export function suggestProfileName(): string {
  const conn = (
    navigator as Navigator & { connection?: { type?: string } }
  ).connection;
  if (conn?.type === 'cellular') return 'Fora de casa';
  return `Ambiente ${loadProfiles().length + 1}`;
}

// ---------- medição (~8 s, consentimento explícito) ----------

export type MeasurementResult =
  | { status: 'ok'; correcaoDb: number[]; assinaturaDb: number[] }
  | { status: 'negado' }
  | { status: 'inconsistente' };

/**
 * Consistência da medição: compara a coloração (mic−stream) da
 * primeira metade com a da segunda. Se o ambiente mudou no meio
 * (barulho, conversa, porta), as metades divergem e a correção
 * seria ruim — melhor descartar e pedir um momento mais silencioso.
 */
export function measurementConsistent(
  streamFirst: number[], micFirst: number[],
  streamSecond: number[], micSecond: number[],
): boolean {
  const d1 = micFirst.map((m, i) => m - streamFirst[i]);
  const d2 = micSecond.map((m, i) => m - streamSecond[i]);
  const mean1 = d1.reduce((a, b) => a + b, 0) / d1.length;
  const mean2 = d2.reduce((a, b) => a + b, 0) / d2.length;
  const divergence =
    d1.reduce((acc, v, i) => acc + Math.abs(v - mean1 - (d2[i] - mean2)), 0) / d1.length;
  return divergence <= 4;
}

function bandEnergiesDb(analyser: AnalyserNode, sampleRate: number): number[] {
  const bins = new Float32Array(analyser.frequencyBinCount);
  analyser.getFloatFrequencyData(bins);
  // Mesma conta do painel de emissão (emissionMath): emissão e
  // recepção comparáveis banda a banda.
  return bandEnergiesDbFromBins(bins, sampleRate, analyser.fftSize, BAND_FREQS);
}

/** Amostra ao vivo da medição, para o painel de emissão desenhar
 * emissão × recepção sem segunda captura de microfone. */
export interface LiveMeasurementSample {
  streamDb: number[];
  micDb: number[];
}

/**
 * Mede a sala comparando o espectro do stream (esperado) com o do
 * microfone (captado), amostrando a cada 250 ms por ~8 s.
 * Fora do caminho do player: FFT 2048, contas leves, música intacta.
 * Retorna null se o ouvinte negar o microfone ou algo falhar.
 */
export async function measureRoom(
  ctx: AudioContext,
  streamAnalyser: AnalyserNode,
  onProgress?: (frac: number) => void,
  durationMs = 8000,
  onSample?: (sample: LiveMeasurementSample) => void,
): Promise<MeasurementResult> {
  let stream: MediaStream | null = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
    const micSource = ctx.createMediaStreamSource(stream);
    const micAnalyser = ctx.createAnalyser();
    micAnalyser.fftSize = 2048;
    micAnalyser.smoothingTimeConstant = 0.4;
    micSource.connect(micAnalyser);

    const halves = [0, 1].map(() => ({
      stream: BAND_FREQS.map(() => 0),
      mic: BAND_FREQS.map(() => 0),
      n: 0,
    }));
    let samples = 0;
    const started = Date.now();
    await new Promise<void>((resolve) => {
      const tick = () => {
        const s = bandEnergiesDb(streamAnalyser, ctx.sampleRate);
        const m = bandEnergiesDb(micAnalyser, ctx.sampleRate);
        // Painel de emissão: reaproveita esta mesma captura.
        onSample?.({ streamDb: s, micDb: m });
        // Só amostra quando há música de verdade no stream.
        if (Math.max(...s) > -70) {
          const half = halves[(Date.now() - started) / durationMs < 0.5 ? 0 : 1];
          s.forEach((v, i) => (half.stream[i] += v));
          m.forEach((v, i) => (half.mic[i] += v));
          half.n++;
          samples++;
        }
        const frac = Math.min(1, (Date.now() - started) / durationMs);
        onProgress?.(frac);
        if (frac >= 1) resolve();
        else setTimeout(tick, 250);
      };
      tick();
    });
    micSource.disconnect();
    if (samples < 8 || halves[0].n < 3 || halves[1].n < 3) {
      return { status: 'inconsistente' };
    }
    const avg = (h: (typeof halves)[0]) => ({
      stream: h.stream.map((v) => v / h.n),
      mic: h.mic.map((v) => v / h.n),
    });
    const a = avg(halves[0]);
    const b = avg(halves[1]);
    if (!measurementConsistent(a.stream, a.mic, b.stream, b.mic)) {
      return { status: 'inconsistente' };
    }
    const streamDb = BAND_FREQS.map((_, i) => (a.stream[i] + b.stream[i]) / 2);
    const micDb = BAND_FREQS.map((_, i) => (a.mic[i] + b.mic[i]) / 2);
    const diff = micDb.map((m, i) => Math.round((m - streamDb[i]) * 10) / 10);
    return {
      status: 'ok',
      correcaoDb: computeCorrection(streamDb, micDb),
      assinaturaDb: diff,
    };
  } catch {
    return { status: 'negado' };
  } finally {
    stream?.getTracks().forEach((t) => t.stop());
  }
}

// ---------- controlador (orquestração; vive no chunk lazy) ----------

export interface RoomNotice {
  kind: 'new-environment' | 'applied' | 'calibrated' | 'info';
  title: string;
  body: string;
}

export interface RoomDeps {
  isPlaying: () => boolean;
  hasSetup: () => boolean;
  ensureEq: () => Promise<string>;
  getCtx: () => AudioContext | null;
  getAnalyser: () => AnalyserNode | null;
  applyCorrection: (correcaoDb: number[]) => void;
  setNotice: (n: RoomNotice | null) => void;
  setMeasuring: (b: boolean) => void;
  setProgress: (f: number) => void;
  setAbOn: (on: boolean) => void;
  /** Ambiente atual tem perfil calibrado (rótulo do botão no player). */
  setCalibrated?: (calibrated: boolean) => void;
  /** Amostra ao vivo p/ o painel de emissão (null = medição acabou). */
  setLiveMeasurement?: (sample: LiveMeasurementSample | null) => void;
}

export function createRoomController(deps: RoomDeps) {
  let fingerprint = '';
  let checking = false;
  let measuring = false;
  let lastNoticeKind: RoomNotice['kind'] | null = null;
  let activeCorrection: number[] | null = null;
  let abOn = true;
  const refusedThisSession = new Set<string>();

  const notify = (n: RoomNotice | null) => {
    lastNoticeKind = n?.kind ?? null;
    deps.setNotice(n);
  };

  async function check(): Promise<void> {
    if (checking || measuring) return;
    if (!deps.hasSetup() || !deps.isPlaying()) return;
    checking = true;
    try {
      const fp = await environmentFingerprint();
      if (fp === fingerprint) return;
      fingerprint = fp;
      const profile = findProfile(fp);
      if (profile) {
        activeCorrection = profile.correcaoDb;
        abOn = true;
        deps.setAbOn(true);
        deps.setCalibrated?.(true);
        deps.applyCorrection(profile.correcaoDb);
        notify({
          kind: 'applied',
          title: `Perfil de ambiente aplicado: ${profile.nome}`,
          body: 'O som foi ajustado para este ambiente automaticamente. Para medir de novo, use "Recalibrar ambiente" em Ajustar som.',
        });
      } else if (!isSilenced(fp) && !refusedThisSession.has(fp) && (await hasMicrophone())) {
        notify({
          kind: 'new-environment',
          title: 'Oi, licença? É o Musinho 🎙️',
          body: 'Ambiente novo por aqui! Só vou fazer um trabalhinho pra melhorar seu som: meço o ambiente por ~8 segundinhos com o microfone, nada é gravado nem enviado, e a música não para. Já saio!',
        });
      }
    } catch {
      /* detecção é opcional: nunca atrapalha a música */
    } finally {
      checking = false;
    }
  }

  async function calibrate(): Promise<void> {
    if (measuring) return;
    notify(null);
    const eq = await deps.ensureEq();
    const ctx = deps.getCtx();
    const analyser = deps.getAnalyser();
    if (eq !== 'ready' || !ctx || !analyser) {
      notify({
        kind: 'info',
        title: 'Calibração indisponível agora',
        body: 'A cadeia de equalização não está ativa neste navegador, então a medição não roda. O preset atual continua valendo.',
      });
      return;
    }
    measuring = true;
    deps.setMeasuring(true);
    deps.setProgress(0);
    try {
      const fp = fingerprint || (await environmentFingerprint());
      fingerprint = fp;
      const result = await measureRoom(
        ctx,
        analyser,
        deps.setProgress,
        8000,
        deps.setLiveMeasurement,
      );
      if (result.status === 'negado') {
        refusedThisSession.add(fp);
        silenceFingerprint(fp);
        notify({
          kind: 'info',
          title: 'Sem problema',
          body: 'Sem o microfone não dá para medir o ambiente, então o som continua como estava. Não vamos insistir neste ambiente por 7 dias.',
        });
        return;
      }
      if (result.status === 'inconsistente') {
        notify({
          kind: 'info',
          title: 'Não consegui medir bem agora',
          body: 'O ambiente mudou ou fez barulho durante a medição, e aplicar uma correção duvidosa pioraria o som. Tente de novo num momento mais silencioso, com a música tocando.',
        });
        return;
      }
      const existing = findProfile(fp);
      const now = Date.now();
      const profile: RoomProfile = {
        id: existing?.id ?? `room-${now.toString(36)}`,
        nome: existing?.nome ?? suggestProfileName(),
        fingerprint: fp,
        correcaoDb: result.correcaoDb,
        assinaturaDb: result.assinaturaDb,
        criadoEm: existing?.criadoEm ?? now,
        atualizadoEm: now,
      };
      upsertProfile(profile);
      activeCorrection = result.correcaoDb;
      abOn = true;
      deps.setAbOn(true);
      deps.setCalibrated?.(true);
      deps.applyCorrection(result.correcaoDb);
      notify({
        kind: 'calibrated',
        title: `Pronto, obrigado! Ambiente calibrado: ${profile.nome}`,
        body: `Correção por banda (120 Hz a 8 kHz, limitada a ±6 dB): ${result.correcaoDb
          .map((v) => `${v > 0 ? '+' : ''}${v} dB`)
          .join(' · ')}. Ponha à prova: alterne com/sem calibração e ouça. A qualidade depende do microfone e do aparelho.`,
      });
    } finally {
      measuring = false;
      deps.setMeasuring(false);
      deps.setProgress(0);
      deps.setLiveMeasurement?.(null);
    }
  }

  function dismiss(): void {
    if (lastNoticeKind === 'new-environment' && fingerprint) {
      refusedThisSession.add(fingerprint);
      silenceFingerprint(fingerprint);
    }
    notify(null);
  }

  function toggleAb(): void {
    if (!activeCorrection) return;
    abOn = !abOn;
    deps.setAbOn(abOn);
    deps.applyCorrection(abOn ? activeCorrection : [0, 0, 0, 0]);
  }

  function deleteProfile(): void {
    if (fingerprint) {
      saveProfiles(loadProfiles().filter((p) => p.fingerprint !== fingerprint));
    }
    activeCorrection = null;
    abOn = true;
    deps.setAbOn(true);
    deps.setCalibrated?.(false);
    deps.applyCorrection([0, 0, 0, 0]);
    notify({
      kind: 'info',
      title: 'Perfil apagado',
      body: 'A calibração deste ambiente foi removida e o som voltou ao preset. Você pode calibrar de novo quando quiser.',
    });
  }

  /**
   * Botão visível "Melhorar meu som" (Julio, 2026-12-21): toque
   * explícito do ouvinte abre o mesmo fluxo do cartão do Musinho.
   * Perfil existente → opções (A/B, recalibrar, apagar). Sem
   * microfone ou sem música tocando → explicação honesta, sem
   * insistência automática. Ignora o silêncio de 7 dias porque
   * quem chamou foi o ouvinte.
   */
  async function offer(): Promise<void> {
    if (measuring || checking) return;
    checking = true;
    try {
      const fp = await environmentFingerprint();
      fingerprint = fp;
      const profile = findProfile(fp);
      if (profile) {
        activeCorrection = profile.correcaoDb;
        abOn = true;
        deps.setAbOn(true);
        deps.setCalibrated?.(true);
        deps.applyCorrection(profile.correcaoDb);
        notify({
          kind: 'applied',
          title: `Som calibrado para este ambiente: ${profile.nome}`,
          body: 'A correção já está aplicada. Ponha à prova com/sem calibração, recalibre se o ambiente mudou, ou apague o perfil.',
        });
        return;
      }
      deps.setCalibrated?.(false);
      if (!(await hasMicrophone())) {
        notify({
          kind: 'info',
          title: 'Sem microfone neste aparelho',
          body: 'A calibração mede o ambiente pelo microfone, e este aparelho não tem um disponível para o site. O preset atual continua valendo — em Ajustar som dá para trocar o preset.',
        });
        return;
      }
      if (!deps.isPlaying()) {
        notify({
          kind: 'info',
          title: 'Dê play primeiro 🎵',
          body: 'A medição usa a própria música como sinal de teste, sem parar nem baixar o som. Aperte o play e toque em "Melhorar meu som" de novo.',
        });
        return;
      }
      notify({
        kind: 'new-environment',
        title: 'Oi, licença? É o Musinho 🎙️',
        body: 'Só vou fazer um trabalhinho pra melhorar seu som: meço o ambiente por ~8 segundinhos com o microfone, nada é gravado nem enviado, e a música não para. Já saio!',
      });
    } catch {
      /* oferta é opcional: nunca atrapalha a música */
    } finally {
      checking = false;
    }
  }

  return { check, calibrate, dismiss, toggleAb, deleteProfile, offer };
}
