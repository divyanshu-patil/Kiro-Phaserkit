import { Callout, Code, H2 } from '../ui/kit.js';

export default function Deployment() {
  return (
    <>
      <h1>Deployment</h1>
      <p className="lead">Deployment of the games and this site is documented in <a href="https://github.com/divyanshu-patil/Kiro-Phaserkit/blob/main/docs/DEPLOYMENT.md"><code>docs/DEPLOYMENT.md</code></a> (written in a separate step; this page only links to it).</p>
      <H2 id="playground">This site (Vercel)</H2>
      <p>The playground is a static Vite build with a Vercel config at <code>playground/vercel.json</code>: Root Directory <code>playground</code>, install at the repository root, output <code>dist</code>, SPA rewrite and long-lived cache headers for <code>/assets</code> and <code>/media</code>.</p>
      <Code lang="bash" file="terminal" code={'pnpm --filter @phaserkit/playground build\npnpm --filter @phaserkit/playground preview'} />
      <Callout kind="note">Routes use the URL hash (<code>#/page</code>), so no server-side routing is required; the rewrite exists only as a safety net.</Callout>
    </>
  );
}
