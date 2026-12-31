import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import poisJson from '../../data/pois.json';
import { poiSchema } from '../../data/schemas';
import type { PoiData } from '../../data/types';
import { actions, useGameStore } from '../../state/store';
import { touchVector } from '../touchInput';
import { characterTextureFor } from '../character';
import { isIslaPoi } from '../travel';

// Isla Bituin: the fourth district — a fishing-and-tourism island reached by
// barko (ferry) or eroplano (plane) from the Metropolis. Arrival and departure
// are real cinematics: the ferry docks and you walk down the gangplank; the
// plane rolls down the airstrip and lifts off when you leave.
const POIS: PoiData[] = poiSchema.array().parse(poisJson).filter((p) => isIslaPoi(p.id));

const WORLD_W = 2400;
const WORLD_H = 1440;
const INTERACT_RANGE = 96;

const LAND = { x0: 220, y0: 260, x1: 2240, y1: 1300 }; // walkable island landmass
const DOCK_POINT = { x: 350, y: 1240 }; // ferry arrival/departure
const STRIP_Y = 1140; // airstrip centerline

const SPRITE_BY_POI: Record<string, string> = {
  poi_isla_resort: 'resort',
  poi_isla_lighthouse: 'lighthouse',
  poi_isla_canteen: 'karinderya',
  poi_isla_village: 'nipa_hut',
};

function lightAt(hour: number): { color: number; alpha: number } {
  if (hour >= 19 || hour < 5) return { color: 0x0a1230, alpha: 0.42 };
  if (hour < 6) return { color: 0x2a2a55, alpha: 0.24 };
  if (hour >= 17) return { color: 0x503050, alpha: 0.22 };
  if (hour >= 8 && hour < 16) return { color: 0xffffff, alpha: 0 };
  return { color: 0xffeecc, alpha: 0.1 };
}

interface Walker { x: number; y: number; vx: number; color: number; bob: number }

interface TerminalCine { vehicle: 'barko' | 'eroplano'; toPoiId: string; stage: 'walk' | 'depart'; t: number }

export class IslaScene extends Phaser.Scene {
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
  private walkers: Walker[] = [];
  private drawnHour = -1;
  private arrivalCine: { vehicle: 'barko' | 'eroplano' } | null = null;
  private departureCine: TerminalCine | null = null;

  constructor() {
    super('Isla');
  }

  preload(): void {
    this.load.setBaseURL('./game/');
    const textures = new Set<string>(['character', 'character_f', 'character_m', 'barko', 'eroplano']);
    for (const tex of Object.values(SPRITE_BY_POI)) textures.add(tex);
    for (const tex of textures) this.load.image(tex, `${tex}.png`);
  }

  create(): void {
    this.drawnHour = -1;
    this.arrivalCine = null;
    this.departureCine = null;
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H);
    this.cameras.main.setBounds(0, 0, WORLD_W, WORLD_H);
    this.cameras.main.setBackgroundColor('#1c6ba0');
    this.cameras.main.fadeIn(600, 10, 14, 20);

    this.drawIsland();

    this.solids = this.physics.add.staticGroup();
    // Water beyond the landmass (4 bands) + palms.
    this.solids.add(this.add.rectangle(WORLD_W / 2, 130, WORLD_W, 260)); // north sea
    this.solids.add(this.add.rectangle(WORLD_W / 2, 1370, WORLD_W, 140)); // south sea
    this.solids.add(this.add.rectangle(110, WORLD_H / 2, 220, WORLD_H)); // west sea
    this.solids.add(this.add.rectangle(2300, WORLD_H / 2, 200, WORLD_H)); // east sea
    for (const [x, y] of this.palmSpots()) {
      this.solids.add(this.add.rectangle(x, y + 18, 44, 36));
    }

