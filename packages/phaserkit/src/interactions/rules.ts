// Interaction rules and validation.
// This is pure TypeScript with no Phaser dependency.

import { PhaserKitError, PhaserKitErrorCode } from '../core/errors.js';
import type { Registry } from '../core/registry.js';

export interface InteractionRule {
  id: string;
  trigger: string;
  target: string;
  neighborhood: 'adjacent4';
  result: string;
}

// Built-in rules: water-extinguishes-fire and fire-melts-ice
export const builtinRules: InteractionRule[] = [
  {
    id: 'water-extinguishes-fire',
    trigger: 'water',
    target: 'fire',
    neighborhood: 'adjacent4',
    result: 'empty',
  },
  {
    id: 'fire-melts-ice',
    trigger: 'fire',
    target: 'ice',
    neighborhood: 'adjacent4',
    result: 'water',
  },
];

// Build an adjacency list: target -> every result it can transform into.
// A Set per target is required; a single-value map would silently drop edges
// when several rules share a target and hide cycles behind the dropped edge.
function buildTransformGraph(rules: InteractionRule[]): Map<string, Set<string>> {
  const graph = new Map<string, Set<string>>();
  for (const rule of rules) {
    const edges = graph.get(rule.target) ?? new Set<string>();
    edges.add(rule.result);
    graph.set(rule.target, edges);
  }
  return graph;
}

// DFS with visiting/visited sets. Every outgoing edge is examined, so a cycle
// is found even when it is reachable only through a non-first edge.
function hasCycle(graph: Map<string, Set<string>>): boolean {
  const visited = new Set<string>();
  const visiting = new Set<string>();

  function dfs(node: string): boolean {
    if (visiting.has(node)) return true;
    if (visited.has(node)) return false;

    visiting.add(node);
    for (const next of graph.get(node) ?? []) {
      if (dfs(next)) return true;
    }
    visiting.delete(node);
    visited.add(node);

    return false;
  }

  for (const node of graph.keys()) {
    if (dfs(node)) return true;
  }

  return false;
}

export function validateRules(rules: InteractionRule[], reg: Registry): void {
  // Reject unsupported neighborhoods before interpreting any rule semantics.
  for (const rule of rules) {
    const neighborhood: string = rule.neighborhood;
    if (neighborhood !== 'adjacent4') {
      throw new PhaserKitError(
        PhaserKitErrorCode.INVALID_RULE_NEIGHBORHOOD,
        `Rule '${rule.id}' uses unsupported neighborhood '${neighborhood}'`,
        { ruleId: rule.id, neighborhood }
      );
    }
  }

  // Check all referenced block IDs exist in registry.
  for (const rule of rules) {
    if (!reg.get(rule.trigger)) {
      throw new PhaserKitError(
        PhaserKitErrorCode.UNKNOWN_RULE_BLOCK,
        `Rule '${rule.id}' references unknown trigger block '${rule.trigger}'`,
        { ruleId: rule.id, trigger: rule.trigger }
      );
    }
    if (!reg.get(rule.target)) {
      throw new PhaserKitError(
        PhaserKitErrorCode.UNKNOWN_RULE_BLOCK,
        `Rule '${rule.id}' references unknown target block '${rule.target}'`,
        { ruleId: rule.id, target: rule.target }
      );
    }
    if (!reg.get(rule.result)) {
      throw new PhaserKitError(
        PhaserKitErrorCode.UNKNOWN_RULE_BLOCK,
        `Rule '${rule.id}' references unknown result block '${rule.result}'`,
        { ruleId: rule.id, result: rule.result }
      );
    }
  }

  // Check for no-op rules (target equals result).
  for (const rule of rules) {
    if (rule.target === rule.result) {
      throw new PhaserKitError(
        PhaserKitErrorCode.NOOP_RULE,
        `Rule '${rule.id}' has no effect: target '${rule.target}' equals result '${rule.result}'`,
        { ruleId: rule.id, target: rule.target, result: rule.result }
      );
    }
  }

  // Rule ids are identities used for conflict priority, so they must be unique.
  const seenIds = new Set<string>();
  for (const rule of rules) {
    if (seenIds.has(rule.id)) {
      throw new PhaserKitError(
        PhaserKitErrorCode.DUPLICATE_RULE_ID,
        `Duplicate rule id '${rule.id}'`,
        { ruleId: rule.id }
      );
    }
    seenIds.add(rule.id);
  }

  // Check for cycles across every target-to-result edge.
  if (hasCycle(buildTransformGraph(rules))) {
    throw new PhaserKitError(
      PhaserKitErrorCode.RULE_CYCLE,
      'Rule set contains a transformation cycle'
    );
  }
}
