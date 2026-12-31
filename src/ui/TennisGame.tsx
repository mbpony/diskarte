import { useEffect, useRef, useState } from 'react';
import { actions } from '../state/store';
import { TENNIS, newTennis, playerSwing, tennisDone, tennisStep, type TennisState } from '../game/minigames/tennis';

// Ilog Court tennis: real bounces, real IN/OUT calls — hulaan mo kung lalabas!
export function TennisGame(): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const state = useRef<TennisState>(newTennis(Math.random()));
  const puffs = useRef<{ x: number; y: number; t: number }[]>([]);
  const [hud, setHud] = useState({ you: 0, them: 0 });
  const [msg, setMsg] = useState('Serve ni Berto — maghanda!');
  const done = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    let last = performance.now();

    const draw = (): void => {
      const s = state.current;
      ctx.fillStyle = '#2e6d4f'; // hard court green
      ctx.fillRect(0, 0, TENNIS.width, TENNIS.groundY);
      ctx.fillStyle = '#c9762f';
      ctx.fillRect(0, TENNIS.groundY, TENNIS.width, TENNIS.height - TENNIS.groundY);
      // baselines
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      for (const bx of [TENNIS.nearBaseX, TENNIS.farBaseX]) {
        ctx.beginPath();
        ctx.moveTo(bx, 140);
        ctx.lineTo(bx, TENNIS.groundY);
        ctx.stroke();
      }
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      for (let y = 40; y < TENNIS.groundY; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(TENNIS.width, y);
        ctx.stroke();
      }
      // net
      ctx.fillStyle = '#e8e4d8';
      ctx.fillRect(TENNIS.netX - 2, TENNIS.netTopY, 4, TENNIS.groundY - TENNIS.netTopY);
      ctx.fillStyle = '#1f1f1f';
      ctx.fillRect(TENNIS.netX - 5, TENNIS.netTopY - 5, 10, 8);
      // bounce puffs
      for (const p of puffs.current) {
        ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, 0.5 - p.t / 400)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 6 + p.t / 40, 0, Math.PI * 2);
        ctx.stroke();
      }
      // you + Berto (racket arcs)
      ctx.fillStyle = '#f2c14e';
      ctx.beginPath();
      ctx.arc(s.px, 292, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d64541';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s.px - 18, 278, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.fillStyle = '#7fb2c9';
      ctx.beginPath();
      ctx.arc(s.ox, 292, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2e4a34';
      ctx.beginPath();
      ctx.arc(s.ox + 18, 278, 10, 0, Math.PI * 2);
      ctx.stroke();
      // ball + shadow
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(s.ball.x, TENNIS.groundY + 3, Math.max(3, 10 - (TENNIS.groundY - s.ball.y) / 45), 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d6e34e';
      ctx.beginPath();
      ctx.arc(s.ball.x, s.ball.y, TENNIS.ballR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#171717';
      ctx.stroke();
      ctx.fillStyle = '#f8ead2';
      ctx.font = 'bold 22px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${s.scoreYou} — ${s.scoreThem}`, TENNIS.netX, 34);
      ctx.font = 'bold 10px monospace';
      ctx.fillText('IKAW', 80, 34);
      ctx.fillText('BERTO', 470, 34);
    };

    const frame = (now: number): void => {
      const dt = Math.min(30, now - last) / 1000;
      last = now;
      const s = state.current;
      if (!done.current) {
        const prevY = s.ball.y;
        tennisStep(s, dt);
        if (prevY < TENNIS.groundY - 6 && s.ball.y >= TENNIS.groundY - 6) {
          puffs.current.push({ x: s.ball.x, y: TENNIS.groundY - 2, t: 0 });
        }
        puffs.current = puffs.current.filter((p) => (p.t += 16) < 400);
        setHud({ you: s.scoreYou, them: s.scoreThem });
        setMsg(s.message);
        if (tennisDone(s)) {
          done.current = true;
          window.setTimeout(() => actions.finishTennis(s.scoreYou, s.scoreThem), 800);
        }
      }
      draw();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const toX = (e: PointerEvent): number => {
      const rect = canvas.getBoundingClientRect();
      return ((e.clientX - rect.left) / rect.width) * TENNIS.width;
    };
    const move = (e: PointerEvent): void => {
      state.current.px = Math.max(24, Math.min(TENNIS.netX - 30, toX(e)));
    };
    const down = (e: PointerEvent): void => {
      move(e);
      if (!done.current) playerSwing(state.current, Math.random());
    };
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerdown', down);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerdown', down);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" role="dialog" aria-label="Tennis match">
      <div className="w-full max-w-[600px] rounded-xl border border-white/10 bg-[#16241d] p-3 shadow-2xl">
        <header className="mb-2 flex items-center justify-between text-xs">
          <span className="font-bold text-amber-200">🎾 Tennis vs Berto · first to 4 wins ₱60</span>
          <span className="text-white/70">{hud.you}—{hud.them}</span>
        </header>
        <canvas
          ref={canvasRef}
          width={TENNIS.width}
          height={TENNIS.height}
          className="w-full touch-none rounded-lg"
          style={{ aspectRatio: `${TENNIS.width}/${TENNIS.height}` }}
        />
        <p className="mt-2 min-h-[18px] text-xs text-white/70">{msg}</p>
        {!done.current && (
          <p className="text-[11px] text-white/40">
            Galaw ng pointer = racket mo, tap = swing. PRO TIP: kapag lumalagpas si Berto sa
            baseline (beyond the white line), HAYAANG bumounce — out iyon, punto mo na!
          </p>
        )}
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
