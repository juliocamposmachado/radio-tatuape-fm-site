import { Milestone } from 'lucide-react';

/**
 * Roadmap / Nossa história (pedido do Julio, 2026-12-22 01:10).
 * Linha do tempo datada da construção conjunta: site, Musinho, som,
 * calibragem, VM e máquinas — cada marco com o pedido/decisão do Julio
 * que o originou. Conteúdo estático, chunk lazy sob demanda: só carrega
 * quando o ouvinte toca no botão "Roadmap" no canto da barra do player.
 * Nenhuma leitura de rede, nenhum polling, nada cobre conteúdo.
 */

interface Marco {
  data: string;
  titulo: string;
  texto: string;
  pedido: string;
}

const MARCOS: Marco[] = [
  {
    data: '13/12/2026',
    titulo: 'A lição que virou regra',
    texto:
      'A rádio ficou fora do ar por cerca de 2–3 minutos após um fechamento indevido do Mixxx. Daí nasceu a regra permanente: nunca fechar o Mixxx por automação — a transmissão é sagrada.',
    pedido: 'Decisão do Julio: proteger a transmissão acima de tudo.',
  },
  {
    data: '14/12/2026',
    titulo: 'Organização e prioridades',
    texto:
      'Conversas e assuntos organizados por tema, com resumo ao trocar de assunto, para nada se perder entre canais.',
    pedido: 'Regra do Julio: as contas dele primeiro, sempre.',
  },
  {
    data: '15/12/2026',
    titulo: 'Mapa de redes e meta de receita',
    texto:
      'Contas categorizadas (pessoais, divulgação, clientes) e meta de receita definida para o mês, com o caixa zerado e muitas contas a vencer.',
    pedido: 'Decisão do Julio: divulgação nossa nunca vai para redes de clientes.',
  },
  {
    data: '16/12/2026',
    titulo: 'Crédito em todo vídeo e arte',
    texto:
      'Todo vídeo e arte da rádio passou a citar o criador na abertura, no cartão final e na descrição. Economia de tokens: só as tarefas da rádio ficam ativas.',
    pedido: 'Regra do Julio: nada publica sem o nome dele.',
  },
  {
    data: '17/12/2026',
    titulo: 'Ferramentas oficiais primeiro',
    texto:
      'Capacidades oficiais do Muse/Meta antes de rotas externas. As duas máquinas virtuais ganharam nomes claros: a "VM da rádio" (transmissão) e a VM de trabalho. Controle infravermelho do som Gradiente desenhado.',
    pedido: 'Pedido do Julio: "usa as que você já tem disponíveis, as oficiais do Meta, não fica inventando".',
  },
  {
    data: '18/12/2026',
    titulo: 'Avisos no notebook e produção limpa',
    texto:
      'Mensageiro de avisos no notebook a cada marco real e tarefa concluída. Produção sem erros na tela: se algo quebra, rollback primeiro, correção depois.',
    pedido: 'Regra do Julio: "agente trabalha em produção, mas não pode deixar erros na tela".',
  },
  {
    data: '19/12/2026',
    titulo: 'Stream em 128 kbps e o Musinho promovido',
    texto:
      'O stream oficial subiu para 128 kbps / 44,1 kHz. O DJ Musinho foi promovido e passou a aprender com os ouvintes. Sincronia de senhas combinada para nunca bloquear contas. Um diretório ocultou a rádio e a restauração entrou na fila.',
    pedido: 'Pedido do Julio: "não deixa a rádio ficar fora do ar" — e o freio de ritmo: uma coisa de cada vez.',
  },
  {
    data: '20/12/2026',
    titulo: 'O som de estúdio aprovado pelo ouvido',
    texto:
      'A curva de som de estúdio foi ajustada banda a banda até o Julio aprovar de ouvido. Site e Alexa passaram a ouvir o stream de estúdio, com a curva aplicada na fonte. O Jukebox foi provado. Um ataque de fraude contra os pagamentos foi contido e virou vigilância permanente.',
    pedido: 'Palavra do Julio ao aprovar a curva: "era isso, grava como padrão da rádio".',
  },
  {
    data: '21/12/2026 · madrugada',
    titulo: 'A VM caiu, a rádio voltou — e o ouvido foi medido',
    texto:
      'A VM da rádio desligou de madrugada e foi religada com autostart, com som provado. O mapa auditivo do Julio foi medido frequência a frequência, ele identificou o zumbido constante de 7.902 Hz e nasceu o som de dormir ajustado ao ouvido dele.',
    pedido: 'Decisão do Julio: medir de verdade, tom a tom, sem chute.',
  },
  {
    data: '21/12/2026 · dia',
    titulo: 'Perguntas do Musinho e a Sentinela',
    texto:
      'O site ganhou a seção "Perguntas do Musinho", com perguntas e respostas aprovadas. A física autoral do Julio foi auditada com números: 6 batem, 1 corrigível, 3 não batem. A Sentinela Anti-Golpe entrou em vigia e ganhou selo honesto no site. Uma lei de perdão de débitos do MEI foi descoberta e virou plano com prazo.',
    pedido: 'Regra do Julio: testar antes de aplicar, e nunca afirmar o que não foi provado.',
  },
  {
    data: '21/12/2026 · noite',
    titulo: 'Equalização Ativa de verdade',
    texto:
      'O site ganhou a seção "O Som da Rádio" e a Equalização Ativa real: medição do ambiente em cerca de 8 segundos, só com consentimento, perfis salvos por ambiente (casa, carro) e correção suave sem parar a música. Painel de emissão ao vivo e o botão "Melhorar meu som" na barra do player. O laboratório de transmissão multifrequência entrou no ar.',
    pedido: 'Pedidos do Julio: consentimento como educação ("oi, licença, só vou fazer um trabalhinho aqui"), aba leve e prova antes do ar. Ao testar: "acho que deu certo".',
  },
  {
    data: '21–22/12/2026 · noite',
    titulo: 'As máquinas assumidas: Dell transmitindo, Lenovo do Julio',
    texto:
      'O Lenovo antigo foi ressuscitado pela rede, com a tela no monitor Philips e a caixa de som Neve pareada. O Dell ficou fechado, dedicado só à transmissão, em performance máxima, e a VM da rádio ganhou 4 núcleos. A divulgação do Resgate foi publicada no perfil do Julio. Um teste de FM local com o transmissorzinho no Lenovo foi medido no SDR: sinal fraquinho, de laboratório, que nem chega à porta.',
    pedido: 'Decisão do Julio: "agora a máquina é de vocês, vamos encher a rádio de ouvintes" — sem gastar nada: "lembra, não tem fundos".',
  },
  {
    data: '22/12/2026',
    titulo: 'Trava contra cobrança duplicada',
    texto:
      'A trava de idempotência do Painel OSINT foi aplicada e testada: o mesmo pagamento nunca credita duas vezes. Jukebox, Editor e OSINT com trava completa.',
    pedido: 'Ordem do Julio: "aplica".',
  },
];

