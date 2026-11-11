// Every displayed snippet is a real .ts/.tsx file (typechecked by `tsc -p playground`), imported as raw text.
const snippets = import.meta.glob('./snippets/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const tutorials = import.meta.glob('./tutorials/**/*.{ts,tsx,json}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export const sources: Record<string, string> = { ...snippets, ...tutorials };

/** Source text of a snippet/tutorial file, e.g. `src('snippets/compare/barrel.traditional.ts')`. */
export function src(path: string): string {
  const s = sources[`./${path}`];
  if (s === undefined) throw new Error(`No such source file: ${path}`);
  return s;
}
export const sourcePaths = () => Object.keys(sources).map((p) => p.slice(2));

// Files from the real packages (shown verbatim; no copies).
import chargedCrystalSrc from '../../packages/phaserkit/src/components/catalog/charged-crystal.ts?raw';
import sharedCatalogSrc from '../../packages/phaserkit/src/components/catalog/shared.ts?raw';
import gridBehaviorsSrc from '../../packages/phaserkit/src/grid/behaviors.ts?raw';
import platformerBehaviorsSrc from '../../packages/phaserkit/src/platformer/behaviors.ts?raw';
export const kitSources = { chargedCrystalSrc, sharedCatalogSrc, gridBehaviorsSrc, platformerBehaviorsSrc };
