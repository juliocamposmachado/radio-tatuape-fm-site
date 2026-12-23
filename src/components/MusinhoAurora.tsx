import { useEffect, useRef } from 'react';

/**
 * Musinho Aurora (Julio, 2026-12-23): o avatar do DJ Musinho vira uma
 * nuvem de eletricidade tridimensional — partículas de luz numa esfera
 * projetada em 3D, véus de aurora e faíscas, nas cores da casa
 * (vermelho, dourado e azul elétrico sobre escuro). Substitui o
 * robozinho, que o Julio achou "meio incomercial".
 *
 * Estados reais: ouvindo (vibra com a voz de quem fala), pensando
 * (pulso lento enquanto a VM processa), falando (ondula no ritmo da
 * fala dele), descansando (respiração lenta) e vivo (respiração
 * discreta da bolinha flutuante).
 *
 * Leve por desenho: partículas contadas pelo tamanho (menos no
 * celular), pausa com a aba oculta ou fora da tela, quadro parado
 * para quem pede menos movimento.
 */

export type EstadoAurora = 'ouvindo' | 'pensando' | 'falando' | 'descansando' | 'vivo';

type Params = {
  radius: number; rot: number; bright: number; turb: number; veil: number;
  spark: number; famB: number; famG: number; famR: number; breath: number;
};

const ESTADOS: Record<EstadoAurora, Params> = {
  ouvindo:     { radius: 1.0,  rot: 0.30, bright: 1.0,  turb: 0.55, veil: 0.75, spark: 5,   famB: 1.0,  famG: 0.95, famR: 0.8,  breath: 1.5 },
  pensando:    { radius: 0.8,  rot: 0.13, bright: 0.88, turb: 0.28, veil: 1.05, spark: 2,   famB: 1.45, famG: 0.45, famR: 0.3,  breath: 0.9 },
  falando:     { radius: 1.07, rot: 0.4,  bright: 1.18, turb: 0.75, veil: 0.6,  spark: 8,   famB: 0.55, famG: 1.3,  famR: 1.35, breath: 1.8 },
  descansando: { radius: 0.9,  rot: 0.05, bright: 0.42, turb: 0.14, veil: 0.35, spark: 0.6, famB: 0.55, famG: 0.4,  famR: 0.3,  breath: 0.45 },
  vivo:        { radius: 0.96, rot: 0.18, bright: 0.85, turb: 0.38, veil: 0.65, spark: 2.5, famB: 0.95, famG: 0.85, famR: 0.75, breath: 0.85 },
};

const TAU = Math.PI * 2;

