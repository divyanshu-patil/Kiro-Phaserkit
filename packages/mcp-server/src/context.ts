import type { Registry } from 'phaserkit';

export interface ServerContext {
  registry: Registry;
  workspaceRoot: string;
}
