import { createGameBridge, type GameBridge } from 'phaserkit/bridge';

export interface Snapshot { crates: number; powered: boolean }
export type Command = { type: 'drop' } | { type: 'clear' };
export type Event = { type: 'door'; open: boolean };

export const createBridge = (): GameBridge<Snapshot, Event, Command> =>
  createGameBridge<Snapshot, Event, Command>({ initialSnapshot: { crates: 0, powered: false } });
