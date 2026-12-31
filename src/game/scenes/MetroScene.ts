import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import poisJson from '../../data/pois.json';
import { poiSchema } from '../../data/schemas';
import type { PoiData } from '../../data/types';
import { actions, useGameStore } from '../../state/store';
import { touchVector } from '../touchInput';
import { characterTextureFor } from '../character';
import { LRT, LRT_STOPS, METRO, SUBWAY, isMetroPoi, lrtPointAt, lrtTrainsAt, nextLrtStop, subwayTrainsAt, trainsAt } from '../metro';

// Metropolis district: THREE rail systems — the elevated MRT express line,
// the elevated LRT circulator ring, and the subway cutaway under the avenue.
// Every line has visible track (ballast, sleepers, catenary, pylons, deck
// shadows) and trains that visibly run. Boarding a train plays a real ride
// cinematic: walk to the platform, climb the stairs, board through open
// doors, ride INSIDE the train (camera chases), step out at the destination.
const POIS: PoiData[] = poiSchema.array().parse(poisJson).filter((p) => isMetroPoi(p.id));

const METRO_SPAWN_X = 640;
const METRO_SPAWN_Y = 1180;
const INTERACT_RANGE = 96;
const CUTAWAY_TOP = 1360;

const SPRITE_BY_POI: Record<string, string> = {
  poi_metro_central: 'mrt_station',
  poi_metro_east: 'mrt_station',
  poi_metro_office: 'office_tower',
  poi_metro_tech: 'tech_park',
  poi_metro_market: 'market',
  poi_metro_seaport: 'seaport_terminal',
  poi_metro_airport: 'airport_terminal',
  poi_metro_university: 'school',
};

function lightAt(hour: number): { color: number; alpha: number } {
  if (hour >= 19 || hour < 5) return { color: 0x0a1230, alpha: 0.42 };
  if (hour < 6) return { color: 0x2a2a55, alpha: 0.24 };
  if (hour >= 17) return { color: 0x503050, alpha: 0.22 };
  if (hour >= 8 && hour < 16) return { color: 0xffffff, alpha: 0 };
  return { color: 0xffeecc, alpha: 0.1 };
}

interface Walker { x: number; y: number; vx: number; color: number; bob: number }

