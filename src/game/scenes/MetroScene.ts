import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import poisJson from '../../data/pois.json';
import { poiSchema } from '../../data/schemas';
import type { PoiData } from '../../data/types';
import { actions, useGameStore } from '../../state/store';
import { touchVector } from '../touchInput';
import { characterTextureFor } from '../character';
import { METRO, isMetroPoi, trainsAt, type TrainState } from '../metro';

// Metropolis district: an elevated MRT line cuts through a grid of towers.
// Trains cycle endlessly (dwell with open doors + passengers → run). Scene
// swap follows the interiors pattern: store.district flips, BarangayScene
// pauses, and this scene resumes Barangay when you ride home.
const POIS: PoiData[] = poiSchema.array().parse(poisJson).filter((p) => isMetroPoi(p.id));

const METRO_SPAWN_X = 640;
const METRO_SPAWN_Y = 1180;
const INTERACT_RANGE = 96;

const SPRITE_BY_POI: Record<string, string> = {
  poi_metro_central: 'mrt_station',
  poi_metro_east: 'mrt_station',
  poi_metro_office: 'office_tower',
  poi_metro_tech: 'tech_park',
  poi_metro_market: 'market',
};

function lightAt(hour: number): { color: number; alpha: number } {
  if (hour >= 19 || hour < 5) return { color: 0x0a1230, alpha: 0.42 };
  if (hour < 6) return { color: 0x2a2a55, alpha: 0.24 };
  if (hour >= 17) return { color: 0x503050, alpha: 0.22 };
  if (hour >= 8 && hour < 16) return { color: 0xffffff, alpha: 0 };
  return { color: 0xffeecc, alpha: 0.1 };
}

interface Walker { x: number; y: number; vx: number; color: number; bob: number }

