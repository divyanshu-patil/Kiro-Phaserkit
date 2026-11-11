import { createGameBridge, type GameBridge } from 'phaserkit/bridge';

export interface ExampleSnapshot {
  readonly color: string;
  readonly pulseCount: number;
  readonly status: 'idle' | 'running';
}

export type ExampleEvent =
  | { readonly type: 'pulsed'; readonly count: number }
  | { readonly type: 'color_changed'; readonly color: string };

export type ExampleCommand =
  | { readonly type: 'set_color'; readonly color: string }
  | { readonly type: 'pulse' }
  | { readonly type: 'reset' };

export function createExampleBridge(): GameBridge<
  ExampleSnapshot,
  ExampleEvent,
  ExampleCommand
> {
  return createGameBridge<ExampleSnapshot, ExampleEvent, ExampleCommand>({
    initialSnapshot: {
      color: '#4299e1',
      pulseCount: 0,
      status: 'idle',
    },
  });
}
