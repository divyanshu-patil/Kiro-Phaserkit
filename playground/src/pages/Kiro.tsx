import kiro from '../generated/kiro.json';
import { A, Callout, Code, Ext, H2, H3 } from '../ui/kit.js';
import mcpConfig from '../../../.kiro/settings/mcp.json?raw';
import addBlock from '../../../.kiro/steering/add-block.md?raw';

const minimal = `{
  "mcpServers": {
    "phaserkit": {
      "command": "npx",
      "args": ["tsx", "packages/mcp-server/src/index.ts"],
      "autoApprove": ["list_blocks", "describe_block", "validate_level", "check_block"]
    }
  }
}`;

export default function Kiro() {
  return (
    <>
      <h1>How Kiro was used</h1>
      <p className="lead">Kiro-PhaserKit was built with <Ext href="https://kiro.dev">Kiro</Ext> using its spec-driven workflow. This page is generated from the real <code>.kiro/</code> folder (<code>playground/scripts/gen-kiro.mjs</code>); nothing is listed that is not in the repository.</p>
      <H2 id="specs">Specs ({kiro.specs.length})</H2>
      <p>Each spec has <code>requirements.md</code>, <code>design.md</code> and <code>tasks.md</code> in <code>.kiro/specs/&lt;name&gt;/</code>.</p>
      <div className="table-wrap"><table><thead><tr><th>Spec</th><th>Title</th><th>Requirements</th><th>Files</th></tr></thead><tbody>
        {kiro.specs.map((s) => <tr key={s.name}><td><code>{s.name}</code></td><td>{s.title}</td><td>{s.requirements}</td><td>{s.files.join(', ')}</td></tr>)}
      </tbody></table></div>
      <H2 id="steering">Steering ({kiro.steering.length})</H2>
      <div className="table-wrap"><table><thead><tr><th>File</th><th>Heading</th><th>Inclusion</th></tr></thead><tbody>
        {kiro.steering.map((s) => <tr key={s.file}><td><code>{s.file}</code></td><td>{s.title}</td><td>{s.inclusion}</td></tr>)}
      </tbody></table></div>
      <H2 id="hooks">Agent hooks ({kiro.hooks.length})</H2>
      <div className="table-wrap"><table><thead><tr><th>Hook</th><th>Trigger</th><th>Matcher</th><th>Action</th></tr></thead><tbody>
        {kiro.hooks.map((h) => <tr key={h.name}><td>{h.name}<br /><small className="muted">{h.file}</small></td><td><code>{h.trigger}</code></td><td><code>{h.matcher}</code></td><td>{h.action}: <code>{h.detail.slice(0, 60)}</code></td></tr>)}
      </tbody></table></div>
      <H2 id="agents">Custom agents ({kiro.agents.length})</H2>
      <ul>{kiro.agents.map((a) => <li key={a.name}><code>{a.name}</code> ({a.file}): {a.description}</li>)}</ul>
      <H2 id="mcp">MCP</H2>
      <ul>{kiro.mcp.map((m) => <li key={m.name}><code>{m.name}</code>: <code>{m.command}</code>{m.autoApprove.length > 0 && <> (auto-approve: {m.autoApprove.join(', ')})</>}</li>)}</ul>
      <p>The local server is <code>packages/mcp-server</code>; see <A to="/mcp">MCP integration</A> for the tools it registers today.</p>
      {(kiro.skills.length > 0 || kiro.powers.length > 0) && <p>Also present: {kiro.skills.length > 0 && <>skills <code>{kiro.skills.join(', ')}</code> in <code>.kiro/skills</code></>}{kiro.skills.length > 0 && kiro.powers.length > 0 && '; '}{kiro.powers.length > 0 && <>a Power in <code>powers/{kiro.powers.join(', ')}</code></>}.</p>}
      <H2 id="quickstart">Kiro quickstart</H2>
      <H3 id="mcp-setup">Add the PhaserKit MCP server</H3>
      <ol>
        <li>Clone the repository and run <code>pnpm install</code>.</li>
        <li>Open the folder in Kiro. The repository already contains <code>.kiro/settings/mcp.json</code>. To add the server to another workspace, use <b>Kiro: Open workspace MCP config (JSON)</b> and add:</li>
      </ol>
      <Code lang="json" file=".kiro/settings/mcp.json (minimal)" code={minimal} />
      <p>Check the MCP servers tab shows <code>phaserkit</code> connected (otherwise see the <b>Kiro - MCP Logs</b> output). <code>write_block</code> is deliberately not auto-approved.</p>
      <Code lang="json" file=".kiro/settings/mcp.json (this repository, verbatim)" code={mcpConfig} />
      <H3 id="add-block">The /add-block workflow</H3>
      <p>A manual steering file; type <code>/add-block</code> (or <code>#add-block</code>) in Kiro chat to include it. Verbatim from <code>.kiro/steering/add-block.md</code>:</p>
      <Code lang="text" file=".kiro/steering/add-block.md" code={addBlock} />
      <Callout kind="note">The checklist targets the block catalog (<code>check_block</code>, <code>write_block</code>). Components are authored through the registry API instead; see <A to="/guides/creating-components">Component creation guide</A>. Kiro setup notes written during the project, including items not verified, are in <code>docs/KIRO_GUIDE.md</code>.</Callout>
    </>
  );
}
