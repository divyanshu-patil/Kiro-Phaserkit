// Every `type` entry of the API reference must resolve here. If an export is renamed or removed, `tsc` fails.
import type { GridScene, SceneEvent } from 'phaserkit';
import type { BehaviorDef, BehaviorRef, ComponentDef, ComponentPlugin, ComponentRegistry, ParamSpec, PlatformerBehavior, PropSpec } from 'phaserkit/components';
import type { Handle, PBody, PlatformerCtx, PlatformerRuntime, PlatformerWorld, RuntimeOptions } from 'phaserkit/platformer';
import type { GridView, GridViewOptions } from 'phaserkit/grid-view';
import type { Skin, SkinEntry } from 'phaserkit/skin';
import type { AudioController, AudioMap, SoundSpec } from 'phaserkit/audio';
import type { GameBridge } from 'phaserkit/bridge';
import type { PhaserGameHandle } from '@phaserkit/react';

export type ApiTypeCheck = [
  GridScene, SceneEvent, BehaviorDef, BehaviorRef, ComponentDef, ComponentPlugin, ComponentRegistry, ParamSpec, PropSpec,
  PlatformerBehavior, Handle, PBody, PlatformerCtx, PlatformerRuntime, PlatformerWorld, RuntimeOptions, GridView, GridViewOptions,
  Skin, SkinEntry, AudioController, AudioMap, SoundSpec, GameBridge<unknown>, PhaserGameHandle,
];