function makeSprite(r: number, g: number, b: number) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g2 = c.getContext('2d')!;
  const grad = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.22, `rgba(${r},${g},${b},0.95)`);
  grad.addColorStop(0.55, `rgba(${r},${g},${b},0.32)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  g2.fillStyle = grad;
  g2.fillRect(0, 0, 64, 64);
  return c;
}

type Particula = {
  x: number; y: number; z: number; rf: number; fam: number; phase: number; size: number;
};

export default function MusinhoAurora({
  estado = 'vivo',
  tamanho = 72,
  className = '',
}: {
  estado?: EstadoAurora;
  /** tamanho aproximado em px, só para contar partículas */
  tamanho?: number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const estadoRef = useRef<EstadoAurora>(estado);
  const redesenharRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    estadoRef.current = estado;
    redesenharRef.current?.();
  }, [estado]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
    const smallScreen = window.innerWidth < 640;
    const DPR = Math.min(window.devicePixelRatio || 1, smallScreen ? 1.75 : 2);
    const COUNT =
      tamanho <= 32 ? 180 : smallScreen ? 320 : 480;

    const sprites = [
      makeSprite(53, 182, 255), // azul elétrico
      makeSprite(255, 176, 46), // dourado
      makeSprite(255, 46, 63), // vermelho
    ];

    const particles: Particula[] = [];
    const GA = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < COUNT; i++) {
      const y = 1 - (i / (COUNT - 1)) * 2;
      const rad = Math.sqrt(Math.max(0, 1 - y * y));
      const th = GA * i;
      const zone = (Math.sin(th * 2 + y * 2.4) + 1) / 2;
      let fam = zone < 0.44 ? 0 : zone < 0.74 ? 1 : 2;
      if (Math.random() < 0.1) fam = Math.floor(Math.random() * 3);
      particles.push({
        x: Math.cos(th) * rad,
        y,
        z: Math.sin(th) * rad,
        rf: 0.38 + 0.78 * Math.pow(Math.random(), 0.55),
        fam,
        phase: Math.random() * TAU,
        size: 0.4 + Math.pow(Math.random(), 2.1) * 1.7,
      });
    }

    type Faisca = { x: number; y: number; vx: number; vy: number; life: number; ttl: number };
    const sparks: Faisca[] = [];
    let sparkAcc = 0;
    const spawnSpark = (cx: number, cy: number, R: number, energy: number) => {
      const a = Math.random() * TAU;
      const r0 = R * (0.92 + Math.random() * 0.35);
      const tang = (Math.random() - 0.5) * 1.6;
      const speed = R * (0.55 + Math.random() * 0.9) * (0.6 + energy);
      sparks.push({
        x: cx + Math.cos(a) * r0,
        y: cy + Math.sin(a) * r0 * 0.92,
        vx: (Math.cos(a) - Math.sin(a) * tang) * speed,
        vy: (Math.sin(a) * 0.92 + Math.cos(a) * tang) * speed,
        life: 0,
        ttl: 0.35 + Math.random() * 0.55,
      });
      if (sparks.length > 60) sparks.shift();
    };

    const cur: Params = { ...ESTADOS[estadoRef.current] };
    let W = 72;
    let H = 72;
    let rotY = 0;
    let energy = 0.3;
    const voice = { level: 0, target: 0, next: 0 };

    const resize = () => {
      const cssW = canvas.clientWidth || tamanho;
      const cssH = canvas.clientHeight || tamanho;
      W = Math.max(16, Math.round(cssW * DPR));
      H = Math.max(16, Math.round(cssH * DPR));
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }
      if (reduceMQ.matches) drawStatic();
    };

    const updateVoice = (now: number, dt: number) => {
      const current = estadoRef.current;
      if (current === 'ouvindo' || current === 'falando') {
        if (now >= voice.next) {
          const pauseP = current === 'ouvindo' ? 0.3 : 0.15;
          if (Math.random() < pauseP) {
            voice.target = 0.03;
            voice.next = now + 200 + Math.random() * 480;
          } else {
            voice.target = 0.35 + Math.random() * 0.65;
            voice.next = now + 85 + Math.random() * 175;
          }
        }
      } else {
        voice.target = 0;
      }
      const rate = voice.target > voice.level ? 16 : 8;
      voice.level += (voice.target - voice.level) * (1 - Math.exp(-dt * rate));
    };

    const draw = (t: number, dt: number) => {
      const cx = W / 2;
      const cy = H / 2;
      const unit = Math.min(W, H) / 220;
      const breathe = 1 + 0.022 * Math.sin(t * cur.breath);
      const R = Math.min(W, H) * 0.35 * cur.radius * breathe * (1 + energy * 0.17);

      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';

      // banho de aurora atrás da nuvem
      const wash: Array<[number, number, number, number]> = [
        [53, 182, 255, cur.famB],
        [255, 176, 46, cur.famG],
        [255, 46, 63, cur.famR],
      ];
      for (let wI = 0; wI < 3; wI++) {
        const wa = t * 0.14 + wI * (TAU / 3);
        const wx = cx + Math.cos(wa) * R * 0.55;
        const wy = cy + Math.sin(wa * 1.3) * R * 0.4;
        const wR = R * 1.55;
        const wg = ctx.createRadialGradient(wx, wy, 0, wx, wy, wR);
        const wA = 0.17 * cur.bright * wash[wI][3] * (0.7 + energy * 0.7);
        wg.addColorStop(0, `rgba(${wash[wI][0]},${wash[wI][1]},${wash[wI][2]},${wA.toFixed(3)})`);
        wg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = wg;
        ctx.fillRect(wx - wR, wy - wR, wR * 2, wR * 2);
      }

      // véus de aurora
      const veilColors = ['53,182,255', '255,176,46', '255,46,63', '53,182,255'];
      const passos = tamanho <= 32 ? 40 : 72;
      for (let v = 0; v < 4; v++) {
        const tilt = -0.5 + v * 0.3 + Math.sin(t * 0.11 + v * 2.1) * 0.18;
        const cosT = Math.cos(tilt);
        const sinT = Math.sin(tilt);
        const grad = ctx.createLinearGradient(cx - R * 1.6, cy, cx + R * 1.6, cy);
        const va = 0.1 * cur.veil * cur.bright * (0.7 + energy * 0.7);
        grad.addColorStop(0, `rgba(${veilColors[v]},0)`);
        grad.addColorStop(0.35, `rgba(${veilColors[v]},${va.toFixed(3)})`);
        grad.addColorStop(0.65, `rgba(${veilColors[v]},${(va * 0.85).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${veilColors[v]},0)`);
        ctx.beginPath();
        for (let s = 0; s <= passos; s++) {
          const a = (s / passos) * TAU;
          const rr =
            R *
            (1.08 +
              v * 0.11 +
              0.17 * Math.sin(3 * a + t * (0.7 + v * 0.22) + v * 2.1) +
              energy * 0.11 * Math.sin(5 * a - t * 3.2));
          const ex = Math.cos(a) * rr;
          const ey = Math.sin(a) * rr * 0.42;
          const px = cx + ex * cosT - ey * sinT;
          const py = cy + ex * sinT + ey * cosT;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.strokeStyle = grad;
        ctx.lineWidth = R * 0.075;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }

      // partículas 3D
      rotY += dt * cur.rot * (1 + energy * 0.7);
      const tiltX = 0.42 + 0.1 * Math.sin(t * 0.23);
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(tiltX);
      const sinX = Math.sin(tiltX);
      const F = R * 3.4;
      const famAlpha = [cur.famB, cur.famG, cur.famR];
      const waveSpeed = 1.3 + cur.turb * 2.4;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const wave = Math.sin(p.phase + t * waveSpeed + p.y * 3.1);
        const rr2 = R * p.rf * (1 + cur.turb * 0.085 * wave + energy * 0.2);
        const x0 = p.x * rr2;
        const y0 = p.y * rr2;
        const z0 = p.z * rr2;
        const x1 = x0 * cosY + z0 * sinY;
        const z1 = -x0 * sinY + z0 * cosY;
        const y2 = y0 * cosX - z1 * sinX;
        const z2 = y0 * sinX + z1 * cosX;
        const persp = F / (F + z2);
        const sx = cx + x1 * persp;
        const sy = cy + y2 * persp;
        let front = 0.5 - z2 / (R * 2.6);
        if (front < 0) front = 0;
        else if (front > 1) front = 1;
        let alpha = (0.1 + 0.72 * front) * famAlpha[p.fam] * cur.bright * (0.7 + energy * 0.55);
        if (alpha > 1) alpha = 1;
        if (alpha < 0.015) continue;
        const size = p.size * 9.5 * unit * persp * (0.85 + energy * 0.55);
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprites[p.fam], sx - size / 2, sy - size / 2, size, size);
      }
      ctx.globalAlpha = 1;

      // núcleo
      const coreR = R * 0.62;
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR);
      const coreA = (0.1 + energy * 0.3) * cur.bright;
      core.addColorStop(0, `rgba(255,240,210,${coreA.toFixed(3)})`);
      core.addColorStop(0.5, `rgba(255,176,46,${(coreA * 0.4).toFixed(3)})`);
      core.addColorStop(1, 'rgba(255,176,46,0)');
      ctx.fillStyle = core;
      ctx.fillRect(cx - coreR, cy - coreR, coreR * 2, coreR * 2);

      // faíscas
      sparkAcc += dt * cur.spark * (0.25 + energy * 1.7);
      while (sparkAcc >= 1) {
        sparkAcc -= 1;
        spawnSpark(cx, cy, R, energy);
      }
      ctx.lineCap = 'round';
      for (let j = sparks.length - 1; j >= 0; j--) {
        const sp = sparks[j];
        sp.life += dt;
        if (sp.life >= sp.ttl) {
          sparks.splice(j, 1);
          continue;
        }
        const nx = sp.x + sp.vx * dt;
        const ny = sp.y + sp.vy * dt;
        const fade = 1 - sp.life / sp.ttl;
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y);
        ctx.lineTo(nx, ny);
        ctx.strokeStyle = `rgba(255,232,180,${(0.85 * fade * cur.bright).toFixed(3)})`;
        ctx.lineWidth = Math.max(1, 1.6 * unit);
        ctx.stroke();
        sp.x = nx;
        sp.y = ny;
        sp.vx *= 0.94;
        sp.vy *= 0.94;
      }

      ctx.globalCompositeOperation = 'source-over';
    };

    const drawStatic = () => {
      const alvo = ESTADOS[estadoRef.current];
      (Object.keys(alvo) as Array<keyof Params>).forEach((k) => {
        cur[k] = alvo[k];
      });
      energy =
        estadoRef.current === 'descansando' ? 0.08 : estadoRef.current === 'pensando' ? 0.3 : 0.45;
      draw(12.3, 0);
    };
    redesenharRef.current = () => {
      if (reduceMQ.matches) drawStatic();
    };

    let rafId: number | null = null;
    let lastTs = 0;
    let elapsed = 0;
    let visivel = true;
    const frame = (ts: number) => {
      rafId = requestAnimationFrame(frame);
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      elapsed += dt;

      const alvo = ESTADOS[estadoRef.current];
      const k = 1 - Math.exp(-dt * 2.6);
      (Object.keys(alvo) as Array<keyof Params>).forEach((key) => {
        cur[key] += (alvo[key] - cur[key]) * k;
      });

      updateVoice(ts, dt);
      const current = estadoRef.current;
      let eTarget: number;
      if (current === 'ouvindo' || current === 'falando') eTarget = voice.level;
      else if (current === 'pensando') eTarget = 0.3 + 0.18 * Math.sin(elapsed * 1.5);
      else if (current === 'vivo') eTarget = 0.2 + 0.1 * Math.sin(elapsed * 0.8);
      else eTarget = 0.07 + 0.05 * Math.sin(elapsed * 0.55);
      energy += (eTarget - energy) * (1 - Math.exp(-dt * 9));

      draw(elapsed, dt);
    };
    const start = () => {
      if (rafId !== null || reduceMQ.matches || document.hidden || !visivel) return;
      lastTs = 0;
      rafId = requestAnimationFrame(frame);
    };
    const stop = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
    };
    const onVis = () => {
      if (document.hidden) stop();
      else start();
    };
    const onReduce = () => {
      if (reduceMQ.matches) {
        stop();
        drawStatic();
      } else start();
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(
      (entries) => {
        visivel = entries[0]?.isIntersecting ?? true;
        if (visivel) start();
        else stop();
      },
      { threshold: 0.05 },
    );
    io.observe(canvas);
    document.addEventListener('visibilitychange', onVis);
    reduceMQ.addEventListener?.('change', onReduce);

    resize();
    if (reduceMQ.matches) drawStatic();
    else start();

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      reduceMQ.removeEventListener?.('change', onReduce);
      redesenharRef.current = null;
    };
    // tamanho é fixo por instância; estado muda via ref, sem reiniciar o motor
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tamanho]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
