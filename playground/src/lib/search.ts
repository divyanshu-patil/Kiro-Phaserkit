// Client-side search over page titles and headings. Pure: the page list is passed in.
export interface PageMeta { path: string; title: string; group: string; summary?: string; headings: Array<{ id: string; text: string; level?: 2 | 3 }> }
export interface SearchHit { path: string; anchor?: string; title: string; page: string; score: number }

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s-]/gu, ' ');

export function searchPages(pages: readonly PageMeta[], query: string, limit = 12): SearchHit[] {
  const terms = norm(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const hits: SearchHit[] = [];
  const score = (text: string, base: number) => {
    const t = norm(text);
    let s = 0;
    for (const term of terms) {
      const i = t.indexOf(term);
      if (i < 0) return 0;
      s += base + (i === 0 ? 3 : t[i - 1] === ' ' ? 2 : 0) + (t === term ? 5 : 0);
    }
    return s;
  };
  for (const p of pages) {
    const ps = Math.max(score(p.title, 20), score(`${p.group} ${p.title} ${p.summary ?? ''}`, 4));
    if (ps) hits.push({ path: p.path, title: p.title, page: p.title, score: ps });
    for (const h of p.headings) {
      const hs = Math.max(score(h.text, 10), score(`${p.title} ${h.text}`, 3));
      if (hs) hits.push({ path: p.path, anchor: h.id, title: h.text, page: p.title, score: hs });
    }
  }
  return hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
}
