// Graveyard Dash scene as a plain Phaser scene CONFIG (function factory, closure state, no subclass). It uses the PhaserKit
// helpers (default assets/animations, runtime, presentation, audio) and builds one `Run` per level; React talks to it only
// through the bridge.
import * as Phaser from 'phaser';
import { applyTheme, preloadDefaultAssets, registerDefaultAnimations, type ThemeId } from 'phaserkit/skin';
import type { ComponentRegistry } from 'phaserkit/components';
import type { AudioController } from 'phaserkit/audio';
import { createRun, type Run } from './run.js';
import { createInput, type DashInput } from './input.js';
import type { DashBridge, DashCommand } from './bridge.js';
import type { LevelV2 } from '../levelFormat.js';

export interface DashSceneData {
  bridge?: DashBridge;
  levels: readonly LevelV2[];
  registry: ComponentRegistry;
  audio?: AudioController;
  initialLevelIndex?: number;
  /** Kit theme applied at boot (later changes arrive as `set-theme` commands). */
  theme?: ThemeId;
}

/** The scene instance Phaser builds from the config; `run`/`pad` are exposed for tests and browser automation. */
export type DashScene = Phaser.Scene & { run?: Run; pad?: DashInput };

export function createDashScene(): Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig {
  let data: DashSceneData;
  let index = 0;
  let offCommand: (() => void) | undefined;

  const scene = (self: unknown) => self as DashScene;

  function start(s: DashScene, i: number) {
    const lv = data.levels[i];
    s.run?.destroy();
    s.run = undefined;
    if (!lv) { data.bridge?.emit({ type: 'error', message: `No level ${i}` }); return; }
    index = i;
    try {
      s.run = createRun({ scene: s, level: lv, index: i, registry: data.registry, bridge: data.bridge, audio: data.audio, input: s.pad! });
    } catch (err) {
      data.bridge?.emit({ type: 'error', message: err instanceof Error ? err.message : String(err) });
      throw err;
    }
  }

  function command(s: DashScene, c: DashCommand) {
    switch (c.type) {
      case 'start-level': start(s, c.index); break;
      case 'restart': start(s, index); break;
      case 'pause': s.run?.setPaused(true); break;
      case 'resume': s.run?.setPaused(false); break;
      case 'touch': s.pad?.touch(c.control, c.pressed); break;
      case 'set-theme': applyTheme(s, c.theme); break;
      case 'highlight': s.run?.highlight(c.ids); break;
    }
  }

  function cleanup(s: DashScene) {
    offCommand?.(); offCommand = undefined;
    s.run?.destroy(); s.run = undefined;
    s.pad?.destroy(); s.pad = undefined;
    const g = globalThis as unknown as { __dash?: unknown };
    if (g.__dash === s) delete g.__dash;
  }

  return {
    key: 'dash',
    init(this: Phaser.Scene) { data = this.registry.get('dash') as DashSceneData; },
    preload(this: Phaser.Scene) { preloadDefaultAssets(this); },
    create(this: Phaser.Scene) {
      const s = scene(this);
      registerDefaultAnimations(s);
      applyTheme(s, data.theme ?? 'default');
      s.pad = createInput(s);
      s.pad.onPause(() => s.run?.setPaused(s.run.status === 'playing'));
      offCommand = data.bridge?.onCommand((c) => command(s, c));
      s.events.once(Phaser.Scenes.Events.SHUTDOWN, () => cleanup(s));
      s.events.once(Phaser.Scenes.Events.DESTROY, () => cleanup(s));
      start(s, data.initialLevelIndex ?? 0);
      if (import.meta.env?.DEV || /[?&]debug\b/.test(globalThis.location?.search ?? '')) (globalThis as unknown as { __dash?: unknown }).__dash = s; // browser automation hook
    },
    update(this: Phaser.Scene, time: number, delta: number) { scene(this).run?.frame(time, delta); },
  };
}
