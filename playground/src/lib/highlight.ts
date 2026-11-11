// A deliberately tiny tokenizer (TypeScript/JSON/shell): enough colour for readable snippets without a highlighter dependency.
export type TokenType = 'comment' | 'string' | 'number' | 'keyword' | 'type' | 'fn' | 'punct' | 'text';
export interface Token { type: TokenType; text: string }

const KEYWORDS = new Set('import export from const let var function return if else for while of in new class extends implements interface type async await true false null undefined this typeof as satisfies void throw try catch default case switch break continue enum readonly public private static'.split(' '));
const RE = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|#[^\n]*)|('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|(\b0x[\da-fA-F_]+\b|\b\d[\d_.]*\b)|([A-Za-z_$][\w$]*)|(\s+)|([^\sA-Za-z_$\d])/g;

export function tokenize(code: string, lang: 'ts' | 'json' | 'bash' | 'text' = 'ts'): Token[] {
  if (lang === 'text') return [{ type: 'text', text: code }];
  const out: Token[] = [];
  const push = (type: TokenType, text: string) => { const last = out[out.length - 1]; if (last && last.type === type && type !== 'string') last.text += text; else out.push({ type, text }); };
  RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = RE.exec(code))) {
    if (m[1] !== undefined) { if (m[1].startsWith('#') && lang !== 'bash') push('punct', m[1]); else push('comment', m[1]); }
    else if (m[2] !== undefined) push('string', m[2]);
    else if (m[3] !== undefined) push('number', m[3]);
    else if (m[4] !== undefined) {
      const w = m[4];
      if (lang === 'ts' && KEYWORDS.has(w)) push('keyword', w);
      else if (lang === 'ts' && /^[A-Z]/.test(w)) push('type', w);
      else if (lang === 'ts' && code[RE.lastIndex] === '(') push('fn', w);
      else push('text', w);
    } else if (m[5] !== undefined) push('text', m[5]);
    else push('punct', m[6]);
  }
  return out;
}
