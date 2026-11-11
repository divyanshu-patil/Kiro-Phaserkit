import { A, Callout, Code, H2 } from '../ui/kit.js';
import { src } from '../sources.js';
import kit from '../../../packages/phaserkit/package.json';
import react from '../../../packages/react/package.json';
import mcp from '../../../packages/mcp-server/package.json';

const row = (p: { name: string; version: string; private?: boolean }, what: string) => (
  <tr key={p.name}><td><code>{p.name}</code></td><td>{p.version}</td><td>{p.private ? 'private' : 'not marked private'}</td><td>{what}</td></tr>
);

export default function Installation() {
  return (
    <>
      <h1>Installation</h1>
      <p className="lead">PhaserKit is a pnpm monorepo. The packages are not published to npm yet.</p>
      <Callout kind="warn" title="Status">Every package is at version {kit.version} and nothing in this repository publishes them. The table below is read from the real package.json files. Use the workspace (or a local link) until a release exists.</Callout>
      <H2 id="packages">Packages</H2>
      <div className="table-wrap"><table><thead><tr><th>Name</th><th>Version</th><th>Flag</th><th>Role</th></tr></thead><tbody>
        {row(kit, 'core, registry, grid adapter, platformer runtime, skin, audio, bridge (subpath exports)')}
        {row(react, 'optional React 18.2+/19 integration: <PhaserGame>, hooks, CSS-variable UI kit (@phaserkit/react/ui)')}
        {row(mcp, 'local stdio MCP server (block catalog, level validation, conformance)')}
      </tbody></table></div>
      <p>Subpath entries of <code>phaserkit</code>: {Object.keys(kit.exports).map((k) => <code key={k} className="ic" style={{ marginRight: 6 }}>{k === '.' ? 'phaserkit' : `phaserkit/${k.slice(2)}`}</code>)}</p>
      <p>Phaser is an optional peer (<code>{kit.peerDependencies.phaser}</code>): the pure entries work without it, <code>phaserkit/platformer</code>, <code>phaserkit/skin</code> loader and <code>phaserkit/grid-view</code> need it.</p>
      <H2 id="workspace">Run this repo</H2>
      <Code lang="bash" file="terminal" code={'pnpm install\npnpm --filter @phaserkit/playground dev      # this site, http://localhost:3003\nnpm run typecheck && npm test         # whole repo'} />
      <H2 id="own-project">Use it in your own project</H2>
      <p>Verified route: add your project to this workspace (<code>pnpm-workspace.yaml</code> already globs <code>apps/*</code> and <code>examples/*</code>) and depend on the workspace packages, exactly as <code>examples/react-example</code> does:</p>
      <Code lang="json" file="tutorials/1/package.example.json" code={src('tutorials/1/package.example.json')} />
      <Callout kind="note">Linking from a project outside this repository (for example pnpm <code>link:</code>) has not been verified here. The TypeScript sources are exported directly, so the consuming bundler must compile them (Vite does).</Callout>
      <H2 id="verify">Verify the install</H2>
      <p>Tutorial 1 prints the registered component count from a Phaser scene: <A to="/tutorials/1">Install and verify</A>.</p>
    </>
  );
}
