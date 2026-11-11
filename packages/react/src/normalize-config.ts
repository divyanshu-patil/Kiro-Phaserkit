import type * as Phaser from 'phaser';

/**
 * Normalizes a Phaser GameConfig for mounting inside a React container element.
 *
 * Guarantees:
 * - Does not mutate the caller's config object (shallow-clones config and scale).
 * - Binds `parent` and `scale.parent` to the provided container element.
 * - If `scale.mode` is not specified, defaults to RESIZE mode so the game fills the container.
 * - Retains all explicit caller settings.
 */
export function normalizeConfig(
  rawConfig:
    | Phaser.Types.Core.GameConfig
    | (() => Phaser.Types.Core.GameConfig),
  parent: HTMLElement,
): Phaser.Types.Core.GameConfig {
  const resolved = typeof rawConfig === 'function' ? rawConfig() : rawConfig;

  // Shallow clone top-level config and scale config
  const cloned: Phaser.Types.Core.GameConfig = { ...resolved };
  const scaleConfig = cloned.scale ? { ...cloned.scale } : {};

  // Always bind parent and scale parent to the React container element
  cloned.parent = parent;
  scaleConfig.parent = parent;

  // Default scale mode to RESIZE if neither scale mode nor mode property is specified
  // In Phaser: Phaser.Scale.RESIZE is numeric enum value 3 or constant
  if (scaleConfig.mode === undefined) {
    // 3 is Phaser.Scale.RESIZE, which also works even if Phaser is loaded dynamically
    scaleConfig.mode = 3;
  }

  cloned.scale = scaleConfig;

  return cloned;
}
