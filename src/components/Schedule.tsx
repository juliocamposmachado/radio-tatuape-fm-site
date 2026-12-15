import { useEffect, useMemo, useState } from 'react';
import { SCHEDULE } from '@/data/site';
import { BellPlus, Clock, Radio } from 'lucide-react';

const CATEGORIES = ['Todos', ...Array.from(new Set(SCHEDULE.map((s) => s.category)))];

/** Hora atual em São Paulo como número decimal (ex.: 22.5 = 22h30). */
function spHourDecimal(): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hour12: false,
  }).formatToParts(new Date());
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value || 0);
  return (get('hour') % 24) + get('minute') / 60 + get('second') / 3600;
}

function blockAt(hour: number) {
  // A Noite DJ Muse (22h→02h) usa endHour 26; de madrugada, soma 24.
  const h = hour < 2 ? hour + 24 : hour;
  return SCHEDULE.find((s) => h >= s.startHour && h < s.endHour) || SCHEDULE[0];
}

function nextBlock(current: (typeof SCHEDULE)[number]) {
  const idx = SCHEDULE.indexOf(current);
  return SCHEDULE[(idx + 1) % SCHEDULE.length];
}

function formatCountdown(hoursFloat: number): string {
  const totalMin = Math.max(0, Math.round(hoursFloat * 60));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h <= 0) return `${m} min`;
  return `${h}h${m > 0 ? ` ${m}min` : ''}`;
}

function hourLabel(hour24: number): string {
  const h = ((hour24 % 24) + 24) % 24;
  return `${String(h).padStart(2, '0')}:00`;
}

