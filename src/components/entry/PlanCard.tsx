import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { perMonth, pesos, PLANS, saving, total, type Billing, type PlanId } from "../../data/plans";
import { useI18n } from "../../i18n";
import { cx } from "../ui";

/** One plan with its price. The price is always the full amount per month, with the yearly charge spelled out. */
export function PlanCard({ id, billing, on, onPick, note, children }: { id: PlanId; billing: Billing; on: boolean; onPick: () => void; note?: string; children?: ReactNode }) {
  const { t } = useI18n();
  const x = t.spaces.plan;
  const p = PLANS[id];
  const text = x.plans[id];
  const off = saving(id);
  return (
    <div className={cx("rounded-xl border transition-colors", on ? "border-teal bg-panel" : "border-strong hover:border-primary")}>
      <button type="button" role="radio" aria-checked={on} onClick={onPick} className="flex w-full items-start gap-3.5 rounded-xl p-4 text-left">
        <span aria-hidden="true" className={cx("mt-1 grid size-5 shrink-0 place-items-center rounded-full border-2", on ? "border-teal bg-teal text-canvas" : "border-strong")}>{on && <Check size={12} strokeWidth={3.5} />}</span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-4">
            <span className="text-lg font-semibold">{text.name}</span>
            <span className="text-lg font-semibold tabular-nums">{p.price ? <>{pesos(perMonth(id, billing))} <span className="text-sm font-normal text-secondary">{x.month}</span></> : x.free}</span>
          </span>
          <span className="flex flex-wrap justify-between gap-x-4 text-sm text-secondary"><span>{text.who}</span>{p.price > 0 && billing === "yearly" && <span className="tabular-nums">{x.billed(pesos(total(id, billing)))}</span>}</span>
          {(off > 0 || p.seats > 1 || note) && <span className="mt-1.5 flex flex-wrap gap-x-3 text-sm font-medium text-teal">{note && <span>{note}</span>}{p.seats > 1 && <span>{x.seats(p.seats)}</span>}{off > 0 && <span>{x.save(off)}</span>}</span>}
        </span>
      </button>
      {on && (
        <div className="px-4 pb-4 pl-[3.1rem]">
          <ul className="space-y-1.5 text-[0.9375rem]">{text.features.map((f) => <li key={f} className="flex gap-2.5"><Check size={16} className="mt-1 shrink-0 text-teal" aria-hidden="true" />{f}</li>)}</ul>
          {children}
        </div>
      )}
    </div>
  );
}
