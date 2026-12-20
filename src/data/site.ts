/**
 * Official stream: the station's own Icecast server (VM) exposed over
 * HTTPS via Tailscale Funnel (2026-12-14). The old SHOUTcast/Listen2MyRadio
 * and Vercel proxy paths are retired.
 */
export const STREAM_HTTP_URL =
  'https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/estudio.mp3';

/**
 * Chave anon do Supabase — ainda usada pelas funcoes de letras/YouTube e
 * pelo registro de faixas (banco de "Mais Tocadas"). O player e o status
 * nao dependem mais do Supabase (2026-12-15).
 */
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

/**
 * Status ao vivo no servidor proprio (VM): replica o JSON da antiga Edge
 * Function radio-status, com CORS aberto. Fonte: Icecast local.
 */
export const RADIO_STATUS_URL =
  'https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/api/radio-status';

/** API da Jukebox (pedidos pagos via Pix) no servidor proprio (VM). */
export const JUKEBOX_API_URL =
  'https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/api/jukebox';

export const RADIO = {
  name: 'Rádio Tatuapé FM',
  slogan: 'O Rock não morreu. Ele mora aqui!',
  genres: 'Classic Rock • Hard Rock • Heavy Metal • 70s • 80s • 90s • Raridades • B-Sides',
  // Endereco publico generalizado (regra do Julio: nunca endereco exato de
  // casa em publico). Rua/numero/CEP exatos ficam fora do site.
  address: {
    line1: 'Tatuapé — Zona Leste',
    district: 'São Paulo',
    city: 'São Paulo — SP',
    zip: '',
    country: 'Brasil',
  },
  radiostream321: 'https://radiotatuapefm.radiostream321.com/',
};

export const NAV_LINKS = [
  { label: 'Início', href: '#inicio' },
  { label: 'Rádio', href: '#radio' },
  { label: 'Pedidos', href: '#pedidos' },
  { label: 'Jukebox', href: '#jukebox' },
  { label: 'Programação', href: '#programacao' },
  { label: 'Mais Tocadas', href: '#mais-tocadas' },
  { label: 'Sobre', href: '#sobre' },
  { label: 'Onde Ouvir', href: '#onde-ouvir' },
  { label: 'Contato', href: '#contato' },
];

/** WhatsApp público da rádio (pedidos, dedicatórias e anúncios). */
export const WHATSAPP_NUMBER = '5511970603441';
export const WHATSAPP_DISPLAY = '+55 11 97060-3441';
export const WHATSAPP_GROUP_URL =
  'https://chat.whatsapp.com/J8dDqBteO91KJsSu6Xlb3f';

export function whatsappLink(text: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

export const GENRES = [
  { icon: '🎸', title: 'Classic Rock', desc: 'Os imortais que construíram o Rock.' },
  { icon: '🔥', title: 'Hard Rock', desc: 'Riff pesado, atitude e volume no talo.' },
  { icon: '⚡', title: 'Heavy Metal', desc: 'Metal tradicional e clássico.' },
  { icon: '📻', title: 'Rock 70s', desc: 'A década que inventou o Heavy.' },
  { icon: '🎵', title: 'Rock 80s', desc: 'A era de ouro das guitarras.' },
  { icon: '🎶', title: 'Rock 90s', desc: 'Grunge, alternativo e atitude.' },
  { icon: '💿', title: 'Raridades', desc: 'Faixas que você quase não ouve.' },
  { icon: '🎧', title: 'B-Sides', desc: 'Lados B que viraram favoritos.' },
];

/**
 * Grade real da Rádio Tatuapé FM (horário de São Paulo), aprovada em
 * 2026-12-11. startHour/endHour alimentam o destaque "ao vivo agora"
 * e o lembrete de bloco na seção Programação. A Noite DJ Muse cruza
 * a meia-noite (22h → 02h), por isso endHour 26.
 */
export const SCHEDULE = [
  { day: 'Todos os dias', time: '06:00 — 10:00', startHour: 6, endHour: 10, title: 'Manhã DJ Muse', category: 'Manhã DJ Muse', desc: 'DJ Muse ao vivo para começar o dia: sertanejo, anos 80 e clássicos que acordam São Paulo.' },
  { day: 'Todos os dias', time: '10:00 — 14:00', startHour: 10, endHour: 14, title: 'Anos 80', category: 'Anos 80', desc: 'Pop rock e new wave da era de ouro das guitarras.' },
  { day: 'Todos os dias', time: '14:00 — 18:00', startHour: 14, endHour: 18, title: 'Rock Clássico', category: 'Rock Clássico', desc: 'Clássicos eternos que atravessam décadas.' },
  { day: 'Todos os dias', time: '18:00 — 22:00', startHour: 18, endHour: 22, title: 'Hard Rock', category: 'Hard Rock', desc: 'Horário nobre: o rock sobe o volume.' },
  { day: 'Todos os dias', time: '22:00 — 02:00', startHour: 22, endHour: 26, title: 'Noite DJ Muse', category: 'Noite DJ Muse', desc: 'DJ Muse ao vivo no comando da noite, com pedidos e dedicatórias dos ouvintes.' },
  { day: 'Todos os dias', time: '02:00 — 06:00', startHour: 2, endHour: 6, title: 'Baladas Rock', category: 'Baladas Rock', desc: 'Baladas e rock romântico para a madrugada.' },
];

export const ABOUT_PARAGRAPHS = [
  'A Rádio Tatuapé FM nasceu para quem acredita que grandes músicas não têm prazo de validade.',
  'Uma programação que atravessa décadas e conecta clássicos, raridades, B-Sides e novas bandas que mantêm viva a essência do Rock.',
  'Prepare o volume. A guitarra vai falar mais alto.',
];

export const SOCIAL_LINKS = [
  { key: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/musedojulio/', handle: '@musedojulio' },
  { key: 'threads', label: 'Threads', href: 'https://www.threads.com/@radiotatuapefm', handle: '@radiotatuapefm' },
  { key: 'facebook', label: 'Facebook', href: 'https://facebook.com/100002240887917', handle: 'Julio Cesar Campos Machado' },
  { key: 'youtube', label: 'YouTube', href: 'https://www.youtube.com/@JulioCamposMachado', handle: '@JulioCamposMachado' },
  { key: 'whatsapp', label: 'WhatsApp', href: 'https://wa.me/5511970603441', handle: '+55 11 97060-3441' },
  { key: 'grupo', label: 'Grupo de Ouvintes', href: 'https://chat.whatsapp.com/J8dDqBteO91KJsSu6Xlb3f', handle: 'Tatuapé FM🤘 Nitro Rádio' },
];
