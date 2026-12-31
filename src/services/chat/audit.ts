import { APPLICATIONS } from "../../data/applications";
import { GUIDES } from "../../data/guides";
import { MODELS } from "../../data/models";

const DOI = /\b10\.\d{4,9}\/[^\s"'<>\])}|,;]+/gi;
const ARXIV = /\barxiv[:\s/]*(?:abs\/)?(\d{4}\.\d{4,5})/gi;
const PMID = /\bPMID:?\s*(\d{5,9})\b/gi;
const LINK = /https?:\/\/[^\s"'<>\])}|]+/gi;

const trim = (s: string) => s.replace(/[.,;:*_]+$/, "").toLowerCase();

/** Identifiers written in an answer: DOIs, arXiv ids, PMIDs and links. */
export function references(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(DOI)) out.add(trim(m[0]));
  for (const m of text.matchAll(ARXIV)) out.add(`arxiv:${m[1]}`);
  for (const m of text.matchAll(PMID)) out.add(`pmid:${m[1]}`);
  for (const m of text.matchAll(LINK)) {
    const url = trim(m[0]);
    if (!/doi\.org\/10\.|arxiv\.org\/(abs|pdf)/.test(url)) out.add(url);
  }
  return [...out];
}

const shipped = [...MODELS.flatMap((m) => [m.url, m.paper?.url ?? ""]), ...APPLICATIONS.flatMap((a) => a.evidence.map((e) => e.url)), ...GUIDES.map((g) => g.source.url)].join(" ").toLowerCase();

/**
 * References that nobody returned: not a tool, not the library, not the person.
 * Language models can produce plausible identifiers that do not exist, so these are marked for checking.
 */
export function uncheckedReferences(answer: string, evidence: string[]): string[] {
  const seen = `${shipped} ${evidence.join(" ")}`.toLowerCase();
  return references(answer).filter((r) => {
    const id = r.replace(/^(arxiv|pmid):/, "");
    return !seen.includes(id);
  });
}
