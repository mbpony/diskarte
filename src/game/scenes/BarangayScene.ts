import Phaser from 'phaser';
import {
  COLORS, GAME_HEIGHT, GAME_WIDTH, INTERACT_DISTANCE,
  PLAYER_SPAWN_X, PLAYER_SPAWN_Y, PLAYER_SPEED,
} from '../config';
import poisJson from '../../data/pois.json';
import { poiSchema } from '../../data/schemas';
import type { PoiData } from '../../data/types';
import { actions, useGameStore } from '../../state/store';

const POIS: PoiData[] = poiSchema.array().parse(poisJson);

const KIND_COLORS: Record<PoiData['kind'], number> = {
  home: 0x7f9a8a,
  shop: 0xa68f5c,
  documents: 0x5c7f9a,
  job_board: 0x9a5c7a,
  travel: 0x5f6f66,
};

// v0.2: data-driven barangay — walk with arrows/WASD, press E to interact with a POI.
export class BarangayScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Rectangle;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<'w' | 'a' | 's' | 'd', Phaser.Input.Keyboard.Key>;
  private interactKey!: Phaser.Input.Keyboard.Key;
  private prompt!: Phaser.GameObjects.Text;
  private nearPoi: PoiData | null = null;

  constructor() { super('BarangayScene'); }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.bg);
    this.drawWorld();
    this.player = this.add.rectangle(PLAYER_SPAWN_X, PLAYER_SPAWN_Y, 16, 16, COLORS.accent);
    this.physics.add.existing(this.player);
    (this.player.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);
    const kb = this.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.wasd = { w: kb.addKey('W'), a: kb.addKey('A'), s: kb.addKey('S'), d: kb.addKey('D') };
    this.interactKey = kb.addKey('E');
    this.prompt = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 28, '', {
        color: '#ffffff', fontSize: '15px', backgroundColor: '#00000080',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5);
  }

  update(): void {
    const { activePoiId } = useGameStore.getState();
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    if (activePoiId) {
      body.setVelocity(0, 0);
    } else {
      let vx = 0;
      let vy = 0;
      if (this.cursors.left.isDown || this.wasd.a.isDown) vx = -PLAYER_SPEED;
      else if (this.cursors.right.isDown || this.wasd.d.isDown) vx = PLAYER_SPEED;
      if (this.cursors.up.isDown || this.wasd.w.isDown) vy = -PLAYER_SPEED;
      else if (this.cursors.down.isDown || this.wasd.s.isDown) vy = PLAYER_SPEED;
      body.setVelocity(vx, vy);
    }
    this.updateNearPoi();
    this.prompt.setText(activePoiId || !this.nearPoi ? '' : `[E] ${this.nearPoi.name}`);
    if (Phaser.Input.Keyboard.JustDown(this.interactKey)) {
      if (activePoiId) actions.closePoi();
      else if (this.nearPoi) actions.openPoi(this.nearPoi.id);
    }
  }

  private updateNearPoi(): void {
    const px = this.player.x;
    const py = this.player.y;
    let best: PoiData | null = null;
    let bestD = INTERACT_DISTANCE;
    for (const p of POIS) {
      const d = this.distanceToRect(p, px, py);
      if (d <= bestD) { bestD = d; best = p; }
    }
    this.nearPoi = best;
  }

  private distanceToRect(p: PoiData, px: number, py: number): number {
    const cx = Phaser.Math.Clamp(px, p.x, p.x + p.w);
    const cy = Phaser.Math.Clamp(py, p.y, p.y + p.h);
    return Phaser.Math.Distance.Between(px, py, cx, cy);
  }

  private drawWorld(): void {
    const g = this.add.graphics();
    g.fillStyle(COLORS.street, 1).fillRect(0, GAME_HEIGHT - 120, GAME_WIDTH, 120);
    g.fillStyle(COLORS.sidewalk, 1).fillRect(0, GAME_HEIGHT - 140, GAME_WIDTH, 20);
    for (const p of POIS) {
      g.fillStyle(KIND_COLORS[p.kind], 1).fillRect(p.x, p.y, p.w, p.h);
      this.add.text(p.x + 10, p.y + 10, p.name, {
        color: '#10231b', fontSize: '14px', fontStyle: 'bold',
      });
    }
  }
}
