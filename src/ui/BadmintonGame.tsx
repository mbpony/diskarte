import { useEffect, useRef, useState } from 'react';
import { actions } from '../state/store';
import { BAD, badDone, badSwing, badStep, newBadminton, type BadState } from '../game/minigames/badminton';

// Covered court: shuttle physics + the smash/lift choice — tap HIGH to smash!
export function BadmintonGame(): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const state = useRef<BadState>(newBadminton(Math.random()));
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
      ctx.fillStyle = '#2e5d3a';
      ctx.fillRect(0, 0, BAD.width, BAD.groundY);
      ctx.fillStyle = '#5c8f4a';
      ctx.fillRect(0, BAD.groundY, BAD.width, BAD.height - BAD.groundY);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      for (const bx of [BAD.nearBaseX, BAD.farBaseX]) {
        ctx.beginPath();
        ctx.moveTo(bx, 150);
        ctx.lineTo(bx, BAD.groundY);
        ctx.stroke();
      }
      ctx.lineWidth = 1;
      // net
      ctx.fillStyle = '#e8e4d8';
      ctx.fillRect(BAD.netX - 2, BAD.netTopY, 4, BAD.groundY - BAD.netTopY);
      ctx.fillStyle = '#1f1f1f';
      ctx.fillRect(BAD.netX - 6, BAD.netTopY - 6, 12, 8);
      // players
      ctx.fillStyle = '#f2c14e';
      ctx.beginPath();
      ctx.arc(s.px, 292, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d64541';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s.px - 20, 258, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.fillStyle = '#7fb2c9';
      ctx.beginPath();
      ctx.arc(s.ox, 292, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2e4a34';
      ctx.beginPath();
      ctx.arc(s.ox + 20, 258, 9, 0, Math.PI * 2);
      ctx.stroke();
      // shuttle (cork + feather skirt)
      ctx.fillStyle = '#f5f2e8';
      ctx.beginPath();
      ctx.moveTo(s.sh.x - 6, s.sh.y + 6);
      ctx.lineTo(s.sh.x + 6, s.sh.y + 6);
      ctx.lineTo(s.sh.x, s.sh.y - 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d64541';
      ctx.beginPath();
      ctx.arc(s.sh.x, s.sh.y + 7, 3.5, 0, Math.PI * 2);
      ctx.fill();
      // scoreboard
      ctx.fillStyle = '#f8ead2';
      ctx.font = 'bold 22px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${s.scoreYou} — ${s.scoreThem}`, BAD.netX, 34);
      ctx.font = 'bold 10px monospace';
      ctx.fillText('IKAW', 80, 34);
      ctx.fillText('BERTO', 440, 34);
    };

    const frame = (now: number): void => {
      const dt = Math.min(30, now - last) / 1000;
      last = now;
      const s = state.current;
      if (!done.current) {
        badStep(s, dt);
        setHud({ you: s.scoreYou, them: s.scoreThem });
        setMsg(s.message);
        if (badDone(s)) {
          done.current = true;
          window.setTimeout(() => actions.finishBadminton(s.scoreYou, s.scoreThem), 800);
        }
      }
      draw();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const toX = (e: PointerEvent): number => {
      const r = canvas.getBoundingClientRect();
      return ((e.clientX - r.left) / r.width) * BAD.width;
    };
    const move = (e: PointerEvent): void => {
      state.current.px = Math.max(26, Math.min(BAD.netX - 26, toX(e)));
    };
    const down = (e: PointerEvent): void => {
      move(e);
      if (!done.current) badSwing(state.current, Math.random());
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" role="dialog" aria-label="Badminton">
      <div className="w-full max-w-[560px] rounded-xl border border-white/10 bg-[#16241d] p-3 shadow-2xl">
        <header className="mb-2 flex items-center justify-between text-xs">
          <span className="font-bold text-amber-200">🏸 Badminton vs Berto · first to 5 wins ₱45</span>
          <span className="text-white/70">{hud.you}—{hud.them}</span>
        </header>
        <canvas
          ref={canvasRef}
          width={BAD.width}
          height={BAD.height}
          className="w-full touch-none rounded-lg"
          style={{ aspectRatio: `${BAD.width}/${BAD.height}` }}
        />
        <p className="mt-2 min-h-[18px] text-xs text-white/70">{msg}</p>
        {!done.current && (
          <p className="text-[11px] text-white/40">
            Tap = swing. Maaga mong abutin ang shuttle (mataas pa) = <strong>SMASH</strong> — mabilis,
            delikado sa net! Hintayin mong gumalaw pababa = <strong>lift</strong> (safe, mataas ang lobo).
            Ang timing mo ang pagpipilian.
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
