// Pure BFS level solver for component grid scenes. Finds the SHORTEST winning move string.
import type { ComponentRegistry } from '../components/registry.js';
import type { GridScene } from '../grid/scene.js';
import { resolveTurn } from '../grid/turn.js';

export interface SolveResult { solution: string; nodes: number }
export interface SolveOptions { maxNodes?: number; allSparks?: boolean }

const DERIVED = new Set(['hitBy', 'open', 'pressed', '_mag']);

/** Canonical state key: everything that can influence the future, nothing derived. */
export function stateKey(s: GridScene): string {
  const objs = s.objects.map((o) => [
    o.id, o.c, o.x, o.y,
    Object.keys(o.props).filter((k) => !DERIVED.has(k)).sort().map((k) => `${k}=${JSON.stringify(o.props[k])}`).join(','),
  ].join(':')).sort().join('|');
  return `${s.player.x},${s.player.y};${s.status};${s.sparks};${s.terrain.map((r) => r.join(',')).join('/')};${objs}`;
}

export function solveScene(scene: GridScene, registry: ComponentRegistry, opts: SolveOptions = {}): SolveResult | null {
  const maxNodes = opts.maxNodes ?? 300000;
  const done = (s: GridScene) => s.status === 'won' && (!opts.allSparks || s.sparks === s.sparksTotal);
  if (done(scene)) return { solution: '', nodes: 1 };
  const seen = new Set([stateKey(scene)]);
  let frontier: { s: GridScene; path: string }[] = [{ s: scene, path: '' }];
  let nodes = 1;
  while (frontier.length && nodes < maxNodes) {
    const next: typeof frontier = [];
    for (const { s, path } of frontier) {
      for (const d of ['U', 'D', 'L', 'R'] as const) {
        const r = resolveTurn(s, d, registry).scene;
        if (r.status === 'dead') continue;
        if (done(r)) return { solution: path + d, nodes };
        const k = stateKey(r);
        if (seen.has(k)) continue;
        seen.add(k); nodes++;
        if (r.status === 'playing') next.push({ s: r, path: path + d });
      }
    }
    frontier = next;
  }
  return null;
}

/** Shortest solution that also collects every spark. */
export const solveWithSparks = (scene: GridScene, registry: ComponentRegistry, opts: Omit<SolveOptions, 'allSparks'> = {}) =>
  solveScene(scene, registry, { ...opts, allSparks: true });