export default function Roadmap() {
  return (
    <section id="roadmap" className="scroll-mt-20 py-20 sm:py-28">
      <div className="container-rock">
        <p className="section-eyebrow">Roadmap</p>
        <h2 className="section-title mt-2">NOSSA HISTÓRIA</h2>
        <p className="mt-4 max-w-3xl text-lg text-white/70">
          A <strong className="text-white">Rádio Tatuapé FM, criada por Julio Cesar Campos Machado</strong>,
          é construída em conjunto, pedido a pedido: cada marco abaixo nasceu de uma
          decisão dele e foi provado antes de ir ao ar. Esta é a linha do tempo — do
          site ao Musinho, do som à calibragem, da VM às máquinas.
        </p>

        <ol className="relative mt-12 space-y-8 border-l border-white/10 pl-6 sm:pl-10">
          {MARCOS.map((marco) => (
            <li key={`${marco.data}-${marco.titulo}`} className="relative">
              <span
                aria-hidden="true"
                className="absolute -left-6 top-1 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full border border-rock-gold/60 bg-rock-graphite sm:-left-10"
              >
                <Milestone className="h-3 w-3 text-rock-gold" aria-hidden />
              </span>
              <p className="font-condensed text-sm font-semibold uppercase tracking-wider text-rock-gold">
                {marco.data}
              </p>
              <h3 className="mt-1 font-condensed text-xl tracking-wide text-white">
                {marco.titulo}
              </h3>
              <p className="mt-2 max-w-3xl text-white/70">{marco.texto}</p>
              <p className="mt-2 max-w-3xl text-sm italic text-white/50">{marco.pedido}</p>
            </li>
          ))}
        </ol>

        <p className="mt-12 max-w-3xl text-white/60">
          E segue: um item de cada vez, na ordem da fila, com a rádio no ar o tempo todo.
          Rádio Tatuapé FM, criada por Julio Cesar Campos Machado.
        </p>
      </div>
    </section>
  );
}
