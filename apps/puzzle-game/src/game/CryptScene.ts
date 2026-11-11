import * as Phaser from 'phaser';
import type { Level, Registry, InteractionRule } from 'phaserkit';
import { createCryptSession, type CryptSession } from './session.js';
import type { CryptBridge, CryptCommand } from './bridge.js';
import { getBlockVisual, ACTOR_VISUAL, GOAL_VISUAL } from '../skin.js';

export interface CryptSceneData {
  bridge?: CryptBridge;
  levels: Level[];
  registry: Registry;
  rules: InteractionRule[];
  initialLevelIndex?: number;
}

export class CryptScene extends Phaser.Scene {
  private bridge?: CryptBridge;
  private levels: Level[] = [];
  private blockRegistry!: Registry;
  private rules: InteractionRule[] = [];
  private session: CryptSession = createCryptSession();
  private unsubscribeCommand?: () => void;

  private gridGraphics!: Phaser.GameObjects.Graphics;
  private textGroup!: Phaser.GameObjects.Group;
  private flashGraphics!: Phaser.GameObjects.Graphics;

  constructor() {
    super({ key: 'CryptScene' });
  }

  init(data?: CryptSceneData): void {
    const registryData = this.game?.registry?.get('cryptSceneData') as CryptSceneData | undefined;
    const sceneData: CryptSceneData =
      data && data.levels && data.levels.length > 0
        ? data
        : registryData || data || { levels: [], registry: null as any, rules: [] };

    this.bridge = sceneData.bridge;
    this.levels = sceneData.levels || [];
    this.blockRegistry = sceneData.registry;
    this.rules = sceneData.rules || [];

    const initialIndex = sceneData.initialLevelIndex ?? 0;
    if (this.levels.length > 0 && this.blockRegistry) {
      this.session.load(this.levels[initialIndex], this.blockRegistry, this.rules, initialIndex);
    }
  }

  create(): void {
    this.gridGraphics = this.add.graphics();
    this.flashGraphics = this.add.graphics();
    this.textGroup = this.add.group();

    if (!this.bridge && this.game?.registry?.has('cryptSceneData')) {
      const sceneData = this.game.registry.get('cryptSceneData') as CryptSceneData;
      this.bridge = sceneData.bridge;
      if (!this.levels.length && sceneData.levels) {
        this.levels = sceneData.levels;
        this.blockRegistry = sceneData.registry;
        this.rules = sceneData.rules;
        this.session.load(this.levels[0], this.blockRegistry, this.rules, 0);
      }
    }

    if (this.bridge) {
      this.unsubscribeCommand = this.bridge.onCommand(this.handleCommand.bind(this));
      this.bridge.publish(this.session.snapshot());
    }

    this.scale.on('resize', this.renderWorld, this);
    this.events.once('shutdown', this.cleanup, this);
    this.events.once('destroy', this.cleanup, this);

    this.renderWorld();
  }

  private cleanup(): void {
    if (this.unsubscribeCommand) {
      this.unsubscribeCommand();
      this.unsubscribeCommand = undefined;
    }
    this.scale.off('resize', this.renderWorld, this);
  }

  public handleCommand(cmd: CryptCommand): void {
    switch (cmd.type) {
      case 'move': {
        const result = this.session.move(cmd.dir);

        for (const ev of result.events) {
          if (ev.type === 'died') {
            this.bridge?.emit({ type: 'died', cause: ev.cause });
          } else if (ev.type === 'goal_reached') {
            this.bridge?.emit({ type: 'won', moves: this.session.moves });
          } else if (ev.type === 'changed') {
            this.bridge?.emit({ type: 'changed', changes: ev.changes });
            this.animateChanges(ev.changes);
          }
        }

        this.renderWorld();
        this.bridge?.publish(this.session.snapshot());
        break;
      }

      case 'undo': {
        this.session.undo();
        this.renderWorld();
        this.bridge?.publish(this.session.snapshot());
        break;
      }

      case 'restart': {
        this.session.restart();
        this.renderWorld();
        this.bridge?.publish(this.session.snapshot());
        break;
      }

      case 'load-level': {
        if (cmd.index >= 0 && cmd.index < this.levels.length) {
          this.session.load(this.levels[cmd.index], this.blockRegistry, this.rules, cmd.index);
          this.renderWorld();
          this.bridge?.publish(this.session.snapshot());
        }
        break;
      }

      case 'next-level': {
        const nextIndex = (this.session.levelIndex + 1) % this.levels.length;
        this.session.load(this.levels[nextIndex], this.blockRegistry, this.rules, nextIndex);
        this.renderWorld();
        this.bridge?.publish(this.session.snapshot());
        break;
      }
    }
  }