/** Baixa um lembrete .ics diário para o bloco (abre no calendário do celular). */
function downloadReminder(block: (typeof SCHEDULE)[number]) {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const ymd = today.replace(/-/g, '');
  const start = `${ymd}T${String(block.startHour % 24).padStart(2, '0')}0000`;
  const end = `${ymd}T${String(block.endHour % 24).padStart(2, '0')}0000`;
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Radio Tatuape FM//Grade//PT-BR',
    'BEGIN:VEVENT',
    `UID:tatuape-${block.startHour}@radio-tatuape-fm-site`,
    `DTSTART;TZID=America/Sao_Paulo:${start}`,
    `DTEND;TZID=America/Sao_Paulo:${end}`,
    'RRULE:FREQ=DAILY',
    `SUMMARY:Rádio Tatuapé FM — ${block.title}`,
    'DESCRIPTION:Ouça ao vivo em https://juliocamposmachado.github.io/radio-tatuape-fm-site/ — pedidos pelo WhatsApp +55 11 97060-3441.',
    'BEGIN:VALARM',
    'TRIGGER:-PT5M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${block.title} começa em 5 minutos na Rádio Tatuapé FM`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tatuape-fm-${block.title.toLowerCase().replace(/\s+/g, '-')}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Schedule() {
  const [active, setActive] = useState('Todos');
  const [nowHour, setNowHour] = useState(() => spHourDecimal());

  useEffect(() => {
    const id = setInterval(() => setNowHour(spHourDecimal()), 30000);
    return () => clearInterval(id);
  }, []);

  const current = useMemo(() => blockAt(nowHour), [nowHour]);
  const upcoming = useMemo(() => nextBlock(current), [current]);
  const adjustedHour = nowHour < 2 ? nowHour + 24 : nowHour;
  const blockProgress = Math.min(
    100,
    Math.max(0, ((adjustedHour - current.startHour) / (current.endHour - current.startHour)) * 100),
  );
  const untilNext = current.endHour - adjustedHour;

  const filtered =
    active === 'Todos' ? SCHEDULE : SCHEDULE.filter((s) => s.category === active);

  return (
    <section id="programacao" className="py-20 sm:py-28">
      <div className="container-rock">
        <div className="text-center">
          <p className="section-eyebrow">Grade</p>
          <h2 className="section-title mt-2">PROGRAMAÇÃO</h2>
          <p className="mx-auto mt-4 max-w-2xl text-white/60">
            A programação da Rádio Tatuapé FM atravessa décadas e conecta clássicos,
            raridades e B-Sides. Estruturada para fácil atualização.
          </p>
        </div>

        {/* Bloco ao vivo agora (horário de São Paulo) */}
        <div className="mx-auto mt-10 max-w-3xl rounded-3xl border border-rock-red/40 bg-rock-red/5 p-6 text-center sm:p-8">
          <p className="flex items-center justify-center gap-2 font-condensed text-sm font-semibold uppercase tracking-[0.3em] text-rock-red-bright">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rock-red" />
            <Radio className="h-4 w-4" />
            No ar agora
          </p>
          <p className="mt-3 font-display text-3xl tracking-wide text-white sm:text-4xl">
            {current.title}
          </p>
          <p className="mt-1 font-condensed text-base text-white/60">
            {current.time} · termina às {hourLabel(current.endHour)} · a seguir:{' '}
            <span className="text-rock-gold">{upcoming.title}</span> em{' '}
            {formatCountdown(untilNext)}
          </p>
          <div className="mx-auto mt-5 h-2 max-w-md overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-rock-red transition-all duration-1000"
              style={{ width: `${blockProgress}%` }}
            />
          </div>
          <button
            onClick={() => downloadReminder(upcoming)}
            className="btn-rock-ghost mt-5 inline-flex items-center gap-2 text-sm"
          >
            <BellPlus className="h-4 w-4" />
            Lembrar do próximo bloco
          </button>
        </div>

        {/* Category filter */}
        <div className="mt-10 flex flex-wrap justify-center gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setActive(cat)}
              className={`rounded-full px-4 py-2 font-condensed text-sm uppercase tracking-wider transition ${
                active === cat
                  ? 'bg-rock-red text-white shadow-glow'
                  : 'border border-white/10 text-white/60 hover:border-rock-red/50 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Schedule grid */}
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item, i) => {
            const isLive = item.title === current.title;
            return (
              <div
                key={i}
                className={`card-rock p-5 ${isLive ? 'border-rock-red/60 shadow-glow' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-condensed text-xs uppercase tracking-wider text-rock-gold">
                    <Clock className="h-3.5 w-3.5" />
                    {item.time}
                  </span>
                  {isLive ? (
                    <span className="flex animate-pulse items-center gap-1.5 rounded-full bg-rock-red px-3 py-1 font-condensed text-xs font-bold uppercase tracking-wider text-white shadow-glow">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                      No ar agora
                    </span>
                  ) : (
                    <>{item.title === upcoming.title && (<span className="mr-2 flex items-center gap-1.5 rounded-full border border-rock-gold/60 bg-rock-gold/15 px-3 py-1 font-condensed text-xs font-bold uppercase tracking-wider text-rock-gold">A seguir</span>)}<span className="rounded-full border border-rock-red/30 bg-rock-red/10 px-2.5 py-0.5 font-condensed text-xs uppercase tracking-wider text-rock-red-bright">{item.category}</span><span className="rounded-full border border-rock-red/30 bg-rock-red/10 px-2.5 py-0.5 font-condensed text-xs uppercase tracking-wider text-rock-red-bright">{item.category}</span></>
                  )}
                </div>
                <h3 className="mt-3 font-display text-2xl tracking-wide text-white">
                  {item.title}
                </h3>
                <p className="mt-1 text-sm text-white/60">{item.desc}</p>
                <div className="mt-3 flex items-center justify-between">
                  <p className="font-condensed text-xs uppercase tracking-wider text-white/40">
                    {item.day}
                  </p>
                  <button
                    onClick={() => downloadReminder(item)}
                    className="flex items-center gap-1 font-condensed text-xs uppercase tracking-wider text-white/50 transition hover:text-rock-red-bright"
                    aria-label={`Criar lembrete diário para ${item.title}`}
                  >
                    <BellPlus className="h-3.5 w-3.5" />
                    Lembrete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
