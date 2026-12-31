import { Fragment, useMemo } from "react";

const KEYWORDS = {
  python: "import|from|as|def|return|for|in|if|else|elif|while|lambda|class|with|not|and|or|is|None|True|False|break|print",
  julia: "using|function|end|for|in|if|else|elseif|while|return|begin|let|struct|nothing|true|false|do|break|println",
};
type Language = keyof typeof KEYWORDS;

function tokenize(text: string, language: Language): { t: string; c: string | null }[] {
  const re = new RegExp(
    [String.raw`(?<comment>#[^\n]*)`, String.raw`(?<string>"""[\s\S]*?"""|f?"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')`, String.raw`(?<number>\b\d+(?:\.\d*)?(?:e-?\d+)?\b|(?<![\w)])\.\d+)`, `(?<keyword>\\b(?:${KEYWORDS[language]})\\b|@\\w+)`, String.raw`(?<call>\b[A-Za-z_]\w*(?=\())`].join("|"),
    "g",
  );
  const out: { t: string; c: string | null }[] = [];
  let at = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > at) out.push({ t: text.slice(at, m.index), c: null });
    const kind = Object.entries(m.groups ?? {}).find(([, v]) => v !== undefined)?.[0] ?? null;
    out.push({ t: m[0], c: kind });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ t: text.slice(at), c: null });
  return out;
}

export function Highlighted({ text, language }: { text: string; language: Language }) {
  const tokens = useMemo(() => tokenize(text, language), [text, language]);
  return <>{tokens.map((k, i) => (k.c ? <span key={i} className={`tok-${k.c}`}>{k.t}</span> : <Fragment key={i}>{k.t}</Fragment>))}</>;
}
