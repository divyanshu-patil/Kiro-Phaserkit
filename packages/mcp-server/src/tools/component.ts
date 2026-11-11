// Read-only component tools: list_components, describe_component, check_component.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { createDefaultComponentRegistry, PhaserKitError, type ComponentDef } from 'phaserkit';
import { jsonResult, toolError } from './result.js';

const summary = (c: ComponentDef, reg: ReturnType<typeof createDefaultComponentRegistry>) => ({
  id: c.id, name: c.name, category: c.category, kind: c.kind, tags: c.tags,
  behaviors: c.behaviors.map((b) => b.kind),
  adapters: { grid: reg.supports(c.id, 'grid'), platformer: reg.supports(c.id, 'platformer') },
});

export function registerComponentTools(server: McpServer): void {
  const registry = createDefaultComponentRegistry();

  server.registerTool('list_components', {
    title: 'List PhaserKit components',
    description: 'List every registered shared component (id, category, tags, behavior kinds, grid/platformer support). Read-only.',
    inputSchema: {}, annotations: { readOnlyHint: true },
  }, async () => jsonResult(registry.list().map((c) => summary(c, registry))));

  server.registerTool('describe_component', {
    title: 'Describe a PhaserKit component',
    description: 'Full definition of one component plus the resolved parameters of each behavior and which adapters interpret each behavior. Read-only.',
    inputSchema: { id: z.string() }, annotations: { readOnlyHint: true },
  }, async ({ id }) => {
    const c = registry.get(id);
    if (!c) return toolError(`Unknown component '${id}'`, { available: registry.list().map((x) => x.id) });
    return jsonResult({
      definition: c,
      behaviors: c.behaviors.map((b) => ({ kind: b.kind, params: registry.params(id, b.kind), grid: !!registry.behavior(b.kind)?.grid, platformer: !!registry.behavior(b.kind)?.platformer })),
    });
  });

  server.registerTool('check_component', {
    title: 'Check a draft component definition',
    description: 'Validate a draft ComponentDef against a fresh default registry (behavior kinds, params, id, adapter coverage). Does not write anything. Read-only.',
    inputSchema: { component: z.unknown() }, annotations: { readOnlyHint: true },
  }, async ({ component }) => {
    const fresh = createDefaultComponentRegistry();
    try {
      fresh.registerComponent(component as ComponentDef);
      return jsonResult({ ok: true });
    } catch (e) {
      if (e instanceof PhaserKitError) return jsonResult({ ok: false, code: e.code, message: e.message, details: e.details });
      return toolError(e instanceof Error ? e.message : String(e));
    }
  });
}
