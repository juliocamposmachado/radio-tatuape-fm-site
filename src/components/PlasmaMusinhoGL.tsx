import { useEffect, useRef, useState } from 'react';
import { usePlayer } from '@/context/PlayerContext';
import PlasmaMusinho, { PLASMA_PARAMS, type DisparoPlasma } from './PlasmaMusinho';

/**
 * Esfera de plasma do DJ Musinho em WebGL (shader) — escolha do
 * Julio em 2026-12-19 21:29.
 *
 * Mesmo modelo físico e mesmos dados reais da versão Canvas 2D
 * (graves disparam, médios dão alcance, agudos ramificam, cor do
 * humor, diário de disparos via evento `musinho:disparo`). A
 * diferença é o motor: a GPU calcula cada pixel do plasma com um
 * fragment shader de ruído em crista (ridged fbm) em coordenadas
 * polares — campo contínuo, brilho mais liso, CPU quase livre.
 * Sem biblioteca: WebGL puro (~3 kB), sem Three.js.
 *
 * Se o aparelho não tiver WebGL (ou o contexto cair), assume a
 * versão Canvas 2D automaticamente — o ouvinte nunca vê buraco.
 * Saúde da aba: canvas de 64px (interno ≤96px), ~20fps, pausa com
 * a aba oculta, antialias desligado, um contexto por vez.
 */

const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

const FRAG = `
precision mediump float;
uniform float uTime;
uniform vec2 uRes;
uniform vec3 uColor;
uniform float uLow;
uniform float uMid;
uniform float uHigh;
uniform float uFlash;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){
  vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
float fbm(vec2 p){
  float v=0.;float a=.5;
  for(int i=0;i<4;i++){v+=a*noise(p);p*=2.03;a*=.5;}
  return v;
}
void main(){
  vec2 p=(gl_FragCoord.xy*2.-uRes)/uRes.y;
  float r=length(p);
  float ang=atan(p.y,p.x);
  float t=uTime;
  vec2 dom=vec2(cos(ang),sin(ang))*2.6
    +vec2(r*3.2-t*(.7+uMid*1.4),r*2.1+t*.23);
  float n=fbm(dom);
  float fil=pow(clamp(1.-abs(n*2.-1.),0.,1.),5.+uHigh*7.);
  float fil2=pow(clamp(1.-abs(fbm(dom*2.7+3.1)*2.-1.),0.,1.),9.)*uHigh;
  float alcance=smoothstep(1.02,.25,r)*(.45+.55*uMid)+smoothstep(.35,.0,r)*.6;
  float energia=(fil*1.15+fil2*.8)*alcance*(.55+uLow*.7+uFlash*.9);
  vec3 fundo=mix(vec3(.02,.03,.10),vec3(.07,.10,.30),smoothstep(1.,0.,r));
  vec3 col=fundo+uColor*energia+vec3(.85,.93,1.)*pow(energia,2.2)*.8;
  float nucleo=exp(-r*r*(16.-uLow*7.-uFlash*4.));
  col+=vec3(1.)*nucleo*.9+uColor*nucleo*.6;
  float aro=smoothstep(.035,.0,abs(r-.985));
  col+=uColor*aro*.9;
  float refl=smoothstep(.5,.95,sin(ang-2.2))*smoothstep(.10,.0,abs(r-.86));
  col+=vec3(1.)*refl*.18;
  col*=smoothstep(1.03,.99,r);
  gl_FragColor=vec4(col,1.);
}`;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

function hexRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [0.22, 0.74, 0.97];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export default function PlasmaMusinhoGL({
  cor,
  pensando = false,
  className = '',
}: {
  cor: string;
  pensando?: boolean;
  className?: string;
}) {
  const { status, getBandEnergy } = usePlayer();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fallback, setFallback] = useState(false);
  const statusRef = useRef(status);
  statusRef.current = status;
  const corRef = useRef(cor);
  corRef.current = cor;
  const pensandoRef = useRef(pensando);
  pensandoRef.current = pensando;

  useEffect(() => {
    if (fallback) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const size = 64;
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);

    const gl = canvas.getContext('webgl', {
      antialias: false,
      alpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'low-power',
    }) as WebGLRenderingContext | null;
    if (!gl) {
      setFallback(true);
      return undefined;
    }

    const aoPerderContexto = (e: Event) => {
      e.preventDefault();
      setFallback(true);
    };
    canvas.addEventListener('webglcontextlost', aoPerderContexto);

    const compilar = (tipo: number, fonte: string) => {
      const s = gl.createShader(tipo);
      if (!s) return null;
      gl.shaderSource(s, fonte);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = compilar(gl.VERTEX_SHADER, VERT);
    const fs = compilar(gl.FRAGMENT_SHADER, FRAG);
    const prog = gl.createProgram();
    if (!vs || !fs || !prog) {
      setFallback(true);
      return undefined;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      setFallback(true);
      return undefined;
    }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const U: Record<string, WebGLUniformLocation | null> = {};
    ['uTime', 'uRes', 'uColor', 'uLow', 'uMid', 'uHigh', 'uFlash'].forEach((n) => {
      U[n] = gl.getUniformLocation(prog, n);
    });
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.uRes, canvas.width, canvas.height);

    const suave = { low: 0, mid: 0, high: 0 };
    let flash = 0;
    let ultimoDisparo = 0;
    let raf = 0;
    let frame = 0;

    const desenhar = (t: number) => {
      const tocando = statusRef.current === 'playing';
      let alvo = { low: 0.05 + 0.03 * Math.sin(t * 0.0016), mid: 0.12, high: 0.05 };
      if (tocando) {
        const e = getBandEnergy();
        if (e) {
          alvo = {
            low: clamp01(e.low / 180),
            mid: clamp01(e.mid / 150),
            high: clamp01(e.high / 110),
          };
        }
      }
      (['low', 'mid', 'high'] as const).forEach((k) => {
        const taxa = alvo[k] > suave[k] ? 0.5 : 0.12;
        suave[k] += (alvo[k] - suave[k]) * taxa;
      });
      const { low, mid, high } = suave;

      if (
        tocando &&
        low > PLASMA_PARAMS.limiarRuptura &&
        t - ultimoDisparo > PLASMA_PARAMS.cooldownMs
      ) {
        ultimoDisparo = t;
        flash = 1;
        const detalhe: DisparoPlasma = {
          graves: low,
          medios: mid,
          agudos: high,
          alcance: 0.5 + 0.5 * mid,
          ramos: Math.round(high * 4),
          ts: Date.now(),
        };
        window.dispatchEvent(new CustomEvent('musinho:disparo', { detail: detalhe }));
      }
      flash *= 0.9;

      const [r, g, b] = hexRgb(corRef.current);
      const velocidade = pensandoRef.current ? 1.7 : 1;
      gl.uniform1f(U.uTime, (t * 0.001) % 3600 * velocidade);
      gl.uniform3f(U.uColor, r, g, b);
      gl.uniform1f(U.uLow, low);
      gl.uniform1f(U.uMid, mid);
      gl.uniform1f(U.uHigh, high);
      gl.uniform1f(U.uFlash, flash);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduzido) {
      desenhar(0);
    } else {
      const tick = (t: number) => {
        raf = requestAnimationFrame(tick);
        if (document.hidden || ++frame % 3 !== 0) return; // ~20fps
        desenhar(t);
      };
      raf = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('webglcontextlost', aoPerderContexto);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, [fallback, getBandEnergy]);

  if (fallback) {
    return <PlasmaMusinho cor={cor} pensando={pensando} className={className} />;
  }
  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width: '100%', height: '100%' }}
      aria-hidden="true"
      data-plasma-musinho="webgl"
    />
  );
}
