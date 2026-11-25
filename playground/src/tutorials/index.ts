// Tutorial metadata. The code itself lives in real files under src/tutorials/<n>/ (typechecked with the rest of the playground).
export interface TutorialFile { path: string; where: string }
export interface Tutorial { n: number; title: string; summary: string; files: TutorialFile[]; live: 'scene' | 'support' | 'react' | 'none'; liveCaption: string; learn: string[] }

export const tutorials: Tutorial[] = [
  { n: 1, title: 'Install and verify', summary: 'Get PhaserKit resolving in a Phaser 4 + Vite project and print the registry.', live: 'scene', liveCaption: 'The registry, read from a Phaser scene.',
    files: [{ path: '1/package.example.json', where: 'package.json of your game inside this workspace (from npm, depend on kiro-phaserkit instead)' }, { path: '1/main.ts', where: 'src/main.ts: boots Phaser with Arcade physics' }, { path: '1/scene.ts', where: 'src/scene.ts: a plain scene config object' }],
    learn: ['Packages are consumed through the workspace', 'Arcade physics must be enabled for the platformer runtime', 'Scenes are plain config objects'] },
  { n: 2, title: 'Your first component', summary: 'Place a crate with one line and keep using plain Phaser on the result.', live: 'scene', liveCaption: 'Click to add crates.',
    files: [{ path: '2/scene.ts', where: 'src/scene.ts (replace the tutorial 1 scene)' }], learn: ['preloadDefaultAssets / registerDefaultAnimations', 'createPlatformerRuntime + rt.add returns a Handle with a real sprite', 'rt.addTiles for ASCII terrain'] },
  { n: 3, title: 'Register and configure', summary: 'Derive a new component from an existing one by changing behavior params.', live: 'scene', liveCaption: 'Spring (power 3) vs mega-spring (power 6, tinted via the skin option).',
    files: [{ path: '3/scene.ts', where: 'src/scene.ts' }], learn: ['registry.registerComponent({ ...registry.require(id), ... })', 'Params are validated by the registry', 'Per-component skin overrides'] },
  { n: 4, title: 'Interaction between two components', summary: 'Connect a plate and a door through a channel and react to events.', live: 'scene', liveCaption: 'Drop crates on the plate.',
    files: [{ path: '4/scene.ts', where: 'src/scene.ts' }], learn: ['Components interact through channels and events, not references', 'rt.on(type, cb)'] },
  { n: 5, title: 'A custom component', summary: 'Write a Boost Pad: a new behavior with a grid and a platformer handler, registered as a plugin.', live: 'scene', liveCaption: 'The platformer half of the Boost Pad.',
    files: [{ path: '5/boost-pad.ts', where: 'src/boost-pad.ts: the plugin' }, { path: '5/scene.ts', where: 'src/scene.ts: registry.use(boostPad)' }], learn: ['BehaviorDef with params, grid and platformer handlers', 'ComponentPlugin and registry.use', 'Reusing an existing sprite via a logical asset id'] },
  { n: 6, title: 'Adapter-specific behavior', summary: 'Give one definition different meaning per adapter, or declare an adapter unsupported.', live: 'support', liveCaption: 'Computed by registering both components in a real registry.',
    files: [{ path: '6/adapter-specific.ts', where: 'src/adapter-specific.ts' }], learn: ['collision.solidIn per adapter', "adapters: { platformer: 'none', reason }", 'registry.supports(id, adapter)'] },
  { n: 7, title: 'Reuse in a second genre', summary: 'Run the Boost Pad from tutorial 5 in the grid adapter with no new component code.', live: 'scene', liveCaption: 'The same plugin in the grid: click to take a turn.',
    files: [{ path: '7/scene.ts', where: 'src/grid-scene.ts (imports ../5/boost-pad)' }], learn: ['createScene / resolveTurn / createGridView', 'The plugin file is unchanged'] },
  { n: 8, title: 'React integration', summary: 'Host the game in React with a typed bridge: React owns the shell, Phaser owns the loop.', live: 'react', liveCaption: 'The real App component, running.',
    files: [{ path: '8/bridge.ts', where: 'src/bridge.ts' }, { path: '8/scene.ts', where: 'src/scene.ts' }, { path: '8/App.tsx', where: 'src/App.tsx' }], learn: ['<PhaserGame>, useGameSnapshot, useGameEvent, useGameCommand', 'Snapshots only at meaningful boundaries'] },
  { n: 9, title: 'Build a small playable example', summary: 'A complete mini platformer: spring, plate and door, a collectible and an exit.', live: 'scene', liveCaption: 'Arrow keys. Collect the spark, open the door with the crate, reach the exit.',
    files: [{ path: '9/game.ts', where: 'src/game.ts' }], learn: ['Level as an ASCII map + object list', 'Your own player controller next to runtime components'] },
];
