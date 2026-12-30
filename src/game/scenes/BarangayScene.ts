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

// Ambient light by hour: piecewise color + alpha, lerped at the seams (GDD §16.1
// warm daylight / cool night variants). Entries: [hour, color, alpha].
const LIGHT_RAMP: [number, number, number][] = [
  [0, 0x0a1030, 0.55], // deep night
  [5, 0x14204a, 0.5], // pre-dawn
  [6.5, 0x50406a, 0.3], // dawn glow
  [8, 0x000000, 0], // clear morning
  [16.5, 0x000000, 0], // afternoon
  [18, 0xd86a2a, 0.22], // golden dusk
  [19.5, 0x14204a, 0.45], // night falls
  [24, 0x0a1030, 0.55], // deep night
];

function lightAt(hour: number): { color: number; alpha: number } {
  for (let i = 0; i < LIGHT_RAMP.length - 1; i++) {
    const [h1, c1, a1] = LIGHT_RAMP[i]!;
    const [h2, c2, a2] = LIGHT_RAMP[i + 1]!;
    if (hour >= h1 && hour < h2) {
      const t = (hour - h1) / (h2 - h1); // 0..1 within the band
      const r = Math.round(((c1 >> 16) & 255) + ((((c2 >> 16) & 255) - ((c1 >> 16) & 255)) * t));
      const g = Math.round(((c1 >> 8) & 255) + ((((c2 >> 8) & 255) - ((c1 >> 8) & 255)) * t));
      const b = Math.round((c1 & 255) + (((c2 & 255) - (c1 & 255)) * t));
      return { color: Phaser.Display.Color.GetColor(r, g, b), alpha: a1 + (a2 - a1) * t };
    }
  }
  const last = LIGHT_RAMP[LIGHT_RAMP.length - 1]!;
  return { color: last[1], alpha: last[2] };
}

// v0.3: data-driven barangay — day/night ambience, on-duty NPC markers, interaction glow.
export class BarangayScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Rectangle;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<'w' | 'a' | 's' | 'd', Phaser.Input.Keyboard.Key>;
  private interactKey!: Phaser.Input.Keyboard.Key;
  private prompt!: Phaser.GameObjects.Text;
  private overlay!: Phaser.GameObjects.Rectangle;
  private highlight!: Phaser.GameObjects.Graphics;
  private npcLayer!: Phaser.GameObjects.Container;
  private nearPoi: PoiData | null = null;
  private drawnHour = -1;

  constructor() { super('BarangayScene'); }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.bg);
    this.drawWorld();
    this.player = this.add.rectangle(PLAYER_SPAWN_X, PLAYER_SPAWN_Y, 16, 16, COLORS.accent);
    this.physics.add.existing(this.player);
    (this.player.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);
    this.highlight = this.add.graphics().setDepth(4);
    this.npcLayer = this.add.container(0, 0).setDepth(5);
    this.overlay = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0)
      .setDepth(10);
    const kb = this.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.wasd = { w: kb.addKey('W'), a: kb.addKey('A'), s: kb.addKey('S'), d: kb.addKey('D') };
    this.interactKey = kb.addKey('E');
    this.prompt = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 28, '', {
        color: '#ffffff', fontSize: '15px', backgroundColor: '#00000080',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5)
      .setDepth(20);
  }

  update(): void {
    const { activePoiId, clock, scheduler, data } = useGameStore.getState();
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

    const now = clock.now();
    const hour = Math.floor(now.minutes / 60);

    // Ambient tint follows the in-game clock.
    const { color, alpha } = lightAt(now.minutes / 60);
    this.overlay.setFillStyle(color, alpha);

    // Interaction glow around the nearest POI (hidden while a modal is open).
    this.highlight.clear();
    if (this.nearPoi && !activePoiId) {
      const pulse = 0.45 + 0.2 * Math.sin(this.time.now / 250);
      this.highlight.lineStyle(2, 0xffffff, pulse);
      this.highlight.strokeRect(this.nearPoi.x - 2, this.nearPoi.y - 2, this.nearPoi.w + 4, this.nearPoi.h + 4);
    }

    // On-duty NPC markers, redrawn when the hour changes.
    if (hour !== this.drawnHour) {
      this.drawnHour = hour;
      this.npcLayer.removeAll(true);
      for (const poi of POIS) {
        const onDuty = scheduler.atPoi(poi.id, hour);
        onDuty.forEach((npcId, i) => {
          const npc = data.npcs.find((n) => n.id === npcId);
          if (!npc) return;
          const x = poi.x + poi.w - 16 - i * 18;
          const y = poi.y + poi.h - 16;
          const dot = this.add.circle(x, y, 8, COLORS.accent);
          const label = this.add.text(x - 4, y - 6, npc.name.charAt(0), {
            color: '#10231b', fontSize: '11px', fontStyle: 'bold',
          });
          this.npcLayer.add([dot, label]);
        });
      }
    }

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
