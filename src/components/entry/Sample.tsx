import type { Profile } from "../../data/profiles";
import { useI18n } from "../../i18n";
import { cx, Mark } from "../ui";

/** A short exchange as it looks in the chat, in the colours of its space. */
export function Sample({ space, className }: { space: Profile; className?: string }) {
  const { t } = useI18n();
  const x = t.spaces.samples;
  const s = x[space];
  return (
    <figure data-space={space} className={cx("rounded-2xl border bg-canvas p-5 text-primary sm:p-6", className)}>
      <figcaption className="text-sm text-secondary">{x.title}</figcaption>
      <p className="mt-4 ml-auto w-fit max-w-[88%] rounded-xl border bg-elevated px-4 py-2.5 text-base leading-relaxed">{s.q}</p>
      <div className="mt-5 flex gap-3"><span className="mt-1 shrink-0 text-teal" aria-hidden="true"><Mark size={20} /></span>
        <div><p className="text-base leading-relaxed">{s.a}</p>{s.from && <p className="mt-2.5 text-sm text-secondary">{s.from === "calc" ? x.calculated : `${x.source}: ${s.from}`}</p>}</div></div>
    </figure>
  );
}
