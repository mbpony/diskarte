import { useEffect, useRef, useState } from 'react';
import { actions } from '../state/store';
import {
  FISHING, castLine, fishStep, hookFish, newFishing,
  type FishingState,
} from '../game/minigames/fishing';

// Fishing sa bangka: cast the meter, wait for the kagat, TAP to hook, then
// reel with feel — HOLD to pull, RELEASE when the fish surges ("HUMUHUGOT!").
const PHASE_LABELS: Record<string, string> = {
  cast: 'TAP sa tamang lakas — malayo ang cast = malaki ang isda!',
  wait: 'Nakahain… hintayin ang kagat. Huwag madali!',
  bite: 'KAGAT!!! TAP NGAYON!',
  reel: 'HOLD para humila — kapag HUMUHUGOT, bitawan muna!',
  caught: '…',
  lost: '…',
  done: 'Tapos ang trapo — benta sa port!',
};

export function FishingGame(): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const game = useRef<FishingState>(newFishing());
  const holding = useRef(false);
  const lastPhase = useRef('');
  const lastMsg = useRef('');
  const finished = useRef(false);
  const [hud, setHud] = useState({ cast: 1, total: 0, haul: '' });
  const [phaseLabel, setPhaseLabel] = useState(PHASE_LABELS.cast!);
  const [msg, setMsg] = useState(game.current.message);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    let last = performance.now();
    let ripple = 0;

    const draw = (): void => {
      const W = 460;
      const H = 280;
      const g = game.current;
      // sky
      const sky = ctx.createLinearGradient(0, 0, 0, 80);
      sky.addColorStop(0, '#7ec8e3');
      sky.addColorStop(1, '#cfeef7');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, 80);
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.arc(360, 34, 14, 0, Math.PI * 2);
      ctx.arc(344, 40, 10, 0, Math.PI * 2);
      ctx.fill();
      // far bank + nipa silhouettes
      ctx.fillStyle = '#2e5d3a';
      ctx.fillRect(0, 62, W, 20);
      ctx.fillStyle = '#1f4128';
      for (const hx of [30, 150, 260, 390]) {
        ctx.beginPath();
        ctx.moveTo(hx - 16, 70);
        ctx.lineTo(hx, 52);
        ctx.lineTo(hx + 16, 70);
        ctx.fill();
        ctx.fillRect(hx - 8, 70, 16, 12);
      }
      // water
      const water = ctx.createLinearGradient(0, 80, 0, H);
      water.addColorStop(0, '#1c6ba0');
      water.addColorStop(1, '#0b3550');
      ctx.fillStyle = water;
      ctx.fillRect(0, 82, W, H - 82);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      for (let i = 0; i < 6; i++) {
        const wy = 100 + i * 30;
        ctx.beginPath();
        ctx.moveTo((i % 2) * 40 + 20, wy);
        ctx.lineTo((i % 2) * 40 + 90, wy);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(W - 130, wy + 14);
        ctx.lineTo(W - 60, wy + 14);
        ctx.stroke();
      }
      // fish shadow
      const sp = g.species;
      if (g.phase === 'wait' || g.phase === 'bite' || g.phase === 'reel') {
        const shake = g.phase === 'reel' && g.surging ? Math.sin(performance.now() / 40) * 4 : 0;
        ctx.fillStyle = 'rgba(6,20,30,0.45)';
        ctx.beginPath();
        ctx.ellipse(g.shadowX + shake, 216, 13 + (sp ? sp.strength / 6 : 2), 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        if (g.phase === 'reel' && g.surging) {
          ctx.fillStyle = '#ff5a49';
          ctx.font = 'bold 20px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('!', g.shadowX + shake, 200);
        }
      }
      // ripples at the bobber
      if (g.phase === 'wait' || g.phase === 'bite') {
        ripple += 0.04;
        const rr = 6 + (Math.sin(ripple) * 0.5 + 0.5) * 12;
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.arc(g.bobberX, 190, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
      // bangka + outrigger
      ctx.fillStyle = '#8a5a2b';
      ctx.beginPath();
      ctx.moveTo(30, 170);
      ctx.quadraticCurveTo(80, 196, 134, 168);
      ctx.lineTo(122, 148);
      ctx.lineTo(44, 148);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6e451f';
      ctx.fillRect(38, 152, 90, 6);
      ctx.strokeStyle = '#a9793f';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); // outrigger float + struts
      ctx.moveTo(6, 178);
      ctx.lineTo(52, 178);
      ctx.moveTo(14, 178);
      ctx.lineTo(38, 158);
      ctx.moveTo(34, 178);
      ctx.lineTo(50, 156);
      ctx.stroke();
      ctx.lineWidth = 1;
      // the fisher (chibi)
      ctx.fillStyle = '#d64541';
      ctx.beginPath();
      ctx.roundRect(66, 146, 20, 22, 5);
      ctx.fill();
      ctx.fillStyle = '#e8b98a';
      ctx.beginPath();
      ctx.arc(76, 138, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1c1c1c';
      ctx.beginPath();
      ctx.arc(76, 133, 9, Math.PI, Math.PI * 2);
      ctx.fill();
      // rod + line
      ctx.strokeStyle = '#5c3a17';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(84, 156);
      ctx.lineTo(152, 84);
      ctx.stroke();
      ctx.lineWidth = 1;
      const sag = Math.max(2, 34 - g.tension / 3);
      const biteDip = g.phase === 'bite' ? 7 : g.phase === 'reel' && g.surging ? 4 : 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.moveTo(152, 84);
      ctx.quadraticCurveTo((152 + g.bobberX) / 2 + (g.phase === 'reel' ? 0 : 14), (84 + 190) / 2 + sag, g.bobberX, 190 + biteDip);
      ctx.stroke();
      // bobber
      ctx.fillStyle = '#f5f2e8';
      ctx.beginPath();
      ctx.arc(g.bobberX, 190 + biteDip, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d64541';
      ctx.beginPath();
      ctx.arc(g.bobberX, 190 + biteDip, 5, Math.PI, Math.PI * 2);
      ctx.fill();
      // cast meter
      if (g.phase === 'cast') {
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(200, 110, 60, 20);
        ctx.fillStyle = g.power > 0.75 ? '#f2c14e' : '#3b6fd6';
        ctx.fillRect(200, 110, 60 * g.power, 20);
        ctx.strokeStyle = '#f8ead2';
        ctx.strokeRect(200, 110, 60, 20);
        // landing preview
        ctx.setLineDash([4, 5]);
        ctx.strokeStyle = 'rgba(248,234,210,0.4)';
        ctx.beginPath();
        ctx.moveTo(152, 84);
        ctx.lineTo(120 + g.power * 360, 190);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // tension bar (right)
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(436, 40, 16, 160);
      const bands: [number, number, string][] = [[0, 0.6, '#2e7d46'], [0.6, 0.85, '#c9a227'], [0.85, 1, '#b3261e']];
      for (const [a, b, color] of bands) {
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.4;
        ctx.fillRect(436, 200 - 160 * b, 16, 160 * (b - a));
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = '#f8ead2';
      ctx.fillRect(434, 200 - 160 * (g.tension / 100) - 2, 20, 4);
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('HILA', 444, 212);
      // progress bar (bottom)
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(30, 256, 380, 12);
      ctx.fillStyle = '#3ec6d8';
      ctx.fillRect(30, 256, 380 * (g.progress / 100), 12);
      ctx.fillStyle = '#f8ead2';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(g.progress > 88 ? 'PAPALAPIT NA!' : '', 34, 250);
      // catch card
      if (g.phase === 'caught' && g.haul.length > 0) {
        const last = g.haul[g.haul.length - 1]!;
        ctx.fillStyle = 'rgba(10,25,20,0.92)';
        ctx.beginPath();
        ctx.roundRect(120, 96, 220, 66, 10);
        ctx.fill();
        ctx.strokeStyle = '#f2c14e';
        ctx.stroke();
        ctx.fillStyle = '#f8ead2';
        ctx.font = 'bold 22px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${last.emoji} ${last.label}`, 230, 126);
        ctx.font = 'bold 14px monospace';
        ctx.fillText(`${last.kg.toFixed(1)}kg · benta ₱${(last.value / 100).toFixed(0)}`, 230, 148);
      }
      if (g.phase === 'lost') {
        ctx.fillStyle = 'rgba(60,10,10,0.85)';
        ctx.beginPath();
        ctx.roundRect(140, 110, 180, 40, 10);
        ctx.fill();
        ctx.fillStyle = '#ffb3a7';
        ctx.font = 'bold 14px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('Nalagot ang isda…', 230, 136);
      }
    };

    const sync = (): void => {
      const g = game.current;
      if (g.phase !== lastPhase.current) {
        lastPhase.current = g.phase;
        setPhaseLabel(PHASE_LABELS[g.phase] ?? '');
        setHud({ cast: Math.min(g.cast + 1, FISHING.casts), total: g.total, haul: g.haul.map((h) => h.emoji).join(' ') });
      }
      if (g.message !== lastMsg.current) {
        lastMsg.current = g.message;
        setMsg(g.message);
      }
    };

    const frame = (now: number): void => {
      const dt = Math.min(50, now - last);
      last = now;
      fishStep(game.current, dt, holding.current);
      sync();
      if (game.current.done && !finished.current) {
        finished.current = true;
        window.setTimeout(() => actions.finishFishing(game.current.total, game.current.caughtCount), 900);
      }
      draw();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const down = (): void => {
      const g = game.current;
      if (g.phase === 'cast') castLine(g);
      else if (g.phase === 'bite') hookFish(g);
      else if (g.phase === 'reel') holding.current = true;
    };
    const up = (): void => {
      holding.current = false;
    };
    const key = (e: KeyboardEvent): void => {
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      e.preventDefault();
      if (!e.repeat) down();
    };
    const keyUp = (e: KeyboardEvent): void => {
      if (e.code === 'Space' || e.code === 'Enter') up();
    };
    canvas.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', keyUp);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', keyUp);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" role="dialog" aria-label="Fishing">
      <div className="w-full max-w-[500px] rounded-xl border border-white/10 bg-[#0d2740] p-3 shadow-2xl">
        <header className="mb-2 flex items-center justify-between text-xs">
          <span className="font-bold text-amber-200">
            🎣 Bangka ng Sta. Elena · Cast {hud.cast}/{FISHING.casts} · Haul ₱{(hud.total / 100).toFixed(0)} {hud.haul}
          </span>
          <span className="rounded bg-sky-400 px-2 py-0.5 font-bold text-black">{lastPhase.current === 'reel' ? 'REEL!' : 'SA BANGKA'}</span>
        </header>
        <canvas
          ref={canvasRef}
          width={460}
          height={280}
          className="mx-auto w-full cursor-pointer touch-none rounded-lg"
          style={{ aspectRatio: '460/280' }}
        />
        <p className="mt-2 min-h-[18px] text-xs text-amber-100">{phaseLabel}</p>
        <p className="min-h-[18px] text-xs text-white/70">{msg}</p>
        <button
          className="mt-1 text-[11px] text-white/40 underline"
          onClick={() => actions.closeMinigame()}
        >
          Umalis sa bangka (consumes the session)
        </button>
      </div>
    </div>
  );
}
