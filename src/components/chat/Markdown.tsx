import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

/** Model text is untrusted: no raw HTML, no images, and only https links that open outside. */
const COMPONENTS: Components = {
  a: ({ href, children }) => (href?.startsWith("https://") ? <a href={href} target="_blank" rel="noreferrer noopener nofollow">{children}</a> : <span>{children}</span>),
  img: ({ alt }) => <span>{alt}</span>,
  table: ({ children }) => <div className="overflow-x-auto" tabIndex={0}><table>{children}</table></div>,
  h1: ({ children }) => <h3>{children}</h3>,
  h2: ({ children }) => <h3>{children}</h3>,
};
const REMARK = [remarkGfm, remarkMath];
const REHYPE = [[rehypeKatex, { throwOnError: false, strict: false, trust: false }]] as never;

export default memo(function Markdown({ text }: { text: string }) {
  // Some models write \( \) and \[ \] instead of dollar signs
  const source = text.replace(/\\\[([\s\S]*?)\\\]/g, (_, m) => `$$${m}$$`).replace(/\\\(([\s\S]*?)\\\)/g, (_, m) => `$${m}$`);
  return <div className="prose-chat"><ReactMarkdown remarkPlugins={REMARK} rehypePlugins={REHYPE} components={COMPONENTS}>{source}</ReactMarkdown></div>;
});