interface RailCine {
  vehicle: 'mrt' | 'lrt' | 'subway';
  stage: 'walk' | 'board' | 'run' | 'exit';
  from: number; // rail coordinate (x for mrt/subway, ring-s for lrt)
  to: number;
  dir: 1 | -1;
  t: number; // stage timer ms
  runMs: number;
  trainX: number; // player train x (mrt/subway)
  trainS: number; // player train ring-s (lrt)
}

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
  private lrtImages: Phaser.GameObjects.Image[] = [];
  private cineTrainGfx!: Phaser.GameObjects.Graphics;
  private walkers: Walker[] = [];
  private drawnHour = -1;
  private elapsed = 0;
  private cine: RailCine | null = null;
  private arrivalCine: { vehicle: 'barko' | 'eroplano'; toPoiId: string } | null = null;

  constructor() {
    super('Metro');
  }

  preload(): void {
    this.load.setBaseURL('./game/');
    const textures = new Set<string>(['character', 'character_f', 'character_m', 'seaport_terminal', 'airport_terminal', 'barko', 'eroplano']);
    for (const tex of Object.values(SPRITE_BY_POI)) textures.add(tex);
    for (const tex of textures) this.load.image(tex, `${tex}.png`);
  }

  create(): void {
    this.elapsed = 0;
    this.drawnHour = -1;
    this.cine = null;
    this.physics.world.setBounds(0, 0, METRO.width, METRO.height);
    this.cameras.main.setBounds(0, 0, METRO.width, METRO.height);
    this.cameras.main.setBackgroundColor('#2b3440');

    this.drawCity();

    this.solids = this.physics.add.staticGroup();
    for (const poi of POIS) {
      if (poi.kind === 'travel' || poi.kind === 'park') continue;
      this.solids.add(this.add.rectangle(poi.x + poi.w / 2, poi.y + poi.h / 2, poi.w, poi.h));
    }
    // Street-level pylon bases (the columns holding both elevated lines).
    for (let x = 120; x < 2080; x += 180) {
      this.solids.add(this.add.rectangle(x, 1044, 18, 60));
    }
    // The bay is water — the pier is the only way to the ferry.
    this.solids.add(this.add.rectangle(2270, 1170, 260, 380));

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
    this.railGfx = this.add.graphics().setDepth(8);
    this.trainGfx = this.add.graphics().setDepth(9);
    this.cineTrainGfx = this.add.graphics().setDepth(9);
    this.prompt = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 26, '', {
        color: '#f8ead2', fontSize: '13px', fontStyle: 'bold',
        stroke: '#0d1420', strokeThickness: 3,
      })
      .setOrigin(0.5, 1)
      .setDepth(12)
      .setScrollFactor(0);

    this.buildLrtTextures();
    this.drawPoiSprites();
    this.spawnWalkers();
    const pending = useGameStore.getState().pendingTeleportPoiId;
    if (pending) {
      useGameStore.setState({ pendingTeleportPoiId: null });
      // Arrived by MRT: the exit cinematic plays — train dwells, you step out.
      if (useGameStore.getState().activeRide?.vehicle === 'mrt') {
        this.cine = { vehicle: 'mrt', stage: 'exit', from: 0, to: 0, dir: 1, t: 0, runMs: 0, trainX: METRO.stationXs[0]!, trainS: 0 };
      }
    }
  }

  // LRT cars as textures so they can rotate along the ring.
  private buildLrtTextures(): void {
    if (!this.textures.exists('lrt_car')) {
      const g = this.add.graphics();
      g.fillStyle(0x2e7d46);
      g.fillRect(0, 0, LRT.carLen, 20);
      g.fillStyle(0xe8f2ec);
      g.fillRect(0, 14, LRT.carLen, 6);
      for (let w = 0; w < 3; w++) {
        g.fillStyle(0x9fc4e0);
        g.fillRect(6 + w * 24, 3, 16, 9);
        if (w < 2) {
          g.fillStyle(0xe8b98a);
          g.fillCircle(6 + w * 24 + 8, 7, 3);
        }
      }
      g.fillStyle(0x10151b);
      g.fillCircle(12, 20, 4);
      g.fillCircle(LRT.carLen - 12, 20, 4);
      g.generateTexture('lrt_car', LRT.carLen, 24);
      g.destroy();
    }
  }

  private drawCity(): void {
    const g = this.add.graphics().setDepth(0);
    g.fillStyle(0x39424e);
    g.fillRect(0, 0, METRO.width, METRO.height);
    g.fillStyle(0x4a545f);
    g.fillRect(0, 1040, METRO.width, 40);
    g.fillRect(0, 1200, METRO.width, 40);
    g.fillStyle(0x272e38);
    g.fillRect(0, 1080, METRO.width, 120);
    g.fillStyle(0xf2c14e);
    for (let x = 40; x < METRO.width; x += 90) g.fillRect(x, 1138, 44, 5);
    g.fillStyle(0x272e38);
    g.fillRect(700, 340, 90, METRO.height - 340);
    g.fillRect(1700, 340, 90, METRO.height - 340);
    const blocks: [number, number, number, number, number][] = [
      [60, 380, 560, 260, 0x43506a], [850, 380, 500, 220, 0x3d5a52], [1840, 380, 460, 240, 0x4a4360],
      [60, 700, 560, 300, 0x3a4558], [860, 660, 700, 200, 0x44506a], [1840, 680, 460, 320, 0x3d4858],
      [60, 1250, 560, 100, 0x333e4e], [850, 1250, 560, 100, 0x374250], [1420, 1250, 660, 100, 0x333e4e],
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
    // MRT deck band + street shadows under it
    g.fillStyle(0x000000, 0.22);
    g.fillRect(0, METRO.deckBottom + 2, METRO.width, 16); // deck shadow on the city
    g.fillStyle(0x57646f);
    g.fillRect(0, METRO.deckTop, METRO.width, METRO.deckBottom - METRO.deckTop);
    // Subway cutaway: the underground express, always visible at the bottom.
    g.fillStyle(0x14181e);
    g.fillRect(0, CUTAWAY_TOP, METRO.width, METRO.height - CUTAWAY_TOP);
    g.fillStyle(0x2a2f36);
    g.fillRect(0, CUTAWAY_TOP, METRO.width, 6);
    g.fillStyle(0x0c0f13);
    g.fillRect(0, SUBWAY.railY - 6, METRO.width, 26); // tunnel bore
    // Airport runway (west edge, under the deck) — planes roll here for real.
    g.fillStyle(0x4b5158);
    g.fillRect(80, 330, 1420, 50);
    g.fillStyle(0xf2c14e);
    for (let x = 120; x < 1460; x += 80) g.fillRect(x, 353, 40, 4);
    // The bay (southeast corner): open water for the ferry pier.
    g.fillStyle(0x1c6ba0);
    g.fillRect(2140, 980, 260, 380);
    g.fillStyle(0x2e86c3);
    for (let i = 0; i < 5; i++) g.fillRect(2160 + (i % 2) * 30, 1030 + i * 60, 120, 4);
    g.fillStyle(0x8a5a2b); // pier from the terminal into the bay
    g.fillRect(2060, 1120, 220, 18);
    g.fillStyle(0x6e451f);
    for (let x = 2080; x < 2270; x += 40) g.fillRect(x, 1138, 10, 24);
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
    if (state.district !== 'metro') {
      if (state.district === 'isla') {
        if (!this.scene.isActive('Isla')) {
          this.scene.launch('Isla');
          this.scene.pause();
        }
        return;
      }
      this.scene.resume('Barangay');
      this.scene.stop('Metro');
      return;
    }
    this.elapsed += delta;
    this.updateRailCine(delta);

    const { activePoiId, phoneOpen, sim, clock } = state;
    if (!activePoiId && !phoneOpen && !state.activeRide && !this.cine) {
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

  // --- the ride cinematic: walk → board → run → exit ----------------------
  private startRideCine(vehicle: 'mrt' | 'lrt' | 'subway', fromPoiId: string, _toPoiId: string): void {
    (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    if (vehicle === 'lrt') {
      const from = LRT_STOPS.find((st) => st.poiId === fromPoiId);
      const to = nextLrtStop(fromPoiId);
      if (!from || !to) return;
      this.cine = { vehicle, stage: 'walk', from: from.s, to: to.s, dir: to.s > from.s ? 1 : -1, t: 0, runMs: 0, trainX: 0, trainS: from.s };
    } else if (vehicle === 'subway') {
      const xs = SUBWAY.stationXs;
      const from = xs[0]!;
      const to = xs[1]!;
      const dir: 1 | -1 = to > from ? 1 : -1;
      this.cine = { vehicle, stage: 'walk', from, to, dir, t: 0, runMs: 3000, trainX: from, trainS: 0 };
    } else {
      const dir: 1 | -1 = -1; // MRT departure runs west toward San Isidro
      this.cine = { vehicle, stage: 'walk', from: METRO.stationXs[0]!, to: -260, dir, t: 0, runMs: 3400, trainX: METRO.stationXs[0]!, trainS: 0 };
    }
    this.walkToBoardSpot();
  }

  // Inter-island terminal: walk to the terminal, board, then the vehicle
  // DEPARTS visibly (ferry pulls out of the bay / plane rolls and lifts),
  // followed by the district fade hand-off.
  private startTerminalCine(vehicle: 'barko' | 'eroplano', fromPoiId: string, toPoiId: string): void {
    (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    const terminal = POIS.find((q) => q.id === fromPoiId);
    if (!terminal) { actions.finishRailCine(); return; }
    const doorX = terminal.x + terminal.w / 2;
    const doorY = terminal.y + terminal.h + 22;
    this.tweens.add({
      targets: this.player,
      x: doorX, y: doorY,
      duration: 850, ease: 'Sine.easeInOut',
      onComplete: () => {
        this.tweens.add({
          targets: this.player,
          alpha: 0, duration: 500,
          onComplete: () => this.runDepartureVehicle(vehicle, toPoiId),
        });
      },
    });
  }

  private runDepartureVehicle(vehicle: 'barko' | 'eroplano', toPoiId: string): void {
    const img = this.add.image(0, 0, vehicle).setDepth(9).setScale(0.45);
    if (vehicle === 'barko') {
      img.setPosition(2260, 1128).setFlipX(true); // moored at the pier
      this.tweens.add({
        targets: img,
        x: 2620, duration: 2000, ease: 'Sine.easeIn',
        onUpdate: () => {
          const wake = this.add.ellipse(img.x - 40, img.y + 14, 60, 10, 0xffffff, 0.25).setDepth(8);
          this.tweens.add({ targets: wake, alpha: 0, duration: 700, onComplete: () => wake.destroy() });
        },
        onComplete: () => img.destroy(),
      });
    } else {
      img.setPosition(140, 348);
      this.tweens.add({
        targets: img,
        x: 1660, y: 210, angle: -6, duration: 2600, ease: 'Sine.easeIn',
        onComplete: () => img.destroy(),
      });
    }
    this.time.delayedCall(1400, () => {
      this.cameras.main.fadeOut(650, 10, 14, 20);
      this.time.delayedCall(720, () => {
        const ride = useGameStore.getState().activeRide;
        if (ride) {
          useGameStore.setState({ district: ride.targetDistrict ?? 'isla', pendingTeleportPoiId: toPoiId });
        }
      });
    });
  }

  private startArrivalCine(vehicle: 'barko' | 'eroplano', toPoiId: string): void {
    this.arrivalCine = { vehicle, toPoiId };
    useGameStore.setState({ pendingTeleportPoiId: null }); // the cine places the player
    const dest = POIS.find((q) => q.id === toPoiId);
    const img = this.add.image(0, 0, vehicle).setDepth(9).setScale(0.45);
    this.player.setVisible(false);
    this.player.setAlpha(1);
    const cx = dest ? dest.x + dest.w / 2 : 2000;
    const cy = dest ? dest.y + dest.h + 26 : 1200;
    if (vehicle === 'barko') {
      img.setPosition(2500, 1128).setFlipX(true);
      this.tweens.add({
        targets: img,
        x: 2260, duration: 1900, ease: 'Sine.easeOut',
        onComplete: () => {
          img.destroy();
          this.stepOut(cx, cy);
        },
      });
    } else {
      img.setPosition(-320, 300).setAngle(4);
      this.tweens.add({
        targets: img,
        x: 420, y: 348, angle: 0, duration: 2300, ease: 'Sine.easeOut',
        onComplete: () => {
          img.destroy();
          this.stepOut(cx, cy);
        },
      });
    }
  }

  private stepOut(x: number, y: number): void {
    this.player.setVisible(true);
    this.player.setPosition(x, y);
    (this.player.body as Phaser.Physics.Arcade.Body).reset(x, y);
    this.player.setAlpha(1);
    useGameStore.setState({ activeRide: null });
    this.arrivalCine = null;
  }

  private walkToBoardSpot(): void {
    const cine = this.cine!;
    const spot = cine.vehicle === 'lrt' ? lrtPointAt(cine.from) : null;
    const targetX = spot ? spot.x : cine.from;
    const targetY = spot ? spot.y + 40 : cine.vehicle === 'subway' ? SUBWAY.railY - 60 : METRO.railY + 26;
    this.tweens.add({
      targets: this.player,
      x: targetX, y: targetY,
      duration: 800, ease: 'Sine.easeInOut',
      onComplete: () => {
        if (cine.vehicle !== 'lrt') {
          // climb to the platform (subway: descend; mrt: ascend the stairs)
          this.tweens.add({
            targets: this.player,
            y: cine.vehicle === 'subway' ? SUBWAY.railY + 16 : METRO.railY + 24,
            alpha: 0.55,
            duration: 700, ease: 'Sine.easeInOut',
            onComplete: () => {
              this.player.setAlpha(1);
              this.cine!.stage = 'board';
              this.cine!.t = 0;
            },
          });
        } else {
          this.cine!.stage = 'board';
          this.cine!.t = 0;
        }
      },
    });
  }

  private updateRailCine(delta: number): void {
    const state = useGameStore.getState();
    // A ride was booked (store action) — start the cinematic once.
    if (!this.cine && !this.arrivalCine && state.activeRide && ['mrt', 'lrt', 'subway', 'barko', 'eroplano'].includes(state.activeRide.vehicle)) {
      const ride = state.activeRide;
      if (ride.vehicle === 'barko' || ride.vehicle === 'eroplano') {
        this.startTerminalCine(ride.vehicle, ride.fromPoiId ?? '', ride.toPoiId);
      } else {
        this.startRideCine(ride.vehicle as 'mrt' | 'lrt' | 'subway', ride.fromPoiId ?? '', ride.toPoiId);
      }
    }
    // Arriving from Isla Bituin: the vehicle slides in before you step out.
    if (!this.cine && !this.arrivalCine && !state.activeRide?.vehicle?.match('^(mrt|lrt|subway)$') && state.pendingTeleportPoiId && (state.activeRide?.vehicle === 'barko' || state.activeRide?.vehicle === 'eroplano')) {
      this.startArrivalCine(state.activeRide.vehicle, state.pendingTeleportPoiId);
    }
    const cine = this.cine;
    if (!cine) return;
    cine.t += delta;

    if (cine.stage === 'board') {
      // doors open for 600ms, then the player steps through and the train runs
      if (cine.t > 600) {
        this.tweens.add({
          targets: this.player,
          x: this.player.x + cine.dir * 16,
          duration: 420, ease: 'Sine.easeIn',
          onComplete: () => {
            this.player.setVisible(false); // inside the train
            cine.stage = 'run';
            cine.t = 0;
          },
        });
        cine.stage = 'run'; // transition next tick guards re-entry
      }
      return;
    }

    if (cine.stage === 'run') {
      const eased = Math.min(1, cine.t / cine.runMs);
      const smooth = eased * eased * (3 - 2 * eased);
      const dist = cine.to - cine.from;
      if (cine.vehicle === 'lrt') {
        cine.trainS = cine.from + dist * smooth;
        const pt = lrtPointAt(cine.trainS);
        // the player marker rides INSIDE the train — the camera chases it
        this.player.setPosition(pt.x, pt.y);
        if (eased >= 1) this.arriveRailCine();
        return;
      }
      cine.trainX = cine.from + dist * smooth;
      this.player.setPosition(cine.trainX - cine.dir * 40, cine.vehicle === 'subway' ? SUBWAY.railY : METRO.railY);
      if (eased >= 1) this.arriveRailCine();
      return;
    }

    if (cine.stage === 'exit') {
      if (cine.t === delta) {
        // first frame: the player appears at the train door and steps out
        const doorX = cine.vehicle === 'lrt' ? lrtPointAt(cine.to).x : cine.to;
        const railTopY = cine.vehicle === 'subway' ? SUBWAY.railY : METRO.railY;
        this.player.setVisible(true);
        this.player.setPosition(doorX, railTopY + 16);
        const exitY = cine.vehicle === 'mrt' ? railTopY + 30 : railTopY - 50; // deck: step down; subway: step up
        this.tweens.add({
          targets: this.player,
          x: doorX - 34,
          y: exitY,
          alpha: cine.vehicle === 'mrt' ? 1 : 0.55,
          duration: 520, ease: 'Sine.easeOut',
          onComplete: () => this.player.setAlpha(1),
        });
      }
      if (cine.t > 900) {
        // MRT arrival from San Isidro: walk down to street level
        if (cine.vehicle === 'mrt') {
          this.tweens.add({
            targets: this.player,
            y: this.player.y + 900, // down the stairs to street level
            alpha: 0.55,
            duration: 900, ease: 'Sine.easeInOut',
            onComplete: () => {
              this.player.setAlpha(1);
              const central = POIS.find((p) => p.id === 'poi_metro_central')!;
              this.player.setPosition(central.x + central.w / 2, central.y + central.h + 26);
              (this.player.body as Phaser.Physics.Arcade.Body).reset(this.player.x, this.player.y);
              actions.finishRailCine();
              this.cine = null;
            },
          });
          cine.stage = 'walk'; // the descend tween owns the rest
          cine.t = -99999;
        } else {
          const dest = POIS.find((p) => p.id === (state.activeRide?.toPoiId ?? ''));
          if (dest) {
            this.player.setPosition(dest.x + dest.w / 2, dest.y + dest.h + 26);
          }
          (this.player.body as Phaser.Physics.Arcade.Body).reset(this.player.x, this.player.y);
          actions.finishRailCine();
          this.cine = null;
        }
      }
    }
  }

  private arriveRailCine(): void {
    const cine = this.cine!;
    if (cine.vehicle === 'mrt') {
      // left the city toward San Isidro — hand off to the barangay scene
      this.cameras.main.fadeOut(600, 10, 14, 20);
      this.time.delayedCall(660, () => {
        this.cameras.main.fadeIn(600, 10, 14, 20);
        actions.finishRailCine(); // flips district + teleports home, clears ride
        this.cine = null;
        this.player.setVisible(true);
        this.player.setAlpha(1);
      });
      cine.stage = 'exit';
      cine.t = -99999; // idle — the delayed call finishes it
      return;
    }
    // LRT/subway arrival: doors open, step out at the destination platform.
    this.cine = { ...cine, stage: 'exit', t: 0 };
  }

  updateNearPoi(): void {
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

  // --- visible track: ballast, sleepers, catenary, stations ---------------
  private drawTrack(g: Phaser.GameObjects.Graphics, y: number, x0: number, x1: number, color: number): void {
    g.fillStyle(0x2f363d); // ballast bed
    g.fillRect(x0, y - 8, x1 - x0, 26);
    g.fillStyle(0x3c3126); // sleepers
    for (let x = x0; x < x1; x += 16) g.fillRect(x, y - 5, 9, 20);
    g.fillStyle(0x8a959e); // rails
    g.fillRect(x0, y - 6, x1 - x0, 2);
    g.fillRect(x0, y + 8, x1 - x0, 2);
    // catenary poles + wire
    for (let x = x0 + 90; x < x1; x += 180) {
      g.fillStyle(0x565f68);
      g.fillRect(x - 3, y - 40, 6, 46);
      g.fillRect(x - 26, y - 40, 52, 5);
      g.lineStyle(1, 0x1a1f24, 0.8);
      g.lineBetween(x0, y - 30, x1, y - 30);
      g.lineStyle(1, 0x000000, 1);
      g.fillStyle(0x565f68);
    }
    void color;
  }

  private drawRailAndTrains(): void {
    const g = this.railGfx;
    g.clear();
    // MRT express line (deck band already drawn in the base layer)
    this.drawTrack(g, METRO.railY, 0, METRO.width, 0x1e6fb8);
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
    // pylons down to the street (below the MRT deck)
    g.fillStyle(0x3c4650);
    for (let x = 120; x < 2080; x += 180) {
      g.fillRect(x - 8, METRO.deckBottom, 16, 740);
      g.fillStyle(0x2f3841);
      g.fillRect(x - 14, 1074, 28, 12);
      g.fillStyle(0x3c4650);
    }
    // LRT ring deck (thin elevated band along the whole perimeter)
    const c = LRT.ringCorners;
    for (let i = 0; i < 4; i++) {
      const a = c[i]!;
      const b = c[(i + 1) % 4]!;
      const horiz = a.y === b.y;
      if (horiz) {
        const x0 = Math.min(a.x, b.x);
        g.fillStyle(0x000000, 0.18);
        g.fillRect(x0, a.y + 18, Math.abs(b.x - a.x), 10); // shadow on the blocks
        this.drawTrack(g, a.y, x0, Math.max(a.x, b.x), 0x2e7d46);
      } else {
        const y0 = Math.min(a.y, b.y);
        g.fillStyle(0x000000, 0.18);
        g.fillRect(a.x + 18, y0, 10, Math.abs(b.y - a.y));
        this.drawTrack(g, a.y, 0, 0, 0x2e7d46);
        // vertical segment: draw rotated sleepers manually
        g.fillStyle(0x2f363d);
        g.fillRect(a.x - 8, y0, 26, Math.abs(b.y - a.y));
        g.fillStyle(0x3c3126);
        for (let y = y0; y < Math.max(a.y, b.y); y += 16) g.fillRect(a.x - 5, y, 20, 9);
        g.fillStyle(0x8a959e);
        g.fillRect(a.x - 6, y0, 2, Math.abs(b.y - a.y));
        g.fillRect(a.x + 8, y0, 2, Math.abs(b.y - a.y));
      }
    }
    // LRT stop platforms + names
    for (const st of LRT_STOPS) {
      const pt = lrtPointAt(st.s);
      g.fillStyle(0x6c7a86);
      g.fillRect(pt.x - 55, pt.y - 26, 110, 22);
      g.fillStyle(0x2e7d46);
      g.fillRect(pt.x - 55, pt.y - 32, 110, 8);
    }
    // Subway cutaway: stations + always-running trains
    for (const sx of SUBWAY.stationXs) {
      g.fillStyle(0x31383f);
      g.fillRect(sx - 130, CUTAWAY_TOP + 6, 260, METRO.height - CUTAWAY_TOP - 6);
      g.fillStyle(0x14181e);
      g.fillRect(sx - 96, SUBWAY.railY - 6, 192, 26);
      g.fillStyle(0xf2c14e);
      g.fillRect(sx - 130, CUTAWAY_TOP + 6, 260, 4);
      g.fillStyle(0x8a959e);
      g.fillRect(sx - 14, CUTAWAY_TOP + 10, 28, 30); // stair shaft
    }
    this.drawTrack(g, SUBWAY.railY, 0, METRO.width, 0x3b6fd6);
    for (const train of subwayTrainsAt(this.elapsed)) {
      this.drawCar(tgFix(this.trainGfx), train.x, train.dir, SUBWAY.cars, SUBWAY.railY, SUBWAY.carLen, SUBWAY.carGap, {
        body: 0x3b6fd6, stripe: 0xe8f2ec, door: 0x12223a, win: 0xbfe0ef,
      }, train.heads, train.doorOpen, 16);
    }
    // MRT trains
    for (const train of trainsAt(this.elapsed)) {
      this.drawCar(tgFix(this.trainGfx), train.x, train.dir, METRO.cars, METRO.railY, METRO.carLen, METRO.carGap, {
        body: 0xf2c14e, stripe: 0xd64541, door: 0x143a56, win: 0x9fc4e0,
      }, train.heads, train.doorOpen, 34);
    }
    // LRT trains: rotated textures along the ring
    this.syncLrtImages();
    // The player's cine train rides its own rail.
    this.drawCineTrain();
  }

  private syncLrtImages(): void {
    const trains = lrtTrainsAt(this.elapsed);
    const needed = trains.length * LRT.cars;
    while (this.lrtImages.length < needed) {
      const img = this.add.image(0, 0, 'lrt_car').setDepth(9);
      this.lrtImages.push(img);
    }
    let idx = 0;
    for (const train of trains) {
      for (let car = 0; car < LRT.cars; car++) {
        const img = this.lrtImages[idx++]!;
        const back = train.s - car * (LRT.carLen + 6);
        const pt = lrtPointAt(back);
        img.setPosition(pt.x, pt.y - 8);
        img.setRotation(Math.atan2(train.dirY, train.dirX));
        img.setVisible(!this.cine || this.cine.vehicle !== 'lrt' || true);
      }
    }
    for (let i = idx; i < this.lrtImages.length; i++) this.lrtImages[i]!.setVisible(false);
  }

  private drawCineTrain(): void {
    const cine = this.cine;
    const g = tgFix(this.cineTrainGfx);
    g.clear();
    if (!cine) return;
    if (cine.stage !== 'run' && cine.stage !== 'board' && cine.stage !== 'exit') return;
    if (cine.vehicle === 'lrt') {
      // the cine LRT train is drawn over the ambient ones at its ring position
      const pt = lrtPointAt(cine.trainS);
      const img = this.add.image(pt.x, pt.y - 8, 'lrt_car').setRotation(Math.atan2(pt.dirY, pt.dirX)).setDepth(9);
      this.time.delayedCall(0, () => img.destroy());
      return;
    }
    const railY = cine.vehicle === 'subway' ? SUBWAY.railY : METRO.railY;
    const cars = cine.vehicle === 'subway' ? SUBWAY.cars : METRO.cars;
    const carLen = cine.vehicle === 'subway' ? SUBWAY.carLen : METRO.carLen;
    const carGap = cine.vehicle === 'subway' ? SUBWAY.carGap : METRO.carGap;
    this.drawCar(g, cine.trainX, cine.dir, cars, railY, carLen, carGap, cine.vehicle === 'subway' ? {
      body: 0x3b6fd6, stripe: 0xe8f2ec, door: 0x12223a, win: 0xbfe0ef,
    } : {
      body: 0xf2c14e, stripe: 0xd64541, door: 0x143a56, win: 0x9fc4e0,
    }, cars === METRO.cars ? [4, 5, 6] : [4, 5, 6, 5], cine.stage === 'board' || cine.stage === 'exit', 34);
  }

  // One train: cars from nose backwards, passenger heads, doors, headlight.
  private drawCar(
    t: Phaser.GameObjects.Graphics,
    nose: number,
    dir: 1 | -1,
    cars: number,
    railY: number,
    carLen: number,
    carGap: number,
    livery: { body: number; stripe: number; door: number; win: number },
    heads: number[],
    doorOpen: boolean,
    bodyH: number,
  ): void {
    for (let car = 0; car < cars; car++) {
      const tail = nose - car * (carLen + carGap) * dir;
      const left = Math.min(tail, tail - carLen * dir);
      const bodyY = railY - bodyH / 2 - 2;
      t.fillStyle(livery.body);
      t.fillRect(left, bodyY, carLen, bodyH);
      t.fillStyle(livery.stripe);
      t.fillRect(left, bodyY + bodyH - 12, carLen, 6);
      for (let w = 0; w < 4; w++) {
        const wx = left + 8 + w * ((carLen - 20) / 4);
        const door = doorOpen && (w === 1 || w === 3);
        t.fillStyle(door ? livery.door : livery.win);
        t.fillRect(wx, bodyY + 5, 13, 11);
        if (!door && w < (heads[car] ?? 4)) {
          t.fillStyle(0xe8b98a);
          t.fillCircle(wx + 6, bodyY + 10, 3);
        }
      }
      t.fillStyle(0x10151b);
      t.fillCircle(left + 14, railY + 4, 5);
      t.fillCircle(left + carLen - 14, railY + 4, 5);
    }
    t.fillStyle(0xfff2b0);
    const noseX = dir === 1 ? nose : nose - cars * carLen - (cars - 1) * carGap;
    t.fillCircle(dir === 1 ? noseX - 2 : noseX + 2, railY - 2, 3);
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

// Graphics is stored once; the previous per-frame clear pattern needs the same
// object back — Graphics implements Graphics, so identity passthrough.
function tgFix(g: Phaser.GameObjects.Graphics): Phaser.GameObjects.Graphics {
  return g;
}
