import { Ear, SlidersHorizontal, AudioLines } from 'lucide-react';

/**
 * O som da Rádio Tatuapé FM (pedido do Julio, 2026-12-21).
 * Nosso engenheiro de som, Julio Cesar Campos Machado, configurou a rádio
 * baseado em suas próprias percepções auditivas — medidas frequência a
 * frequência e descritas nesta seção, junto da curva de estúdio que saiu
 * desse ouvido e das medições acústicas do estúdio.
 * Conteúdo estático: nenhuma leitura de rede, nenhum peso na sessão.
 */

const MAPA = [
  { freq: '49 Hz', degrau: '2', diferenca: 'percebe ~7 dB abaixo do real', nota: 'grave profundo' },
  { freq: '97,5 Hz', degrau: '2', diferenca: 'percebe ~7 dB abaixo do real', nota: 'grave' },
  { freq: '250 Hz', degrau: '1', diferenca: 'percepção fiel', nota: 'sensibilidade máxima' },
  { freq: '500 Hz', degrau: '3', diferenca: 'percebe ~14 dB abaixo do real', nota: 'corpo da voz — maior diferença' },
  { freq: '1000 Hz', degrau: '2', diferenca: 'percebe ~7 dB abaixo do real', nota: 'médios' },
  { freq: '2000 Hz', degrau: '1', diferenca: 'percepção fiel', nota: 'presença' },
  { freq: '4000 Hz', degrau: '1', diferenca: 'percepção fiel', nota: 'clareza' },
  { freq: '8000 Hz', degrau: '1–2', diferenca: 'percebe ~3,5 dB abaixo do real', nota: 'brilho, vizinho do zumbido de 7.902 Hz' },
];

const CURVA = [
  { banda: 'Grave · 120 Hz', ganho: '+4 dB' },
  { banda: 'Corpo · 500 Hz', ganho: '−1 dB' },
  { banda: 'Presença · 2,5 kHz', ganho: '+1,5 dB' },
  { banda: 'Clareza · 3,5 kHz', ganho: '+2 dB' },
  { banda: 'Brilho · 8 kHz', ganho: '+1,5 dB' },
  { banda: 'Ar · 12 kHz', ganho: '+1 dB' },
  { banda: 'Compensação de saída', ganho: '−2 dB' },
  { banda: 'Filtro passa-altas', ganho: '45 Hz' },
  { banda: 'Teto de saída', ganho: '−3 dB' },
];

