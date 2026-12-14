import Phaser from 'phaser';

// Loads what the first world needs, then starts the game.
export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    this.load.image('tile-garden', 'assets/tiles/garden_tile.webp');
  }

  async create() {
    // Make sure the Rubik font is ready before any Phaser text is drawn.
    try {
      await document.fonts.load('800 40px Rubik');
    } catch {
      /* fall back to the default font */
    }
    this.scene.start('GameScene');
  }
}
