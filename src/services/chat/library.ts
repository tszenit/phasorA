import { APPLICATIONS } from "../../data/applications";
import { GUIDES } from "../../data/guides";
import { LESSONS } from "../../data/lessons";
import { MODELS } from "../../data/models";
import type { Profile } from "../../data/profiles";
import type { Discipline, Lang } from "../../store/types";
import { plain } from "./safety";
import type { LibraryKind } from "./types";

export interface Entry { kind: LibraryKind; id: string; title: string; text: string; sources: { label: string; url: string }[]; discipline?: Discipline }

const STOP = new Set(("a an and are as at be but by can do does for from have how i if in is it me my of on or that the this to was what when where which who why will with you your about tell show explain " +
  "al algo ante como con cual cuando de del desde donde el en entre es esa ese eso esta estan este esto hay la las lo los me mi mis muy no o para pero por porque que quien se ser si sin sobre son su sus te tengo tu un una y ya puedo puede explica explicame muestra hacer " +
  "aber als am an auf aus bei bin bis das dass dem den der des die dies diese ein eine einem einen einer er es fur hat ich ihr im ist ja kann mein meine mich mir mit nach nicht noch nur oder sein sich sie sind so uber um und uns vom von vor war was wenn wer wie wird wo zu zum zur erklaren warum").split(" "));

export const words = (s: string): string[] => plain(s).replace(/\*\*/g, "").split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w));
/** Light stem: plural and gender endings of the three languages rarely change the first letters. */
const stem = (w: string) => (w.length > 5 ? w.slice(0, Math.max(5, w.length - 2)) : w);

function entries(lang: Lang): (Entry & { names?: Set<string>; weight: Map<string, number>; length: number })[] {
  const list: (Entry & { extra: string; names?: Set<string> })[] = [
    ...GUIDES.map((g) => ({ kind: "guide" as const, id: g.id, title: g.title[lang], extra: g.words, names: new Set(words(g.names).map(stem)), sources: [g.source], text: [g.what[lang], ...g.prepare[lang], ...g.tell[lang], ...g.ask[lang]].join(" ") })),
    ...LESSONS.map((l) => ({ kind: "lesson" as const, id: l.id, discipline: l.discipline, title: l.title[lang], extra: `${l.lead[lang]} ${l.title.en}`, sources: [], text: [...l.body[lang], l.question.why[lang]].join(" ").replace(/\*\*/g, "") })),
    ...MODELS.map((m) => ({ kind: "model" as const, id: m.id, discipline: m.discipline, title: m.name, extra: `${m.tags.join(" ")} ${m.language} ${m.licence}`, sources: m.paper ? [m.paper] : m.url ? [{ label: m.name, url: m.url }] : [], text: `${m.summary[lang]} ${m.architecture[lang]}` })),
    ...APPLICATIONS.map((a) => ({ kind: "application" as const, id: a.id, discipline: a.discipline, title: a.title[lang], extra: a.title.en, sources: a.evidence, text: `${a.problem[lang]} ${a.approach[lang]} ${a.limits[lang]}` })),
  ];
  return list.map(({ extra, ...e }) => {
    const weight = new Map<string, number>();
    const add = (text: string, w: number) => words(text).forEach((x) => weight.set(stem(x), (weight.get(stem(x)) ?? 0) + w));
    add(e.title, 4);
    add(extra, e.kind === "guide" ? 5 : 2);
    add(e.text, 1);
    return { ...e, weight, length: words(e.text).length };
  });
}

const cache = new Map<Lang, ReturnType<typeof entries>>();
const index = (lang: Lang) => {
  if (!cache.has(lang)) cache.set(lang, entries(lang));
  return cache.get(lang)!;
};

export const entry = (kind: LibraryKind, id: string, lang: Lang): Entry | undefined => index(lang).find((e) => e.kind === kind && e.id === id);

/** BM25 over everything PhasorA ships. Patients get guides first and never the tool catalogue. */
export function searchLibrary(query: string, lang: Lang, profile: Profile, limit = 4): (Entry & { score: number })[] {
  const terms = [...new Set(words(query).map(stem))];
  // "My head hurts" is not a question about the brain wave test
  const pool = index(lang).filter((e) => (profile === "patient" ? e.kind === "guide" : e.kind !== "guide"));
  const mean = pool.reduce((a, e) => a + e.length, 0) / pool.length;
  return pool
    .filter((e) => !e.names || terms.some((q) => e.names!.has(q)))
    .map((e) => {
      let score = 0;
      for (const q of terms) {
        const f = e.weight.get(q);
        // A guide answers a question only through its title or key words, not a passing mention
        if (!f || (e.kind === "guide" && f < 4)) continue;
        const n = pool.filter((o) => o.weight.has(q)).length;
        score += Math.log(1 + (pool.length - n + 0.5) / (n + 0.5)) * (f * 2.2) / (f + 1.2 * (0.4 + (0.6 * e.length) / mean));
      }
      return { ...e, score };
    })
    .filter((e) => e.score > 1.2)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
