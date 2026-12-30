import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, PLAYER_SPEED } from '../config';

// v0.1 prototype: block-out "Barangay Flat" — walkable bounds, landmarks, NPCs, hub overlay.
export class BarangayScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Rectangle;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private hubLabel!: Phaser.GameObjects.Text;
  constructor() { super('BarangayScene'); }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.bg);
    this.drawBlockout();
    this.player = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 16, 16, COLORS.accent);
    this.physics.add.existing(this.player);
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.hubLabel = this.add.text(12, 12, 'Barangay Flat — prototype', { color: '#ffffff', fontSize: '14px' });
    void this.hubLabel;
  }

  update(_: number, deltaMs: number): void {
    if (!this.cursors) return;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0);
    const step = PLAYER_SPEED * (deltaMs / 1000);
    if (this.cursors.left.isDown) body.setVelocityX(-step);
    else if (this.cursors.right.isDown) body.setVelocityX(step);
    if (this.cursors.up.isDown) body.setVelocityY(-step);
    else if (this.cursors.down.isDown) body.setVelocityY(step);
  }

  private drawBlockout(): void {
    const g = this.add.graphics();
    g.fillStyle(COLORS.street, 1).fillRect(0, GAME_HEIGHT - 120, GAME_WIDTH, 120);
    g.fillStyle(COLORS.sidewalk, 1).fillRect(0, GAME_HEIGHT - 140, GAME_WIDTH, 20);
    // Landmark blocks: residential, shop, bar hall, clinic, employment center, terminal
    const blocks = [
      { x: 60, y: 80, w: 200, h: 140, label: 'Bahay' },
      { x: 320, y: 80, w: 220, h: 140, label: 'Sari-sari' },
      { x: 600, y: 80, w: 220, h: 140, label: 'Barangay Hall' },
      { x: 60, y: 300, w: 220, h: 140, label: 'Clinic' },
      { x: 360, y: 300, w: 240, h: 140, label: 'Employment Center' },
      { x: 680, y: 300, w: 220, h: 140, label: 'Terminal' },
    ];
    for (const b of blocks) {
      g.fillStyle(COLORS.building, 1).fillRect(b.x, b.y, b.w, b.h);
      this.add.text(b.x + 10, b.y + 10, b.label, { color: '#10231b', fontSize: '14px' });
    }
  }
}
