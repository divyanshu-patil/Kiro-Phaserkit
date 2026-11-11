import * as Phaser from 'phaser';
import type { GameBridge } from 'phaserkit/bridge';
import { createPlatformerRuntime, type Handle } from 'phaserkit/platformer';
import { preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';
import type { Command, Event, Snapshot } from './bridge';

// Phaser owns the simulation; it only publishes a snapshot at meaningful boundaries (a crate was added, the door changed).
export function createScene(bridge: GameBridge<Snapshot, Event, Command>) {
  return {
    key: 'react-bridge',
    preload(this: Phaser.Scene) { preloadDefaultAssets(this); },
    create(this: Phaser.Scene) {
      registerDefaultAnimations(this);
      const rt = createPlatformerRuntime(this, { tileSize: 32, autoUpdate: true });
      rt.addTiles([...Array(8).fill('.'.repeat(15)), '#'.repeat(15)], { '#': 'wall' });
      rt.add('pressure-plate', 120, 246, { channel: 'A' });
      rt.add('door', 360, 240, { channel: 'A' });
      rt.add('door', 360, 208, { channel: 'A' });
      let crates: Handle[] = [];
      let powered = false;
      const publish = () => bridge.publish({ crates: crates.length, powered });
      rt.on('door_opened', () => { powered = true; bridge.emit({ type: 'door', open: true }); publish(); });
      rt.on('door_closed', () => { powered = false; bridge.emit({ type: 'door', open: false }); publish(); });
      const off = bridge.onCommand((cmd) => {
        if (cmd.type === 'drop') { crates.push(rt.add('crate', 100 + Math.random() * 40, 40)); publish(); }
        else { crates.forEach((c) => c.remove()); crates = []; publish(); }
      });
      this.events.once('shutdown', off);
    },
  } satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
}