export class MetroScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<'w' | 'a' | 's' | 'd', Phaser.Input.Keyboard.Key>;
  private interactKey!: Phaser.Input.Keyboard.Key;
  private phoneKey!: Phaser.Input.Keyboard.Key;
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private nearPoi: PoiData | null = null;
  private prompt!: Phaser.GameObjects.Text;
  private overlay!: Phaser.GameObjects.Rectangle;
  private rain!: Phaser.GameObjects.Graphics;
  private highlight!: Phaser.GameObjects.Graphics;
  private npcLayer!: Phaser.GameObjects.Container;
  private walkerGfx!: Phaser.GameObjects.Graphics;
  private railGfx!: Phaser.GameObjects.Graphics;
  private trainGfx!: Phaser.GameObjects.Graphics;
  private walkers: Walker[] = [];
  private drawnHour = -1;
  private elapsed = 0;

  constructor() {
    super('Metro');
  }

  preload(): void {
    this.load.setBaseURL('./game/');
    const textures = new Set<string>(['character', 'character_f', 'character_m']);
    for (const tex of Object.values(SPRITE_BY_POI)) textures.add(tex);
    for (const tex of textures) this.load.image(tex, `${tex}.png`);
  }

  create(): void {
    this.elapsed = 0;
    this.drawnHour = -1;
    this.physics.world.setBounds(0, 0, METRO.width, METRO.height);
    this.cameras.main.setBounds(0, 0, METRO.width, METRO.height);
    this.cameras.main.setBackgroundColor('#2b3440');

    this.drawCity();

    this.solids = this.physics.add.staticGroup();
    for (const poi of POIS) {
      if (poi.kind === 'travel' || poi.kind === 'park') continue;
      this.solids.add(this.add.rectangle(poi.x + poi.w / 2, poi.y + poi.h / 2, poi.w, poi.h));
    }
    // Street-level pylon bases (the columns holding the deck).
    for (let x = 120; x < METRO.width; x += 180) {
      this.solids.add(this.add.rectangle(x, 1044, 18, 60));
    }

    const state = useGameStore.getState();
    const spawnPoi = state.pendingTeleportPoiId
      ? POIS.find((p) => p.id === state.pendingTeleportPoiId)
      : null;
    const sx = spawnPoi ? spawnPoi.x + spawnPoi.w / 2 : METRO_SPAWN_X;
    const sy = spawnPoi ? spawnPoi.y + spawnPoi.h + 26 : METRO_SPAWN_Y;
    this.player = this.physics.add
      .sprite(sx, sy, characterTextureFor(state.playerGender))
      .setDepth(6)
      .setScale(0.3);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setSize(120, 64, true);
    body.setCollideWorldBounds(true);
    this.physics.add.collider(this.player, this.solids);
    this.cameras.main.startFollow(this.player, true, 0.14, 0.14);

    const kb = this.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.wasd = { w: kb.addKey('W'), a: kb.addKey('A'), s: kb.addKey('S'), d: kb.addKey('D') };
    this.interactKey = kb.addKey('E');
    this.phoneKey = kb.addKey('P');
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const s = useGameStore.getState();
      if (s.activePoiId || s.phoneOpen) return;
      const hit = POIS.find(
        (q) => p.worldX >= q.x - 24 && p.worldX <= q.x + q.w + 24 && p.worldY >= q.y - 24 && p.worldY <= q.y + q.h + 24,
      );
      if (!hit) return;
      const dist = Math.hypot(hit.x + hit.w / 2 - this.player.x, hit.y + hit.h / 2 - this.player.y);
      if (dist <= INTERACT_RANGE) actions.openPoi(hit.id);
      else actions.flashToast(`Walk closer to enter ${hit.name}.`);
    });

    this.overlay = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0)
      .setDepth(10)
      .setScrollFactor(0);
    this.rain = this.add.graphics().setDepth(11).setScrollFactor(0);
    this.highlight = this.add.graphics().setDepth(7);
    this.npcLayer = this.add.container(0, 0).setDepth(6);
    this.walkerGfx = this.add.graphics().setDepth(5);
    this.railGfx = this.add.graphics().setDepth(8);
    this.trainGfx = this.add.graphics().setDepth(9);
    this.prompt = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 26, '', {
        color: '#f8ead2', fontSize: '13px', fontStyle: 'bold',
        stroke: '#0d1420', strokeThickness: 3,
      })
      .setOrigin(0.5, 1)
      .setDepth(12)
      .setScrollFactor(0);

    this.drawPoiSprites();
    this.spawnWalkers();
    // The teleport brought you here — MetroScene already spawned you at the station.
    if (useGameStore.getState().pendingTeleportPoiId) {
      useGameStore.setState({ pendingTeleportPoiId: null });
    }
  }

  private drawCity(): void {
    const g = this.add.graphics().setDepth(0);
    g.fillStyle(0x39424e);
    g.fillRect(0, 0, METRO.width, METRO.height);
    // sidewalks above/below the avenue
    g.fillStyle(0x4a545f);
    g.fillRect(0, 1040, METRO.width, 40);
    g.fillRect(0, 1200, METRO.width, 40);
    g.fillStyle(0x272e38);
    g.fillRect(0, 1080, METRO.width, 120); // main avenue
    g.fillStyle(0xf2c14e);
    for (let x = 40; x < METRO.width; x += 90) g.fillRect(x, 1138, 44, 5);
    g.fillStyle(0x272e38);
    g.fillRect(700, 340, 90, METRO.height - 340);
    g.fillRect(1700, 340, 90, METRO.height - 340);
    // city blocks with window grids
    const blocks: [number, number, number, number, number][] = [
      [60, 380, 560, 260, 0x43506a], [850, 380, 500, 220, 0x3d5a52], [1840, 380, 460, 240, 0x4a4360],
      [60, 700, 560, 300, 0x3a4558], [860, 660, 700, 200, 0x44506a], [1840, 680, 460, 320, 0x3d4858],
      [60, 1250, 560, 150, 0x333e4e], [850, 1250, 560, 150, 0x374250], [1420, 1250, 880, 150, 0x333e4e],
    ];
    for (const [x, y, w, h, c] of blocks) {
      g.fillStyle(c);
      g.fillRect(x, y, w, h);
      g.fillStyle(0x0e1622);
      for (let wx = x + 12; wx < x + w - 20; wx += 34) {
        for (let wy = y + 12; wy < y + h - 20; wy += 30) {
          g.fillRect(wx, wy, 18, 14);
        }
      }
    }
    // elevated deck band + rails
    g.fillStyle(0x57646f);
    g.fillRect(0, METRO.deckTop, METRO.width, METRO.deckBottom - METRO.deckTop);
    g.fillStyle(0x1d242c);
    g.fillRect(0, METRO.railY - 4, METRO.width, 4);
    g.fillRect(0, METRO.railY + 14, METRO.width, 4);
  }

  private drawPoiSprites(): void {
    const g = this.add.graphics().setDepth(2);
    for (const poi of POIS) {
      const cx = poi.x + poi.w / 2;
      const front = poi.y + poi.h;
      const tex = SPRITE_BY_POI[poi.id];
      if (tex && this.textures.exists(tex)) {
        const img = this.add.image(cx, front + 8, tex).setOrigin(0.5, 1).setDepth(3);
        const scale = Math.min((poi.w + 60) / img.width, 340 / img.height, 1.2);
        img.setScale(scale);
        g.fillStyle(0x000000, 0.14);
        g.fillRect(poi.x, poi.y + poi.h - 20, poi.w, 20);
      } else {
        g.fillStyle(0x6b7a8a, 1);
        g.fillRoundedRect(poi.x, poi.y, poi.w, poi.h, 12);
      }
      const label = this.add
        .text(cx, poi.y - 10, poi.name, {
          color: '#f8ead2', fontSize: '11px', fontStyle: 'bold',
          stroke: '#0d1420', strokeThickness: 3,
        })
        .setOrigin(0.5, 1)
        .setDepth(4);
      label.setScale(1);
    }
  }

  private spawnWalkers(): void {
    const lanes = [1066, 1216, 1310, 966];
    for (let i = 0; i < 9; i++) {
      this.walkers.push({
        x: 120 + ((i * 271) % (METRO.width - 240)),
        y: lanes[i % lanes.length]!,
        vx: (i % 2 === 0 ? 1 : -1) * (26 + (i % 3) * 9),
        color: [0xd64541, 0x2e7d46, 0x3b6fd6, 0xc9a227][i % 4]!,
        bob: i * 40,
      });
    }
  }

  update(_time: number, delta: number): void {
    const state = useGameStore.getState();
    // Ride home: hand control back to the barangay scene.
    if (state.district !== 'metro') {
      this.scene.resume('Barangay');
      this.scene.stop('Metro');
      return;
    }
    this.elapsed += delta;

    const { activePoiId, phoneOpen, sim, clock } = state;
    if (!activePoiId && !phoneOpen) {
      const v = new Phaser.Math.Vector2(0, 0);
      if (this.cursors.left.isDown || this.wasd.a.isDown) v.x -= 1;
      if (this.cursors.right.isDown || this.wasd.d.isDown) v.x += 1;
      if (this.cursors.up.isDown || this.wasd.w.isDown) v.y -= 1;
      if (this.cursors.down.isDown || this.wasd.s.isDown) v.y += 1;
      // touchVector is a shared mutable state object (not a function).
      if (Math.hypot(touchVector.x, touchVector.y) > 0.01) {
        v.add(new Phaser.Math.Vector2(touchVector.x, touchVector.y));
      }
      const speed = 155 * (sim.rainSlowdown() ? 0.82 : 1);
      if (v.length() > 0) {
        v.normalize().scale(speed);
        (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(v.x, v.y);
      } else {
        (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
      }
      if (Math.abs((this.player.body as Phaser.Physics.Arcade.Body).velocity.x) > 12) {
        this.player.setFlipX((this.player.body as Phaser.Physics.Arcade.Body).velocity.x < 0);
      }
      this.updateNearPoi();
    }

    const now = clock.now();
    const hour = Math.floor(now.minutes / 60);
    const { color, alpha } = lightAt(now.minutes / 60);
    this.overlay.setFillStyle(color, alpha);
    this.drawRain();
    this.drawRailAndTrains();
    this.drawWalkers(delta);
    this.updateNpcMarkers(hour);

    this.prompt.setText(activePoiId || !this.nearPoi ? '' : `[E] ${this.nearPoi.name}`);
    if (Phaser.Input.Keyboard.JustDown(this.interactKey)) {
      if (activePoiId) actions.closePoi();
      else if (this.nearPoi) actions.openPoi(this.nearPoi.id);
    }
    if (Phaser.Input.Keyboard.JustDown(this.phoneKey) && !activePoiId) actions.togglePhone();
  }

  private updateNearPoi(): void {
    let best: PoiData | null = null;
    let bestD = Infinity;
    for (const poi of POIS) {
      const d = Math.hypot(poi.x + poi.w / 2 - this.player.x, poi.y + poi.h / 2 - this.player.y);
      if (d < bestD) {
        bestD = d;
        best = poi;
      }
    }
    this.nearPoi = best && bestD <= INTERACT_RANGE ? best : null;
    this.highlight.clear();
    if (this.nearPoi && !useGameStore.getState().activePoiId) {
      const pulse = 0.45 + 0.2 * Math.sin(this.time.now / 250);
      this.highlight.lineStyle(2, 0xffffff, pulse);
      this.highlight.strokeRect(this.nearPoi.x - 2, this.nearPoi.y - 2, this.nearPoi.w + 4, this.nearPoi.h + 4);
    }
  }

  private drawRailAndTrains(): void {
    const g = this.railGfx;
    g.clear();
    // pylons from deck to street
    g.fillStyle(0x3c4650);
    for (let x = 120; x < METRO.width; x += 180) {
      g.fillRect(x - 8, METRO.deckBottom, 16, 740);
      g.fillStyle(0x2f3841);
      g.fillRect(x - 14, 1074, 28, 12);
      g.fillStyle(0x3c4650);
    }
    // station platforms at deck level + roofs + stairs
    for (const sx of METRO.stationXs) {
      g.fillStyle(0x6c7a86);
      g.fillRect(sx - METRO.platformW / 2, METRO.deckTop - 34, METRO.platformW, 30);
      g.fillStyle(0x1e6fb8);
      g.fillRect(sx - METRO.platformW / 2, METRO.deckTop - 46, METRO.platformW, 12);
      g.fillStyle(0x24313c);
      for (let i = 0; i < 4; i++) {
        g.fillRect(sx - METRO.platformW / 2 + 20 + i * (METRO.platformW - 60), METRO.deckTop - 4, 10, 56);
      }
      g.fillStyle(0x8a959e);
      g.fillRect(sx - 16, METRO.deckTop + 26, 32, 60);
    }
    const t = this.trainGfx;
    t.clear();
    for (const train of trainsAt(this.elapsed)) this.drawTrain(t, train);
  }

  private drawTrain(t: Phaser.GameObjects.Graphics, train: TrainState): void {
    const carLen = METRO.carLen;
    const gap = METRO.carGap;
    const y = METRO.railY;
    for (let car = 0; car < METRO.cars; car++) {
      const tail = train.x - car * (carLen + gap) * train.dir;
      const left = Math.min(tail, tail - carLen * train.dir);
      const bodyY = y - 18;
      t.fillStyle(0xf2c14e);
      t.fillRect(left, bodyY, carLen, 34);
      t.fillStyle(0x1e6fb8);
      t.fillRect(left, bodyY + 22, carLen, 12);
      t.fillStyle(0xd64541);
      t.fillRect(left, bodyY + 12, carLen, 4);
      const heads = train.heads[car] ?? 4;
      for (let w = 0; w < 4; w++) {
        const wx = left + 8 + w * 20;
        const door = train.doorOpen && (w === 1 || w === 3);
        t.fillStyle(door ? 0x143a56 : 0x9fc4e0);
        t.fillRect(wx, bodyY + 4, 14, 12);
        if (!door && w < heads) {
          t.fillStyle(0xe8b98a);
          t.fillCircle(wx + 7, bodyY + 9, 3);
        }
      }
      t.fillStyle(0x10151b);
      t.fillCircle(left + 16, y + 16, 5);
      t.fillCircle(left + carLen - 16, y + 16, 5);
    }
    // headlight at the nose
    t.fillStyle(0xfff2b0);
    const noseX = train.dir === 1 ? train.x : train.x - carLen * METRO.cars - gap * (METRO.cars - 1);
    t.fillCircle(train.dir === 1 ? noseX - 2 : noseX + 2, y + 10, 3);
  }

  private drawWalkers(delta: number): void {
    const g = this.walkerGfx;
    g.clear();
    for (const w of this.walkers) {
      w.x += (w.vx * delta) / 1000;
      if (w.x < 40 || w.x > METRO.width - 40) w.vx = -w.vx;
      w.bob += delta;
      const hop = Math.abs(Math.sin(w.bob / 160)) * 3;
      g.fillStyle(w.color);
      g.fillRoundedRect(w.x - 7, w.y - 22 - hop, 14, 20, 5);
      g.fillStyle(0xe8b98a);
      g.fillCircle(w.x, w.y - 26 - hop, 6);
    }
  }

  private drawRain(): void {
    const raining = useGameStore.getState().sim.activeEvents().some((e) => e.id === 'evt_bagyo');
    this.rain.clear();
    if (!raining) return;
    this.rain.lineStyle(1, 0x9fc4e0, 0.35);
    const t = this.time.now;
    for (let i = 0; i < 70; i++) {
      const x = ((i * 137 + t * 0.4) % (GAME_WIDTH + 80)) - 40;
      const y = (i * 89 + t * 0.9) % GAME_HEIGHT;
      this.rain.lineBetween(x, y, x - 6, y + 16);
    }
  }

  private updateNpcMarkers(hour: number): void {
    if (hour === this.drawnHour) return;
    this.drawnHour = hour;
    this.npcLayer.removeAll(true);
    const { data, scheduler } = useGameStore.getState();
    for (const poi of POIS) {
      const onDuty = scheduler.atPoi(poi.id, hour);
      onDuty.forEach((npcId, i) => {
        const npc = data.npcs.find((n) => n.id === npcId);
        if (!npc) return;
        const x = poi.x + poi.w / 2 + i * 26 - 10;
        const y = poi.y + poi.h + 22;
        const bodies = ['character', 'character_f', 'character_m'];
        const tex = bodies[i % bodies.length]!;
        const spr = this.add.image(x, y, tex).setOrigin(0.5, 1).setScale(0.12);
        const tag = this.add.text(x, y - 34, npc.name, {
          color: '#e8f2ec', fontSize: '9px', fontStyle: 'bold',
          stroke: '#10231b', strokeThickness: 2,
        }).setOrigin(0.5, 1);
        this.npcLayer.add([spr, tag]);
      });
    }
  }
}
