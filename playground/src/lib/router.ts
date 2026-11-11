import { useCallback, useEffect, useState } from 'react';

/** Hash routes: `#/path` or `#/path#anchor`. No router dependency; the site is static and deep-linkable. */
export function parseHash(hash: string): { path: string; anchor?: string } {
  const raw = hash.replace(/^#/, '');
  const i = raw.indexOf('#');
  const path = (i < 0 ? raw : raw.slice(0, i)) || '/';
  return { path: path.startsWith('/') ? path : `/${path}`, anchor: i < 0 ? undefined : decodeURIComponent(raw.slice(i + 1)) };
}
export const hrefFor = (path: string, anchor?: string) => `#${path}${anchor ? `#${anchor}` : ''}`;

export function useRoute() {
  const read = () => parseHash(typeof location === 'undefined' ? '' : location.hash);
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => setRoute(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = useCallback((path: string, anchor?: string) => { location.hash = hrefFor(path, anchor); }, []);
  return { ...route, go };
}
