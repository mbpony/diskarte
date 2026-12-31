import { useEffect, useRef, useState } from 'react';
import { actions } from '../state/store';
import { BAT, BAT_PITCHES, BAT_POT_HITS, makePitch, pitchAt, swing, type Pitch } from '../game/minigames/baseball';

// Batting practice: 5 pitches, time your swing. 4+ hits wins the pot.
export function BaseballGame(): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pitch = useRef<Pitch | null>(null);
  const pitchStart = useRef(0);
  const number = useRef(0);
  const hits = useRef(0);
  const hrs = useRef(0);
  const done = useRef(false);
  const ballPos = useRef({ x: 470, y: 130 });
  const trail = useRef<{ x: number; y: number }[]>([]);
  const [hud, setHud] = useState({ n: 1, hits: 0, hrs: 0 });
  const [msg, setMsg] = useState('Hintayin ang bola sa plato — tap para umindak ang bat!');

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;

    const draw = (): void => {
      ctx.fillStyle = '#5c3d24';
      ctx.fillRect(0, 0, BAT.width, BAT.height);
      ctx.fillStyle = '#3f2a18';
      ctx.fillRect(0, 250, BAT.width, 110);
      // plate zone
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(BAT.plateX - BAT.plateHalf, BAT.sweetY - BAT.bandHalf, BAT.plateHalf * 2, BAT.bandHalf * 2);
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(242,193,78,0.35)';
      ctx.fillRect(BAT.plateX - BAT.plateHalf, BAT.sweetY - 9, BAT.plateHalf * 2, 18);
      // pitcher mound + batter box art
      ctx.fillStyle = '#8a8f98';
      ctx.beginPath();
      ctx.arc(470, 150, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2c14e';
      ctx.fillRect(60, 232, 46, 12); // bat at rest
      // trail
      for (const [i, p] of trail.current.entries()) {
        ctx.fillStyle = `rgba(255,255,255,${0.06 + (i / Math.max(1, trail.current.length)) * 0.25})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      // ball
      ctx.fillStyle = '#f5f2e8';
      ctx.beginPath();
      ctx.arc(ballPos.current.x, ballPos.current.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d64541';
      ctx.beginPath();
      ctx.arc(ballPos.current.x, ballPos.current.y, 8, 0.6, 2.4);
      ctx.stroke();
      // HUD
      ctx.fillStyle = '#f8ead2';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`Pitch ${Math.min(number.current + 1, BAT_PITCHES)}/${BAT_PITCHES}`, 14, 26);
      ctx.fillText(`Hits ${hits.current} · HR ${hrs.current}`, 14, 46);
    };

    const frame = (now: number): void => {
      const p = pitch.current;
      if (p) {
        const t = (now - pitchStart.current) / 1000;
        ballPos.current = pitchAt(p, t);
        trail.current.push({ ...ballPos.current });
        if (trail.current.length > 40) trail.current.shift();
        if (t > BAT.flightSeconds) {
          // never swung — strike
          pitch.current = null;
          nextPitch('Di mo tinamaan — strike!');
        }
      }
      draw();
      raf = requestAnimationFrame(frame);
    };

    const nextPitch = (why: string): void => {
      setMsg(why);
      window.setTimeout(() => {
        number.current += 1;
        if (number.current >= BAT_PITCHES) {
          done.current = true;
          window.setTimeout(() => actions.finishBaseball(hits.current, hrs.current), 500);
          return;
        }
        pitch.current = makePitch(Math.random());
        pitchStart.current = performance.now();
        trail.current = [];
        setHud({ n: number.current + 1, hits: hits.current, hrs: hrs.current });
      }, 800);
    };

    raf = requestAnimationFrame(frame);
    pitch.current = makePitch(Math.random());
    pitchStart.current = performance.now();

    const swingNow = (): void => {
      const p = pitch.current;
      if (!p || done.current) return;
      const t = (performance.now() - pitchStart.current) / 1000;
      const r = swing(p, t, Math.random());
      pitch.current = null;
      trail.current = [];
      if (r.outcome === 'whiff') {
        nextPitch('Katawan lang ang tinamaan ng bat — whiff!');
        return;
      }
      if (r.outcome === 'homerun') {
        hits.current += 1;
        hrs.current += 1;
        setMsg(`HOMERUN! ${Math.round(r.distance)} ft — lumipad sa labas! 🎉`);
      } else if (r.outcome === 'hit') {
        hits.current += 1;
        setMsg(`Clean hit! ${Math.round(r.distance)} ft.`);
      } else if (r.outcome === 'flyout') {
        setMsg('Huli sa himpapawid — flyout.');
      } else {
        setMsg('Groundout — nakuha agad ng shortstop.');
      }
      nextPitch('');
    };

    canvas.addEventListener('pointerdown', swingNow);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', swingNow);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" role="dialog" aria-label="Baseball batting">
      <div className="w-full max-w-[560px] rounded-xl border border-white/10 bg-[#16241d] p-3 shadow-2xl">
        <header className="mb-2 flex items-center justify-between text-xs">
          <span className="font-bold text-amber-200">⚾ Batting · {BAT_PITCHES} pitches — {BAT_POT_HITS}+ hits = ₱40 mula sa tambayan</span>
          <span className="text-white/70">#{hud.n}/{BAT_PITCHES} · hits {hud.hits} · HR {hud.hrs}</span>
        </header>
        <canvas
          ref={canvasRef}
          width={BAT.width}
          height={BAT.height}
          className="w-full touch-none rounded-lg"
          style={{ aspectRatio: `${BAT.width}/${BAT.height}` }}
        />
        <p className="mt-2 min-h-[18px] text-xs text-white/70">{msg}</p>
        {!done.current && (
          <p className="text-[11px] text-white/40">Timing: sa ginintuang band ang bola dapat kapag umindak ka. Lapit sa gitna = mas malayo ang laba.</p>
        )}
        <button
          className="mt-1 text-[11px] text-white/40 underline"
          onClick={() => actions.closeMinigame()}
        >
          Umalis sa diamond (consumes the session)
        </button>
      </div>
    </div>
  );
}
