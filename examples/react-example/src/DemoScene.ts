import * as Phaser from 'phaser';
import type { GameBridge } from 'phaserkit/bridge';
import type { ExampleCommand, ExampleEvent, ExampleSnapshot } from './bridge.js';

export class DemoScene extends Phaser.Scene {
  private bridge?: GameBridge<ExampleSnapshot, ExampleEvent, ExampleCommand>;
  private box?: Phaser.GameObjects.Rectangle;
  private color = '#4299e1';
  private pulseCount = 0;
  private unsubCommand?: () => void;

  constructor() {
    super({ key: 'DemoScene' });
  }

  init(data?: { bridge?: GameBridge<ExampleSnapshot, ExampleEvent, ExampleCommand> }) {
    this.bridge = data?.bridge ?? (this.game.registry?.get('bridge') as GameBridge<ExampleSnapshot, ExampleEvent, ExampleCommand> | undefined);
  }

  create() {
    if (!this.bridge && this.game.registry) {
      this.bridge = this.game.registry.get('bridge') as GameBridge<ExampleSnapshot, ExampleEvent, ExampleCommand> | undefined;
    }
    const { width, height } = this.scale;
    this.box = this.add.rectangle(
      width / 2,
      height / 2,
      120,
      120,
      parseInt(this.color.replace('#', '0x'), 16),
    );

    if (this.bridge) {
      this.bridge.publish({
        color: this.color,
        pulseCount: this.pulseCount,
        status: 'running',
      });

      this.unsubCommand = this.bridge.onCommand((cmd) => {
        if (cmd.type === 'set_color') {
          this.color = cmd.color;
          if (this.box) {
            this.box.setFillStyle(parseInt(this.color.replace('#', '0x'), 16));
          }
          this.bridge?.publish({
            color: this.color,
            pulseCount: this.pulseCount,
            status: 'running',
          });
          this.bridge?.emit({ type: 'color_changed', color: this.color });
        } else if (cmd.type === 'pulse') {
          this.pulseCount++;
          if (this.box) {
            this.tweens.add({
              targets: this.box,
              scaleX: 1.3,
              scaleY: 1.3,
              duration: 150,
              yoyo: true,
            });
          }
          this.bridge?.publish({
            color: this.color,
            pulseCount: this.pulseCount,
            status: 'running',
          });
          this.bridge?.emit({ type: 'pulsed', count: this.pulseCount });
        } else if (cmd.type === 'reset') {
          this.pulseCount = 0;
          this.color = '#4299e1';
          if (this.box) {
            this.box.setFillStyle(0x4299e1);
            this.box.setScale(1);
          }
          this.bridge?.publish({
            color: this.color,
            pulseCount: this.pulseCount,
            status: 'running',
          });
        }
      });
    }

    this.scale.on('resize', (gameSize: Phaser.Structs.Size) => {
      if (this.box) {
        this.box.setPosition(gameSize.width / 2, gameSize.height / 2);
      }
    });
  }

  shutdown() {
    this.unsubCommand?.();
  }
}
