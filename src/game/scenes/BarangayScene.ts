import Phaser from 'phaser';
import {
  GAME_HEIGHT, GAME_WIDTH, INTERACT_DISTANCE,
  PLAYER_SPAWN_X, PLAYER_SPAWN_Y, PLAYER_SPEED,
  WORLD_HEIGHT, WORLD_WIDTH,
} from '../config';
import poisJson from '../../data/pois.json';
import { barangayAtX } from '../brgy';
import { poiSchema } from '../../data/schemas';
import type { PoiData } from '../../data/types';
import { actions, useGameStore } from '../../state/store';
import { touchVector } from '../touchInput';
import { WEARABLES, SNEAKERS } from '../../core/wardrobe';
import { characterTextureFor } from '../character';
import { COMMUTER, commuterTrainsAt, isMetroPoi } from '../metro';
import { isIslaPoi } from '../travel';

// Metro-district POIs live in their own scene — the barangay never draws them.
import { cropById, isGrown } from '../farming';
const POIS: PoiData[] = poiSchema.array().parse(poisJson).filter((p) => !isMetroPoi(p.id) && !isIslaPoi(p.id));

// §16 art direction: chibi sprite pass — generated art with magenta-keyed
// transparency in public/game/. Establishments map to their storefront sprite.
const SPRITE_BY_POI: Record<string, string> = {
  poi_home: 'rentals',
  poi_public_market: 'public_market',
  poi_sari_sari: 'sari_sari',
  poi_bakery: 'bakery',
  poi_convenience: 'convenience',
  poi_commercial_strip: 'commercial',
  poi_laundry: 'convenience',
  poi_barangay_hall: 'barangay_hall',
  poi_karinderya: 'karinderya',
  poi_chapel: 'chapel',
  poi_police: 'police',
  poi_bank: 'bank',
  poi_botika: 'botika',
  poi_gas_station: 'gas_station',
  poi_vulcanizing: 'vulcanizing',
  poi_water_station: 'water_station',
  poi_school: 'school',
  poi_post_office: 'commercial',
  poi_plaza: 'plaza',
  poi_se_sari_sari: 'sari_sari',
  poi_se_karinderya: 'karinderya',
  poi_se_school: 'school',
  poi_se_plaza: 'plaza',
  poi_se_rice_mill: 'rice_mill',
  poi_se_fruit_stand: 'fruit_stand',
  poi_se_fish_port: 'fish_port',
  poi_se_chapel: 'chapel',
  poi_se_basketball: 'basketball',
  poi_se_homes: 'rentals',
  poi_mall: 'mall',
  poi_sports_complex: 'sports_complex',
  poi_rec_hall: 'rec_hall',
  poi_bowling: 'bowling',
  poi_mrt_san_isidro: 'mrt_station',
  poi_commuter_san_isidro: 'mrt_station',
  poi_commuter_sta_elena: 'mrt_station',
  poi_badminton: 'badminton',
  poi_boxing: 'boxing_gym',
};

const FALLBACK_FILL: Record<string, number> = {
  poi_clinic: 0xe8e4da,
  poi_internet_cafe: 0x6fa8dc,
  poi_employment_center: 0xd8b0dc,
  poi_rentals: 0xc9a882,
  poi_fire_station: 0xe05c4f,
  poi_park: 0x86c26a,
  poi_basketball: 0xd98d5f,
  poi_plaza: 0x9ac27a,
};

// Cutie pastel palette (§16.1 warm daylight / cozy barangay).
const GRASS = 0x8fbf6f;
const GRASS_DARK = 0x7fb35f;
const FLOWERS = [0xf9a8d4, 0xfde68a, 0xfca5a5, 0xa5f3fc];
const ROAD = 0x50505e;
const ROAD_LINE = 0xf2e9c9;
const SIDEWALK = 0xc9bba4;
const PATH = 0xb49b72;

