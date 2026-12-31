import { ExternalLink } from "lucide-react";
import type { Guide } from "../../data/guides";
import { useI18n } from "../../i18n";

export function GuideBody({ guide }: { guide: Guide }) {
  const { t, pick } = useI18n();
  const g = t.chat.cards.guide;
  const list = (title: string, items: string[]) => (
    <div><h3 className="font-semibold">{title}</h3><ul className="mt-1.5 list-disc space-y-1.5 pl-5 marker:text-teal">{items.map((i) => <li key={i}>{i}</li>)}</ul></div>
  );
  return (
    <div className="space-y-6 text-base leading-relaxed">
      <p className="max-w-[62ch] text-[1.0625rem]">{pick(guide.what)}</p>
      <div className="grid gap-6 md:grid-cols-2">{list(g.prepare, pick(guide.prepare))}{list(g.tell, pick(guide.tell))}</div>
      {list(g.ask, pick(guide.ask))}
      <a href={guide.source.url} target="_blank" rel="noreferrer noopener" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-secondary underline underline-offset-4 hover:text-primary">{g.source}: {guide.source.label}<ExternalLink size={13} aria-hidden="true" /></a>
    </div>
  );
}
