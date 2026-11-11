// Phaser 4 glue for the platformer adapter.
// This is the only file in the package that imports Phaser. It builds tiles
// from block data, applies the pure resolver's ActorDelta to the player body,
// and runs timed interaction ticks. It contains no block-id branching.

import * as Phaser from 'phaser';
import { resolveLevelTiles } from '../core/level.js';
import type { Level } from '../core/schema.js';
import type { Registry } from '../core/registry.js';
import type { InteractionRule } from '../interactions/rules.js';
import { createInteractionTicker } from './interaction.js';
import {
  BASE_DRAG,
  GRAVITY,
  resolveEffect,
  type ActorDelta,
  type ActorState,
} from './resolve.js';

const DEFAULT_TILE_SIZE = 32;
const DEFAULT_TICK_MS = 1000;
const DEFAULT_MOVE_ACCEL = 1200;
const DEFAULT_PLAYER_TEXTURE = '__phaserkit-player';

export interface SkinEntry {
  texture?: string;
  color?: number;
  alpha?: number;
}

// A string is shorthand for a texture key. Missing entries fall back to a grey
// rectangle, except for non-solid blocks with no effects (background cells),
// which are not rendered.
export type Skin = Record<string, SkinEntry | string>;

export interface BuildOptions {
  tileSize?: number;
  tickMs?: number;
  skin?: Skin;
  playerTexture?: string;
  playerColor?: number;
  moveAccel?: number;
  inputX?: () => -1 | 0 | 1;
}

export interface BuiltLevel {
  player: Phaser.Physics.Arcade.Sprite;
  events: Phaser.Events.EventEmitter;
  destroy(): void;
}

interface TileRecord {
  object: Phaser.GameObjects.GameObject;
  solid: boolean;
}

function skinEntry(skin: Skin, blockId: string): SkinEntry | undefined {
  const entry = skin[blockId];
  if (!entry) return undefined;
  return typeof entry === 'string' ? { texture: entry } : entry;
}

function ensurePlayerTexture(
  scene: Phaser.Scene,
  key: string,
  size: number,
  color: number
): string {
  if (scene.textures.exists(key)) return key;

  const graphics = scene.add.graphics();
  graphics.fillStyle(color, 1);
  graphics.fillRect(0, 0, size, size);
  graphics.generateTexture(key, size, size);
  graphics.destroy();

  return key;
}

