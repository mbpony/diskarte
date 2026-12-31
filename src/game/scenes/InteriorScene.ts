import Phaser from 'phaser';
import { actions, useGameStore } from '../../state/store';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { characterTextureFor } from '../character';
import { interiorFor, type InteriorConfig, type InteriorProp } from '../interiors';
import { touchVector } from '../touchInput';

// §17.2 building interior: a dedicated instance per venue. Perspective: zoomed
// top-down (the right angle for reading a room) with warm lamp ambience.
const PROMPT_RANGE = 74;
const DOOR_RANGE = 60;

export class InteriorScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<'w' | 'a' | 's' | 'd', Phaser.Input.Keyboard.Key>;
  private interactKey!: Phaser.Input.Keyboard.Key;
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private prompt!: Phaser.GameObjects.Text;
  private flames: Phaser.GameObjects.Arc[] = [];
  private cfg: InteriorConfig | null = null;
  private nearProp: InteriorProp | null = null;
  private nearDoor = false;

  constructor() {
    super('Interior');
  }

  create(): void {
    const cfg = interiorFor(useGameStore.getState().interiorPoiId ?? '');
    if (!cfg) {
      this.scene.stop('Interior');
      return;
    }
    this.cfg = cfg;
    this.flames = [];
    this.physics.world.setBounds(0, 0, cfg.width, cfg.height);
    this.cameras.main.setBounds(0, 0, cfg.width, cfg.height);
    this.cameras.main.setBackgroundColor('#191310');

    this.drawRoom(cfg);
    this.buildProps(cfg);

    // Walls: top band + side strips are solid; the door zone lives at the bottom.
    this.solids = this.physics.add.staticGroup();
    this.solids.add(this.add.rectangle(cfg.width / 2, 34, cfg.width, 68));
    this.solids.add(this.add.rectangle(12, cfg.height / 2, 24, cfg.height));
    this.solids.add(this.add.rectangle(cfg.width - 12, cfg.height / 2, 24, cfg.height));
    for (const prop of cfg.props) {
      const box = this.propBox(prop);
      this.solids.add(this.add.rectangle(prop.x, prop.y, box.w, box.h));
    }

    const state = useGameStore.getState();
    this.player = this.physics.add
      .sprite(cfg.door.x, cfg.door.y - 46, characterTextureFor(state.playerGender))
      .setDepth(6)
      .setScale(0.22);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setSize(120, 64, true);
    body.setCollideWorldBounds(true);
    this.physics.add.collider(this.player, this.solids);

    // Zoomed top-down camera — the "you are inside" feel.
    this.cameras.main.startFollow(this.player, true, 0.16, 0.16);
    this.cameras.main.setZoom(Math.max(1.1, Math.min(1.5, GAME_WIDTH / cfg.width)));

    const kb = this.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.wasd = {
      w: kb.addKey('W'), a: kb.addKey('A'), s: kb.addKey('S'), d: kb.addKey('D'),
    };
    this.interactKey = kb.addKey('E');

    this.prompt = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 26, '', {
        color: '#f8ead2', fontSize: '13px', fontStyle: 'bold',
        stroke: '#17100c', strokeThickness: 3,
      })
      .setOrigin(0.5, 1)
      .setScrollFactor(0)
      .setDepth(20);

    this.events.once('shutdown', () => {
      this.prompt?.destroy();
      this.flames = [];
      this.cfg = null;
    });
  }

  private drawRoom(cfg: InteriorConfig): void {
    const g = this.add.graphics().setDepth(-1);
    // Checkered warm floor.
    for (let y = 0; y < cfg.height; y += 40) {
      for (let x = 0; x < cfg.width; x += 40) {
        const even = (x / 40 + y / 40) % 2 === 0;
        g.fillStyle(even ? 0x7a5c3e : 0x6f5136, 1).fillRect(x, y, 40, 40);
      }
    }
    // Wall band + wainscot line.
    g.fillStyle(0x3d2b1f, 1).fillRect(0, 0, cfg.width, 68);
    g.fillStyle(0x5b3f2c, 1).fillRect(0, 60, cfg.width, 8);
    // Warm lamp pools (two big soft glows).
    g.fillStyle(0xffd9a0, 0.05).fillCircle(cfg.width * 0.3, 160, 220);
    g.fillStyle(0xffd9a0, 0.05).fillCircle(cfg.width * 0.7, 160, 220);
    // Corner vignette.
    g.fillStyle(0x000000, 0.18).fillRect(0, 0, cfg.width, 26);
    g.fillStyle(0x000000, 0.12).fillRect(0, cfg.height - 20, cfg.width, 20);
    g.fillStyle(0x000000, 0.12).fillRect(0, 0, 22, cfg.height);
    g.fillStyle(0x000000, 0.12).fillRect(cfg.width - 22, 0, 22, cfg.height);
    // Door mat.
    g.fillStyle(0xd9a441, 0.9).fillRoundedRect(cfg.door.x - 46, cfg.door.y - 26, 92, 30, 8);
    this.add.text(cfg.door.x, cfg.door.y - 34, '🚪 Lumabas', {
      color: '#3a2415', fontSize: '11px', fontStyle: 'bold',
    }).setOrigin(0.5, 1).setDepth(3);
  }

  private buildProps(cfg: InteriorConfig): void {
    for (const prop of cfg.props) {
      const g = this.add.graphics().setDepth(2);
      switch (prop.kind) {
        case 'pew': {
          g.fillStyle(0x8a5a33, 1).fillRoundedRect(prop.x - 84, prop.y - 12, 168, 26, 6);
          g.fillStyle(0x6f4526, 1).fillRect(prop.x - 84, prop.y - 20, 168, 10);
          break;
        }
        case 'altar': {
          g.fillStyle(0xded3b8, 1).fillRoundedRect(prop.x - 90, prop.y + 8, 180, 34, 6);
          g.fillStyle(0xc9b992, 1).fillRect(prop.x - 6, prop.y - 34, 12, 42);
          g.fillRect(prop.x - 22, prop.y - 22, 44, 10);
          break;
        }
        case 'candlestand': {
          g.fillStyle(0x9c6b3a, 1).fillRect(prop.x - 5, prop.y - 14, 10, 34);
          g.fillStyle(0xf4e6c8, 1).fillRect(prop.x - 3, prop.y - 30, 6, 16);
          const flame = this.add.circle(prop.x, prop.y - 34, 4, 0xffb347, 1).setDepth(3);
          this.flames.push(flame);
          break;
        }
        case 'billiard': {
          g.fillStyle(0x2e5d3a, 1).fillRoundedRect(prop.x - 90, prop.y - 52, 180, 104, 10);
          g.fillStyle(0x5b3a1e, 1).fillRect(prop.x - 98, prop.y - 58, 196, 8);
          g.fillStyle(0x171717, 1);
          for (const [px, py] of [[-84, -46], [84, -46], [-84, 46], [84, 46], [0, -52], [0, 52]] as const) {
            g.fillCircle(prop.x + px, prop.y + py, 6);
          }
          g.fillStyle(0xf5f2e8, 1).fillCircle(prop.x - 30, prop.y - 10, 5);
          g.fillStyle(0xd64541, 1).fillCircle(prop.x + 24, prop.y + 14, 5);
          g.fillStyle(0xf2c14e, 1).fillCircle(prop.x + 38, prop.y - 18, 5);
          break;
        }
        case 'dartboard': {
          for (const [r, c] of [[26, 0xe8dfc8], [19, 0x2e5d3a], [12, 0xd64541], [5, 0xf2c14e]] as const) {
            g.fillStyle(c, 1).fillCircle(prop.x, prop.y, r);
          }
          break;
        }
        case 'rug': {
          g.fillStyle(0xa03b3b, 0.75).fillRoundedRect(prop.x - 70, prop.y - 44, 140, 88, 12);
          g.fillStyle(0xd9a441, 0.5).fillRoundedRect(prop.x - 54, prop.y - 30, 108, 60, 10);
          break;
        }
        case 'plant': {
          g.fillStyle(0x8a5a33, 1).fillRect(prop.x - 12, prop.y, 24, 20);
          g.fillStyle(0x3f7a4a, 1).fillCircle(prop.x, prop.y - 12, 16);
          g.fillStyle(0x4f9a58, 1).fillCircle(prop.x - 10, prop.y - 20, 10);
          g.fillStyle(0x4f9a58, 1).fillCircle(prop.x + 10, prop.y - 20, 10);
          break;
        }
      }
    }
  }

  private propBox(prop: InteriorProp): { w: number; h: number } {
    switch (prop.kind) {
      case 'pew': return { w: 168, h: 30 };
      case 'altar': return { w: 180, h: 42 };
      case 'candlestand': return { w: 14, h: 34 };
      case 'billiard': return { w: 190, h: 110 };
      case 'dartboard': return { w: 52, h: 20 };
      case 'rug': return { w: 0, h: 0 }; // walkable
      case 'plant': return { w: 28, h: 24 };
    }
  }

  update(_time: number): void {
    if (!this.cfg) return;
    const state = useGameStore.getState();

    // The world outside calls: leaving the interior unwinds this scene.
    if (!state.interiorPoiId) {
      this.scene.resume('Barangay');
      this.scene.stop('Interior');
      return;
    }

    if (state.activePoiId) (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    let ix = 0;
    let iy = 0;
    if (this.cursors.left.isDown || this.wasd.a.isDown) ix -= 1;
    if (this.cursors.right.isDown || this.wasd.d.isDown) ix += 1;
    if (this.cursors.up.isDown || this.wasd.w.isDown) iy -= 1;
    if (this.cursors.down.isDown || this.wasd.s.isDown) iy += 1;
    if (touchVector.x !== 0 || touchVector.y !== 0) { ix = touchVector.x; iy = touchVector.y; }
    const len = Math.hypot(ix, iy);
    if (len > 1) { ix /= len; iy /= len; }
    body.setVelocity(
      Phaser.Math.Linear(body.velocity.x, ix * 140, 0.25),
      Phaser.Math.Linear(body.velocity.y, iy * 140, 0.25),
    );
    if (Math.abs(body.velocity.x) > 12) this.player.setFlipX(body.velocity.x < 0);

    // Candle flames flicker.
    for (let i = 0; i < this.flames.length; i++) {
      const f = this.flames[i];
      if (f) f.setAlpha(0.75 + 0.25 * Math.sin(this.time.now / 90 + i * 1.7));
    }

    // Prompt: nearest interactive prop, else the door.
    const px = this.player.x;
    const py = this.player.y;
    this.nearProp = null;
    this.nearDoor = false;
    let best = PROMPT_RANGE;
    for (const prop of this.cfg.props) {
      if (!prop.label) continue;
      const d = Math.hypot(prop.x - px, prop.y - py);
      if (d < best) {
        best = d;
        this.nearProp = prop;
      }
    }
    const doorDist = Math.hypot(this.cfg.door.x - px, (this.cfg.door.y - 26) - py);
    if (!this.nearProp && doorDist < DOOR_RANGE) this.nearDoor = true;

    const label = this.nearDoor
      ? `[E] Lumabas`
      : this.nearProp?.label
        ? `[E] ${this.nearProp.label}`
        : '';
    this.prompt.setText(label);
    const pub = this.nearDoor
      ? { poiId: this.cfg.poiId, label: 'Lumabas', kind: 'door' as const }
      : this.nearProp
        ? { poiId: this.cfg.poiId, label: this.nearProp.label!, kind: 'prop' as const }
        : null;
    const prev = useGameStore.getState().interiorPrompt;
    if ((prev?.label ?? null) !== (pub?.label ?? null) || (prev?.kind ?? null) !== (pub?.kind ?? null)) {
      useGameStore.setState({ interiorPrompt: pub });
    }

    if (Phaser.Input.Keyboard.JustDown(this.interactKey)) actions.interiorActivate();
  }
}
