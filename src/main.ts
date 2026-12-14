import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { TitleScene } from './scenes/TitleScene';
import './style.css';
import { measureView, view } from './view';

measureView();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: view.w,
  height: view.h,
  backgroundColor: '#C9D79A',
  scale: { mode: Phaser.Scale.NONE }, // CSS stretches the canvas over the stage, and the view matches its shape
  scene: [BootScene, GameScene, TitleScene],
});

// Rotating, resizing, or the browser's bars sliding in and out all change the shape of the stage.
new ResizeObserver(() => {
  if (!measureView()) return;
  game.scale.resize(view.w, view.h);
  game.events.emit('view-changed');
}).observe(document.getElementById('stage')!);

// Handy in the browser console while developing: __game.scene.getScene('GameScene')
if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;
