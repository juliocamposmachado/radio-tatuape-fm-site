/**
 * Configuração de som da primeira visita (pedido do Julio, 2026-12-17).
 *
 * Na primeira visita o ouvinte é convidado a configurar a experiência
 * auditiva (aparelho, volume, equalização e avisos). As preferências
 * ficam no localStorage deste navegador e são reaplicadas nas visitas
 * seguintes. "Agora não" grava o estado "dismissed" e o cartão nunca
 * mais aparece sozinho — reconfigurar continua possível pelo botão
 * "Ajustar som".
 *
 * A chave é versionada (v1): se um dia o formato mudar, uma chave nova
 * pode pedir a configuração de novo sem brigar com dados antigos.
 */

export const AUDIO_SETUP_KEY = 'tatuape-audio-setup-v1';

export type DeviceId = 'fone' | 'celular' | 'caixa' | 'tv-carro';
export type PresetId = 'equilibrado' | 'grave' | 'voz' | 'anos80' | 'quarto';
export type SetupStatus = 'completed' | 'dismissed';
export type NotificationChoice =
  | 'granted'
  | 'denied'
  | 'skipped'
  | 'default'
  | 'unsupported';

export interface AudioSetupPrefs {
  v: 1;
  status: SetupStatus;
  device: DeviceId | null;
  preset: PresetId;
  volume: number; // 0..1
  notifications: NotificationChoice;
  updatedAt: number;
}

export const DEFAULT_PREFS: Omit<AudioSetupPrefs, 'status' | 'updatedAt'> = {
  v: 1,
  device: null,
  preset: 'equilibrado',
  volume: 0.8,
  notifications: 'default',
};

const DEVICE_IDS: DeviceId[] = ['fone', 'celular', 'caixa', 'tv-carro'];
const PRESET_IDS: PresetId[] = ['equilibrado', 'grave', 'voz', 'anos80', 'quarto'];

function isValidPrefs(raw: unknown): raw is AudioSetupPrefs {
  if (!raw || typeof raw !== 'object') return false;
  const p = raw as Record<string, unknown>;
  return (
    p.v === 1 &&
    (p.status === 'completed' || p.status === 'dismissed') &&
    (p.device === null || DEVICE_IDS.includes(p.device as DeviceId)) &&
    PRESET_IDS.includes(p.preset as PresetId) &&
    typeof p.volume === 'number' &&
    p.volume >= 0 &&
    p.volume <= 1
  );
}

/** Lê as preferências salvas. Retorna null na primeira visita. */
export function loadAudioSetup(): AudioSetupPrefs | null {
  try {
    const raw = window.localStorage.getItem(AUDIO_SETUP_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidPrefs(parsed) ? parsed : null;
  } catch {
    // localStorage indisponível (modo privado etc.): trata como
    // primeira visita; o cartão aparece uma vez por sessão.
    return null;
  }
}

export function saveAudioSetup(prefs: AudioSetupPrefs): void {
  try {
    window.localStorage.setItem(AUDIO_SETUP_KEY, JSON.stringify(prefs));
  } catch {
    // Sem persistência o site continua funcionando; só não lembra.
  }
}

/**
 * Bandas do equalizador (WebAudio): graves (lowshelf 120 Hz), médios
 * graves (peaking 500 Hz), presença/voz (peaking 2,5 kHz) e brilho
 * (highshelf 8 kHz). Os ganhos são em dB; `makeupDb` compensa o
 * volume para o preset não distorcer nem "pular" de volume.
 */
export interface EqPreset {
  id: PresetId;
  label: string;
  desc: string;
  // 6 bandas (Julio, 2026-12-20): grave 120 · corpo 500 · presença
  // 2,5k · clareza 3,5k · brilho 8k · ar 12k. Filtros estáticos do
  // navegador: custo ~zero, nada na VM.
  gainsDb: [number, number, number, number, number, number];
  makeupDb: number;
}

export const EQ_PRESETS: EqPreset[] = [
  {
    id: 'equilibrado',
    label: 'Equilibrado',
    desc: 'O som de estúdio da rádio, já regulado na fonte para todos os dispositivos.',
    gainsDb: [0, 0, 0, 0, 0, 0],
    makeupDb: 0,
  },
  {
    id: 'grave',
    label: 'Grave reforçado',
    desc: 'Bumbo marcado, duro e seco — bate-estaca. Bom para rock pesado.',
    gainsDb: [7.5, -1, 0, 1, 2, 1.5],
    makeupDb: -3,
  },
  {
    id: 'voz',
    label: 'Voz clara',
    desc: 'Realça a voz do locutor e das músicas. Bom para celular.',
    gainsDb: [-3, 0, 4, 5, 2.5, 1],
    makeupDb: 0,
  },
  {
    id: 'anos80',
    label: 'Anos 80',
    desc: 'Brilho e grave no estilo da era de ouro das guitarras.',
    gainsDb: [4, -1, 2, 2.5, 5, 3],
    makeupDb: -1.5,
  },
  {
    id: 'quarto',
    label: 'Quarto fechado',
    desc: 'Som de estúdio regulado banda a banda com o ouvido do Julio.',
    gainsDb: [4, -1, 0, 0, 0, 0],
    makeupDb: -2,
  },
];

export function getPreset(id: PresetId): EqPreset {
  return EQ_PRESETS.find((p) => p.id === id) ?? EQ_PRESETS[0];
}

export interface DeviceOption {
  id: DeviceId;
  label: string;
  desc: string;
  /** Sugestão inicial — o ouvinte ajusta no passo seguinte. */
  volume: number;
  preset: PresetId;
  tip: string;
}

export const DEVICE_OPTIONS: DeviceOption[] = [
  {
    id: 'fone',
    label: 'Fone de ouvido',
    desc: 'Fone com fio ou Bluetooth',
    volume: 0.7,
    preset: 'equilibrado',
    tip: 'No fone, volume moderado protege sua audição e deixa ouvir cada detalhe da guitarra.',
  },
  {
    id: 'celular',
    label: 'Celular',
    desc: 'Alto-falante do próprio celular',
    volume: 0.9,
    preset: 'voz',
    tip: 'O alto-falante do celular tem pouco grave: o preset Voz clara deixa locução e música mais nítidas.',
  },
  {
    id: 'caixa',
    label: 'Caixa de som',
    desc: 'Caixa Bluetooth ou som ambiente',
    volume: 0.8,
    preset: 'equilibrado',
    tip: 'Na caixa de som, comece pelo Equilibrado e reforce o grave se o ambiente pedir mais peso.',
  },
  {
    id: 'tv-carro',
    label: 'TV ou som do carro',
    desc: 'TV, home theater ou som automotivo',
    volume: 0.85,
    preset: 'grave',
    tip: 'TV e carro ganham corpo com o Grave reforçado. No carro, ajuste o volume com o veículo parado.',
  },
];

export function getDevice(id: DeviceId | null): DeviceOption | null {
  if (!id) return null;
  return DEVICE_OPTIONS.find((d) => d.id === id) ?? null;
}
