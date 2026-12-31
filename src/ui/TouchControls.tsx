import { useRef, useState } from 'react';
import { actions, useGameStore } from '../state/store';
import { computeJoystickVector, resetTouchVector, touchVector } from '../game/touchInput';
import { interiorFor } from '../game/interiors';

function isCoarsePointer(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
}

const KNOB_TRAVEL = 34;

// §17.4: virtual stick (left thumb) + tap-to-interact companion button.
// Rendered only on coarse-pointer devices.
export function TouchControls(): JSX.Element | null {
  const [enabled] = useState(isCoarsePointer);
  const baseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const nearPoiId = useGameStore((s) => s.nearPoiId);
  const nearPoiName = useGameStore((s) => s.data.pois.find((p) => p.id === s.nearPoiId)?.name ?? null);
  const activePoiId = useGameStore((s) => s.activePoiId);
  const interiorId = useGameStore((s) => s.interiorPoiId);
  const interiorPrompt = useGameStore((s) => s.interiorPrompt);
  const interiorName = interiorId ? interiorFor(interiorId)?.name ?? null : null;

  if (!enabled) return null;

  const move = (e: React.PointerEvent<HTMLDivElement>): void => {
    const base = baseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const v = computeJoystickVector(rect.left + rect.width / 2, rect.top + rect.height / 2, e.clientX, e.clientY);
    touchVector.x = v.x;
    touchVector.y = v.y;
    setKnob({ x: v.x * KNOB_TRAVEL, y: v.y * KNOB_TRAVEL });
  };

  const release = (): void => {
    resetTouchVector();
    setKnob({ x: 0, y: 0 });
  };

  return (
    <>
      <div
        ref={baseRef}
        className="fixed bottom-5 left-5 z-30 flex h-28 w-28 touch-none items-center justify-center rounded-full border-2 border-white/25 bg-black/30"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === 'touch') move(e);
        }}
        onPointerUp={release}
        onPointerCancel={release}
        aria-label="Movement stick"
        role="application"
      >
        <div
          className="pointer-events-none h-12 w-12 rounded-full bg-white/40 shadow-inner"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      <button
        className={`fixed bottom-8 right-5 z-30 h-20 w-20 touch-none rounded-full border-2 text-center text-[11px] font-bold leading-tight ${
          activePoiId || nearPoiId
            ? 'border-amber-400/70 bg-amber-400/20 text-amber-200'
            : 'border-white/20 bg-black/30 text-white/50'
        }`}
        onClick={() => {
          if (interiorId) actions.interiorActivate();
          else if (activePoiId) actions.closePoi();
          else if (nearPoiId) actions.openPoi(nearPoiId);
        }}
        aria-label={activePoiId ? 'Close window' : nearPoiName ? `Enter ${nearPoiName}` : 'Nothing nearby'}
      >
        {interiorId
          ? (interiorPrompt ? (interiorPrompt.kind === 'door' ? 'EXIT' : interiorPrompt.label) : (interiorName ?? '···'))
          : (activePoiId ? 'CLOSE' : (nearPoiName ?? '···'))}
      </button>
    </>
  );
}
