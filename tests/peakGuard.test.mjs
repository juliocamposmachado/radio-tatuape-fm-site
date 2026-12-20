// Testes da lógica de proteção do mapa acústico (peakGuard).
// Rodar: node --experimental-strip-types tests/peakGuard.test.mjs
import {
  aplicarCorrecao,
  correcaoEq,
  detectarAnomalias,
  tetosEq,
} from '../src/lib/peakGuard.ts';

let ok = 0;
let fail = 0;
const t = (nome, cond) => {
  if (cond) {
    ok += 1;
    console.log('OK', nome);
  } else {
    fail += 1;
    console.log('FALHA', nome);
  }
};

// Tweeter fraco: agudos 22 dB abaixo dos médios.
const respT = Array.from({ length: 24 }, (_, i) => (i < 18 ? -40 : -62));
const anT = detectarAnomalias(respT);
t('detecta tweeter-fraco', anT.some((a) => a.tipo === 'tweeter-fraco'));
t('teto 8 kHz = 0 (tweeter sofrendo)', tetosEq(anT)[3] === 0);
t('correção 8 kHz <= 0', correcaoEq(respT, anT)[3] <= 0);

// Woofer fraco: graves 22 dB abaixo dos médios.
const respW = Array.from({ length: 24 }, (_, i) => (i < 6 ? -62 : -40));
const anW = detectarAnomalias(respW);
t('detecta woofer-fraco', anW.some((a) => a.tipo === 'woofer-fraco'));
t('teto 120 Hz <= 0 (woofer sofrendo)', tetosEq(anW)[0] <= 0);
t('correção 120 Hz <= 0', correcaoEq(respW, anW)[0] <= 0);

// Excesso de subgrave (~45 Hz): corte protetivo no filtro mais próximo.
const respE = Array.from({ length: 24 }, (_, i) => (i === 0 ? -25 : -40));
const anE = detectarAnomalias(respE);
t('detecta banda-excesso ~45 Hz', anE.some((a) => a.tipo === 'banda-excesso'));
t('corte -4 no filtro de 120 Hz', tetosEq(anE)[0] === -4);
t('correção 120 Hz <= -4', correcaoEq(respE, anE)[0] <= -4);

// Banda fraca isolada: teto de boost limitado.
const respF = Array.from({ length: 24 }, (_, i) => (i === 12 ? -60 : -40));
const anF = detectarAnomalias(respF);
t('detecta banda-fraca', anF.some((a) => a.tipo === 'banda-fraca'));
t('teto da banda fraca <= +2', Math.min(...tetosEq(anF)) <= 2);

// Resposta plana: nenhuma anomalia, correção ~0.
const respS = Array.from({ length: 24 }, () => -40);
t('saudável sem anomalias', detectarAnomalias(respS).length === 0);
t('correção saudável ~0', correcaoEq(respS, []).every((g) => Math.abs(g) <= 0.1));

// Guardas de entrada vazia.
t('correcaoEq vazio devolve zeros', JSON.stringify(correcaoEq([], [])) === '[0,0,0,0]');
t('aplicarCorrecao sem filtros devolve a resposta', aplicarCorrecao([1, 2], [], []).length === 2);

// Total preset + pessoal respeita o teto (preset +5 no 8 kHz, tweeter sofrendo).
const total = Math.min(12, tetosEq(anT)[3], 5 + correcaoEq(respT, anT)[3]);
t('total com preset respeita teto 0', total <= 0);

console.log(`RESULTADO ${ok} ok, ${fail} falhas`);
process.exit(fail ? 1 : 0);
