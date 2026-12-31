import { useEffect, useRef, useState } from 'react';
import { actions } from '../state/store';
import {
  TABLE, anyMoving, applyShot, bertoAim, createTable, groupOf, shoot, step,
  type Ball, type Group,
} from '../game/minigames/billiards';

const COLORS: Record<number, string> = {
  1: '#f2c14e', 2: '#3b6fd6', 3: '#d64541', 4: '#7b4ea8', 5: '#e88a3a',
  6: '#2e7d4f', 7: '#8a3a2a', 8: '#1a1a1a',
  9: '#f2c14e', 10: '#3b6fd6', 11: '#d64541', 12: '#7b4ea8', 13: '#e88a3a',
  14: '#2e7d4f', 15: '#8a3a2a',
};

// §16 interactive hobby: a real, playable 8-ball frame against Berto.
// Aim with the pointer (drag away from the cue ball for power), release to shoot.
export function BilliardsGame(): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const balls = useRef<Ball[]>(createTable());
  const aim = useRef<{ x: number; y: number } | null>(null);
  const shotPotted = useRef<number[]>([]);
  const wasMoving = useRef(false);
  const [turn, setTurn] = useState<'you' | 'berto'>('you');
  const [groups, setGroups] = useState<{ you: Group; berto: Group }>({ you: null, berto: null });
  const [msg, setMsg] = useState('Open table — unang pot ang magtatakha ng grupo mo.');
  const [over, setOver] = useState<null | boolean>(null);
  const stateRef = useRef({ turn, groups, msg, over });
  stateRef.current = { turn, groups, msg, over };

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    let last = performance.now();
    let aiTimer: number | null = null;

    const draw = (): void => {
      const { turn: t, over: o } = stateRef.current;
      // felt
      ctx.fillStyle = '#2e5d3a';
      ctx.fillRect(0, 0, TABLE.width, TABLE.height);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      for (let y = 20; y < TABLE.height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(TABLE.width, y);
        ctx.stroke();
      }
      // pockets
      for (const p of TABLE.pockets) {
        ctx.fillStyle = '#101410';
        ctx.beginPath();
        ctx.arc(p.x, p.y, TABLE.pocketR, 0, Math.PI * 2);
        ctx.fill();
      }
      // aim guide (player aiming, or Berto's locked aim)
      const cue = balls.current[0]!;
      const a = aim.current;
      if (a && t === 'you' && !o && !anyMoving(balls.current) && !cue.potted) {
        const ang = Math.atan2(a.y - cue.y, a.x - cue.x);
        const dist = Math.min(520, Math.hypot(a.x - cue.x, a.y - cue.y) * 1.6);
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(cue.x, cue.y);
        ctx.lineTo(cue.x + Math.cos(ang) * dist, cue.y + Math.sin(ang) * dist);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(cue.x + Math.cos(ang) * dist, cue.y + Math.sin(ang) * dist, TABLE.ballR, 0, Math.PI * 2);
        ctx.stroke();
        // power meter
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(10, TABLE.height - 26, 180, 14);
        ctx.fillStyle = '#f2c14e';
        ctx.fillRect(10, TABLE.height - 26, Math.min(180, (dist / 520) * 180), 14);
      }
      if (t === 'berto' && aiAimRef.current && !o) {
        const { angle, power } = aiAimRef.current;
        ctx.strokeStyle = 'rgba(255,190,190,0.5)';
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(cue.x, cue.y);
        ctx.lineTo(cue.x + Math.cos(angle) * power * 0.5, cue.y + Math.sin(angle) * power * 0.5);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // balls
      for (const b of balls.current) {
        if (b.potted) continue;
        if (b.id === 0) {
          ctx.fillStyle = '#f5f2e8';
        } else if (b.id === 8) {
          ctx.fillStyle = '#1a1a1a';
        } else {
          ctx.fillStyle = COLORS[b.id]!;
        }
        ctx.beginPath();
        ctx.arc(b.x, b.y, TABLE.ballR, 0, Math.PI * 2);
        ctx.fill();
        if (b.id >= 9) {
          // stripe band
          ctx.save();
          ctx.beginPath();
          ctx.arc(b.x, b.y, TABLE.ballR, 0, Math.PI * 2);
          ctx.clip();
          ctx.fillStyle = '#f5f2e8';
          ctx.fillRect(b.x - TABLE.ballR, b.y - 5, TABLE.ballR * 2, 10);
          ctx.fillStyle = COLORS[b.id]!;
          ctx.fillRect(b.x - TABLE.ballR, b.y - 2, TABLE.ballR * 2, 4);
          ctx.restore();
        }
        if (b.id !== 0) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(b.x, b.y, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#111';
          ctx.font = 'bold 8px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(b.id), b.x, b.y + 0.5);
        }
      }
    };

    const settle = (): void => {
      const s = stateRef.current;
      if (s.over) return;
      const potted = shotPotted.current;
      shotPotted.current = [];
      const shooter = s.turn;
      const shooterGroup = shooter === 'you' ? s.groups.you : s.groups.berto;
      const out = applyShot(balls.current, shooter === 'you' ? 'player' : 'opponent', shooterGroup, potted);
      if (out.playerGroup !== s.groups.you || out.opponentGroup !== s.groups.berto) {
        const mine = shooter === 'you' ? out.playerGroup : out.opponentGroup;
        const theirs = shooter === 'you' ? out.opponentGroup : out.playerGroup;
        setGroups({ you: mine, berto: theirs });
        setMsg(mine ? `Grupo mo: ${mine === 'solids' ? 'SOLIDS 1–7' : 'STRIPES 9–15'}.` : s.msg);
      }
      if (out.gameover !== null) {
        setOver(out.gameover === 'player');
        setMsg(out.reason);
        return;
      }
      void out;
      if (out.scratch) setMsg(out.reason);
      else if (out.potted.length > 0 && !out.turnKept) setMsg(out.reason);
      else if (out.reason) setMsg(out.reason);
      if (!out.turnKept) {
        setTurn(shooter === 'you' ? 'berto' : 'you');
        setMsg((m) => (out.scratch ? out.reason : m));
      }
    };

    const aiAimRef = { current: null as null | { angle: number; power: number } };

    const frame = (now: number): void => {
      const dt = Math.min(40, now - last) / 1000;
      last = now;
      const sub = 4;
      for (let i = 0; i < sub; i++) {
        const pots = step(balls.current, dt / sub);
        shotPotted.current.push(...pots);
      }
      const moving = anyMoving(balls.current);
      if (wasMoving.current && !moving) settle();
      wasMoving.current = moving;

      // Berto's turn: line up, telegraph, shoot.
      const s = stateRef.current;
      if (!moving && !s.over && s.turn === 'berto' && aiTimer === null) {
        aiTimer = window.setTimeout(() => {
          aiTimer = null;
          const aimPlan = bertoAim(balls.current, stateRef.current.groups.berto, 0.05, Math.random());
          if (aimPlan) {
            aiAimRef.current = { angle: aimPlan.angle, power: aimPlan.power };
            window.setTimeout(() => {
              aiAimRef.current = null;
              shoot(balls.current, aimPlan.angle, aimPlan.power);
            }, 550);
          } else {
            setTurn('you');
            setMsg('Si Berto ay nag-isip… at pumasa. Turn mo!');
          }
        }, 850);
      }
      draw();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const toCanvas = (e: PointerEvent): { x: number; y: number } => {
      const r = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / r.width) * TABLE.width,
        y: ((e.clientY - r.top) / r.height) * TABLE.height,
      };
    };
    const down = (e: PointerEvent): void => {
      if (stateRef.current.turn !== 'you' || stateRef.current.over || anyMoving(balls.current)) return;
      aim.current = toCanvas(e);
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent): void => {
      if (!aim.current) return;
      aim.current = toCanvas(e);
    };
    const up = (): void => {
      const a = aim.current;
      aim.current = null;
      if (!a || stateRef.current.turn !== 'you' || stateRef.current.over || anyMoving(balls.current)) return;
      const cue = balls.current[0]!;
      const dist = Math.hypot(a.x - cue.x, a.y - cue.y);
      if (dist < 14) return; // tapped the cue itself — no shot
      shoot(balls.current, Math.atan2(a.y - cue.y, a.x - cue.x), Math.min(520, dist * 1.6));
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);

    return () => {
      cancelAnimationFrame(raf);
      if (aiTimer !== null) window.clearTimeout(aiTimer);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
    };
  }, []);

  const remainingMine = balls.current.filter(
    (b) => !b.potted && b.id !== 0 && b.id !== 8 && groups.you && groupOf(b.id) === groups.you,
  ).length;
  const remainingTheirs = balls.current.filter(
    (b) => !b.potted && b.id !== 0 && b.id !== 8 && groups.berto && groupOf(b.id) === groups.berto,
  ).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" role="dialog" aria-label="8-ball pool">
      <div className="w-full max-w-[820px] rounded-xl border border-white/10 bg-[#16241d] p-3 shadow-2xl">
        <header className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-amber-200">🎯 8-Ball vs Berto · ₱50 ang taya</span>
          <span className="text-white/70">
            {groups.you
              ? `Ikaw: ${groups.you === 'solids' ? 'SOLIDS' : 'STRIPES'} (${remainingMine} left) · Berto: ${groups.berto === 'solids' ? 'SOLIDS' : 'STRIPES'} (${remainingTheirs} left)`
              : 'Open table'}
          </span>
          <span className={`rounded px-2 py-0.5 font-bold ${turn === 'you' ? 'bg-amber-400 text-black' : 'bg-white/15 text-white/80'}`}>
            {over !== null ? 'Tapos na' : turn === 'you' ? 'TURN MO' : 'Si Berto…'}
          </span>
        </header>
        <canvas
          ref={canvasRef}
          width={TABLE.width}
          height={TABLE.height}
          className="w-full touch-none rounded-lg"
          style={{ aspectRatio: `${TABLE.width}/${TABLE.height}` }}
        />
        <p className="mt-2 min-h-[18px] text-xs text-white/70">{msg}</p>
        {over === null ? (
          <p className="text-[11px] text-white/40">
            I-drag mula sa puting bola para umaim (ang layo = lakas), bitawan para pumutok.
            Pot your group, tapos ang 8. Scratch = pasok ang puti, turn ng kalaban.
          </p>
        ) : (
          <div className="mt-1 flex items-center justify-between gap-2">
            <p className={`text-sm font-bold ${over ? 'text-emerald-300' : 'text-rose-300'}`}>
              {over ? '🏆 Panalo ka! Berto hands over ₱50.' : 'Talo — next time, hijo.'}
            </p>
            <button
              className="rounded bg-amber-400 px-4 py-1.5 text-xs font-bold text-black hover:bg-amber-300"
              onClick={() => actions.finishBilliards(over)}
            >
              Tapos na ang laro
            </button>
          </div>
        )}
        {over === null && (
          <button
            className="mt-1 text-[11px] text-white/40 underline"
            onClick={() => actions.closeMinigame()}
          >
            Umalis sa mesa (consumes the session)
          </button>
        )}
      </div>
    </div>
  );
}