    const state = useGameStore.getState();
    const spawnPoi = state.pendingTeleportPoiId ? POIS.find((p) => p.id === state.pendingTeleportPoiId) : null;
    const sx = spawnPoi ? spawnPoi.x + spawnPoi.w / 2 : DOCK_POINT.x;
    const sy = spawnPoi ? spawnPoi.y + spawnPoi.h + 26 : DOCK_POINT.y;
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
      if (s.activePoiId || s.phoneOpen || s.activeRide) return;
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
    const pending = useGameStore.getState().pendingTeleportPoiId;
    if (pending) {
      useGameStore.setState({ pendingTeleportPoiId: null });
      const ride = useGameStore.getState().activeRide;
      if (ride && (ride.vehicle === 'barko' || ride.vehicle === 'eroplano')) {
        this.playArrival(ride.vehicle);
      }
    }
  }

  private palmSpots(): [number, number][] {
    const spots: [number, number][] = [];
    for (let i = 0; i < 10; i++) {
      spots.push([380 + i * 190, 430 + (i % 3) * 640]);
    }
    return spots;
  }

  private drawIsland(): void {
    const g = this.add.graphics().setDepth(0);
    // shallow water rim
    g.fillStyle(0x2e86c3);
    g.fillRect(180, 220, 2100, 1120);
    // sand ring
    g.fillStyle(0xe8d9a0);
    g.fillRoundedRect(LAND.x0, LAND.y0, LAND.x1 - LAND.x0, LAND.y1 - LAND.y0, 120);
    // grass core
    g.fillStyle(0x8fbf6f);
    g.fillRoundedRect(LAND.x0 + 90, LAND.y0 + 110, LAND.x1 - LAND.x0 - 180, LAND.y1 - LAND.y0 - 250, 100);
    // beach path
    g.fillStyle(0xc9bba4);
    g.fillRect(340, 1240, 1720, 40);
    // airstrip
    g.fillStyle(0x5a5f66);
    g.fillRect(1180, STRIP_Y - 45, 900, 90);
    g.fillStyle(0xf2c14e);
    for (let x = 1220; x < 2020; x += 80) g.fillRect(x, STRIP_Y - 3, 40, 5);
    // dock pier
    g.fillStyle(0x8a5a2b);
    g.fillRect(300, 1220, 130, 16);
    g.fillStyle(0x6e451f);
    for (let x = 310; x < 430; x += 30) g.fillRect(x, 1236, 10, 22);
    // palms
    for (const [x, y] of this.palmSpots()) {
      g.fillStyle(0x6e451f);
      g.fillRect(x - 6, y - 10, 12, 34);
      g.fillStyle(0x2e7d46);
      g.fillCircle(x - 14, y - 18, 12);
      g.fillCircle(x + 14, y - 18, 12);
      g.fillCircle(x, y - 28, 13);
    }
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
        g.fillStyle(0x9aa88f, 1);
        g.fillRoundedRect(poi.x, poi.y, poi.w, poi.h, 12);
        g.fillStyle(0x000000, 0.14);
        g.fillRect(poi.x, poi.y + poi.h - 26, poi.w, 26);
      }
      this.add
        .text(cx, poi.y - 10, poi.name, {
          color: '#f8ead2', fontSize: '11px', fontStyle: 'bold',
          stroke: '#0d1420', strokeThickness: 3,
        })
        .setOrigin(0.5, 1)
        .setDepth(4);
    }
  }

  private spawnWalkers(): void {
    const lanes = [1240, 780, 620];
    for (let i = 0; i < 6; i++) {
      this.walkers.push({
        x: 420 + ((i * 311) % 1500),
        y: lanes[i % lanes.length]!,
        vx: (i % 2 === 0 ? 1 : -1) * (22 + (i % 3) * 8),
        color: [0xd64541, 0x2e7d46, 0x3b6fd6, 0xc9a227][i % 4]!,
        bob: i * 40,
      });
    }
  }

  update(_time: number, delta: number): void {
    const state = useGameStore.getState();
    if (state.district !== 'isla') {
      if (state.district === 'metro') {
        this.scene.resume('Metro');
      } else {
        this.scene.resume('Barangay');
      }
      this.scene.stop('Isla');
      return;
    }

    // Arrival cine runs its own tweens; block movement until it completes.
    if (!this.departureCine && !this.arrivalCine && state.activeRide && (state.activeRide.vehicle === 'barko' || state.activeRide.vehicle === 'eroplano')) {
      this.departureCine = { vehicle: state.activeRide.vehicle, toPoiId: state.activeRide.toPoiId, stage: 'walk', t: 0 };
    }

    const { activePoiId, phoneOpen, sim, clock } = state;
    if (!activePoiId && !phoneOpen && !state.activeRide && !this.departureCine && !this.arrivalCine) {
      const v = new Phaser.Math.Vector2(0, 0);
      if (this.cursors.left.isDown || this.wasd.a.isDown) v.x -= 1;
      if (this.cursors.right.isDown || this.wasd.d.isDown) v.x += 1;
      if (this.cursors.up.isDown || this.wasd.w.isDown) v.y -= 1;
      if (this.cursors.down.isDown || this.wasd.s.isDown) v.y += 1;
      if (Math.hypot(touchVector.x, touchVector.y) > 0.01) {
        v.add(new Phaser.Math.Vector2(touchVector.x, touchVector.y));
      }
      const speed = 155 * (sim.rainSlowdown() ? 0.82 : 1);
      const body = this.player.body as Phaser.Physics.Arcade.Body;
      if (v.length() > 0) {
        v.normalize().scale(speed);
        body.setVelocity(v.x, v.y);
      } else {
        body.setVelocity(0, 0);
      }
      if (Math.abs(body.velocity.x) > 12) this.player.setFlipX(body.velocity.x < 0);
      this.updateNearPoi();
    }

    const now = clock.now();
    const hour = Math.floor(now.minutes / 60);
    const { color, alpha } = lightAt(now.minutes / 60);
    this.overlay.setFillStyle(color, alpha);
    this.drawRain();
    this.drawWalkers(delta);
    this.updateNpcMarkers(hour);
    this.runDeparture(delta);

    this.prompt.setText(activePoiId || !this.nearPoi ? '' : `[E] ${this.nearPoi.name}`);
    if (Phaser.Input.Keyboard.JustDown(this.interactKey)) {
      if (activePoiId) actions.closePoi();
      else if (this.nearPoi) actions.openPoi(this.nearPoi.id);
    }
    if (Phaser.Input.Keyboard.JustDown(this.phoneKey) && !activePoiId) actions.togglePhone();
  }

  // --- cinematics ----------------------------------------------------------
  private playArrival(vehicle: 'barko' | 'eroplano'): void {
    this.arrivalCine = { vehicle };
    this.player.setVisible(false);
    const img = this.add.image(0, 0, vehicle).setDepth(9).setScale(0.45);
    const target = vehicle === 'barko' ? { x: 330, y: 1206 } : { x: 2020, y: STRIP_Y - 8 };
    if (vehicle === 'barko') {
      img.setPosition(-240, 1130);
      this.tweens.add({
        targets: img,
        x: target.x, y: target.y,
        duration: 1900, ease: 'Sine.easeOut',
        onComplete: () => {
          img.destroy();
          this.stepOut(target.x + 30, target.y + 44);
        },
      });
    } else {
      img.setPosition(2560, STRIP_Y - 60).setAngle(3);
      this.tweens.add({
        targets: img,
        x: target.x, y: target.y, angle: 0,
        duration: 2300, ease: 'Sine.easeOut',
        onComplete: () => {
          img.destroy();
          this.stepOut(target.x - 30, target.y + 50);
        },
      });
    }
  }

  private stepOut(x: number, y: number): void {
    this.player.setVisible(true);
    this.player.setPosition(x, y);
    (this.player.body as Phaser.Physics.Arcade.Body).reset(x, y);
    this.tweens.add({
      targets: this.player,
      x: x - 60, duration: 700, ease: 'Sine.easeInOut',
      onComplete: () => {
        useGameStore.setState({ activeRide: null });
        this.arrivalCine = null;
      },
    });
  }

  private runDeparture(delta: number): void {
    const cine = this.departureCine;
    if (!cine) return;
    cine.t += delta;
    const ride = useGameStore.getState().activeRide;
    if (!ride) {
      this.departureCine = null; // ride was cancelled somehow
      return;
    }
    if (cine.stage === 'walk' && cine.t === delta) {
      (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
      const terminal = POIS.find((q) => q.id === ride.fromPoiId);
      if (!terminal) {
        useGameStore.setState({ activeRide: null });
        this.departureCine = null;
        return;
      }
      const doorX = terminal.x + terminal.w / 2;
      const doorY = terminal.y + terminal.h + 24;
      this.tweens.add({
        targets: this.player,
        x: doorX, y: doorY,
        duration: 850, ease: 'Sine.easeInOut',
        onComplete: () => {
          this.tweens.add({
            targets: this.player,
            alpha: 0, duration: 450,
            onComplete: () => {
              cine.stage = 'depart';
              cine.t = 0;
            },
          });
        },
      });
      cine.t = -99999; // the tweens own the rest of this stage
      return;
    }
    if (cine.stage === 'depart' && cine.t === delta) {
      const img = this.add.image(0, 0, cine.vehicle).setDepth(9).setScale(0.45);
      if (cine.vehicle === 'barko') {
        img.setPosition(330, 1206);
        this.tweens.add({
          targets: img,
          x: -260, duration: 2000, ease: 'Sine.easeIn',
          onUpdate: () => {
            const wake = this.add.ellipse(img.x + 44, img.y + 16, 60, 10, 0xffffff, 0.25).setDepth(8);
            this.tweens.add({ targets: wake, alpha: 0, duration: 700, onComplete: () => wake.destroy() });
          },
          onComplete: () => img.destroy(),
        });
      } else {
        img.setPosition(2020, STRIP_Y - 8);
        this.tweens.add({
          targets: img,
          x: 2600, y: STRIP_Y - 150, angle: -7, duration: 2500, ease: 'Sine.easeIn',
          onComplete: () => img.destroy(),
        });
      }
      this.time.delayedCall(1200, () => {
        this.cameras.main.fadeOut(650, 10, 14, 20);
        this.time.delayedCall(720, () => {
          useGameStore.setState({
            district: 'metro',
            pendingTeleportPoiId: ride.toPoiId,
          });
        });
      });
      cine.t = -99999;
      return;
    }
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

  private drawWalkers(delta: number): void {
    const g = this.walkerGfx;
    g.clear();
    for (const w of this.walkers) {
      w.x += (w.vx * delta) / 1000;
      if (w.x < 320 || w.x > 2100) w.vx = -w.vx;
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
