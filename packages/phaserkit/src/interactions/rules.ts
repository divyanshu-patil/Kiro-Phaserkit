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

// Build adjacency map: target -> result for cycle detection
function buildTransformGraph(rules: InteractionRule[]): Map<string, string> {
  const graph = new Map<string, string>();
  for (const rule of rules) {
    graph.set(rule.target, rule.result);
  }
  return graph;
}

// DFS to detect cycles in the transformation graph
function hasCycle(graph: Map<string, string>): boolean {
  const visited = new Set<string>();
  const recursionStack = new Set<string>();

  function dfs(node: string): boolean {
    visited.add(node);
    recursionStack.add(node);

    const result = graph.get(node);
    if (result && !visited.has(result)) {
      if (dfs(result)) return true;
    } else if (result && recursionStack.has(result)) {
      return true;
    }

    recursionStack.delete(node);
    return false;
  }

  for (const node of graph.keys()) {
    if (!visited.has(node)) {
      if (dfs(node)) return true;
    }
  }

  return false;
}

export function validateRules(rules: InteractionRule[], reg: Registry): void {
  // Check all referenced block IDs exist in registry
  for (const rule of rules) {
    if (!reg.get(rule.trigger)) {
      throw new PhaserKitError(
        PhaserKitErrorCode.UNKNOWN_RULE_BLOCK,
        `Rule '${rule.id}' references unknown trigger block '${rule.trigger}'`,
        { ruleId: rule.id, trigger: rule.target }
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

  // Check for no-op rules (target equals result)
  for (const rule of rules) {
    if (rule.target === rule.result) {
      throw new PhaserKitError(
        PhaserKitErrorCode.NOOP_RULE,
        `Rule '${rule.id}' has no effect: target '${rule.target}' equals result '${rule.result}'`,
        { ruleId: rule.id, target: rule.target, result: rule.result }
      );
    }
  }

  // Check for cycles
  const graph = buildTransformGraph(rules);
  if (hasCycle(graph)) {
    throw new PhaserKitError(
      PhaserKitErrorCode.RULE_CYCLE,
      'Rule set contains a transformation cycle'
    );
  }
}