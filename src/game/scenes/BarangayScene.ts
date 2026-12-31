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

// §16 art direction (v0.4): chibi sprite pass — generated art with magenta-keyed
// transparency in public/game/. POIs without a sprite yet fall back to a
// code-drawn block and get their sprite in the next art batch.
const SPRITE_BY_POI: Record<string, string> = {
  poi_home: 'rentals',
  poi_sari_sari: 'sari_sari',
  poi_bakery: 'bakery',
  poi_convenience: 'convenience',
  poi_commercial_strip: 'commercial',
  poi_barangay_hall: 'barangay_hall',
  poi_karinderya: 'karinderya',
};

const FALLBACK_FILL: Record<string, number> = {
  poi_clinic: 0xe8e4da,
  poi_internet_cafe: 0x6fa8dc,
  poi_employment_center: 0xd8b0dc,
  poi_public_market: 0xe8b86a,
  poi_rentals: 0xc9a882,
  poi_park: 0x86c26a,
};

// Cutie pastel palette (§16.1 warm daylight / cozy barangay).
const GRASS = 0x8fbf6f;
const GRASS_DARK = 0x7fb35f;
const FLOWERS = [0xf9a8d4, 0xfde68a, 0xfca5a5, 0xa5f3fc];
const ROAD = 0x50505e;
const ROAD_LINE = 0xf2e9c9;
const SIDEWALK = 0xc9bba4;
const PATH = 0xb49b72;

const ROAD_TOP = 1200;
const ROAD_BOT = 1380;
const LANES = { east: 1252, west: 1338, tri: 1300 };
// Jeepney stop x-positions on the road (sheds), by route-stop POI id.
const STOP_X: Record<string, number> = {
  poi_jeepney_terminal: 860,
  poi_public_market: 250,
  poi_employment_center: 1365,
  poi_clinic: 610,
};
const SHED_X = [250, 610, 860, 1365];
const PALMS: [number, number][] = [
  [320, 60], [700, 50], [1080, 60], [1460, 50], [1880, 60],
  [60, 400], [380, 420], [760, 400], [1140, 420], [1520, 400], [1900, 420],
  [350, 790], [830, 810], [1900, 800],
  [1230, 1010], [1580, 1100],
  [250, 1470], [900, 1480], [1550, 1470],
];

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

interface Vehicle {
  sprite: Phaser.GameObjects.Image;
  dir: 1 | -1;
  speed: number;
  mode: 'ambient' | 'ride';
}

