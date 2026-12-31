import { useEffect, useRef, useState } from 'react';
import { actions } from '../state/store';
import { SWIM_STROKES, SWIM_ZONE_HALF, isPerfectStroke, swimMarker } from '../game/minigames/swim';

// §16 interactive hobby: rhythm strokes — tap/space when the marker is in the green.
export function SwimGame(): JSX.Element {
  const [perfect, setPerfect] = useState(0);
  const [strokes, setStrokes] = useState(0);
  const [feedback, setFeedback] = useState<'hit' | 'miss' | null>(null);
  const markerRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(false);
  const stateRef = useRef({ strokes: 0, perfect: 0, done: false });
  stateRef.current = { strokes, perfect, done: doneRef.current };

  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const frame = (now: number): void => {
      if (markerRef.current) {
        const x = swimMarker(now - t0);
        markerRef.current.style.transform = `translateX(${x}px)`;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const stroke = (): void => {
    if (stateRef.current.done || stateRef.current.strokes >= SWIM_STROKES) return;
    const x = swimMarker(performance.now() % 100000000);
    const good = isPerfectStroke(x);
    const nextStrokes = stateRef.current.strokes + 1;
    const nextPerfect = stateRef.current.perfect + (good ? 1 : 0);
    setStrokes(nextStrokes);
    setPerfect(nextPerfect);
    setFeedback(good ? 'hit' : 'miss');
    window.setTimeout(() => setFeedback(null), 220);
    if (nextStrokes >= SWIM_STROKES) {
      doneRef.current = true;
      window.setTimeout(() => actions.finishSwim(nextPerfect), 650);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.code === 'Space') {
        e.preventDefault();
        stroke();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const done = strokes >= SWIM_STROKES;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" role="dialog" aria-label="Swimming strokes">
      <div className="w-full max-w-[520px] rounded-xl border border-white/10 bg-[#16241d] p-4 shadow-2xl">
        <header className="mb-3 flex items-center justify-between text-xs">
          <span className="font-bold text-sky-200">🏊 Swimming · ritmo ng sapatos... este, stroke!</span>
          <span className="text-white/70">Stroke {Math.min(strokes + 1, SWIM_STROKES)}/{SWIM_STROKES}</span>
        </header>
        <div className="relative mx-auto mb-4 h-12 w-full max-w-[360px] overflow-hidden rounded-lg bg-sky-900/60">
          <div
            className="absolute top-0 h-full bg-emerald-500/30"
            style={{ left: `calc(50% - ${SWIM_ZONE_HALF}px)`, width: SWIM_ZONE_HALF * 2 }}
          />
          <div className="absolute top-0 h-full w-[3px] bg-emerald-400" style={{ left: '50%' }} />
          <div
            ref={markerRef}
            className={`absolute top-1 h-10 w-10 rounded-full ${feedback === 'hit' ? 'bg-emerald-300' : feedback === 'miss' ? 'bg-rose-300' : 'bg-amber-300'}`}
            style={{ left: 'calc(50% - 20px)' }}
          >
            <span className="flex h-full w-full items-center justify-center text-lg">🏊</span>
          </div>
        </div>
        <p className="mb-2 text-center text-xs text-white/60">
          {done
            ? `Natapos! ${perfect}/${SWIM_STROKES} perfect strokes — sarap ng ligo… este, lap.`
            : 'Tap anywhere (or Space) kapag nasa green ang swimmer — perfect stroke!'}
        </p>
        {!done && (
          <button
            className="mx-auto block w-full max-w-[300px] rounded-lg bg-amber-400 py-3 text-sm font-black text-black active:bg-amber-500"
            onClick={stroke}
          >
            STROKE!
          </button>
        )}
        {done && (
          <button
            className="mx-auto mt-1 block rounded bg-amber-400 px-6 py-2 text-xs font-bold text-black hover:bg-amber-300"
            onClick={() => actions.finishSwim(perfect)}
          >
            Tapos na
          </button>
        )}
        <button
          className="mx-auto mt-2 block text-[11px] text-white/40 underline"
          onClick={() => actions.closeMinigame()}
        >
          Umalis ng pool (consumes the session)
        </button>
      </div>
    </div>
  );
}
