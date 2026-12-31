import { useEffect, useRef, useState } from 'react';
import { actions } from '../state/store';
import { BOX, boxFinished, boxPunch, boxStep, newBoxing, type BoxState } from '../game/minigames/boxing';

// Pad work: combos scroll in — punch LEFT (A/←/left button) or RIGHT exactly
// on the line. 16 pads: 12+ perfect = ₱35 from the sparmate.
export function BoxingGame(): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const state = useRef<BoxState>(newBoxing());
  const flash = useRef<{ text: string; t: number } | null>(null);
  const done = useRef(false);
  const [hud, setHud] = useState({ perfect: 0, good: 0, miss: 0 });
  const [msg, setMsg] = useState('Handa ang pads — LEFT o RIGHT kapag tumawid sa linya!');

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    let last = performance.now();

    const draw = (): void => {
      const s = state.current;
      ctx.fillStyle = '#241a12';
      ctx.fillRect(0, 0, 400, 130);
      ctx.fillStyle = '#3a2a1c';
      ctx.fillRect(BOX.hitLineX - 2, 0, 4, 130);
      ctx.fillStyle = 'rgba(242,193,78,0.15)';
      ctx.fillRect(BOX.hitLineX - BOX.okWindow, 0, BOX.okWindow * 2, 130);
      ctx.fillStyle = 'rgba(46,125,79,0.5)';
      ctx.fillRect(BOX.hitLineX - BOX.window, 0, BOX.window * 2, 130);
      ctx.fillStyle = '#f8ead2';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('HIT LINE', BOX.hitLineX, 124);
      // pads
      for (const m of s.markers) {
        const dx = Math.abs(m.x - BOX.hitLineX);
        ctx.fillStyle = m.judged
          ? (dx <= BOX.window ? '#2e7d4f' : '#6b7280')
          : '#d64541';
        ctx.beginPath();
        ctx.arc(m.x, 62, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 14px monospace';
        ctx.fillText(m.side, m.x, 67);
      }
      if (flash.current) {
        ctx.fillStyle = `rgba(242,193,78,${Math.max(0, 1 - flash.current.t / 300)})`;
        ctx.font = 'bold 20px monospace';
        ctx.fillText(flash.current.text, BOX.hitLineX, 22);
      }
    };

    const frame = (now: number): void => {
      const dt = Math.min(50, now - last);
      last = now;
      const s = state.current;
      if (!done.current) {
        boxStep(s, dt);
        if (flash.current) flash.current.t += dt;
        if (boxFinished(s)) {
          done.current = true;
          setHud({ perfect: s.perfect, good: s.good, miss: s.miss });
          window.setTimeout(() => actions.finishBoxing(s.perfect, s.good), 700);
        }
      }
      draw();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const punch = (side: 'L' | 'R'): void => {
      if (done.current) return;
      const j = boxPunch(state.current, side);
      if (j === 'perfect') {
        flash.current = { text: 'PERFECT! 🥊', t: 0 };
        setHud({ perfect: state.current.perfect, good: state.current.good, miss: state.current.miss });
      } else if (j === 'good') {
        flash.current = { text: 'ok', t: 0 };
        setHud({ perfect: state.current.perfect, good: state.current.good, miss: state.current.miss });
      } else if (j === null) {
        flash.current = { text: 'HANGIN!', t: 0 };
        setMsg('Hangin lang ang tinamaan — hintayin ang pad sa linya!');
      }
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'a' || e.key === 'ArrowLeft') punch('L');
      if (e.key === 'd' || e.key === 'ArrowRight') punch('R');
    };
    window.addEventListener('keydown', onKey);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const tap = (side: 'L' | 'R'): void => {
    const j = boxPunch(state.current, side);
    if (j === 'perfect') {
      flash.current = { text: 'PERFECT! 🥊', t: 0 };
      setHud({ perfect: state.current.perfect, good: state.current.good, miss: state.current.miss });
    } else if (j === 'good') {
      flash.current = { text: 'ok', t: 0 };
      setHud({ perfect: state.current.perfect, good: state.current.good, miss: state.current.miss });
    } else if (j === null) {
      flash.current = { text: 'HANGIN!', t: 0 };
      setMsg('Hangin lang ang tinamaan — hintayin ang pad sa linya!');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" role="dialog" aria-label="Boxing pad work">
      <div className="w-full max-w-[460px] rounded-xl border border-white/10 bg-[#16241d] p-3 shadow-2xl">
        <header className="mb-2 flex items-center justify-between text-xs">
          <span className="font-bold text-amber-200">🥊 Pad Work · 16 pads — {BOX.potPerfect}+ perfect = ₱35</span>
          <span className="text-white/70">✅ {hud.perfect} · ok {hud.good} · ✗ {hud.miss}</span>
        </header>
        <canvas
          ref={canvasRef}
          width={400}
          height={130}
          className="w-full touch-none rounded-lg"
          style={{ aspectRatio: '400/130' }}
        />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            className="rounded-lg bg-rose-500 py-4 text-lg font-black text-white active:bg-rose-600"
            onClick={() => tap('L')}
          >
            🥊 LEFT
          </button>
          <button
            className="rounded-lg bg-sky-500 py-4 text-lg font-black text-white active:bg-sky-600"
            onClick={() => tap('R')}
          >
            RIGHT 🥊
          </button>
        </div>
        <p className="mt-2 min-h-[18px] text-xs text-white/70">{msg}</p>
        <p className="text-[11px] text-white/40">Keyboard: A / ← at D / →. Gitna ng berdeng zona = PERFECT.</p>
        <button
          className="mt-1 text-[11px] text-white/40 underline"
          onClick={() => actions.closeMinigame()}
        >
          Umalis sa gym (consumes the session)
        </button>
      </div>
    </div>
  );
}
