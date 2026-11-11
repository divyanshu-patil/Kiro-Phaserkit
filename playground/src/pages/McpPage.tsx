import { toolNames } from '../lib/mcp.js';
import { A, Callout, Code, H2 } from '../ui/kit.js';
import mcpConfig from '../../../.kiro/settings/mcp.json?raw';
import kiro from '../generated/kiro.json';

const toolSources = import.meta.glob('../../../packages/mcp-server/src/tools/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
export const tools = toolNames(Object.values(toolSources));
const approved = kiro.mcp.find((m) => m.name === 'phaserkit')?.autoApprove ?? [];
const missing = approved.filter((a) => !tools.includes(a));
const componentTools = tools.filter((t) => t.includes('component'));

export default function McpPage() {
  return (
    <>
      <h1>MCP integration</h1>
      <p className="lead">PhaserKit ships a local stdio MCP server so coding agents discover and verify blocks without inventing behavior. No hosted backend, no API keys.</p>
      <H2 id="run">Run it</H2>
      <Code lang="bash" file="terminal" code="npm run mcp   # tsx packages/mcp-server/src/index.ts (stdio)" />
      <H2 id="tools">Tools that exist today</H2>
      <p>Read from <code>packages/mcp-server/src/tools/*.ts</code> when this site was built:</p>
      <ul>{tools.map((t) => <li key={t}><code>{t}</code></li>)}</ul>
      <p>Tools operate on the original <em>block</em> catalog (<code>list_blocks</code>, <code>describe_block</code>, <code>check_block</code>, <code>write_block</code>) and on levels (<code>validate_level</code>). Details are in <code>docs/mcp.md</code>.</p>
      {componentTools.length === 0 ? (
        <Callout kind="warn" title="No component tools yet">The server does not currently register any tool for the component registry (no <code>list_components</code>, <code>describe_component</code> or <code>check_component</code>). Component work is verified by the registry itself (<code>registerComponent</code> validation), the tests, and this playground.</Callout>
      ) : <Callout kind="ok" title="Component tools present">{componentTools.map((t) => <code key={t} className="ic" style={{ marginRight: 6 }}>{t}</code>)}</Callout>}
      {missing.length > 0 && <Callout kind="note" title="Config mentions tools the server lacks">The repository's <code>.kiro/settings/mcp.json</code> auto-approves {missing.map((m) => <code key={m} className="ic" style={{ marginRight: 4 }}>{m}</code>)} but the server does not register them. Auto-approving an absent tool is harmless, but those names do nothing until the tools are added.</Callout>}
      <H2 id="config">Configuration</H2>
      <Code lang="json" file=".kiro/settings/mcp.json (this repository)" code={mcpConfig} />
      <p>Step-by-step Kiro setup: <A to="/kiro#quickstart">Kiro quickstart</A>.</p>
    </>
  );
}