// v0.4: chibi San Isidro (GDD §5.3 world, §16 art) — illustrated storefronts,
// a real road band with boarding sheds, ambient jeepney/tricycle traffic,
// ride cinematics (§11: the joy of travel — the jeepney actually drives you),
// day/night ambience, rain during bagyo, on-duty NPC markers.
export class BarangayScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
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
  private jeepEast!: Vehicle;
  private jeepWest!: Vehicle;
  private tri!: Vehicle;
  private ride: { vehicle: Vehicle; targetX: number; toPoiId: string; seat: number } | null = null;

  constructor() { super('BarangayScene'); }

  preload(): void {
    // Chibi art pass (public/game/*.png, magenta-keyed → transparent).
    this.load.setBaseURL('./game/');
    for (const tex of new Set(['character', 'jeepney', 'tricycle', 'palm', ...Object.values(SPRITE_BY_POI)])) {
      this.load.image(tex, `${tex}.png`);
    }
  }

  create(): void {
    this.cameras.main.setBackgroundColor(GRASS);
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.drawWorld();
    this.spawnVehicles();

    this.highlight = this.add.graphics().setDepth(8);
    this.npcLayer = this.add.container(0, 0).setDepth(7);

    // Chibi player sprite with a small feet-box collider.
    this.player = this.physics.add
      .sprite(PLAYER_SPAWN_X, PLAYER_SPAWN_Y, 'character')
      .setDepth(6)
      .setScale(0.26);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setSize(110, 70, true); // texture px × scale 0.26 ≈ 29×18 world px
    body.setCollideWorldBounds(true);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);

    // Buildings, palm trunks and the gazebo are solid — no more ghost-walking.
    const solids = this.physics.add.staticGroup();
    for (const poi of POIS) {
      if (poi.kind === 'travel' || poi.kind === 'park') continue;
      const block = this.add.rectangle(poi.x + poi.w / 2, poi.y + poi.h / 2, poi.w, poi.h);
      solids.add(block);
    }
    const gazebo = POIS.find((p) => p.id === 'poi_park');
    if (gazebo) solids.add(this.add.rectangle(gazebo.x + gazebo.w / 2, gazebo.y + gazebo.h - 70, 170, 90));
    for (const [x, y] of PALMS) solids.add(this.add.rectangle(x, y + 34, 46, 40));
    this.physics.add.collider(this.player, solids);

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

  update(_time: number, delta: number): void {
    const state = useGameStore.getState();
    const { activePoiId, clock, scheduler, data } = state;
    const body = this.player.body as Phaser.Physics.Arcade.Body;

    // §11 ride cinematics: the vehicle drives, the player rides along.
    if (!this.ride && state.activeRide) this.beginRide(state.activeRide.vehicle, state.activeRide.toPoiId);
    if (this.ride) {
      this.advanceRide(delta);
    } else if (activePoiId || state.phoneOpen) {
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
      this.updateNearPoi();
    }

    const now = clock.now();
    const hour = Math.floor(now.minutes / 60);

    // Ambient tint follows the in-game clock.
    const { color, alpha } = lightAt(now.minutes / 60);
    this.overlay.setFillStyle(color, alpha);

    this.moveAmbient(delta);
    this.drawRain();

    // Interaction glow around the nearest POI (hidden while a modal is open).
    this.highlight.clear();
    if (this.nearPoi && !activePoiId && !this.ride) {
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
          const x = poi.x + poi.w / 2 + i * 22 - 10;
          const y = poi.y + poi.h + 18;
          const dot = this.add.circle(x, y, 8, COLORS.accent);
          const label = this.add.text(x - 4, y - 6, npc.name.charAt(0), {
            color: '#10231b', fontSize: '11px', fontStyle: 'bold',
          });
          this.npcLayer.add([dot, label]);
        });
      }
    }

    this.prompt.setText(
      activePoiId || !this.nearPoi || this.ride ? '' : `[E] ${this.nearPoi.name}`,
    );
    if (Phaser.Input.Keyboard.JustDown(this.interactKey)) {
      if (activePoiId) actions.closePoi();
      else if (this.nearPoi) actions.openPoi(this.nearPoi.id);
    }
    if (Phaser.Input.Keyboard.JustDown(this.phoneKey) && !activePoiId) {
      actions.togglePhone();
    }
  }

  // --- travel cinematics -------------------------------------------------

  private beginRide(vehicle: 'jeepney' | 'tricycle', toPoiId: string): void {
    const dest = POIS.find((p) => p.id === toPoiId);
    if (!dest) return;
    if (vehicle === 'jeepney') {
      const targetX = STOP_X[toPoiId] ?? dest.x + dest.w / 2;
      const dir: 1 | -1 = targetX >= this.player.x ? 1 : -1;
      const jeep = dir === 1 ? this.jeepEast : this.jeepWest;
      jeep.sprite.setFlipX(dir === -1);
      jeep.sprite.setPosition(this.player.x, dir === 1 ? LANES.east : LANES.west);
      jeep.mode = 'ride';
      this.ride = { vehicle: jeep, targetX, toPoiId, seat: dir === 1 ? -30 : 30 };
    } else {
      const targetX = Phaser.Math.Clamp(dest.x + dest.w / 2, 80, WORLD_WIDTH - 80);
      this.tri.sprite.setFlipX(targetX < this.player.x);
      this.tri.sprite.setPosition(this.player.x, LANES.tri);
      this.tri.mode = 'ride';
      this.ride = { vehicle: this.tri, targetX, toPoiId, seat: -30 };
    }
    // The chibi rides on top of the vehicle — cutie-style, camera follows.
    this.player.setDepth(6);
  }

  private advanceRide(delta: number): void {
    const ride = this.ride!;
    const v = ride.vehicle;
    const step = v.speed * (delta / 1000);
    const dx = ride.targetX - v.sprite.x;
    if (Math.abs(dx) <= step + 2) {
      // Disembark at the destination.
      v.sprite.x = ride.targetX;
      v.mode = 'ambient';
      const dest = POIS.find((p) => p.id === ride.toPoiId)!;
      const onRoad = dest.y >= ROAD_TOP;
      const dropX = onRoad ? dest.x + dest.w / 2 : dest.x + dest.w / 2;
      const dropY = onRoad ? ROAD_TOP - 16 : dest.y + dest.h + 30;
      this.player.setPosition(dropX, dropY);
      (this.player.body as Phaser.Physics.Arcade.Body).reset(dropX, dropY);
      this.ride = null;
      useGameStore.setState({ activeRide: null });
    } else {
      v.sprite.x += Math.sign(dx) * Math.min(step, Math.abs(dx));
    }
    // The player rides along (camera follows the player, so it follows the ride).
    this.player.setPosition(v.sprite.x + ride.seat, v.sprite.y + 8);
  }

  // --- ambient traffic ---------------------------------------------------

  private spawnVehicles(): void {
    this.jeepEast = {
      sprite: this.add.image(-260, LANES.east, 'jeepney').setDepth(5),
      dir: 1, speed: 130, mode: 'ambient',
    };
    this.jeepWest = {
      sprite: this.add.image(WORLD_WIDTH + 260, LANES.west, 'jeepney').setDepth(5).setFlipX(true),
      dir: -1, speed: 112, mode: 'ambient',
    };
    this.tri = {
      sprite: this.add.image(450, LANES.tri, 'tricycle').setDepth(5),
      dir: 1, speed: 92, mode: 'ambient',
    };
  }

  private moveAmbient(delta: number): void {
    for (const v of [this.jeepEast, this.jeepWest, this.tri]) {
      if (v.mode !== 'ambient') continue;
      v.sprite.x += v.dir * v.speed * (delta / 1000);
      if (v.sprite.x > WORLD_WIDTH + 280) v.sprite.x = -280;
      if (v.sprite.x < -280) v.sprite.x = WORLD_WIDTH + 280;
    }
  }

  // --- world painting ----------------------------------------------------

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

    // Grass with mottled patches + flower dots (cutie texture, deterministic).
    g.fillStyle(GRASS, 1).fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    for (let i = 0; i < 46; i++) {
      const x = (i * 733) % WORLD_WIDTH;
      const y = ((i * 337) % 1100) + 20;
      g.fillStyle(GRASS_DARK, 0.55).fillEllipse(x, y, 120 + (i % 5) * 30, 46);
    }
    for (let i = 0; i < 70; i++) {
      const x = (i * 443 + 60) % WORLD_WIDTH;
      const y = ((i * 257) % 1120) + 10;
      g.fillStyle(FLOWERS[i % FLOWERS.length]!, 0.9).fillCircle(x, y, 3);
    }

    // The main road runs the full width — it exits both map edges (next
    // barangays connect through it in the following map-instance pass).
    g.fillStyle(SIDEWALK, 1).fillRect(0, 1160, WORLD_WIDTH, 40);
    g.fillStyle(ROAD, 1).fillRect(0, ROAD_TOP, WORLD_WIDTH, ROAD_BOT - ROAD_TOP);
    g.fillStyle(SIDEWALK, 1).fillRect(0, ROAD_BOT, WORLD_WIDTH, 40);
    for (let x = 20; x < WORLD_WIDTH; x += 92) {
      g.fillStyle(ROAD_LINE, 0.85).fillRect(x, 1287, 54, 8);
    }
    // Crosswalk in front of the terminal.
    for (let x = 772; x < 948; x += 40) {
      g.fillStyle(ROAD_LINE, 0.5).fillRect(x, ROAD_TOP + 8, 20, 164);
    }
    // Dirt paths from the middle row down to the sidewalk.
    for (const x of [245, 610, 860, 1365]) {
      g.fillStyle(PATH, 0.55).fillRect(x - 30, 1060, 60, 100);
    }

    // Boarding sheds along the road.
    for (const x of SHED_X) {
      g.fillStyle(0x8a5a3a, 1).fillRect(x - 70, 1146, 140, 16);
      g.fillStyle(0x6e4527, 1).fillRect(x - 62, 1162, 8, 34);
      g.fillStyle(0x6e4527, 1).fillRect(x + 54, 1162, 8, 34);
      g.fillStyle(0xa8794f, 1).fillRect(x - 44, 1186, 88, 10);
    }

    // Buildings: chibi storefront sprites (or code-drawn fallbacks).
    for (const poi of POIS) {
      const cx = poi.x + poi.w / 2;
      const front = poi.y + poi.h;
      const tex = SPRITE_BY_POI[poi.id];
      if (tex && this.textures.exists(tex)) {
        const img = this.add.image(cx, front + 8, tex).setOrigin(0.5, 1).setDepth(3);
        const maxW = poi.w + 50;
        const maxH = 320;
        const scale = Math.min(maxW / img.width, maxH / img.height, 1.2);
        img.setScale(scale);
      } else {
        g.fillStyle(FALLBACK_FILL[poi.id] ?? 0x9aa88f, 1).fillRoundedRect(poi.x, poi.y, poi.w, poi.h, 12);
        g.fillStyle(0x000000, 0.14).fillRect(poi.x, poi.y + poi.h - 26, poi.w, 26);
      }
      // Name sign under the front of the building.
      this.add
        .text(cx, front + 14, poi.name, {
          color: '#ffffff', fontSize: '13px', fontStyle: 'bold',
          backgroundColor: '#0c1a14b0', padding: { x: 6, y: 3 },
        })
        .setOrigin(0.5, 0)
        .setDepth(4);
    }

    // Park dressing: gazebo silhouette, benches, extra flowers.
    const park = POIS.find((p) => p.id === 'poi_park');
    if (park) {
      const cx = park.x + park.w / 2;
      const cy = park.y + park.h - 70;
      g.fillStyle(0xb08968, 1).fillEllipse(cx, cy + 46, 190, 44);
      g.fillStyle(0xb08968, 1).fillRect(cx - 70, cy - 10, 12, 60);
      g.fillStyle(0xb08968, 1).fillRect(cx + 58, cy - 10, 12, 60);
      g.fillStyle(0xcd6f56, 1).fillTriangle(cx - 96, cy - 6, cx + 96, cy - 6, cx, cy - 86);
      g.fillStyle(0xa8794f, 1).fillRect(cx - 120, cy + 16, 70, 12);
      g.fillStyle(0xa8794f, 1).fillRect(cx + 52, cy + 16, 70, 12);
    }

    // Palms everywhere.
    for (const [x, y] of PALMS) {
      if (this.textures.exists('palm')) {
        const palm = this.add.image(x, y + 44, 'palm').setOrigin(0.5, 1).setDepth(2);
        palm.setScale(0.42);
      }
    }
  }
}
