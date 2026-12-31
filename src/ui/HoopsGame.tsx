import { useEffect, useRef, useState } from 'react';
import { actions } from '../state/store';
import {
  HOOP, HOOP_ATTEMPTS, hoopBallAt, hoopPowerFor, hoopSpotFor, launchHoop, hoopStep, type HoopBall,
} from '../game/minigames/hoops';

// Barangay shoot-out: five attempts, real arcs, rim bounces and swishes.
export function HoopsGame(): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ball = useRef<HoopBall>(hoopBallAt(0));
  const attempt = useRef(0);
  const made = useRef(0);
  const swishes = useRef(0);
  const trail = useRef<{ x: number; y: number }[]>([]);
  const aiming = useRef<{ x: number; y: number } | null>(null);
  const done = useRef(false);
  const [hud, setHud] = useState({ attempt: 1, made: 0, label: hoopSpotFor(0).label });
  const [msg, setMsg] = useState('I-drag mula sa bola — ang lakas at anggulo mo ang tira.');

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    let last = performance.now();

    const draw = (): void => {
      ctx.fillStyle = '#5c3d24'; // court floor
      ctx.fillRect(0, 0, 520, 360);
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      for (let y = 20; y < 360; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(520, y);
        ctx.stroke();
      }
      // 3pt arc hint
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(hoopSpotFor(2).x, hoopSpotFor(2).y, 26, 0, Math.PI * 2);
      ctx.stroke();
      // backboard + pole
      ctx.fillStyle = '#8a8f98';
      ctx.fillRect(HOOP.boardX, HOOP.boardTop, 8, HOOP.boardBot - HOOP.boardTop);
      ctx.fillRect(HOOP.boardX + 8, HOOP.rimY - 4, 14, 8);
      // hoop
      ctx.strokeStyle = '#e8622e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(HOOP.rimX - HOOP.rimR, HOOP.rimY);
      ctx.lineTo(HOOP.rimX + HOOP.rimR, HOOP.rimY);
      ctx.stroke();
      // net
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      for (let i = 0; i <= 4; i++) {
        const x = HOOP.rimX - HOOP.rimR + (i * HOOP.rimR * 2) / 4;
        ctx.beginPath();
        ctx.moveTo(x, HOOP.rimY);
        ctx.lineTo(HOOP.rimX + (x - HOOP.rimX) * 0.4, HOOP.rimY + 22);
        ctx.stroke();
      }
      // trail
      for (const [i, p] of trail.current.entries()) {
        ctx.fillStyle = `rgba(255,255,255,${0.05 + (i / trail.current.length) * 0.2})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // aim guide
      const b = ball.current;
      if (aiming.current && !b.flying) {
        const ang = Math.atan2(aiming.current.y - b.y, aiming.current.x - b.x);
        const dist = Math.hypot(aiming.current.x - b.x, aiming.current.y - b.y);
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x + Math.cos(ang) * dist * 0.5, b.y + Math.sin(ang) * dist * 0.5);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(242,193,78,0.8)';
        ctx.fillRect(10, 340, Math.min(200, hoopPowerFor(dist) / 3), 8);
      }
      // ball
      ctx.fillStyle = '#e88a3a';
      ctx.beginPath();
      ctx.arc(b.x, b.y, HOOP.ballR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#171717';
      ctx.beginPath();
      ctx.arc(b.x, b.y, HOOP.ballR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(b.x - HOOP.ballR, b.y);
      ctx.lineTo(b.x + HOOP.ballR, b.y);
      ctx.stroke();
    };

    const nextBall = (): void => {
      attempt.current += 1;
      if (attempt.current >= HOOP_ATTEMPTS) {
        done.current = true;
        window.setTimeout(() => actions.finishHoops(made.current, swishes.current), 900);
        return;
      }
      ball.current = hoopBallAt(attempt.current);
      trail.current = [];
      setHud({ attempt: attempt.current + 1, made: made.current, label: hoopSpotFor(attempt.current).label });
    };

    const frame = (now: number): void => {
      const dt = Math.min(30, now - last) / 1000;
      last = now;
      const b = ball.current;
      if (b.flying) {
        const sub = 4;
        for (let i = 0; i < sub; i++) {
          const r = hoopStep(b, dt / sub);
          if (r.scored) {
            made.current += 1;
            if (r.swish) swishes.current += 1;
            setMsg(r.swish ? 'SWISH! Walang rim, puro pader ng ipin. 🏀' : 'Pasok! Medyo nag-bounce pa sa rim.');
            setHud({ attempt: attempt.current + 1, made: made.current, label: hoopSpotFor(attempt.current).label });
            window.setTimeout(nextBall, 700);
            break;
          }
          if (r.missed) {
            setMsg(b.touchedRim ? 'Rim out! Halos pasok — ulit sa susunod.' : 'Hangin lang — next tira.');
            window.setTimeout(nextBall, 700);
            break;
          }
        }
        if (b.flying) trail.current.push({ x: b.x, y: b.y });
        if (trail.current.length > 80) trail.current.shift();
      }
      draw();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const toCanvas = (e: PointerEvent): { x: number; y: number } => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * 520, y: ((e.clientY - r.top) / r.height) * 360 };
    };
    const down = (e: PointerEvent): void => {
      if (done.current || ball.current.flying) return;
      aiming.current = toCanvas(e);
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent): void => {
      if (aiming.current) aiming.current = toCanvas(e);
    };
    const up = (): void => {
      const a = aiming.current;
      aiming.current = null;
      const b = ball.current;
      if (!a || done.current || b.flying) return;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist < 14) return;
      launchHoop(b, Math.atan2(a.y - b.y, a.x - b.x), hoopPowerFor(dist));
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" role="dialog" aria-label="Basketball shoot-out">
      <div className="w-full max-w-[560px] rounded-xl border border-white/10 bg-[#16241d] p-3 shadow-2xl">
        <header className="mb-2 flex items-center justify-between text-xs">
          <span className="font-bold text-amber-200">🏀 Shoot-out · 5 tira — perfect 5/5 = ₱50 mula sa tambays</span>
          <span className="text-white/70">#{hud.attempt}/{HOOP_ATTEMPTS} · {hud.label} · pasok {hud.made}</span>
        </header>
        <canvas
          ref={canvasRef}
          width={520}
          height={360}
          className="w-full touch-none rounded-lg"
          style={{ aspectRatio: '520/360' }}
        />
        <p className="mt-2 min-h-[18px] text-xs text-white/70">{msg}</p>
        <button
          className="mt-1 text-[11px] text-white/40 underline"
          onClick={() => actions.closeMinigame()}
        >
          Umalis sa court (consumes the session)
        </button>
      </div>
    </div>
  );
}
