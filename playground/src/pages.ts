// Page registry: route, title, nav group, summary and headings (headings.json is generated from the page sources; a test keeps it honest).
import type { ComponentType } from 'react';
import headings from './generated/headings.json';
import { tutorials } from './tutorials/index.js';
import { apiModules } from './lib/api.js';
import type { PageMeta } from './lib/search.js';

export interface Page extends PageMeta { load: () => Promise<{ default: ComponentType }>; wide?: boolean; file: string }
type H = Array<{ id: string; text: string; level: number }>;
const hs = (file: keyof typeof headings): PageMeta['headings'] => (headings[file] as H).map((h) => ({ id: h.id, text: h.text, level: h.level as 2 | 3 }));

const p = (path: string, title: string, group: string, summary: string, file: string, load: Page['load'], wide = false): Page =>
  ({ path, title, group, summary, file, load, wide, headings: file in headings ? hs(file as keyof typeof headings) : [] });

export const pages: Page[] = [
  p('/', 'Overview', 'Start', 'Reusable, customizable components for Phaser; live hero demo, Built with Kiro', 'Home', () => import('./pages/Home.js')),
  p('/quick-start', 'Quick start', 'Start', 'Boot Phaser, add a component, run it', 'QuickStart', () => import('./pages/QuickStart.js')),
  p('/installation', 'Installation', 'Start', 'Workspace packages, versions, not published to npm', 'Installation', () => import('./pages/Installation.js')),
  p('/architecture', 'Architecture', 'Concepts', 'core, Phaser runtime, React integration, adapters diagrams', 'Architecture', () => import('./pages/Architecture.js')),
  p('/components', 'Component catalog', 'Concepts', 'Every registered component with behaviors, params, sprites', 'Catalog', () => import('./pages/Catalog.js')),
  p('/interactions', 'Interactions and events', 'Concepts', 'tags reacts channels events', 'Interactions', () => import('./pages/Interactions.js')),
  p('/adapters/grid', 'Grid adapter', 'Adapters', 'resolveTurn createGridView phases', 'GridAdapter', () => import('./pages/GridAdapter.js')),
  p('/adapters/platformer', 'Platformer adapter', 'Adapters', 'createPlatformerRuntime Arcade events handlers', 'PlatformerAdapter', () => import('./pages/PlatformerAdapter.js')),
  p('/guides/creating-components', 'Component creation guide', 'Guides', 'ComponentDef BehaviorDef registry plugin', 'CreatingComponents', () => import('./pages/CreatingComponents.js')),
  p('/guides/custom-component', 'Custom component: Charged Crystal', 'Guides', 'chargedCrystalPlugin registry.use real source', 'CustomComponent', () => import('./pages/CustomComponent.js')),
  p('/react', 'React integration', 'Guides', 'PhaserGame bridge hooks', 'ReactPage', () => import('./pages/ReactPage.js')),
  p('/audio', 'Audio', 'Guides', 'AudioMap controller sounds', 'AudioPage', () => import('./pages/AudioPage.js')),
  p('/mcp', 'MCP integration', 'Guides', 'MCP server tools Kiro config', 'McpPage', () => import('./pages/McpPage.js')),
  p('/customize', 'Customize everything', 'Try it', 'skin behavior params live animation', 'Customize', () => import('./pages/Customize.js'), true),
  p('/playground', 'Component Playground', 'Try it', 'painter inspector triggers code panel', 'PlaygroundPage', () => import('./pages/PlaygroundPage.js'), true),
  p('/compare', 'Traditional Phaser vs PhaserKit', 'Compare and reuse', 'side by side barrel plate spring conveyor', 'Compare', () => import('./pages/Compare.js'), true),
  p('/cross-genre', 'Cross-genre reuse', 'Compare and reuse', 'grid platformer same component media', 'CrossGenre', () => import('./pages/CrossGenre.js')),
  ...tutorials.map((t) => ({
    path: `/tutorials/${t.n}`, title: `${t.n}. ${t.title}`, group: 'Tutorials', summary: t.summary, file: 'Tutorial',
    headings: hs('Tutorial'), load: () => import('./pages/Tutorial.js').then((m) => ({ default: m.tutorialPage(t.n) })),
  } satisfies Page)),
  p('/kiro', 'How Kiro was used', 'Project', 'Kiro specs steering hooks agents MCP quickstart add-block', 'Kiro', () => import('./pages/Kiro.js')),
  p('/api', 'API reference', 'Reference', 'exports functions types signatures', 'ApiPage', () => import('./pages/ApiPage.js')),
  p('/deployment', 'Deployment', 'Reference', 'Vercel build deploy docs', 'Deployment', () => import('./pages/Deployment.js')),
];
const apiPage = pages.find((x) => x.path === '/api')!;
apiPage.headings.push(...apiModules.map((m) => ({ id: `m-${m.module.replace(/\W+/g, '-')}`, text: m.module, level: 3 as const })));
pages[0].headings.push({ id: 'built-with-kiro', text: 'Built with Kiro', level: 2 });
