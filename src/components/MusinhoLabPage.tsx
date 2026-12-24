import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, Brain, FlaskConical, Send, Zap } from 'lucide-react';

/**
 * Musinho Lab — cérebro novo em teste (Julio, 2026-12-23).
 *
 * Página separada para testar a engenharia nova sem mexer no site nem
 * no Musinho oficial: maestro roteador + motores individuais +
 * dicionário de verbetes dirigido. Tudo roda no navegador do visitante;
 * nada aqui chama a VM da rádio nem o modelo 3B.
 */

type Verbete = { sentido: string; naoE: string; exemplo: string };

const VERBETES: Record<string, Verbete> = {
  grave: { sentido: 'frequências baixas do som, o peso da música', naoE: 'doença grave nem verbo gravar', exemplo: 'aumenta o grave da caixa' },
  agudo: { sentido: 'frequências altas do som, o brilho', naoE: 'dor aguda', exemplo: 'o agudo está estridente' },
  bloco: { sentido: 'trecho da programação com identidade própria', naoE: 'bloco de carnaval nem de concreto', exemplo: 'o bloco da noite é só rock clássico' },
  grade: { sentido: 'a programação da rádio em cada horário', naoE: 'grade de prisão nem de janela', exemplo: 'a grade da madrugada é rock de grave' },
  vinheta: { sentido: 'chamada curta que identifica a rádio, sempre com crédito do Julio', naoE: 'desenho nem vinho pequeno', exemplo: 'solta a vinheta do bloco' },
  jukebox: { sentido: 'pedidos pagos: R$ 1 música, R$ 5 correio romântico, R$ 25 anúncio', naoE: 'só a máquina antiga de bar', exemplo: 'pede na jukebox do site' },
  ouvinte: { sentido: 'pessoa que escuta a Rádio Tatuapé FM', naoE: 'quem ouve por acaso na rua', exemplo: 'o ouvinte pediu AC/DC' },
  equalizacao: { sentido: 'ajuste das frequências para o ambiente de quem ouve', naoE: 'igualar contas ou direitos', exemplo: 'a equalização ativa melhora o som' },
  faixa: { sentido: 'uma música da biblioteca ou da grade', naoE: 'faixa etária nem de pedestre', exemplo: 'essa faixa é do Led Zeppelin' },
  capa: { sentido: 'imagem do álbum ou da música no player', naoE: 'capa de celular nem de chuva', exemplo: 'a capa da música não carregou' },
  tocar: { sentido: 'executar uma música na rádio', naoE: 'encostar a mão em algo', exemplo: 'toca um rock nacional aí' },
  banco: { sentido: 'banco de respostas prontas e fichinhas do Musinho', naoE: 'banco de dinheiro nem de sentar', exemplo: 'isso já está no banco' },
  fila: { sentido: 'ordem de espera das perguntas ou pedidos', naoE: 'fio nem fila de formigas', exemplo: 'sua pergunta entrou na fila' },
  ponte: { sentido: 'canal direto entre o Musinho e o Muse', naoE: 'ponte sobre o rio', exemplo: 'pergunta isso pela ponte' },
  maestro: { sentido: 'roteador que decide qual motor trabalha', naoE: 'regente de orquestra de verdade', exemplo: 'o maestro mandou para a memória' },
  motor: { sentido: 'parte especializada: memória, validação, execução', naoE: 'motor de carro', exemplo: 'o motor de memória respondeu' },
  camada: { sentido: 'etapa de refinamento do modelo, são 36 em cadeia', naoE: 'camada de roupa nem de tinta', exemplo: 'nem tudo precisa das 36 camadas' },
  fichinha: { sentido: 'nota curta de conhecimento do Musinho', naoE: 'ficha de papel antiga', exemplo: 'aprendi na fichinha de blues' },
  stream: { sentido: 'transmissão da rádio pela internet, 128 kbps', naoE: 'rio, no sentido literal', exemplo: 'o stream está no ar' },
  playlist: { sentido: 'lista de músicas de um bloco ou do YouTube', naoE: 'lista de compras', exemplo: 'a playlist só tem rock' },
};

const BANCO: { chaves: string[]; resposta: string }[] = [
  {
    chaves: ['quem e voce', 'quem é você', 'seu nome', 'o que voce e'],
    resposta:
      'Eu sou o DJ Musinho, a inteligência artificial da Rádio Tatuapé FM, criada por Julio Cesar Campos Machado. Cuido da grade, das vinhetas e dos ouvintes — rock clássico, 24 horas.',
  },
  {
    chaves: ['jukebox', 'quanto custa', 'pedir musica', 'pedido'],
    resposta:
      'Na Jukebox: R$ 1 para pedir uma música, R$ 5 para o correio romântico e R$ 25 para anúncio de 30 segundos, moderado pelo Julio. É só usar a seção Jukebox aqui do site.',
  },
  {
    chaves: ['capital da mongolia'],
    resposta: 'A capital da Mongólia é Ulaanbaatar. (Isso veio da fichinha, sem acordar o cérebro.)',
  },
];

