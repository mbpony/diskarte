import Phaser from 'phaser';
// Placeholder HUD scene; React is the primary UI (GDD §17). Kept for future canvas overlays.
export class UIScene extends Phaser.Scene {
  constructor() { super('UIScene'); }
  create(): void {
    this.add.text(12, 12, '', { color: '#fff', fontSize: '12px' });
  }
}
