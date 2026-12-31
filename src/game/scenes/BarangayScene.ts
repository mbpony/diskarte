import Phaser from 'phaser';
import {
  COLORS, GAME_HEIGHT, GAME_WIDTH, INTERACT_DISTANCE,
  PLAYER_SPAWN_X, PLAYER_SPAWN_Y, PLAYER_SPEED,
  WORLD_HEIGHT, WORLD_WIDTH,
} from '../config';
import poisJson from '../../data/pois.json';
import { poiSchema } from '../../data/schemas';
import type { PoiData } from '../../data/types';
import { actions, useGameStore } from '../../state/store';
import { touchVector } from '../touchInput';

const POIS: PoiData[] = poiSchema.array().parse(poisJson);

const KIND_COLORS: Record<PoiData['kind'], number> = {
  home: 0x7f9a8a,
  shop: 0xa68f5c,
  documents: 0x5c7f9a,
  job_board: 0x9a5c7a,
  travel: 0x5f6f66,
  market: 0x8f7a4a,
  convenience: 0x9a8a5c,
  services: 0x6f7f8f,
  rentals: 0x7f6f5f,
  park: 0x5f8f5a,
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

// v0.4: full San Isidro map (GDD §5.3: 2048×1536) — camera follows, jeepney stops,
// tricycle hops, rain during bagyo, day/night ambience, on-duty NPC markers.
export class BarangayScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Rectangle;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<'w' | 'a' | 's' | 'd', Phaser.Input.Keyboard.Key>;
  private interactKey!: Phaser.Input.Keyboard.Key;
  private phoneKey!: Phaser.Input.Keyboard.Key;
  private prompt!: Phaser.GameObjects.Text;
  private overlay!: Phaser.GameObjects.Rectangle;
  private highlight!: Phaser.GameObjects.Graphics;
  private rain!: Phaser.GameObjects.Graphics;
  private npcLayer!: Phaser.GameObjects.Container;
  private nearPoi: PoiData | null = null;
  private lastNearPoiId: string | null = null;
  private drawnHour = -1;

  constructor() { super('BarangayScene'); }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.bg);
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.drawWorld();

    this.highlight = this.add.graphics().setDepth(4);
    this.npcLayer = this.add.container(0, 0).setDepth(5);

    this.player = this.add.rectangle(PLAYER_SPAWN_X, PLAYER_SPAWN_Y, 16, 16, COLORS.accent);
    this.physics.add.existing(this.player);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setCollideWorldBounds(true);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);

    // Viewport-fixed layers (scrollFactor 0): ambient tint, rain, prompt.
    this.overlay = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0)
      .setDepth(10)
      .setScrollFactor(0);
    this.rain = this.add.graphics().setDepth(11).setScrollFactor(0);
    const kb = this.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.wasd = { w: kb.addKey('W'), a: kb.addKey('A'), s: kb.addKey('S'), d: kb.addKey('D') };
    this.interactKey = kb.addKey('E');
    this.phoneKey = kb.addKey('P');
    // §17.4: tap a building to interact — open it when close, hint when not.
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const s = useGameStore.getState();
      if (s.activePoiId || s.phoneOpen) return;
      const hit = POIS.find(
        (q) => p.worldX >= q.x - 24 && p.worldX <= q.x + q.w + 24 && p.worldY >= q.y - 24 && p.worldY <= q.y + q.h + 24,
      );
      if (!hit) return;
      if (this.nearPoi?.id === hit.id) actions.openPoi(hit.id);
      else actions.flashToast(`Walk closer to enter ${hit.name}.`);
    });
    this.prompt = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 28, '', {
        color: '#ffffff', fontSize: '15px', backgroundColor: '#00000080',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5)
      .setDepth(20)
      .setScrollFactor(0);
  }

  update(): void {
    const { activePoiId, clock, scheduler, data, pendingTeleportPoiId } = useGameStore.getState();
    const phoneOpen = useGameStore.getState().phoneOpen;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    if (activePoiId || phoneOpen) {
      body.setVelocity(0, 0);
    } else {
      let vx = 0;
      let vy = 0;
      if (this.cursors.left.isDown || this.wasd.a.isDown) vx = -PLAYER_SPEED;
      else if (this.cursors.right.isDown || this.wasd.d.isDown) vx = PLAYER_SPEED;
      if (this.cursors.up.isDown || this.wasd.w.isDown) vy = -PLAYER_SPEED;
      else if (this.cursors.down.isDown || this.wasd.s.isDown) vy = PLAYER_SPEED;
      body.setVelocity(vx, vy);
      // §17.4: the virtual stick overrides keyboard movement when engaged.
      if (touchVector.x !== 0 || touchVector.y !== 0) {
        body.setVelocity(touchVector.x * body.maxSpeed, touchVector.y * body.maxSpeed);
      }
    }
    this.updateNearPoi();

    // Tricycle/jeepney arrival: place the player at the destination's doorstep.
    if (pendingTeleportPoiId) {
      const dest = POIS.find((p) => p.id === pendingTeleportPoiId);
      if (dest) {
        this.player.setPosition(dest.x + dest.w / 2, dest.y + dest.h + 24);
        body.reset(this.player.x, this.player.y);
      }
      useGameStore.setState({ pendingTeleportPoiId: null });
    }

    const now = clock.now();
    const hour = Math.floor(now.minutes / 60);

    // Ambient tint follows the in-game clock.
    const { color, alpha } = lightAt(now.minutes / 60);
    this.overlay.setFillStyle(color, alpha);

    // Rain while bagyo is active (GDD §5.4: weather as visual + mood modifier).
    this.drawRain();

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
    if (Phaser.Input.Keyboard.JustDown(this.phoneKey) && !activePoiId) {
      actions.togglePhone();
    }
  }

  private drawRain(): void {
    const raining = useGameStore.getState().sim.activeEvents().some((e) => e.id === 'evt_bagyo');
    this.rain.clear();
    if (!raining) return;
    const t = this.time.now;
    this.rain.lineStyle(1, 0xaaccee, 0.4);
    for (let i = 0; i < 48; i++) {
      const seed = i * 2654435761;
      const x = ((seed >>> 8) % GAME_WIDTH + ((t / 3) % GAME_HEIGHT)) % GAME_WIDTH;
      const y = ((seed >>> 16) % GAME_HEIGHT + t / 2) % GAME_HEIGHT;
      this.rain.beginPath();
      this.rain.moveTo(x, y);
      this.rain.lineTo(x - 4, y + 14);
      this.rain.strokePath();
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
    // Publish for the touch UI (interact button) — only on change, no per-frame renders.
    const nextId = best?.id ?? null;
    if (nextId !== this.lastNearPoiId) {
      this.lastNearPoiId = nextId;
      useGameStore.setState({ nearPoiId: nextId });
    }
  }

  private distanceToRect(p: PoiData, px: number, py: number): number {
    const cx = Phaser.Math.Clamp(px, p.x, p.x + p.w);
    const cy = Phaser.Math.Clamp(py, p.y, p.y + p.h);
    return Phaser.Math.Distance.Between(px, py, cx, cy);
  }

  private drawWorld(): void {
    const g = this.add.graphics();
    // Streets: a band along the bottom plus avenues between POI rows.
    g.fillStyle(COLORS.street, 1).fillRect(0, 1150, WORLD_WIDTH, 386);
    g.fillStyle(COLORS.sidewalk, 1).fillRect(0, 1120, WORLD_WIDTH, 30);
    g.fillStyle(COLORS.sidewalk, 1).fillRect(0, 340, WORLD_WIDTH, 26);
    g.fillStyle(COLORS.sidewalk, 1).fillRect(0, 700, WORLD_WIDTH, 26);
    for (const p of POIS) {
      g.fillStyle(KIND_COLORS[p.kind], 1).fillRect(p.x, p.y, p.w, p.h);
      this.add.text(p.x + 10, p.y + 10, p.name, {
        color: '#10231b', fontSize: '14px', fontStyle: 'bold',
      });
    }
  }
}
