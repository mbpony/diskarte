import { useEffect, useRef, useState } from 'react';
import { actions } from '../state/store';
import { DART_RINGS, DART_SEGMENTS, DARTS_PER_TURN, DARTS_POT_THRESHOLD, dartScoreAt, dartsReticle } from '../game/minigames/darts';

const CX = 200;
const CY = 200;

// Real darts: the reticle wanders, you tap to throw — 3 darts, ring scoring.
export function DartsGame(): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const thrown = useRef<{ x: number; y: number; label: string }[]>([]);
  const count = useRef(0);
  const total = useRef(0);
  const done = useRef(false);
  const [tally, setTally] = useState<string[]>([]);
  const [sum, setSum] = useState(0);
  const reticle = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const stateRef = useRef({ done: false, count: 0 });
  stateRef.current = { done: done.current, count: count.current };

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    const t0 = performance.now();

    const drawBoard = (): void => {
      // rings
      const ring = (r: number, fill: string | null, stroke = 'rgba(0,0,0,0.35)'): void => {
        ctx.beginPath();
        ctx.arc(CX, CY, r, 0, Math.PI * 2);
        if (fill) {
          ctx.fillStyle = fill;
          ctx.fill();
        }
        ctx.strokeStyle = stroke;
        ctx.stroke();
      };
      ring(DART_RINGS.doubleOut, '#3b2a20');
      for (let i = 0; i < 20; i++) {
        const a0 = (i * 18 - 9 - 90) * (Math.PI / 180);
        const a1 = ((i + 1) * 18 - 9 - 90) * (Math.PI / 180);
        const dark = i % 2 === 0;
        // double + single + triple wedges, alternating cream/dark
        const wedge = (r0: number, r1: number, color: string): void => {
          ctx.beginPath();
          ctx.arc(CX, CY, r1, a0, a1);
          ctx.arc(CX, CY, r0, a1, a0, true);
          ctx.closePath();
          ctx.fillStyle = color;
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.4)';
          ctx.stroke();
        };
        wedge(DART_RINGS.tripleOut, DART_RINGS.doubleOut, dark ? '#2e4a34' : '#e8dfc8');
        wedge(DART_RINGS.bull25, DART_RINGS.tripleIn, dark ? '#3b2a20' : '#d64541');
        wedge(DART_RINGS.tripleIn, DART_RINGS.tripleOut, dark ? '#2e4a34' : '#e8dfc8');
        // numbers
        const mid = ((i + 0.5) * 18 - 90) * (Math.PI / 180);
        ctx.fillStyle = '#f8ead2';
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(DART_SEGMENTS[i]!), CX + Math.cos(mid) * 186, CY + Math.sin(mid) * 186);
      }
      ring(DART_RINGS.bull25, '#3b6f3f');
      ring(DART_RINGS.bull, '#d64541');
      // darts stuck
      for (const d of thrown.current) {
        ctx.fillStyle = '#171717';
        ctx.beginPath();
        ctx.arc(CX + d.x, CY + d.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f2c14e';
        ctx.fillRect(CX + d.x - 1, CY + d.y + 3, 2, 10);
      }
      // reticle
      const r = reticle.current;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(CX + r.x, CY + r.y, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(CX + r.x - 20, CY + r.y);
      ctx.lineTo(CX + r.x + 20, CY + r.y);
      ctx.moveTo(CX + r.x, CY + r.y - 20);
      ctx.lineTo(CX + r.x, CY + r.y + 20);
      ctx.stroke();
    };

    const frame = (now: number): void => {
      if (!stateRef.current.done) reticle.current = dartsReticle(now - t0);
      ctx.fillStyle = '#2b1e16';
      ctx.fillRect(0, 0, 400, 400);
      drawBoard();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const throwDart = (): void => {
    if (done.current || count.current >= DARTS_PER_TURN) return;
    const r = reticle.current;
    // a real arm adds ±6 px of wobble
    const dx = r.x + (Math.random() - 0.5) * 12;
    const dy = r.y + (Math.random() - 0.5) * 12;
    const sc = dartScoreAt(dx, dy);
    thrown.current.push({ x: dx, y: dy, label: sc.ring === 'miss' ? 'MISS' : sc.ring === 'bull' ? 'BULL 50!' : `${sc.number}${sc.mult === 1 ? '' : sc.mult === 2 ? 'D' : 'T'}` });
    count.current += 1;
    total.current += sc.points;
    setTally([...thrown.current].map((d) => d.label));
    setSum(total.current);
    if (count.current >= DARTS_PER_TURN) {
      done.current = true;
      window.setTimeout(() => actions.finishDarts(total.current), 900);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" role="dialog" aria-label="Darts">
      <div className="w-full max-w-[440px] rounded-xl border border-white/10 bg-[#16241d] p-3 shadow-2xl">
        <header className="mb-2 flex items-center justify-between text-xs">
          <span className="font-bold text-amber-200">🎯 Darts · 3 darts — break {DARTS_POT_THRESHOLD / 10 + 100} (140) and Berto pays ₱30</span>
          <span className="text-white/70">Dart {Math.min(count.current + 1, 3)}/3 · {sum} pts</span>
        </header>
        <canvas
          ref={canvasRef}
          width={400}
          height={400}
          className="mx-auto w-full max-w-[360px] cursor-crosshair touch-none rounded-lg"
          style={{ aspectRatio: '1/1' }}
          onPointerDown={throwDart}
        />
        <p className="mt-2 min-h-[18px] text-center text-xs text-white/70">
          {done.current ? `Tatlong-dart total: ${sum}` : 'Tap anywhere — ang reticle ang iyong kamay. Bull = 50, T20 = 60.'}
        </p>
        <div className="flex justify-center gap-2 text-[11px] text-white/60">
          {tally.map((t, i) => (
            <span key={i} className="rounded bg-white/10 px-2 py-0.5">{t}</span>
          ))}
        </div>
        <button
          className="mx-auto mt-2 block text-[11px] text-white/40 underline"
          onClick={() => actions.closeMinigame()}
        >
          Umalis sa board (consumes the session)
        </button>
      </div>
    </div>
  );
}
