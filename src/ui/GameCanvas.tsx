import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../game/config';
import { BarangayScene } from '../game/scenes/BarangayScene';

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
      physics: { default: 'arcade', arcade: { debug: false } },
      scene: [BarangayScene],
    });
    return () => {
      game.current?.destroy(true);
      game.current = null;
    };
  }, []);

  return (
    <div
      ref={host}
      className="overflow-hidden rounded-lg border border-white/10"
      role="application"
      aria-label="Diskarte barangay map"
    />
  );
}
