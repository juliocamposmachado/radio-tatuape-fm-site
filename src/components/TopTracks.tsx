import { useCallback, useEffect, useState } from 'react';
import { Headphones, RefreshCw } from 'lucide-react';

/**
 * Medidor de ouvintes por origem (Julio, 2026-12-26): substitui o
 * espaco das "Mais Tocadas". Conta quem esta conectado ao stream
 * agora, separado por onde entrou (site, Alexa, TuneIn/diretorios,
 * outros aplicativos). Conexoes internas da casa e robos ficam fora.
 */
const ORIGENS_URL =
  'https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/api/analytics/origens';

interface Origens {
  site: number;
  alexa: number;
  diretorios: number;
  outros: number;
}

const LINHAS: Array<{ chave: keyof Origens; rotulo: string; detalhe: string }> = [
  { chave: 'site', rotulo: 'Site', detalhe: 'Ouvindo pelo site da rádio' },
  { chave: 'alexa', rotulo: 'Alexa', detalhe: 'Echo e dispositivos Amazon' },
  { chave: 'diretorios', rotulo: 'TuneIn e diretórios', detalhe: 'Aplicativos de rádio' },
  { chave: 'outros', rotulo: 'Outros aplicativos', detalhe: 'Demais tocadores' },
];

export default function TopTracks() {
  const [origens, setOrigens] = useState<Origens | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const r = await fetch(ORIGENS_URL, { cache: 'no-store' });
      const d = await r.json();
      setOrigens(d.origens as Origens);
      setTotal(Number(d.total_ouvintes || 0));
    } catch {
      setOrigens(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  return (
    <section id="mais-tocadas" className="py-20 sm:py-28">
      <div className="container-rock">
        <div className="text-center">
          <p className="section-eyebrow">Audiência ao vivo</p>
          <h2 className="section-title mt-2">OUVINTES POR ORIGEM</h2>
          <p className="mx-auto mt-4 max-w-2xl text-white/60">
            Quem está ouvindo a Rádio Tatuapé FM agora, separado por onde
            entrou — o mesmo stream, contado de verdade.
          </p>
          <button
            onClick={load}
            className="mt-4 inline-flex items-center gap-2 font-condensed text-sm uppercase tracking-wider text-white/50 transition hover:text-rock-red-bright"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Atualizar medidor
          </button>
        </div>

        <div className="mx-auto mt-12 max-w-2xl space-y-4">
          <div className="flex items-center gap-4 rounded-2xl border border-rock-gold/30 bg-rock-black/30 p-4">
            <Headphones className="h-10 w-10 shrink-0 text-rock-gold" />
            <div className="min-w-0 flex-1">
              <p className="font-condensed text-lg uppercase tracking-wide text-white">
                Ouvintes agora
              </p>
              <p className="text-sm text-white/50">Total de todos os sites e aplicativos</p>
            </div>
            <span className="font-display text-5xl leading-none text-rock-gold [text-shadow:0_0_20px_rgba(201,162,39,0.6)]">
              {origens ? total : '—'}
            </span>
          </div>

          {LINHAS.map((linha) => (
            <div
              key={linha.chave}
              className="flex items-center gap-4 rounded-2xl border border-white/5 bg-rock-black/30 p-4"
            >
              <div className="min-w-0 flex-1">
                <p className="font-condensed text-lg uppercase tracking-wide text-white">
                  {linha.rotulo}
                </p>
                <p className="text-sm text-white/50">{linha.detalhe}</p>
              </div>
              <span className="font-display text-4xl leading-none text-rock-red-bright [text-shadow:0_0_18px_rgba(225,6,0,0.55)]">
                {origens ? origens[linha.chave] : '—'}
              </span>
            </div>
          ))}

          <p className="pt-2 text-center text-sm text-white/40">
            Medidor da casa, por Julio Cesar Campos Machado — atualiza a cada 30 segundos.
          </p>
        </div>
      </div>
    </section>
  );
}