export function buildLevel(
  scene: Phaser.Scene,
  level: Level,
  registry: Registry,
  rules: InteractionRule[],
  opts: BuildOptions = {}
): BuiltLevel {
  const tileSize = opts.tileSize ?? DEFAULT_TILE_SIZE;
  const tickMs = opts.tickMs ?? DEFAULT_TICK_MS;
  const moveAccel = opts.moveAccel ?? DEFAULT_MOVE_ACCEL;
  const skin = opts.skin ?? {};
  const inputX = opts.inputX ?? (() => 0);

  let grid = resolveLevelTiles(level, registry);
  const width = grid[0]?.length ?? 0;
  const height = grid.length;

  const events = new Phaser.Events.EventEmitter();
  const tiles = new Map<string, TileRecord>();
  const solidGroup = scene.add.group();
  const zoneGroup = scene.add.group();

  scene.physics.world.setBounds(0, 0, width * tileSize, height * tileSize);

  // Respect a gravity the app configured; otherwise use the toolkit default so
  // a minimal scene is immediately playable.
  const worldGravity = scene.physics.world.gravity;
  if (worldGravity.y === 0) worldGravity.y = GRAVITY;

  const cellKey = (x: number, y: number): string => `${x},${y}`;
  const cellCenter = (x: number, y: number): { x: number; y: number } => ({
    x: x * tileSize + tileSize / 2,
    y: y * tileSize + tileSize / 2,
  });

  function createTile(
    x: number,
    y: number,
    blockId: string
  ): TileRecord | undefined {
    const def = registry.get(blockId);
    if (!def) return undefined;

    const entry = skinEntry(skin, blockId);
    const isBackground =
      entry === undefined && !def.solid && def.effects.length === 0;
    if (isBackground) return undefined;

    const center = cellCenter(x, y);
    let object: Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle;

    if (entry?.texture) {
      object = scene.add.image(center.x, center.y, entry.texture);
      object.setDisplaySize(tileSize, tileSize);
    } else {
      object = scene.add.rectangle(
        center.x,
        center.y,
        tileSize,
        tileSize,
        entry?.color ?? 0x888888,
        entry?.alpha ?? 1
      );
    }

    object.setData('blockId', blockId);
    scene.physics.add.existing(object, true);

    const body = object.body as Phaser.Physics.Arcade.StaticBody;
    body.setSize(tileSize, tileSize);
    body.updateFromGameObject();

    return { object, solid: def.solid };
  }

  function addTile(x: number, y: number, blockId: string): void {
    const record = createTile(x, y, blockId);
    if (!record) return;

    (record.solid ? solidGroup : zoneGroup).add(record.object);
    tiles.set(cellKey(x, y), record);
  }

  function rebuildTile(x: number, y: number): void {
    const key = cellKey(x, y);
    const previous = tiles.get(key);

    if (previous) {
      (previous.solid ? solidGroup : zoneGroup).remove(previous.object, true, true);
      tiles.delete(key);
    }

    const blockId = grid[y]?.[x];
    if (blockId) addTile(x, y, blockId);
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      addTile(x, y, grid[y][x]);
    }
  }

  // Player. The default texture is generated at runtime so the glue works
  // without preloaded art; apps can supply their own key.
  const spawnPosition = cellCenter(level.spawn.x, level.spawn.y);
  const playerSize = Math.max(1, Math.floor(tileSize * 0.7));
  const textureKey = ensurePlayerTexture(
    scene,
    opts.playerTexture ?? DEFAULT_PLAYER_TEXTURE,
    playerSize,
    opts.playerColor ?? 0xffffff
  );

  const player = scene.physics.add.sprite(
    spawnPosition.x,
    spawnPosition.y,
    textureKey
  );
  const playerBody = player.body as Phaser.Physics.Arcade.Body;
  playerBody.setSize(playerSize, playerSize);
  playerBody.setCollideWorldBounds(true);
  playerBody.setDragX(BASE_DRAG);

  // Goal zone.
  const goalPosition = cellCenter(level.goal.x, level.goal.y);
  const goalZone = scene.add.zone(
    goalPosition.x,
    goalPosition.y,
    tileSize,
    tileSize
  );
  scene.physics.add.existing(goalZone, true);
  let completed = false;
  const goalOverlap = scene.physics.add.overlap(player, goalZone, () => {
    if (completed) return;
    completed = true;
    events.emit('level_complete');
  });

  const collider = scene.physics.add.collider(player, solidGroup);

  function die(cause: string): void {
    events.emit('died', { cause });
    playerBody.reset(spawnPosition.x, spawnPosition.y);
    playerBody.setVelocity(0, 0);
    playerBody.setAccelerationX(0);
  }

  function activeBlockIds(onGround: boolean): Set<string> {
    const active = new Set<string>();

    if (onGround) {
      const footX = Math.floor(player.x / tileSize);
      const footY = Math.floor((player.y + playerBody.height / 2) / tileSize);
      const under = grid[footY]?.[footX];
      if (under) active.add(under);
    }

    scene.physics.overlap(player, zoneGroup, (_player, zone) => {
      const blockId = (zone as Phaser.GameObjects.GameObject).getData('blockId');
      if (typeof blockId === 'string') active.add(blockId);
    });

    return active;
  }

  function applyEffects(deltaMs: number): void {
    const onGround = playerBody.blocked.down || playerBody.touching.down;
    const state: ActorState = {
      vx: playerBody.velocity.x,
      vy: playerBody.velocity.y,
      onGround,
      inputX: inputX(),
    };

    let dragX: number | undefined;
    let gravityScale = 1;
    let accelX = 0;
    let launchVy: number | undefined;
    let hazardCause: string | undefined;

    for (const blockId of activeBlockIds(onGround)) {
      const def = registry.get(blockId);
      if (!def) continue;

      for (const effect of def.effects) {
        const delta: ActorDelta = resolveEffect(effect, state, {
          dt: deltaMs / 1000,
          cause: blockId,
        });

        if (delta.dragX !== undefined) dragX = delta.dragX;
        if (delta.gravityScale !== undefined) gravityScale = delta.gravityScale;
        if (delta.accelX !== undefined) accelX = delta.accelX;
        if (delta.vy !== undefined) launchVy = delta.vy;
        if (delta.kill === true) hazardCause = blockId;
      }
    }

    if (hazardCause !== undefined) {
      die(hazardCause);
      return;
    }

    playerBody.setDragX(dragX ?? BASE_DRAG);
    playerBody.setGravityY((gravityScale - 1) * worldGravity.y);
    playerBody.setAccelerationX(state.inputX * moveAccel + (onGround ? accelX : 0));

    if (launchVy !== undefined) playerBody.setVelocityY(launchVy);
  }

  const update = (_time: number, delta: number): void => {
    applyEffects(delta);
  };
  scene.events.on('update', update);

  // Timed interaction ticks. Only changed cells are rebuilt.
  const ticker = createInteractionTicker(rules, registry);
  const timer = scene.time.addEvent({
    delay: tickMs,
    loop: true,
    callback: () => {
      const result = ticker.tick(grid);
      if (result.changes.length === 0) return;

      grid = result.grid;
      for (const change of result.changes) {
        rebuildTile(change.x, change.y);
      }
      events.emit('tiles_changed', result.changes);
    },
  });

  let destroyed = false;

  return {
    player,
    events,
    destroy(): void {
      if (destroyed) return;
      destroyed = true;

      scene.events.off('update', update);
      timer.remove(false);
      collider.destroy();
      goalOverlap.destroy();
      goalZone.destroy();
      tiles.clear();
      solidGroup.destroy(true);
      zoneGroup.destroy(true);
      player.destroy();
      events.removeAllListeners();
    },
  };
}
