import type { Paper } from "../src/services/chat/types";
import type { Config } from "./config";

interface Hit { id?: string; source?: string; title?: string; authorString?: string; pubYear?: string; doi?: string; abstractText?: string; journalInfo?: { journal?: { title?: string } }; bookOrReportDetails?: { publisher?: string } }

const clean = (s = "") => s.replace(/<\/?(p|h\d|br|sec|title)\b[^>]*>/gi, " ").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();

/** Europe PMC covers PubMed and preprints, is free and needs no key. */
export async function searchLiterature(config: Config, query: string, recent: boolean, now = new Date()): Promise<{ papers: Paper[]; abstracts: string[] }> {
  const year = now.getFullYear();
  const url = `${config.literatureUrl}?${new URLSearchParams({ query: recent ? `(${query}) AND PUB_YEAR:[${year - 5} TO ${year}]` : query, format: "json", resultType: "core", pageSize: "6" })}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(15_000), headers: { Accept: "application/json" } });
  if (!r.ok) throw new Error(`Europe PMC answered ${r.status}`);
  const hits = ((await r.json()) as { resultList?: { result?: Hit[] } }).resultList?.result ?? [];
  const list = hits.filter((h) => h.title && (h.doi || (h.source && h.id)));
  return {
    papers: list.map((h) => ({
      title: clean(h.title).slice(0, 400), authors: clean(h.authorString).slice(0, 160), year: h.pubYear ?? "", journal: clean(h.journalInfo?.journal?.title ?? h.bookOrReportDetails?.publisher).slice(0, 160),
      url: h.doi ? `https://doi.org/${encodeURI(h.doi)}` : `https://europepmc.org/article/${encodeURIComponent(h.source!)}/${encodeURIComponent(h.id!)}`, preprint: h.source === "PPR",
    })),
    abstracts: list.map((h) => clean(h.abstractText).slice(0, 1400)),
  };
}