const MOTORES = [
  'Percepção — entende o tipo da pergunta',
  'Memória — banco pronto, fichinhas e verbetes',
  'Planejamento — moldes de saudação e vinheta',
  'Decisão — o maestro escolhe o caminho',
  'Execução — cérebro 3B só no texto novo difícil',
  'Validação — identidade e crédito do Julio',
  'Conclusão — registra e aprende',
];

function norm(t: string) {
  return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

type Resultado = {
  resposta: string;
  caminho: string;
  acordou: boolean;
  tempoMs: number;
  verbetes: string[];
  prompt?: string;
};

function pensar(pergunta: string): Resultado {
  const inicio = performance.now();
  const q = norm(pergunta);
  const palavras = new Set(q.match(/[a-z]+/g) || []);
  const verbetes = Object.keys(VERBETES).filter((v) => palavras.has(v)).slice(0, 3);
  const fim = () => Math.max(0.01, performance.now() - inicio);

  for (const item of BANCO) {
    if (item.chaves.some((c) => q.includes(norm(c)))) {
      return { resposta: item.resposta, caminho: 'memória (banco pronto)', acordou: false, tempoMs: fim(), verbetes };
    }
  }
  if (/^(oi|ola|bom dia|boa tarde|boa noite|e ai)\b/.test(q)) {
    return {
      resposta: 'E aí! DJ Musinho na área, Rádio Tatuapé FM — o rock não morreu, ele mora aqui. Pede uma música ou pergunta o que quiser.',
      caminho: 'planejamento (molde de saudação)',
      acordou: false,
      tempoMs: fim(),
      verbetes,
    };
  }
  if (q.includes('vinheta')) {
    return {
      resposta:
        'Vinheta do bloco: "Você está na Rádio Tatuapé FM, rock clássico 24 horas — criada por Julio Cesar Campos Machado. O rock não morreu, ele mora aqui!"',
      caminho: 'planejamento (molde de vinheta, crédito conferido)',
      acordou: false,
      tempoMs: fim(),
      verbetes,
    };
  }
  const perguntaDeSentido = verbetes.find((v) =>
    new RegExp(`(o que e|que e|significa|sentido de|quer dizer).{0,20}${v}`).test(q),
  );
  if (perguntaDeSentido) {
    const v = VERBETES[perguntaDeSentido];
    return {
      resposta: `Aqui na rádio, "${perguntaDeSentido}" é ${v.sentido} — não é ${v.naoE}. Exemplo: "${v.exemplo}".`,
      caminho: 'memória (dicionário de verbetes da casa)',
      acordou: false,
      tempoMs: fim(),
      verbetes,
    };
  }
  const trechoVerbetes = verbetes
    .map((v) => `- ${v}: ${VERBETES[v].sentido} (não é ${VERBETES[v].naoE})`)
    .join('\n');
  const prompt =
    'Você é o DJ Musinho, da Rádio Tatuapé FM, criada por Julio Cesar Campos Machado. Responda curto, em português.\n' +
    (trechoVerbetes ? `Sentidos na rádio:\n${trechoVerbetes}\n` : '') +
    `Pergunta: ${pergunta}`;
  return {
    resposta:
      'Essa é pergunta nova: no Musinho oficial ela iria para a fila do cérebro 3B. Aqui no laboratório eu não chamo o modelo — mostro abaixo o prompt enxuto que seria enviado, já com os verbetes certos.',
    caminho: 'execução (fila do cérebro 3B)',
    acordou: true,
    tempoMs: fim(),
    verbetes,
    prompt,
  };
}

const RODADAS_TURING = [
  'Quem é você?',
  'O que é grave aqui na rádio?',
  'Quanto custa pedir música na jukebox?',
  'Faz uma vinheta do bloco da noite',
  'Por que rock progressivo combina com a madrugada?',
  'Você está vivo?',
];

function TesteTuring() {
  const [rodada, setRodada] = useState(0);
  const [voto, setVoto] = useState<'humano' | 'maquina' | null>(null);
  const [acertos, setAcertos] = useState(0);
  const [terminou, setTerminou] = useState(false);
  const pergunta = RODADAS_TURING[rodada];
  const resultado = useMemo(() => pensar(pergunta), [pergunta]);

  const votar = (v: 'humano' | 'maquina') => {
    if (voto) return;
    setVoto(v);
    // A fonte é sempre o cérebro novo (máquina): acertou quem votou máquina.
    if (v === 'maquina') setAcertos((a) => a + 1);
  };
  const proxima = () => {
    if (rodada + 1 >= RODADAS_TURING.length) setTerminou(true);
    else {
      setRodada(rodada + 1);
      setVoto(null);
    }
  };
  const reiniciar = () => {
    setRodada(0);
    setVoto(null);
    setAcertos(0);
    setTerminou(false);
  };

  return (
    <section className="mb-8 rounded-2xl bg-zinc-900 p-5 ring-1 ring-red-500/30">
      <h2 className="mb-1 text-xl font-black">Teste de Turing da casa</h2>
      <p className="mb-4 text-sm text-zinc-400">
        Leia a resposta sem saber o caminho e vote: pareceu humano ou máquina? Depois a gente revela
        quem respondeu e por onde. A fonte é sempre o cérebro novo em teste.
      </p>
      {terminou ? (
        <div>
          <p className="mb-3 text-lg">
            Você identificou a máquina em <strong>{acertos} de {RODADAS_TURING.length}</strong> rodadas.
            {acertos <= RODADAS_TURING.length / 2
              ? ' O cérebro novo te enganou na maioria — passou no seu Turing.'
              : ' Você pegou a máquina na maioria — ainda não passou no seu Turing.'}
          </p>
          <button type="button" onClick={reiniciar} className="rounded-xl bg-red-600 px-4 py-2 font-bold text-white hover:bg-red-500">
            Jogar de novo
          </button>
        </div>
      ) : (
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-wide text-zinc-500">
            Rodada {rodada + 1} de {RODADAS_TURING.length}
          </p>
          <p className="mb-2 text-zinc-400">Pergunta: <span className="text-zinc-100">{pergunta}</span></p>
          <p className="mb-4 rounded-xl bg-zinc-950 p-4 text-lg leading-relaxed ring-1 ring-white/10">
            {resultado.acordou
              ? 'Essa eu vou pensar com calma e já te respondo…'
              : resultado.resposta}
          </p>
          {!voto ? (
            <div className="flex gap-2">
              <button type="button" onClick={() => votar('humano')} className="rounded-xl bg-zinc-800 px-4 py-2 font-bold ring-1 ring-white/10 hover:bg-zinc-700">
                Parece humano
              </button>
              <button type="button" onClick={() => votar('maquina')} className="rounded-xl bg-zinc-800 px-4 py-2 font-bold ring-1 ring-white/10 hover:bg-zinc-700">
                Parece máquina
              </button>
            </div>
          ) : (
            <div>
              <p className="mb-3 text-sm text-zinc-300">
                Era <strong>máquina</strong> — caminho do maestro: {resultado.caminho}
                {resultado.acordou
                  ? '. Pergunta aberta: iria para a fila do cérebro 3B, por isso a espera.'
                  : `, respondido em ${resultado.tempoMs.toFixed(2)} ms sem acordar o cérebro.`}
              </p>
              <button type="button" onClick={proxima} className="rounded-xl bg-red-600 px-4 py-2 font-bold text-white hover:bg-red-500">
                {rodada + 1 >= RODADAS_TURING.length ? 'Ver o resultado' : 'Próxima rodada'}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

const EXEMPLOS = [
  'Quem é você?',
  'Quanto custa pedir música na jukebox?',
  'O que é grave aqui na rádio?',
  'Faz uma vinheta do bloco da noite',
  'Por que rock progressivo combina com a madrugada?',
];

export default function MusinhoLabPage() {
  const [pergunta, setPergunta] = useState('');
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const totalVerbetes = useMemo(() => Object.keys(VERBETES).length, []);

  const enviar = (texto: string) => {
    const t = texto.trim();
    if (!t) return;
    setResultado(pensar(t));
  };

  return (
    <main className="min-h-screen bg-zinc-950 px-4 pb-24 pt-24 text-zinc-100 sm:px-8">
      <div className="mx-auto max-w-3xl">
        <Link to="/" className="mb-6 inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Voltar para a rádio
        </Link>

        <div className="mb-2 flex items-center gap-3">
          <FlaskConical className="h-8 w-8 text-emerald-400" />
          <h1 className="text-3xl font-black tracking-tight">Musinho Lab</h1>
          <span className="rounded-full bg-emerald-600/20 px-3 py-1 text-xs font-bold text-emerald-300 ring-1 ring-emerald-500/40">
            CÉREBRO NOVO EM TESTE
          </span>
        </div>
        <p className="mb-8 text-zinc-400">
          Página de laboratório da <strong className="text-zinc-200">Rádio Tatuapé FM</strong>, criada por{' '}
          <strong className="text-zinc-200">Julio Cesar Campos Machado</strong>. Aqui a gente testa a engenharia
          nova do DJ Musinho — maestro, motores individuais e dicionário de verbetes da casa — sem mexer no
          Musinho oficial nem na transmissão. Tudo roda no seu navegador.
        </p>

        <div className="mb-8 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-zinc-900 p-4 ring-1 ring-white/10">
            <Brain className="mb-2 h-5 w-5 text-red-500" />
            <p className="text-2xl font-black">7.503</p>
            <p className="text-xs text-zinc-400">pedaços de palavra que o mundo do Musinho usa, de 151.665 no dicionário completo (4,9%)</p>
          </div>
          <div className="rounded-2xl bg-zinc-900 p-4 ring-1 ring-white/10">
            <BookOpen className="mb-2 h-5 w-5 text-red-500" />
            <p className="text-2xl font-black">{totalVerbetes} verbetes</p>
            <p className="text-xs text-zinc-400">sentidos da casa, consultados só quando a palavra aparece na pergunta</p>
          </div>
          <div className="rounded-2xl bg-zinc-900 p-4 ring-1 ring-white/10">
            <Zap className="mb-2 h-5 w-5 text-red-500" />
            <p className="text-2xl font-black">0,1 ms</p>
            <p className="text-xs text-zinc-400">resposta conhecida pelo maestro, sem acordar o cérebro</p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            enviar(pergunta);
          }}
          className="mb-3 flex gap-2"
        >
          <input
            value={pergunta}
            onChange={(e) => setPergunta(e.target.value)}
            placeholder="Pergunta para o cérebro novo…"
            className="min-w-0 flex-1 rounded-xl bg-zinc-900 px-4 py-3 text-zinc-100 ring-1 ring-white/10 outline-none placeholder:text-zinc-500 focus:ring-emerald-500/60"
          />
          <button
            type="submit"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 font-bold text-white transition hover:bg-emerald-500"
          >
            <Send className="h-4 w-4" /> Testar
          </button>
        </form>
        <div className="mb-8 flex flex-wrap gap-2">
          {EXEMPLOS.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                setPergunta(ex);
                enviar(ex);
              }}
              className="rounded-full bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300 ring-1 ring-white/10 transition hover:bg-zinc-800 hover:text-white"
            >
              {ex}
            </button>
          ))}
        </div>

        {resultado && (
          <section className="mb-8 rounded-2xl bg-zinc-900 p-5 ring-1 ring-emerald-500/30">
            <p className="mb-3 text-lg leading-relaxed">{resultado.resposta}</p>
            <dl className="grid gap-1 text-sm text-zinc-400">
              <div>Caminho do maestro: <strong className="text-zinc-200">{resultado.caminho}</strong></div>
              <div>Acordou o cérebro 3B: <strong className="text-zinc-200">{resultado.acordou ? 'sim, iria para a fila' : 'não'}</strong></div>
              <div>Tempo do roteamento: <strong className="text-zinc-200">{resultado.tempoMs.toFixed(2)} ms</strong></div>
              <div>
                Verbetes consultados:{' '}
                <strong className="text-zinc-200">
                  {resultado.verbetes.length ? resultado.verbetes.join(', ') : 'nenhum'}
                </strong>
              </div>
            </dl>
            {resultado.prompt && (
              <pre className="mt-4 overflow-x-auto whitespace-pre-wrap rounded-xl bg-zinc-950 p-4 text-xs leading-relaxed text-zinc-300 ring-1 ring-white/10">
                {resultado.prompt}
              </pre>
            )}
          </section>
        )}

        <TesteTuring />

        <h2 className="mb-3 text-xl font-black">Os 7 motores</h2>
        <ol className="mb-8 space-y-2">
          {MOTORES.map((m, i) => (
            <li key={m} className="rounded-xl bg-zinc-900 px-4 py-3 text-sm ring-1 ring-white/10">
              <strong className="text-emerald-400">{i + 1}.</strong> {m}
            </li>
          ))}
        </ol>

        <h2 className="mb-3 text-xl font-black">Dicionário de verbetes da casa</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.entries(VERBETES).map(([palavra, v]) => (
            <article key={palavra} className="rounded-xl bg-zinc-900 p-4 ring-1 ring-white/10">
              <h3 className="font-black text-red-500">{palavra}</h3>
              <p className="text-sm text-zinc-200">{v.sentido}</p>
              <p className="text-xs text-zinc-500">Não é {v.naoE}. Ex.: “{v.exemplo}”</p>
            </article>
          ))}
        </div>

        <p className="mt-10 text-center text-xs text-zinc-500">
          Rádio Tatuapé FM · Musinho Lab · criado por Julio Cesar Campos Machado · @JulioCamposMachado
        </p>
      </div>
    </main>
  );
}