const ROAD_TOP = 1620;
const ROAD_BOT = 1800;
const LANES = { east: 1672, west: 1758, tri: 1718 };
const VEHICLE_SCALE = 0.55;
const PLAYER_SCALE = 0.3;
// Jeepney stop x-positions on the road (sheds), by route-stop POI id.
const STOP_X: Record<string, number> = {
  poi_jeepney_terminal: 1000,
  poi_public_market: 260,
  poi_employment_center: 1405,
  poi_clinic: 620,
  poi_se_terminal: 4000,
  poi_se_fish_port: 4710,
  poi_se_plaza: 4490,
  poi_mall: 5740,
};
const SHED_X = [260, 1450, 3150, 3700, 4750];
// Dirt paths connecting rows to the road sidewalk.
const PATHS_X = [260, 530, 790, 3775, 4070, 4370];
// The countryside separates the two barangays (x 2560–3700).
const PADDY_X0 = 5450; // r42: countryside now east of Sta. Elena (zone 2 moved into the old paddy band)
const RIVER_X0 = 3380;
const RIVER_X1 = 3520;
const NIPA_HUTS: [number, number][] = [
  [2680, 360], [2980, 760], [3140, 1300], [2820, 2080],
];
const PALMS: [number, number][] = [
  [350, 60], [760, 55], [1150, 60], [1560, 55], [1990, 60], [2450, 55],
  [70, 400], [420, 420], [810, 400], [1200, 420], [1610, 400], [2020, 420], [2460, 400],
  [430, 790], [880, 810], [1470, 790], [2080, 800], [2480, 790],
  [540, 1180], [940, 1160], [1740, 1180], [2200, 1160],
  [520, 2060], [900, 2080], [1360, 2060], [1800, 2080], [2320, 2060],
  [60, 1500], [2500, 1500],
  [3720, 60], [4100, 55], [4600, 60], [5040, 55],
  [3660, 420], [4280, 400], [4720, 420], [5050, 400],
  [3640, 790], [4060, 800], [5050, 800],
  [3700, 1160], [4680, 1180],
  [3960, 2060], [4400, 2080], [4900, 2060], [2620, 1500], [5060, 1500],
  [5250, 60], [6100, 60], [5200, 420], [6100, 420], [5180, 1160], [6100, 790],
  [5300, 2080], [5900, 2060], [6100, 1180],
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

// A vehicle is a container: sprite + driver chibi head + passengers + bobbing.
interface Vehicle {
  root: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Image;
  dir: 1 | -1;
  speed: number;
  kind: 'jeepney' | 'tricycle' | 'car' | 'truck' | 'bangka' | 'commuter';
  bobPhase: number;
  puffAt: number;
  mode: 'ambient' | 'ride';
}

// v0.5: chibi San Isidro, expanded (GDD §5.3 world, §16 art) — 28 establishments,
// a full road with sheds, animated traffic (drivers + passengers, bobbing, exhaust
// puffs), ride cinematics where the character rides INSIDE the vehicle, polished
// physics (normalized diagonals, smooth accel/decel), day/night ambience, rain.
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
  private commuterGfx!: Phaser.GameObjects.Graphics;
  private npcLayer!: Phaser.GameObjects.Container;
  private nearPoi: PoiData | null = null;
  private lastNearPoiId: string | null = null;
  private drawnHour = -1;
  private vehicles: Vehicle[] = [];
  private ride: { vehicle: Vehicle; targetX: number; toPoiId: string } | null = null;
  private walkPhase = 0;
  private stepAt = 0;

  constructor() { super('BarangayScene'); }

  preload(): void {
    // Chibi art pass (public/game/*.png, magenta-keyed → transparent).
    this.load.setBaseURL('./game/');
    const textures = new Set<string>(['manok', 'baboy', 'character', 'character_f', 'character_m', 'jeepney', 'tricycle', 'palm', 'nipa_hut', 'carabao', 'wardrobe', 'sports_complex', 'rec_hall', 'bangka', 'bowling', 'badminton', 'boxing_gym', 'mrt_station', 'office_tower', 'tech_park', 'bush', 'banana', 'lamp', 'waiting_shed']);
    for (const tex of Object.values(SPRITE_BY_POI)) textures.add(tex);
    for (const tex of textures) this.load.image(tex, `${tex}.png`);
  }

  create(): void {
    this.cameras.main.setBackgroundColor(GRASS);
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.buildCarTextures();
    this.drawWorld();
    this.drawZoneArches();
    this.drawPalms();
    this.drawDecor();
    this.drawBakuranPen();
    this.farmGfx = this.add.graphics().setDepth(2);
    this.refreshFarmPlots(true);
    // Day/night + weather atmosphere: a screen-space MULTIPLY layer above all.
    this.lightRect = this.add
      .rectangle(0, 0, this.cameras.main.width, this.cameras.main.height)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(3000)
      .setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.spawnVehicles();

    // Aparador (wardrobe) beside both boarding houses — where you change clothes.
    this.add.image(345, 262, 'wardrobe').setOrigin(0.5, 1).setScale(0.35).setDepth(2);
    this.add.image(4620, 678, 'wardrobe').setOrigin(0.5, 1).setScale(0.35).setDepth(2);

    // Ambient kapitbahay strolling both sidewalks — the town isn't empty.
    this.spawnStroller('character_f', 1600, [300, 1405, 620, 1000]);
    this.spawnStroller('character_m', 1826, [1380, 420, 1140, 260]);
    this.spawnStroller('character_f', 1600, [4020, 4870, 4490]);
    this.spawnStroller('character_m', 1826, [4940, 4000, 4710]);
    this.spawnStroller('character_f', 1600, [2450, 3160, 2810]); // Bagong Silang sidewalk

    this.highlight = this.add.graphics().setDepth(8);
    this.npcLayer = this.add.container(0, 0).setDepth(7);

    // Chibi player sprite with a small feet-box collider. Creation picks the body.
    this.player = this.physics.add
      .sprite(PLAYER_SPAWN_X, PLAYER_SPAWN_Y, characterTextureFor(useGameStore.getState().playerGender))
      .setDepth(6)
      .setScale(PLAYER_SCALE);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setSize(120, 64, true); // texture px × scale 0.3 ≈ 36×19 world px
    body.setCollideWorldBounds(true);
    this.cameras.main.startFollow(this.player, true, 0.14, 0.14);
    this.initWardrobe();

    // Buildings, palm trunks and fixtures are solid — no more ghost-walking.
    const solids = this.physics.add.staticGroup();
    for (const poi of POIS) {
      if (poi.kind === 'travel' || poi.kind === 'park') continue;
      const block = this.add.rectangle(poi.x + poi.w / 2, poi.y + poi.h / 2, poi.w, poi.h);
      solids.add(block);
    }
    // The river is water — walk through it? Hindi pwede. Cross at the road
    // bridge (y 1620–1800 stays open) or take the bangka from the docks.
    const waterTop = this.add.rectangle((RIVER_X0 + RIVER_X1) / 2, (0 + ROAD_TOP) / 2, RIVER_X1 - RIVER_X0, ROAD_TOP);
    const waterBot = this.add.rectangle((RIVER_X0 + RIVER_X1) / 2, (ROAD_BOT + WORLD_HEIGHT) / 2, RIVER_X1 - RIVER_X0, WORLD_HEIGHT - ROAD_BOT);
    solids.add(waterTop);
    solids.add(waterBot);
    const gazebo = POIS.find((p) => p.id === 'poi_park');
    if (gazebo) solids.add(this.add.rectangle(gazebo.x + gazebo.w / 2, gazebo.y + gazebo.h - 70, 170, 90));
    for (const [x, y] of PALMS) solids.add(this.add.rectangle(x, y + 30, 40, 34));
    this.physics.add.collider(this.player, solids);

    this.drawCommuterLine();

    // Viewport-fixed layers (scrollFactor 0): ambient tint, rain, prompt.
    this.overlay = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0)
      .setDepth(10)
      .setScrollFactor(0);
    this.rain = this.add.graphics().setDepth(11).setScrollFactor(0);
    this.commuterGfx = this.add.graphics().setDepth(5);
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

  // An ambient walker patrolling a loop of sidewalk waypoints (decorative).
  private spawnStroller(texture: string, y: number, waypoints: number[]): void {
    const spr = this.add.image(waypoints[0]!, y, texture).setOrigin(0.5, 1).setScale(0.12).setDepth(5);
    // walk bob: small yoyo hop while the x-tween moves them — alive, not sliding.
    this.tweens.add({
      targets: spr,
      y: y - 3,
      duration: 240,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    let i = 0;
    const step = (): void => {
      i = (i + 1) % waypoints.length;
      const targetX = waypoints[i];
      if (targetX === undefined) return;
      spr.setFlipX(targetX < spr.x);
      this.tweens.add({
        targets: spr,
        x: targetX,
        duration: Math.abs(targetX - spr.x) / 0.04, // ~40 px/s stroll
        onComplete: step,
      });
    };
    step();
  }

  // --- wardrobe: paint the worn items onto the chibi -------------------------

  private wearSlots = ['torso', 'feet', 'bag', 'wrist', 'neck', 'ears', 'hand'] as const;
  private wearOverlays: Phaser.GameObjects.Image[] = [];
  private wearBase = { w: 48, h: 96 };

  private initWardrobe(): void {
    const g = this.add.graphics();
    g.fillStyle(0xffffff, 1).fillRoundedRect(0, 0, 22, 12, 4);
    g.generateTexture('wear_torso', 22, 12);
    g.clear();
    g.fillStyle(0xffffff, 1).fillRect(0, 0, 7, 4);
    g.fillStyle(0xffffff, 1).fillRect(12, 0, 7, 4);
    g.generateTexture('wear_feet', 19, 4);
    g.clear();
    g.fillStyle(0xffffff, 1).fillRect(9, 0, 3, 11);
    g.fillStyle(0xffffff, 1).fillRect(6, 10, 9, 6);
    g.generateTexture('wear_bag', 16, 16);
    g.clear();
    g.fillStyle(0xffffff, 1).fillRect(0, 0, 3, 3);
    g.generateTexture('wear_wrist', 3, 3);
    g.clear();
    g.fillStyle(0xffffff, 1).fillRect(0, 0, 6, 2);
    g.generateTexture('wear_neck', 6, 2);
    g.clear();
    g.fillStyle(0xffffff, 1).fillRect(0, 0, 2, 2);
    g.fillStyle(0xffffff, 1).fillRect(4, 0, 2, 2);
    g.generateTexture('wear_ears', 6, 2);
    g.clear();
    // Payong: wide flat canopy over the head, handle down the side.
    g.fillStyle(0xffffff, 1).fillEllipse(8, 4, 16, 9);
    g.fillStyle(0xffffff, 1).fillRect(7, 8, 2, 9);
    g.generateTexture('wear_hand', 16, 17);
    g.clear();
    g.destroy();
    const src = this.player.texture.getSourceImage(); // overlays fit the chosen body
    this.wearBase = { w: src.width, h: src.height };
    for (const slot of this.wearSlots) {
      this.wearOverlays.push(
        this.add
          .image(0, 0, `wear_${slot}`)
          .setScale(PLAYER_SCALE)
          .setDepth(this.player.depth + 1)
          .setVisible(false),
      );
    }
  }

  private syncWardrobe(): void {
    const worn = useGameStore.getState().sim.equippedIds();
    const { w, h } = this.wearBase;
    const flip = this.player.flipX ? -1 : 1;
    const S = PLAYER_SCALE;
    const px = this.player.x;
    const py = this.player.y;
    for (let i = 0; i < this.wearSlots.length; i++) {
      const slot = this.wearSlots[i];
      const img = this.wearOverlays[i];
      if (!slot || !img) continue;
      const itemId = worn.find((id) => WEARABLES[id]?.slot === slot);
      if (!itemId || !this.player.visible) {
        img.setVisible(false);
        continue;
      }
      const def = WEARABLES[itemId];
      if (!def) continue;
      img.setVisible(true).setTint(def.tint);
      switch (slot) {
        case 'torso': img.setPosition(px, py + h * 0.1 * S); break;
        case 'feet': img.setPosition(px, py + h * 0.46 * S); break;
        case 'bag': img.setPosition(px + flip * w * 0.18 * S, py + h * 0.06 * S); break;
        case 'wrist': img.setPosition(px + flip * w * 0.24 * S, py + h * 0.12 * S); break;
        case 'neck': img.setPosition(px, py + h * 0.03 * S); break;
        case 'ears': img.setPosition(px, py - h * 0.44 * S); break;
        case 'hand': img.setPosition(px + flip * w * 0.16 * S, py - h * 0.52 * S); break;
      }
    }
  }

  private interiorLaunched = false;
  private metroLaunched = false;
  private farmGfx!: Phaser.GameObjects.Graphics;
  private farmSig = '';
  private lightRect!: Phaser.GameObjects.Rectangle;
  private lastLightKey = '';

  update(_time: number, delta: number): void {
    const state = useGameStore.getState();
    const { activePoiId, clock, scheduler, data } = state;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    this.refreshFarmPlots();
    this.updateLighting();

    // Metropolis: the MRT ride swaps the world for the city district.
    if (state.district === 'metro') {
      if (!this.metroLaunched && !this.scene.isActive('Metro')) {
        this.metroLaunched = true;
        this.scene.launch('Metro');
        this.scene.pause();
      }
      return;
    }
    this.metroLaunched = false;

    // r42: crossing a zone boundary updates the store (map pin + welcome toast).
    actions.enterBarangay(barangayAtX(this.player.x).id);
    // §17.2: an interior request pauses the world and launches the room instance.
    if (state.interiorPoiId) {
      if (!this.interiorLaunched && !this.scene.isActive('Interior')) {
        this.interiorLaunched = true;
        this.scene.launch('Interior');
        this.scene.pause();
      }
      return;
    }
    this.interiorLaunched = false;
    // Back outside: drop the player at the POI doorstep (interior exit teleport).
    if (state.pendingTeleportPoiId) {
      const poi = POIS.find((p) => p.id === state.pendingTeleportPoiId);
      if (poi) {
        this.player.setPosition(poi.x + poi.w / 2, poi.y + poi.h + 34);
        (this.player.body as Phaser.Physics.Arcade.Body).reset(
          this.player.x, this.player.y,
        );
        useGameStore.setState({ pendingTeleportPoiId: null });
      }
    }

    // §11 ride cinematics: the vehicle drives, the chibi rides inside.
    if (!this.ride && state.activeRide) this.beginRide(state.activeRide.vehicle, state.activeRide.toPoiId);
    if (this.ride) {
      this.advanceRide(delta);
    } else if (activePoiId || state.phoneOpen || state.activeRide) {
      body.setVelocity(0, 0); // rail cinematics tween the chibi themselves
    } else {
      // Polished physics: normalized diagonals + smooth accel/decel.
      let ix = 0;
      let iy = 0;
      if (this.cursors.left.isDown || this.wasd.a.isDown) ix -= 1;
      if (this.cursors.right.isDown || this.wasd.d.isDown) ix += 1;
      if (this.cursors.up.isDown || this.wasd.w.isDown) iy -= 1;
      if (this.cursors.down.isDown || this.wasd.s.isDown) iy += 1;
      if (touchVector.x !== 0 || touchVector.y !== 0) { ix = touchVector.x; iy = touchVector.y; }
      const len = Math.hypot(ix, iy);
      if (len > 1) { ix /= len; iy /= len; } // diagonals aren't faster
      // Fresh sneakers make you faster — but a bagyo soaks everyone equally
      // unless you brought the payong.
      const speed =
        PLAYER_SPEED
        + (state.sim.equippedIds().some((id) => SNEAKERS.includes(id)) ? 10 : 0)
        - (state.sim.rainSlowdown() ? 30 : 0);
      const tvx = ix * speed;
      const tvy = iy * speed;
      body.setVelocity(
        Phaser.Math.Linear(body.velocity.x, tvx, 0.25),
        Phaser.Math.Linear(body.velocity.y, tvy, 0.25),
      );
      this.polishWalk(delta);
      this.updateNearPoi();
    }

    const now = clock.now();
    const hour = Math.floor(now.minutes / 60);

    // Ambient tint follows the in-game clock.
    const { color, alpha } = lightAt(now.minutes / 60);
    this.overlay.setFillStyle(color, alpha);

    this.animateTraffic(delta);
    this.drawCommuterTrains();
    this.drawRain();
    this.syncWardrobe();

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
          const x = poi.x + poi.w / 2 + i * 26 - 10;
          const y = poi.y + poi.h + 22;
          const bodies = ['character', 'character_f', 'character_m'];
          const tex = bodies[i % bodies.length];
          if (!tex) return;
          const spr = this.add.image(x, y, tex).setOrigin(0.5, 1).setScale(0.12);
          const tag = this.add.text(x, y - 34, npc.name, {
            color: '#e8f2ec', fontSize: '9px', fontStyle: 'bold',
            stroke: '#10231b', strokeThickness: 2,
          }).setOrigin(0.5, 1);
          this.npcLayer.add([spr, tag]);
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

  // --- player animation polish -------------------------------------------

  // Flip toward movement, lean into the run, kick up little dust puffs.
  private polishWalk(delta: number): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const moving = Math.hypot(body.velocity.x, body.velocity.y) > 24;
    if (!moving) {
      this.player.setAngle(0);
      this.walkPhase = 0;
      return;
    }
    if (Math.abs(body.velocity.x) > 12) this.player.setFlipX(body.velocity.x < 0);
    this.walkPhase += delta;
    this.player.setAngle(body.velocity.x * 0.025); // gentle lean into the run
    this.stepAt += delta;
    if (this.stepAt > 240) {
      this.stepAt = 0;
      const puff = this.add.circle(this.player.x, this.player.y + 16, 5, 0x9b8a6b, 0.5).setDepth(5);
      this.tweens.add({
        targets: puff,
        alpha: 0,
        scale: 1.9,
        duration: 420,
        onComplete: () => puff.destroy(),
      });
    }
  }

  // --- Bituin Commuter: the visible elevated line through Sta. Elena ------

  private drawCommuterLine(): void {
    const g = this.add.graphics().setDepth(4);
    const { deckTop, deckBottom, railY, stationXs, riverX0, riverX1 } = COMMUTER;
    // ground shadow of the elevated deck
    g.fillStyle(0x000000, 0.14);
    g.fillRect(0, deckBottom + 2, WORLD_WIDTH, 14);
    // deck band
    g.fillStyle(0x57646f);
    g.fillRect(0, deckTop, WORLD_WIDTH, deckBottom - deckTop);
    // ballast + sleepers + twin rails (two tracks, trains pass each other)
    for (const off of [-11, 11]) {
      const y = railY + off;
      g.fillStyle(0x2f363d);
      g.fillRect(0, y - 8, WORLD_WIDTH, 16);
      g.fillStyle(0x3c3126);
      for (let x = 0; x < WORLD_WIDTH; x += 16) g.fillRect(x, y - 5, 9, 10);
      g.fillStyle(0x8a959e);
      g.fillRect(0, y - 6, WORLD_WIDTH, 2);
      g.fillRect(0, y + 6, WORLD_WIDTH, 2);
    }
    // catenary poles + wire (skip the river span — girder bridge there)
    for (let x = 130; x < WORLD_WIDTH; x += 260) {
      if (x > riverX0 - 60 && x < riverX1 + 60) continue;
      g.fillStyle(0x565f68);
      g.fillRect(x - 3, deckTop - 42, 6, 50);
      g.fillRect(x - 26, deckTop - 42, 52, 5);
    }
    g.fillStyle(0x1a1f24, 0.85);
    g.fillRect(0, deckTop - 28, WORLD_WIDTH, 2);
    // girder over the river (no pylons in the water)
    g.fillStyle(0x3c4650);
    g.fillRect(riverX0 - 46, deckBottom - 6, 18, 90);
    g.fillRect(riverX1 + 28, deckBottom - 6, 18, 90);
    g.fillStyle(0x2f3841);
    for (let x = riverX0 - 30; x < riverX1 + 20; x += 44) {
      g.fillRect(x, deckBottom - 2, 10, 8);
    }
    // station platforms at deck level + roofs + stairs down
    for (const sx of stationXs) {
      g.fillStyle(0x6c7a86);
      g.fillRect(sx - 130, deckTop - 34, 260, 30);
      g.fillStyle(0x1e6fb8);
      g.fillRect(sx - 130, deckTop - 46, 260, 12);
      g.fillStyle(0x24313c);
      for (let i = 0; i < 5; i++) g.fillRect(sx - 110 + i * 48, deckBottom - 4, 10, 56);
      // stairs to the street (down to the station building below)
      g.fillStyle(0x8a959e);
      for (let i = 0; i < 6; i++) g.fillRect(sx - 14 + (i % 2) * 12, deckBottom + i * 14, 16, 10);
    }
  }

  private drawCommuterTrains(): void {
    const g = this.commuterGfx;
    g.clear();
    for (const train of commuterTrainsAt(this.time.now)) {
      this.drawCommuterTrain(g, train.x, train.dir, train.heads, train.doorOpen);
    }
  }

  private drawCommuterTrain(
    g: Phaser.GameObjects.Graphics,
    nose: number,
    dir: 1 | -1,
    heads: number[],
    doorOpen: boolean,
  ): void {
    const railY = COMMUTER.railY;
    const carLen = COMMUTER.carLen;
    const gap = COMMUTER.carGap;
    for (let car = 0; car < COMMUTER.cars; car++) {
      const tail = nose - car * (carLen + gap) * dir;
      const left = Math.min(tail, tail - carLen * dir);
      const bodyY = railY - 24;
      g.fillStyle(0x2e7d46);
      g.fillRect(left, bodyY, carLen, 42);
      g.fillStyle(0xf2c14e);
      g.fillRect(left, bodyY + 34, carLen, 8);
      const headsHere = heads[car] ?? 4;
      for (let w = 0; w < 3; w++) {
        const wx = left + 8 + w * 34;
        const door = doorOpen && w === 2;
        g.fillStyle(door ? 0x143a2e : 0x9fc4e0);
        g.fillRect(wx, bodyY + 6, 24, 18);
        if (!door && w < headsHere) {
          g.fillStyle(0xe8b98a);
          g.fillCircle(wx + 12, bodyY + 14, 4);
        }
      }
      g.fillStyle(0x10151b);
      g.fillCircle(left + 24, railY + 20, 6);
      g.fillCircle(left + carLen - 24, railY + 20, 6);
    }
  }

  // --- travel cinematics -------------------------------------------------

  private beginRide(vehicle: 'jeepney' | 'tricycle' | 'bangka' | 'mrt' | 'lrt' | 'subway' | 'barko' | 'eroplano' | 'commuter', toPoiId: string): void {
    if (vehicle === 'commuter') {
      // Bituin Commuter: board at the FROM station on the elevated deck, ride
      // INSIDE the train along the north corridor, step out at the destination.
      const ride = useGameStore.getState().activeRide;
      const from = POIS.find((q) => q.id === ride?.fromPoiId);
      const destC = POIS.find((q) => q.id === toPoiId);
      if (!from || !destC) { useGameStore.setState({ activeRide: null }); return; }
      const targetX = destC.x + destC.w / 2;
      const dir: 1 | -1 = targetX >= from.x + from.w / 2 ? 1 : -1;
      const v = this.spawnVehicle('commuter', from.x + from.w / 2, COMMUTER.railY + 8, dir, 240, true);
      v.mode = 'ride';
      this.ride = { vehicle: v, targetX, toPoiId };
      this.player.setVisible(false);
      return;
    }
    if (vehicle === 'lrt' || vehicle === 'subway' || vehicle === 'barko' || vehicle === 'eroplano') {
      useGameStore.setState({ activeRide: null }); // metro-only lines — defensive
      return;
    }
    if (vehicle === 'mrt') {
      const ride = useGameStore.getState().activeRide;
      if (ride?.targetDistrict !== 'metro') {
        useGameStore.setState({ activeRide: null }); // arrived home — teleport did its job
        return;
      }
      // DEPARTURE cinematic: walk through the concourse, fade, hand off to Metro.
      const station = POIS.find((q) => q.id === toPoiId);
      if (!station) return;
      const doorX = station.x + station.w / 2;
      const doorY = station.y + station.h + 26;
      this.tweens.add({
        targets: this.player,
        x: doorX, y: doorY,
        duration: 900, ease: 'Sine.easeInOut',
        onComplete: () => {
          this.cameras.main.fadeOut(650, 10, 14, 20);
          this.time.delayedCall(720, () => {
            useGameStore.setState({ district: 'metro', pendingTeleportPoiId: 'poi_metro_central' });
            this.cameras.main.fadeIn(650, 10, 14, 20);
          });
        },
      });
      return;
    }
    const dest = POIS.find((p) => p.id === toPoiId);
    if (!dest) return;
    let v: Vehicle;
    if (vehicle === 'bangka') {
      const targetX = dest.x + dest.w / 2;
      const dir: 1 | -1 = targetX >= this.player.x ? 1 : -1;
      v = this.spawnVehicle('bangka', this.player.x, dest.y + dest.h / 2 + 24, dir, 82, true);
      v.mode = 'ride';
      this.ride = { vehicle: v, targetX, toPoiId };
    } else if (vehicle === 'jeepney') {
      const targetX = STOP_X[toPoiId] ?? dest.x + dest.w / 2;
      const dir: 1 | -1 = targetX >= this.player.x ? 1 : -1;
      v = this.spawnVehicle('jeepney', this.player.x, dir === 1 ? LANES.east : LANES.west, dir, 150, true);
      v.mode = 'ride';
      this.ride = { vehicle: v, targetX, toPoiId };
    } else {
      const targetX = Phaser.Math.Clamp(dest.x + dest.w / 2, 80, WORLD_WIDTH - 80);
      const dir: 1 | -1 = targetX >= this.player.x ? 1 : -1;
      v = this.spawnVehicle('tricycle', this.player.x, LANES.tri, dir, 118, true);
      v.mode = 'ride';
      this.ride = { vehicle: v, targetX, toPoiId };
    }
    // The chibi boards: hidden inside, the driver + passengers stay visible.
    this.player.setVisible(false);
  }

  private advanceRide(delta: number): void {
    const ride = this.ride!;
    const v = ride.vehicle;
    const step = v.speed * (delta / 1000);
    const dx = ride.targetX - v.root.x;
    if (Math.abs(dx) <= step + 2) {
      // Disembark at the destination.
      v.root.x = ride.targetX;
      v.mode = 'ambient';
      const dest = POIS.find((p) => p.id === ride.toPoiId)!;
      const onRoad = dest.y >= ROAD_TOP;
      const dropX = dest.x + dest.w / 2;
      const dropY = onRoad ? ROAD_TOP - 20 : dest.y + dest.h + 30;
      this.player.setVisible(true);
      this.player.setPosition(dropX, dropY);
      (this.player.body as Phaser.Physics.Arcade.Body).reset(dropX, dropY);
      this.ride = null;
      useGameStore.setState({ activeRide: null });
    } else {
      v.root.x += Math.sign(dx) * Math.min(step, Math.abs(dx));
    }
    // The camera chases the player marker; the player rides inside the vehicle.
    this.player.setPosition(v.root.x, v.root.y);
  }

  // --- traffic: containers with drivers, passengers, bobbing, exhaust ----

  private buildCarTextures(): void {
    // Bituin Commuter train (3 cars, elevated green/yellow) for ride cinematics.
    if (!this.textures.exists('commuter_train')) {
      const g = this.add.graphics();
      for (let car = 0; car < 3; car++) {
        const x = car * 118;
        g.fillStyle(0x2e7d46, 1).fillRoundedRect(x, 6, 110, 42, 8); // body
        g.fillStyle(0xf2c14e, 1).fillRect(x, 34, 110, 8); // skirt stripe
        for (let w = 0; w < 3; w++) {
          g.fillStyle(0x9fc4e0, 1).fillRect(x + 8 + w * 34, 12, 24, 16); // windows
        }
        g.fillStyle(0x10151b, 1).fillCircle(x + 24, 52, 9); // wheels
        g.fillStyle(0x10151b, 1).fillCircle(x + 86, 52, 9);
      }
      g.generateTexture('commuter_train', 344, 60);
      g.clear();
    }
    // Code-drawn chibi sedan + truck so the streets have variety.
    if (!this.textures.exists('car')) {
      const g = this.add.graphics();
      g.fillStyle(0xe0605c, 1).fillRoundedRect(0, 14, 150, 44, 12); // body
      g.fillStyle(0xef8a86, 1).fillRoundedRect(30, 0, 74, 26, 9); // cabin
      g.fillStyle(0xbfe6ef, 1).fillRect(38, 5, 26, 17); // windows
      g.fillStyle(0xbfe6ef, 1).fillRect(70, 5, 26, 17);
      g.fillStyle(0x2e2e38, 1).fillCircle(34, 60, 14); // wheels
      g.fillStyle(0x2e2e38, 1).fillCircle(116, 60, 14);
      g.fillStyle(0x9aa0a8, 1).fillCircle(34, 60, 6);
      g.fillStyle(0x9aa0a8, 1).fillCircle(116, 60, 6);
      g.fillStyle(0xf7e8a0, 1).fillCircle(148, 30, 6); // headlight
      g.generateTexture('car', 154, 76);
      g.clear();
    }
    if (!this.textures.exists('truck')) {
      const g = this.add.graphics();
      g.fillStyle(0x5b8fd6, 1).fillRect(56, 8, 128, 62); // cargo box
      g.fillStyle(0x77a5e0, 1).fillRect(64, 16, 112, 20);
      g.fillStyle(0xe0a53c, 1).fillRoundedRect(0, 26, 58, 44, 8); // cab
      g.fillStyle(0xbfe6ef, 1).fillRect(8, 32, 22, 20);
      g.fillStyle(0x2e2e38, 1).fillCircle(30, 74, 16);
      g.fillStyle(0x2e2e38, 1).fillCircle(92, 74, 16);
      g.fillStyle(0x2e2e38, 1).fillCircle(160, 74, 16);
      g.fillStyle(0x9aa0a8, 1).fillCircle(30, 74, 7);
      g.fillStyle(0x9aa0a8, 1).fillCircle(92, 74, 7);
      g.fillStyle(0x9aa0a8, 1).fillCircle(160, 74, 7);
      g.generateTexture('truck', 188, 92);
      g.clear();
    }
  }

  // Build a container: vehicle art + driver + (for jeepneys) passengers.
  private spawnVehicle(
    kind: Vehicle['kind'],
    x: number,
    y: number,
    dir: 1 | -1,
    speed: number,
    playerAboard = false,
  ): Vehicle {
    const tex = kind === 'jeepney' ? 'jeepney' : kind === 'tricycle' ? 'tricycle' : kind === 'car' ? 'car' : kind === 'bangka' ? 'bangka' : kind === 'commuter' ? 'commuter_train' : 'truck';
    const body = this.add.image(0, 0, tex).setScale(kind === 'bangka' ? 0.5 : kind === 'commuter' ? 0.62 : VEHICLE_SCALE);
    const parts: Phaser.GameObjects.GameObject[] = [body];
    const headScale = 0.085;
    const driverY = kind === 'commuter' ? -14 : kind === 'jeepney' ? -34 : kind === 'tricycle' ? -30 : kind === 'bangka' ? -6 : kind === 'car' ? -12 : -12;
    const driverX = kind === 'bangka'
      ? (dir === 1 ? -66 : 66) // boatman at the stern
      : kind === 'commuter' ? (dir === 1 ? 148 : -148) // cab at the nose
      : dir === 1 ? (kind === 'jeepney' ? 92 : 34) : -(kind === 'jeepney' ? 92 : 34);
    const driver = this.add.image(driverX, driverY, 'character').setScale(headScale);
    parts.push(driver);
    if (kind === 'jeepney') {
      // Some jeepneys carry passengers — 0 to 2 chibi heads in the windows.
      const count = playerAboard ? 1 : Phaser.Math.Between(0, 2);
      for (let i = 0; i < count; i++) {
        const px = (i === 0 ? 8 : -42) * (dir === 1 ? 1 : -1);
        parts.push(this.add.image(px, -30 + (i % 2) * 4, 'character').setScale(headScale * 0.92));
      }
    }
    const root = this.add.container(x, y, parts).setDepth(5);
    if (dir === -1) body.setFlipX(true);
    const v: Vehicle = { root, body, dir, speed, kind, bobPhase: Math.random() * Math.PI * 2, puffAt: 0, mode: 'ambient' };
    this.vehicles.push(v);
    return v;
  }

  private spawnVehicles(): void {
    this.spawnVehicle('jeepney', -260, LANES.east, 1, 130);
    this.spawnVehicle('jeepney', WORLD_WIDTH + 400, LANES.west, -1, 112);
    this.spawnVehicle('tricycle', 450, LANES.tri, 1, 96);
    this.spawnVehicle('car', 900, LANES.tri - 4, -1, 142);
    this.spawnVehicle('car', WORLD_WIDTH - 700, LANES.east + 4, 1, 150);
    this.spawnVehicle('truck', WORLD_WIDTH * 0.6, LANES.west, -1, 84);
    // One ambient bangka ferries back and forth across the river all day.
    const boat = this.spawnVehicle('bangka', (RIVER_X0 + RIVER_X1) / 2 - 60, 1500, 1, 40);
    boat.mode = 'ambient';
    boat.root.setDepth(4);
    this.tweens.add({ targets: boat.root, x: (RIVER_X0 + RIVER_X1) / 2 + 60, duration: 5200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
      onYoyo: () => { boat.dir = -1; boat.body.setFlipX(true); },
      onRepeat: () => { boat.dir = 1; boat.body.setFlipX(false); } });
    // Ambient boats don't participate in the wrap-around traffic sim.
    this.vehicles.splice(this.vehicles.indexOf(boat), 1);
  }

  private animateTraffic(delta: number): void {
    const dt = delta / 1000;
    for (const v of this.vehicles) {
      if (v.mode === 'ambient') {
        v.root.x += v.dir * v.speed * dt;
        if (v.root.x > WORLD_WIDTH + 320) {
          v.root.x = -320;
          // Respawn with fresh passengers (jeepneys vary ride to ride).
          const y = v.root.y;
          v.root.destroy();
          this.vehicles.splice(this.vehicles.indexOf(v), 1);
          this.spawnVehicle(v.kind, -320, y, 1, v.speed);
          continue;
        }
        if (v.root.x < -320) {
          v.root.x = WORLD_WIDTH + 320;
        }
      }
      // Cutie bobbing + exhaust puffs.
      v.bobPhase += delta * 0.011;
      v.root.y += Math.sin(v.bobPhase) * 0.22;
      v.puffAt += delta;
      if (v.puffAt > 430) {
        v.puffAt = 0;
        const rear = v.root.x - v.dir * (v.kind === 'truck' ? 108 : v.kind === 'car' ? 84 : 130);
        const puff = this.add.circle(rear, v.root.y + 22, 6, 0x8d8d99, 0.45).setDepth(4);
        this.tweens.add({
          targets: puff,
          alpha: 0,
          scale: 2.1,
          x: rear - v.dir * 26,
          duration: 620,
          onComplete: () => puff.destroy(),
        });
      }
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

  // r42: wooden welcome arches mark each barangay boundary on the main road.
  private drawZoneArches(): void {
    const g = this.add.graphics().setDepth(2);
    const arches: { cx: number; half: number; label: string }[] = [
      { cx: 170, half: 160, label: 'BARANGAY SAN ISIDRO' },
      { cx: 2280, half: 160, label: 'BARANGAY BAGONG SILANG' },
      { cx: 3450, half: 200, label: 'BARANGAY STA. ELENA' },
    ];
    for (const a of arches) {
      g.fillStyle(0x6e4527, 1).fillRect(a.cx - a.half, 1548, 16, 320);
      g.fillStyle(0x6e4527, 1).fillRect(a.cx + a.half - 16, 1548, 16, 320);
      g.fillStyle(0x8a5a3a, 1).fillRect(a.cx - a.half - 14, 1498, a.half * 2 + 28, 54);
      g.fillStyle(0x6e4527, 1).fillRect(a.cx - a.half - 14, 1548, a.half * 2 + 28, 8);
      g.fillStyle(0xa8794f, 1).fillRect(a.cx - a.half - 14, 1492, a.half * 2 + 28, 8);
      this.add
        .text(a.cx, 1525, a.label, {
          fontFamily: 'Pixelify Sans, monospace', fontSize: '21px', fontStyle: 'bold', color: '#f7e7c6',
        })
        .setOrigin(0.5, 0.5)
        .setDepth(3);
    }
  }

  // r42: coconut palms scattered along the green edges of all three zones.
  private drawPalms(): void {
    const spots: [number, number][] = [
      [70, 640], [76, 1160], [1050, 2135], [1560, 2100], [420, 2120], [1850, 2145],
      [2205, 60], [2470, 2140], [3020, 2148], [3315, 2105], [3610, 640], [3615, 1180],
      [3305, 950], [3830, 2130], [4460, 2105], [5040, 2140], [5370, 70], [6080, 420],
      [6075, 1350], [2140, 1450],
    ];
    for (const [x, y] of spots) {
      this.add.image(x, y, 'palm').setOrigin(0.5, 1).setScale(0.6).setDepth(1);
    }
  }

  // r42: banana plants, bushes, street lamps and the Bagong Silang shelter.
  private drawDecor(): void {
    const bushes: [number, number, number][] = [
      [640, 305, 0.42], [1335, 305, 0.4], [1955, 250, 0.5], [2110, 720, 0.45],
      [2740, 335, 0.5], [2960, 1180, 0.42], [3625, 330, 0.45], [4660, 705, 0.5],
      [5310, 940, 0.45], [1055, 1545, 0.38], [2185, 1545, 0.38], [3480, 1545, 0.4],
    ];
    for (const [x, y, sc] of bushes) {
      this.add.image(x, y, 'bush').setOrigin(0.5, 1).setScale(sc).setDepth(1);
    }
    const bananas: [number, number][] = [[402, 292], [2035, 300], [4645, 700], [2715, 340]];
    for (const [x, y] of bananas) {
      this.add.image(x, y, 'banana').setOrigin(0.5, 1).setScale(0.5).setDepth(1);
    }
    for (const x of [700, 1300, 2050, 2900, 3550, 4300, 5000]) {
      this.add.image(x, 1578, 'lamp').setOrigin(0.5, 1).setScale(0.52).setDepth(1);
    }
    // Bagong Silang terminal shelter (pixel waiting shed).
    this.add.image(2620, 1636, 'waiting_shed').setOrigin(0.5, 1).setScale(0.66).setDepth(2);
  }

  // Bakuran: fenced pen east of the bukid — manok at baboy sa loob.
  private drawBakuranPen(): void {
    const g = this.add.graphics().setDepth(2);
    const px = 4720, py = 1900, pw = 240, ph = 150;
    g.fillStyle(0x8a7148, 0.9).fillRoundedRect(px, py, pw, ph, 10); // dirt yard
    g.fillStyle(0x6b4a2f, 1);
    for (let r = 0; r < 4; r++) g.fillRect(px + 12, py + 26 + r * 30, pw - 24, 6);
    // fence rails
    g.fillStyle(0x8a6b45, 1).fillRect(px - 8, py - 8, pw + 16, 6);
    g.fillStyle(0x8a6b45, 1).fillRect(px - 8, py + ph + 2, pw + 16, 6);
    g.fillStyle(0x6e4527, 1);
    for (let i = 0; i <= 6; i++) {
      g.fillRect(px - 10 + i * ((pw + 20) / 6), py - 10, 6, ph + 20);
    }
    // the herd (static mascots; the sim holds the real counts)
    this.add.image(px + 60, py + 96, 'manok').setOrigin(0.5, 1).setScale(0.7).setDepth(3);
    this.add.image(px + 130, py + 106, 'manok').setOrigin(0.5, 1).setScale(0.6).setDepth(3);
    this.add.image(px + 190, py + 100, 'baboy').setOrigin(0.5, 1).setScale(0.55).setDepth(3);
    this.add
      .text(px + pw / 2, py - 24, 'BAKURAN', {
        fontFamily: 'Pixelify Sans, monospace', fontSize: '16px', fontStyle: 'bold', color: '#f7e7c6',
      })
      .setOrigin(0.5, 0.5)
      .setDepth(3);
  }

  // Bukid: 2×4 soil plots at the family farm, redrawn on state change.
  private refreshFarmPlots(force = false): void {
    const { sim } = useGameStore.getState();
    const farm = sim.farmPlots();
    const sig = farm.map((p) => `${p.t}:${p.cropId ?? '-'}:${p.growth}:${p.watered}`).join('|');
    if (!force && sig === this.farmSig) return;
    this.farmSig = sig;
    const g = this.farmGfx;
    g.clear();
    // Fence posts around the plot grid.
    const x0 = 4316, y0 = 1900, tw = 76, th = 52, gx = 84, gy = 62;
    g.fillStyle(0x8a6b45, 1);
    for (let c = 0; c <= 4; c++) g.fillRect(x0 - 10 + c * gx, y0 - 10, 5, 10);
    g.fillStyle(0x8a6b45, 1).fillRect(x0 - 12, y0 - 8, 4 * gx + 12, 4);
    for (let i = 0; i < farm.length; i++) {
      const p = farm[i]!;
      const cx = x0 + (i % 4) * gx;
      const cy = y0 + Math.floor(i / 4) * gy;
      if (p.t === 'grass') continue;
      const soil = p.watered ? 0x4f3620 : 0x6b4a2f;
      g.fillStyle(soil, 1).fillRoundedRect(cx, cy, tw, th, 6);
      g.fillStyle(0x5d3f27, 1);
      for (let r = 0; r < 3; r++) g.fillRect(cx + 6, cy + 10 + r * 14, tw - 12, 5);
      if (p.t === 'planted' && p.cropId) {
        const crop = cropById(p.cropId)!;
        const stage = isGrown(p) ? 3 : Math.min(2, p.growth);
        if (stage === 0) {
          g.fillStyle(0x9ccf77, 1).fillRect(cx + tw / 2 - 2, cy + th - 14, 4, 8);
        } else if (stage < 3) {
          g.fillStyle(0x7fb35f, 1);
          g.fillRect(cx + 18, cy + th - 22, 4, 16);
          g.fillRect(cx + 36, cy + th - 26, 4, 20);
          g.fillRect(cx + 54, cy + th - 22, 4, 16);
        } else {
          g.fillStyle(crop.color, 1);
          g.fillRect(cx + 16, cy + th - 26, 6, 20);
          g.fillRect(cx + 34, cy + th - 32, 6, 26);
          g.fillRect(cx + 52, cy + th - 26, 6, 20);
          g.fillStyle(0xfff3c4, 0.9);
          g.fillCircle(cx + 19, cy + th - 28, 3);
          g.fillCircle(cx + 37, cy + th - 34, 3);
          g.fillCircle(cx + 55, cy + th - 28, 3);
        }
      }
    }
  }

  // Atmosphere per clock hour: warm dawn, clear day, ember dusk, blue night,
  // plus a gray-blue wash while a bagyo pours. Key changes only.
  private updateLighting(): void {
    const state = useGameStore.getState();
    const now = state.clock.now();
    const h = now.minutes / 60;
    let color = 0xffffff;
    let alpha = 0;
    if (h >= 19 || h < 5) { color = 0x1f2f6e; alpha = 0.34; }
    else if (h < 6.5) { color = 0xffb36b; alpha = 0.20; }
    else if (h >= 17) { color = 0xff9c5b; alpha = 0.24; }
    const raining = state.sim.isRaining();
    if (raining) { color = 0x5d7fa8; alpha = Math.max(alpha, 0.30); }
    const key = `${color}:${Math.round(alpha * 100)}`;
    if (key === this.lastLightKey) return;
    this.lastLightKey = key;
    this.lightRect.setFillStyle(color, alpha);
  }

  private drawWorld(): void {
    const g = this.add.graphics();

    // Grass with mottled patches + flower dots (cutie texture, deterministic).
    g.fillStyle(GRASS, 1).fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    for (let i = 0; i < 70; i++) {
      const x = (i * 733) % WORLD_WIDTH;
      const y = ((i * 337) % 1520) + 20;
      g.fillStyle(GRASS_DARK, 0.55).fillEllipse(x, y, 120 + (i % 5) * 30, 46);
    }
    for (let i = 0; i < 110; i++) {
      const x = (i * 443 + 60) % WORLD_WIDTH;
      const y = ((i * 257) % 1540) + 10;
      g.fillStyle(FLOWERS[i % FLOWERS.length]!, 0.9).fillCircle(x, y, 3);
    }
    // Grass tufts everywhere (incl. the south fields) — three little blades.
    for (let i = 0; i < 260; i++) {
      const x = (i * 613 + 29) % WORLD_WIDTH;
      const y = ((i * 877) % 2100) + 24;
      g.fillStyle(0x7fb35f, 0.85).fillRect(x, y, 2, 6);
      g.fillStyle(0x9ccf77, 0.85).fillRect(x + 3, y + 1, 2, 5);
      g.fillStyle(0x6fa44f, 0.85).fillRect(x + 6, y, 2, 6);
    }

    // Countryside between the two barangays: rice paddies, river, bridge.
    for (let row = 0; row < 4; row++) {
      const py = 140 + row * 360;
      for (let col = 0; col < 2; col++) {
        const px = PADDY_X0 + col * 350;
        g.fillStyle(0x9cc46e, 0.9).fillRoundedRect(px, py, 320, 300, 14);
        g.fillStyle(0x7fae54, 0.8).fillRoundedRect(px + 14, py + 14, 292, 120, 10);
        g.fillStyle(0xa9d6e8, 0.5).fillRoundedRect(px + 20, py + 150, 280, 130, 12);
        g.fillStyle(0xc5e3ef, 0.5).fillRect(px + 40, py + 175, 60, 8);
        g.fillStyle(0xc5e3ef, 0.5).fillRect(px + 140, py + 220, 80, 8);
        g.fillStyle(0x8a7a52, 0.9).fillRect(px, py + 145, 320, 10); // levee
      }
    }
    // The river, running north–south across the whole map.
    g.fillStyle(0x4a7f9e, 1).fillRect(RIVER_X0 - 26, 0, RIVER_X1 - RIVER_X0 + 52, WORLD_HEIGHT);
    g.fillStyle(0x6fa8c8, 1).fillRect(RIVER_X0, 0, RIVER_X1 - RIVER_X0, WORLD_HEIGHT);
    for (let y = 40; y < WORLD_HEIGHT; y += 90) {
      g.fillStyle(0x9fcbe0, 0.6).fillEllipse(
        RIVER_X0 + 40 + ((y * 37) % 50), y + ((y * 17) % 30), 70, 12,
      );
    }
    g.fillStyle(0x5d8f4a, 1).fillRect(RIVER_X0 - 60, 0, 40, WORLD_HEIGHT);
    g.fillStyle(0x5d8f4a, 1).fillRect(RIVER_X1 + 20, 0, 40, WORLD_HEIGHT);
    // Bangka docks: plank piers reaching into the water on both banks.
    for (const dock of [POIS.find((p) => p.id === 'poi_dock_west'), POIS.find((p) => p.id === 'poi_dock_east')]) {
      if (!dock) continue;
      const intoWater = dock.id === 'poi_dock_west' ? 34 : -34;
      g.fillStyle(0x8a6b45, 1).fillRect(dock.x, dock.y + 26, dock.w + intoWater, 16);
      g.fillStyle(0x6f5233, 1).fillRect(dock.x, dock.y + 40, dock.w + intoWater, 6);
      for (let i = 0; i < 4; i++) {
        const px = dock.x + 18 + i * ((dock.w + Math.abs(intoWater)) / 4);
        g.fillStyle(0x5b4126, 1).fillRect(px, dock.y + 8, 6, 44);
      }
    }

    // The main road runs the full width — it exits both map edges (the next
    // barangay instance connects through it in the map-instance pass).
    g.fillStyle(SIDEWALK, 1).fillRect(0, 1580, WORLD_WIDTH, 40);
    g.fillStyle(ROAD, 1).fillRect(0, ROAD_TOP, WORLD_WIDTH, ROAD_BOT - ROAD_TOP);
    g.fillStyle(SIDEWALK, 1).fillRect(0, ROAD_BOT, WORLD_WIDTH, 40);
    for (let x = 20; x < WORLD_WIDTH; x += 92) {
      g.fillStyle(ROAD_LINE, 0.85).fillRect(x, 1707, 54, 8);
    }
    // Crosswalk in front of the terminal.
    for (let x = 912; x < 1088; x += 40) {
      g.fillStyle(ROAD_LINE, 0.5).fillRect(x, ROAD_TOP + 8, 20, 164);
    }
    // The road crosses the river on a wooden bridge.
    g.fillStyle(0x8a5a3a, 1).fillRect(RIVER_X0 - 30, ROAD_TOP, RIVER_X1 - RIVER_X0 + 60, ROAD_BOT - ROAD_TOP);
    for (let y = ROAD_TOP + 10; y < ROAD_BOT; y += 26) {
      g.fillStyle(0x6e4527, 1).fillRect(RIVER_X0 - 30, y, RIVER_X1 - RIVER_X0 + 60, 6);
    }
    g.fillStyle(0xa8794f, 1).fillRect(RIVER_X0 - 34, ROAD_TOP - 6, 8, ROAD_BOT - ROAD_TOP + 12);
    g.fillStyle(0xa8794f, 1).fillRect(RIVER_X1 + 26, ROAD_TOP - 6, 8, ROAD_BOT - ROAD_TOP + 12);
    // Dirt paths from each row down to the sidewalk.
    for (const x of PATHS_X) {
      g.fillStyle(PATH, 0.55).fillRect(x - 30, 1470, 60, 110);
    }
    // Paths linking row 5 (highway strip) down from the road.
    for (const x of [2450, 2710, 2955, 3200]) {
      g.fillStyle(PATH, 0.5).fillRect(x - 26, 1840, 52, 60);
    }

    // Boarding sheds along the road.
    for (const x of SHED_X) {
      g.fillStyle(0x8a5a3a, 1).fillRect(x - 70, 1566, 140, 16);
      g.fillStyle(0x6e4527, 1).fillRect(x - 62, 1582, 8, 34);
      g.fillStyle(0x6e4527, 1).fillRect(x + 54, 1582, 8, 34);
      g.fillStyle(0xa8794f, 1).fillRect(x - 44, 1606, 88, 10);
    }

    // Buildings: chibi storefront sprites (or code-drawn fallbacks).
    for (const poi of POIS) {
      const cx = poi.x + poi.w / 2;
      const front = poi.y + poi.h;
      const tex = SPRITE_BY_POI[poi.id];
      if (tex && this.textures.exists(tex)) {
        const img = this.add.image(cx, front + 8, tex).setOrigin(0.5, 1).setDepth(3);
        const maxW = poi.w + 60;
        const maxH = 340;
        const scale = Math.min(maxW / img.width, maxH / img.height, 1.2);
        img.setScale(scale);
      } else if (poi.kind === 'park') {
        // Green plot with a ring of flowers — a park is never a building.
        g.fillStyle(FALLBACK_FILL[poi.id] ?? 0x86c26a, 1).fillRoundedRect(poi.x, poi.y, poi.w, poi.h, 16);
        g.fillStyle(0x7fb35f, 1).fillRoundedRect(poi.x + 16, poi.y + 16, poi.w - 32, poi.h - 32, 12);
        for (let i = 0; i < 10; i++) {
          g.fillStyle(FLOWERS[i % FLOWERS.length]!, 0.95)
            .fillCircle(poi.x + 30 + ((i * 61) % (poi.w - 60)), poi.y + 34 + ((i * 47) % (poi.h - 64)), 4);
        }
      } else {
        // r42: generic pixel storefront — body, tin roof, door, windows — so
        // no POI is ever a blank box next to the pixel art.
        const body = FALLBACK_FILL[poi.id] ?? 0x9aa88f;
        g.fillStyle(0x8a5a3a, 1).fillRect(poi.x - 8, poi.y + 4, poi.w + 16, 12);
        g.fillStyle(0x6e4527, 1).fillRect(poi.x - 12, poi.y + 16, poi.w + 24, 22);
        g.fillStyle(body, 1).fillRect(poi.x, poi.y + 38, poi.w, poi.h - 38);
        g.fillStyle(0x000000, 0.12).fillRect(poi.x, poi.y + poi.h - 22, poi.w, 22);
        const doorW = Math.min(48, Math.round(poi.w * 0.24));
        g.fillStyle(0x4a2c14, 1).fillRect(poi.x + poi.w / 2 - doorW / 2, poi.y + poi.h - 68, doorW, 68);
        g.fillStyle(0xf7e7c6, 0.95).fillRect(poi.x + 20, poi.y + 60, 36, 32);
        g.fillStyle(0xf7e7c6, 0.95).fillRect(poi.x + poi.w - 56, poi.y + 60, 36, 32);
        g.fillStyle(0x4a2c14, 0.55).fillRect(poi.x + 36, poi.y + 60, 4, 32);
        g.fillStyle(0x4a2c14, 0.55).fillRect(poi.x + poi.w - 40, poi.y + 60, 4, 32);
      }
      // Name sign under the front of the building.
      this.add
        .text(cx, front + 14, poi.name, {
          fontFamily: 'Pixelify Sans, monospace',
          color: '#f7e7c6', fontSize: '14px', fontStyle: 'bold',
          backgroundColor: '#5b3a22f2', padding: { x: 8, y: 4 },
          stroke: '#3a2412', strokeThickness: 2,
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
    // Plaza dressing: fountain circle + benches.
    const plaza = POIS.find((p) => p.id === 'poi_plaza');
    if (plaza) {
      const cx = plaza.x + plaza.w / 2;
      const cy = plaza.y + plaza.h - 60;
      g.fillStyle(0xa9c4e0, 1).fillEllipse(cx, cy, 150, 56);
      g.fillStyle(0x7fa8cc, 1).fillEllipse(cx, cy, 96, 34);
      g.fillStyle(0xc7d6e8, 1).fillCircle(cx, cy - 10, 16);
      g.fillStyle(0xa8794f, 1).fillRect(cx - 150, cy + 30, 60, 12);
      g.fillStyle(0xa8794f, 1).fillRect(cx + 90, cy + 30, 60, 12);
    }
    // Basketball court dressing: painted key + free-throw arc.
    const court = POIS.find((p) => p.id === 'poi_basketball');
    if (court) {
      const cx = court.x + court.w / 2;
      const cy = court.y + court.h - 60;
      g.fillStyle(0xc76b4a, 0.75).fillRoundedRect(cx - 110, cy - 30, 220, 110, 10);
      g.fillStyle(0xe0a53c, 0.5).fillRect(cx - 60, cy - 10, 120, 70);
      g.lineStyle(3, 0xf2e9c9, 0.7);
      g.strokeCircle(cx, cy + 26, 46);
    }

    // Palms everywhere.
    for (const [x, y] of PALMS) {
      if (this.textures.exists('palm')) {
        const palm = this.add.image(x, y + 44, 'palm').setOrigin(0.5, 1).setDepth(2);
        palm.setScale(0.42);
      }
    }
    // Mall district dressing: parking bays + department signage.
    const mall = POIS.find((p) => p.id === 'poi_mall');
    if (mall) {
      const px = mall.x;
      const front = mall.y + mall.h;
      g.fillStyle(0x5a5a66, 0.6).fillRoundedRect(px + 30, front + 34, mall.w - 60, 60, 10);
      for (let i = 0; i < 6; i++) {
        g.fillStyle(ROAD_LINE, 0.4).fillRect(px + 60 + i * 68, front + 46, 8, 36);
      }
      g.fillStyle(0x4a3f6b, 1).fillRect(px + 80, front + 108, 80, 10);
      g.fillStyle(0x7a5c8f, 1).fillRect(px + 200, front + 108, 80, 10);
      g.fillStyle(0x9f7f5f, 1).fillRect(px + 330, front + 108, 90, 10);
      g.fillStyle(0x3f5c46, 1).fillRect(px + 440, front + 108, 60, 10);
    }

    // Countryside dressing: nipa huts along the paddies…
    for (const [x, y] of NIPA_HUTS) {
      if (this.textures.exists('nipa_hut')) {
        this.add.image(x, y, 'nipa_hut').setOrigin(0.5, 1).setDepth(2).setScale(0.55);
      }
    }
    // …and a carabao wading in the paddy, right where it should be.
    if (this.textures.exists('carabao')) {
      const carabao = this.add.image(2780, 640, 'carabao').setOrigin(0.5, 1).setDepth(2).setScale(0.5);
      this.tweens.add({ targets: carabao, y: 646, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
  }
}