export default function SomDaRadio() {
  return (
    <section id="som-da-radio" className="py-20 sm:py-28">
      <div className="container-rock">
        <p className="section-eyebrow">Engenharia de som</p>
        <h2 className="section-title mt-2">O SOM DA RÁDIO TATUAPÉ FM</h2>
        <p className="mt-4 max-w-3xl text-lg text-white/70">
          Nosso engenheiro de som, <strong className="text-white">Julio Cesar Campos Machado</strong>,
          configurou a rádio baseado em suas próprias percepções auditivas — medidas
          frequência a frequência, tom a tom, e descritas abaixo. O padrão de som da
          Rádio Tatuapé FM nasceu desse ouvido: foi aprovado por ele, de ouvido, e é o
          som que sai do nosso estúdio para você.
        </p>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
            <div className="flex items-center gap-3">
              <Ear className="h-6 w-6 text-amber-400" aria-hidden />
              <h3 className="font-condensed text-xl tracking-wide text-white">
                A PERCEPÇÃO AUDITIVA DO ENGENHEIRO
              </h3>
            </div>
            <p className="mt-3 text-white/70">
              Mapa auditivo medido em 21/12/2026: cada frequência foi tocada em três
              degraus de intensidade, e o Julio marcou o primeiro degrau em que ouviu.
              Comparando com o som real, o ouvido dele é <em>seletivo</em>: fiel em
              250 Hz, 2 kHz e 4 kHz (presença e clareza perfeitas), mas percebe o
              corpo da voz (500 Hz) e os graves abaixo do que realmente sai.
            </p>
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-white/50">
                    <th className="py-2 pr-3 font-medium">Frequência</th>
                    <th className="py-2 pr-3 font-medium">Degrau</th>
                    <th className="py-2 pr-3 font-medium">Diferença × realidade</th>
                    <th className="py-2 font-medium">Região</th>
                  </tr>
                </thead>
                <tbody>
                  {MAPA.map((m) => (
                    <tr key={m.freq} className="border-b border-white/5 text-white/80">
                      <td className="py-2 pr-3 font-medium text-white">{m.freq}</td>
                      <td className="py-2 pr-3">{m.degrau}</td>
                      <td className="py-2 pr-3">{m.diferenca}</td>
                      <td className="py-2 text-white/60">{m.nota}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-4 text-sm text-white/50">
              Medição feita com tons de teste em degraus de amplitude 0,08 / 0,18 / 0,35
              (diferenças de ~7 dB e ~13 dB entre degraus). O zumbido constante do
              engenheiro foi identificado em 7.902 Hz e é levado em conta na calibração.
            </p>
          </div>

          <div className="space-y-6">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
              <div className="flex items-center gap-3">
                <SlidersHorizontal className="h-6 w-6 text-amber-400" aria-hidden />
                <h3 className="font-condensed text-xl tracking-wide text-white">
                  O PADRÃO DE SOM DE ESTÚDIO
                </h3>
              </div>
              <p className="mt-3 text-white/70">
                A curva que sai do estúdio, aprovada de ouvido pelo Julio em 20/12/2026
                — “era isso, grava como padrão da Rádio Tatuapé FM”. É aplicada na
                fonte, antes de o som chegar ao seu aparelho.
              </p>
              <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
                {CURVA.map((c) => (
                  <li key={c.banda} className="rounded-lg bg-black/30 px-3 py-2">
                    <span className="block text-white/60">{c.banda}</span>
                    <span className="font-medium text-amber-300">{c.ganho}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
              <div className="flex items-center gap-3">
                <AudioLines className="h-6 w-6 text-amber-400" aria-hidden />
                <h3 className="font-condensed text-xl tracking-wide text-white">
                  O ESTÚDIO E A ACÚSTICA
                </h3>
              </div>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-white/70">
                <li>
                  Transmissão em <strong className="text-white">128 kbps / 44,1 kHz</strong>,
                  com o som de estúdio aplicado na fonte.
                </li>
                <li>
                  <strong className="text-white">Equalização Ativa:</strong> com o seu
                  consentimento, o seu aparelho mede o ambiente por ~8 segundos de
                  microfone (nenhum áudio sai do aparelho) e corrige o som para a
                  curva de estúdio. Mudou de ambiente — da sala para o carro, por
                  exemplo — o site detecta, oferece recalibrar sem parar a música
                  e guarda um perfil para cada lugar.
                </li>
                <li>
                  Medição acústica do estúdio (21/12/2026): o corpo sonoro de
                  120–500 Hz é entregue com presença pelas caixas; o grave profundo
                  (60–120 Hz) é naturalmente fraco no ambiente e é compensado na
                  calibração.
                </li>
                <li>
                  Assinatura acústica do ambiente medida: ventilador com fundamental
                  em ~49 Hz e passagem de pá em 97,5 Hz — mascarada com grave na
                  mesma faixa, na calibração de ouvido do engenheiro.
                </li>
                <li>
                  Bateria completa de medição da sala (modos acústicos e litragem do
                  ambiente) em andamento — os números entram aqui assim que a
                  medição fechar.
                </li>
              </ul>
            </div>
          </div>
        </div>

        <p className="mt-8 max-w-3xl text-white/60">
          É esse ouvido — medido, conhecido e compensado — que assina o som da rádio.
          Rádio Tatuapé FM, criada por Julio Cesar Campos Machado.
        </p>
      </div>
    </section>
  );
}
