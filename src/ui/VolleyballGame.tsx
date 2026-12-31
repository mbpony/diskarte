import { useEffect, useRef, useState } from 'react';
import { actions } from '../state/store';
import { VOLLEY, newVolley, playerBump, volleyDone, volleyStep, type VolleyState } from '../game/minigames/volley';

// Barangay volleyball: real rally physics — position your bumper, tap to bump.
export function VolleyballGame(): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const state = useRef<VolleyState>(newVolley(Math.random()));
  const [hud, setHud] = useState({ you: 0, them: 0 });
  const [msg, setMsg] = useState('Serve ni Berto — humanda!');
  const done = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    let last = performance.now();

    const draw = (): void => {
      const s = state.current;
      // court
      ctx.fillStyle = '#c9762f';
      ctx.fillRect(0, VOLLEY.groundY, VOLLEY.width, VOLLEY.height - VOLLEY.groundY);
      ctx.fillStyle = '#2e5d3a';
      ctx.fillRect(0, 0, VOLLEY.width, VOLLEY.groundY);
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      for (let y = 40; y < VOLLEY.groundY; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(VOLLEY.width, y);
        ctx.stroke();
      }
      // net
      ctx.fillStyle = '#e8e4d8';
      ctx.fillRect(VOLLEY.netX - 3, VOLLEY.netTopY, 6, VOLLEY.groundY - VOLLEY.netTopY);
      for (let y = VOLLEY.netTopY + 8; y < VOLLEY.groundY; y += 14) {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(VOLLEY.netX - 3, y, 6, 2);
      }
      ctx.fillStyle = '#d64541';
      ctx.fillRect(VOLLEY.netX - 4, VOLLEY.netTopY - 4, 8, 8);
      // your bumper
      ctx.fillStyle = '#f2c14e';
      ctx.beginPath();
      ctx.arc(s.px, 296, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#171717';
      ctx.stroke();
      // Berto
      ctx.fillStyle = '#7fb2c9';
      ctx.beginPath();
      ctx.arc(s.ox, 296, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#171717';
      ctx.stroke();
      // ball + shadow
      if (s.live || true) {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.ellipse(s.ball.x, VOLLEY.groundY + 4, Math.max(4, 12 - (VOLLEY.groundY - s.ball.y) / 40), 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f5f2e8';
        ctx.beginPath();
        ctx.arc(s.ball.x, s.ball.y, VOLLEY.ballR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#171717';
        ctx.stroke();
      }
      // score
      ctx.fillStyle = '#f8ead2';
      ctx.font = 'bold 22px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${s.scoreYou} — ${s.scoreThem}`, VOLLEY.netX, 36);
      ctx.font = 'bold 10px monospace';
      ctx.fillText('IKAW', 80, 36);
      ctx.fillText('BERTO', 440, 36);
    };

    const frame = (now: number): void => {
      const dt = Math.min(30, now - last) / 1000;
      last = now;
      const s = state.current;
      if (!done.current) {
        const r = volleyStep(s, dt);
        if (r.point) setHud({ you: s.scoreYou, them: s.scoreThem });
        setMsg(s.message);
        if (volleyDone(s)) {
          done.current = true;
          window.setTimeout(() => actions.finishVolley(s.scoreYou, s.scoreThem), 800);
        }
      }
      draw();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const toX = (e: PointerEvent): number => {
      const r = canvas.getBoundingClientRect();
      return ((e.clientX - r.left) / r.width) * VOLLEY.width;
    };
    const move = (e: PointerEvent): void => {
      state.current.px = Math.max(30, Math.min(VOLLEY.netX - 40, toX(e)));
    };
    const down = (e: PointerEvent): void => {
      move(e);
      if (!done.current) playerBump(state.current);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" role="dialog" aria-label="Volleyball rally">
      <div className="w-full max-w-[560px] rounded-xl border border-white/10 bg-[#16241d] p-3 shadow-2xl">
        <header className="mb-2 flex items-center justify-between text-xs">
          <span className="font-bold text-amber-200">🏐 Volleyball rally vs Berto · first to 5 wins ₱40</span>
          <span className="text-white/70">{hud.you}—{hud.them}</span>
        </header>
        <canvas
          ref={canvasRef}
          width={VOLLEY.width}
          height={VOLLEY.height}
          className="w-full touch-none rounded-lg"
          style={{ aspectRatio: `${VOLLEY.width}/${VOLLEY.height}` }}
        />
        <p className="mt-2 min-h-[18px] text-xs text-white/70">{msg}</p>
        {!done.current && (
          <p className="text-[11px] text-white/40">
            Galaw ng pointer/finger = ikaw gumagalaw. Tap = bump. Ilaglag mo sa lupa ng kabila ang bola!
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
