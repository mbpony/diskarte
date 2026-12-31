import { useEffect, useRef, useState } from 'react';
import { actions } from '../state/store';
import {
  BOWL, BOWL_FRAMES, applyRoll, newBowling, powerAt, rollBall, spinAt,
  type BowlingGame, type RollPlan,
} from '../game/minigames/bowling';

// Top-down lane, the classic ritual: aim → power → spin → roll. 3 frames.
export function BowlingGame(): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const game = useRef<BowlingGame>(newBowling());
  const phase = useRef<'aim' | 'power' | 'spin' | 'rolling'>('aim');
  const plan = useRef<RollPlan>({ x: 0, power: 0.7, spin: 0 });
  const pointerX = useRef(0);
  const ballZ = useRef(0);
  const t0 = useRef(0);
  const [hud, setHud] = useState({ frame: 1, total: 0 });
  const [phaseLabel, setPhaseLabel] = useState('Itutok ang bola (galaw ng pointer) — tap para i-lock');
  const [msg, setMsg] = useState('3 frames — 42+ pins = ₱50 pot. Ang pocket line (hook sa sulok) = STRIKE!');

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    let last = performance.now();

    const draw = (): void => {
      const W = 200;
      const H = 380;
      ctx.fillStyle = '#2b1e16';
      ctx.fillRect(0, 0, W, H);
      // lane
      ctx.fillStyle = '#a8743f';
      ctx.fillRect(W / 2 - BOWL.laneHalf, 0, BOWL.laneHalf * 2, H - 10);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      for (const y of [90, 180, 270]) {
        ctx.beginPath();
        ctx.moveTo(W / 2 - BOWL.laneHalf, y);
        ctx.lineTo(W / 2 + BOWL.laneHalf, y);
        ctx.stroke();
      }
      // gutters
      ctx.fillStyle = '#20242b';
      ctx.fillRect(W / 2 - BOWL.laneHalf - 10, 0, 10, H - 10);
      ctx.fillRect(W / 2 + BOWL.laneHalf, 0, 10, H - 10);
      // pins
      const pins = game.current.pins;
      pins.forEach((p, i) => {
        const row = i === 0 ? 0 : i <= 2 ? 1 : i <= 5 ? 2 : 3;
        const idxInRow = i - (row === 0 ? 0 : row === 1 ? 1 : row === 2 ? 3 : 6);
        const px = W / 2 - (row * BOWL.pinGap) / 2 + idxInRow * BOWL.pinGap;
        const py = 26 + row * 18;
        ctx.fillStyle = p.down ? '#3a3a3a' : '#f5f2e8';
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fill();
        if (p.down) {
          ctx.strokeStyle = '#d64541';
          ctx.beginPath();
          ctx.moveTo(px - 4, py - 4);
          ctx.lineTo(px + 4, py + 4);
          ctx.stroke();
        }
      });
      // ball
      if (phase.current === 'rolling') {
        ctx.fillStyle = '#1f3fbf';
        ctx.beginPath();
        ctx.arc(W / 2 + plan.current.x * (BOWL.laneHalf - BOWL.ballR), H - 24 - ballZ.current, BOWL.ballR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7fa0ff';
        ctx.beginPath();
        ctx.arc(W / 2 + plan.current.x * (BOWL.laneHalf - BOWL.ballR) - 3, H - 27 - ballZ.current, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#1f3fbf';
        ctx.beginPath();
        ctx.arc(W / 2 + pointerX.current * (BOWL.laneHalf - BOWL.ballR), H - 24, BOWL.ballR, 0, Math.PI * 2);
        ctx.fill();
      }
      // power / spin bars
      if (phase.current === 'power' || phase.current === 'spin') {
        const t = performance.now() - t0.current;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(10, 150, 24, 110);
        ctx.fillRect(W - 34, 150, 24, 110);
        if (phase.current === 'power') {
          const p = powerAt(t);
          ctx.fillStyle = p > 0.8 ? '#d64541' : '#f2c14e';
          ctx.fillRect(10, 260 - p * 110, 24, p * 110);
          plan.current.power = p;
        } else {
          const sp = spinAt(t);
          ctx.fillStyle = '#3b6fd6';
          const mid = 205;
          ctx.fillRect(W - 34, mid + sp * 55 - 2, 24, 4);
          plan.current.spin = sp;
        }
      }
      // HUD
      ctx.fillStyle = '#f8ead2';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`Frame ${game.current.frame + 1}/${BOWL_FRAMES} · Roll ${game.current.roll + 1}`, 8, 336);
      ctx.fillText(`Total: ${game.current.total}`, 8, 352);
    };

    const frame = (now: number): void => {
      const dt = now - last;
      last = now;
      if (phase.current === 'rolling') {
        ballZ.current += dt * 0.42;
        if (ballZ.current >= 330) {
          const result = rollBall(game.current.pins, plan.current, game.current.frame * 2 + game.current.roll);
          applyRoll(game.current, result);
          ballZ.current = 0;
          setHud({ frame: Math.min(game.current.frame + 1, BOWL_FRAMES), total: game.current.total });
          setMsg(game.current.lastLabel);
          if (game.current.done) {
            window.setTimeout(() => actions.finishBowling(game.current.total), 1000);
            phase.current = 'aim';
          } else {
            phase.current = 'aim';
            setPhaseLabel('Itutok ang bola — tap para i-lock');
          }
        }
      }
      draw();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const toNorm = (e: PointerEvent): number => {
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * 200;
      return Math.max(-1, Math.min(1, (x - 100) / (BOWL.laneHalf - BOWL.ballR)));
    };
    const down = (e: PointerEvent): void => {
      const norm = toNorm(e);
      if (phase.current === 'aim') {
        pointerX.current = norm;
        plan.current.x = norm;
        phase.current = 'power';
        t0.current = performance.now();
        setPhaseLabel('Lakas — tap kapag nasa tamang taas ang bar!');
      } else if (phase.current === 'power') {
        phase.current = 'spin';
        t0.current = performance.now();
        setPhaseLabel('Spin — tap sa gitna = tuwid, sa gilid = hook!');
      } else if (phase.current === 'spin') {
        phase.current = 'rolling';
        setPhaseLabel('…nag-ROLL ang bola…');
      }
    };
    canvas.addEventListener('pointerdown', down);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', down);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" role="dialog" aria-label="Bowling">
      <div className="w-full max-w-[440px] rounded-xl border border-white/10 bg-[#16241d] p-3 shadow-2xl">
        <header className="mb-2 flex items-center justify-between text-xs">
          <span className="font-bold text-amber-200">🎳 Ilog Lanes · {hud.frame}/{BOWL_FRAMES} frames — {hud.total} pins</span>
          <span className="rounded bg-amber-400 px-2 py-0.5 font-bold text-black">{phase.current === 'rolling' ? 'ROLLING…' : 'TURN MO'}</span>
        </header>
        <canvas
          ref={canvasRef}
          width={200}
          height={380}
          className="mx-auto w-full max-w-[200px] cursor-pointer touch-none rounded-lg"
          style={{ aspectRatio: '200/380' }}
        />
        <p className="mt-2 min-h-[18px] text-xs text-amber-100">{phaseLabel}</p>
        <p className="min-h-[18px] text-xs text-white/70">{msg}</p>
        <button
          className="mt-1 text-[11px] text-white/40 underline"
          onClick={() => actions.closeMinigame()}
        >
          Umalis sa lane (consumes the session)
        </button>
      </div>
    </div>
  );
}
