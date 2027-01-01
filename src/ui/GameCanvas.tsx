import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../game/config';
import { BarangayScene } from '../game/scenes/BarangayScene';
import { InteriorScene } from '../game/scenes/InteriorScene';
import { MetroScene } from '../game/scenes/MetroScene';
import { IslaScene } from '../game/scenes/IslaScene';

export function GameCanvas(): JSX.Element {
  const host = useRef<HTMLDivElement>(null);
  const game = useRef<Phaser.Game | null>(null);

  useEffect(() => {
    if (game.current || !host.current) return;
    game.current = new Phaser.Game({
      type: Phaser.AUTO,
      parent: host.current,
      width: GAME_WIDTH,
      height: GAME_HEIGHT,
      backgroundColor: '#1e2a26',
      // §25.14: playable down to a 360px viewport — FIT scales the canvas.
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      physics: { default: 'arcade', arcade: { debug: false } },
      scene: [BarangayScene, InteriorScene, MetroScene, IslaScene],
    });
    return () => {
      game.current?.destroy(true);
      game.current = null;
    };
  }, []);

  return (
    <div
      ref={host}
      className="mx-auto aspect-[8/5] w-full max-w-[1024px] touch-none select-none overflow-hidden rounded-lg border-[3px] border-[#4a2c14] shadow-[0_4px_0_#33200f]"
      style={{ maxHeight: 'min(70dvh, 660px)' }}
      role="application"
      aria-label="Diskarte barangay map"
    />
  );
}