  private animateChanges(changes: readonly { x: number; y: number }[]): void {
    const world = this.session.world;
    if (!world || changes.length === 0) return;

    const { cellSize, offsetX, offsetY } = this.calculateMetrics(world);

    this.flashGraphics.clear();
    this.flashGraphics.lineStyle(3, 0xfacc15, 0.9);

    for (const c of changes) {
      const px = offsetX + c.x * cellSize;
      const py = offsetY + c.y * cellSize;
      this.flashGraphics.strokeRect(px + 2, py + 2, cellSize - 4, cellSize - 4);
    }

    this.tweens.add({
      targets: this.flashGraphics,
      alpha: { from: 1, to: 0 },
      duration: 350,
      ease: 'Power2',
      onComplete: () => {
        this.flashGraphics.clear();
        this.flashGraphics.alpha = 1;
      },
    });
  }

  private calculateMetrics(world: { grid: string[][] }): {
    cellSize: number;
    offsetX: number;
    offsetY: number;
  } {
    const rows = world.grid.length;
    const cols = world.grid[0]?.length || 1;
    const margin = 20;

    const availableW = Math.max(100, this.scale.width - margin * 2);
    const availableH = Math.max(100, this.scale.height - margin * 2);

    const cellSize = Math.floor(Math.min(availableW / cols, availableH / rows, 64));
    const totalW = cols * cellSize;
    const totalH = rows * cellSize;

    const offsetX = Math.floor((this.scale.width - totalW) / 2);
    const offsetY = Math.floor((this.scale.height - totalH) / 2);

    return { cellSize, offsetX, offsetY };
  }

  private renderWorld(): void {
    const world = this.session.world;
    if (!world) return;

    this.gridGraphics.clear();
    this.textGroup.clear(true, true);

    const { cellSize, offsetX, offsetY } = this.calculateMetrics(world);
    const fontSize = Math.max(14, Math.floor(cellSize * 0.45));

    // 1. Draw tiles
    for (let y = 0; y < world.grid.length; y++) {
      const row = world.grid[y];
      for (let x = 0; x < row.length; x++) {
        const blockId = row[x];
        const visual = getBlockVisual(blockId);
        const px = offsetX + x * cellSize;
        const py = offsetY + y * cellSize;

        // Tile background
        this.gridGraphics.fillStyle(visual.color, 1);
        this.gridGraphics.fillRect(px, py, cellSize, cellSize);

        // Tile border
        this.gridGraphics.lineStyle(1, visual.strokeColor, 0.8);
        this.gridGraphics.strokeRect(px, py, cellSize, cellSize);

        // Tile glyph
        if (visual.glyph) {
          const text = this.add.text(px + cellSize / 2, py + cellSize / 2, visual.glyph, {
            fontSize: `${fontSize}px`,
          });
          text.setOrigin(0.5, 0.5);
          this.textGroup.add(text);
        }
      }
    }

    // 2. Draw Goal
    const goalPx = offsetX + world.goal.x * cellSize;
    const goalPy = offsetY + world.goal.y * cellSize;
    this.gridGraphics.lineStyle(2, GOAL_VISUAL.color, 1);
    this.gridGraphics.strokeRect(goalPx + 2, goalPy + 2, cellSize - 4, cellSize - 4);
    const goalText = this.add.text(
      goalPx + cellSize / 2,
      goalPy + cellSize / 2,
      GOAL_VISUAL.glyph,
      { fontSize: `${fontSize}px` }
    );
    goalText.setOrigin(0.5, 0.5);
    this.textGroup.add(goalText);

    // 3. Draw Actor (Ghost)
    const actorPx = offsetX + world.actor.x * cellSize;
    const actorPy = offsetY + world.actor.y * cellSize;

    // Glowing aura under ghost
    this.gridGraphics.fillStyle(ACTOR_VISUAL.color, 0.25);
    this.gridGraphics.fillCircle(actorPx + cellSize / 2, actorPy + cellSize / 2, cellSize * 0.4);

    const actorText = this.add.text(
      actorPx + cellSize / 2,
      actorPy + cellSize / 2,
      ACTOR_VISUAL.glyph,
      { fontSize: `${fontSize + 2}px` }
    );
    actorText.setOrigin(0.5, 0.5);
    this.textGroup.add(actorText);
  }
}
