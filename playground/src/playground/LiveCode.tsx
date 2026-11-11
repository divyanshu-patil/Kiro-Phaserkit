// Code panel whose changed lines flash when the generated text changes (disabled under prefers-reduced-motion via CSS).
import { useEffect, useRef, useState } from 'react';
import { tokenize } from '../lib/highlight.js';
import { CopyButton } from '../ui/kit.js';

export function changedLines(prev: string, next: string): Set<number> {
  const a = new Set(prev.split('\n'));
  const out = new Set<number>();
  next.split('\n').forEach((l, i) => { if (!a.has(l)) out.add(i); });
  return out;
}

export function LiveCode({ code, lang = 'ts', file }: { code: string; lang?: 'ts' | 'json'; file: string }) {
  const prev = useRef(code);
  const [flash, setFlash] = useState<{ lines: Set<number>; n: number }>({ lines: new Set(), n: 0 });
  useEffect(() => {
    if (prev.current !== code) setFlash((f) => ({ lines: changedLines(prev.current, code), n: f.n + 1 }));
    prev.current = code;
  }, [code]);
  return (
    <figure className="code">
      <figcaption><span className="file">{file}</span><span className="note">generated from the live state</span><CopyButton text={code} /></figcaption>
      <pre tabIndex={0}><code>{code.split('\n').map((line, i) => (
        <span key={`${i}-${flash.lines.has(i) ? flash.n : 0}`} className={`line${flash.lines.has(i) ? ' flash' : ''}`}>
          {tokenize(line, lang).map((t, j) => (t.type === 'text' ? t.text : <span key={j} className={`tok-${t.type}`}>{t.text}</span>))}{'\n'}
        </span>
      ))}</code></pre>
    </figure>
  );
}
