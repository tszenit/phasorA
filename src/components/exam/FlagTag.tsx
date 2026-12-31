import { useI18n } from "../../i18n";
import type { Flag } from "../../services/exam/labs";

export function FlagTag({ flag }: { flag: Flag }) {
  const { t } = useI18n();
  const f = t.clinic.exams.flags;
  return flag === "low" || flag === "high"
    ? <span className="inline-flex items-center gap-1 rounded-md bg-amber-dim px-2 py-0.5 font-medium whitespace-nowrap text-primary">{flag === "low" ? "↓" : "↑"} {f[flag]}</span>
    : <span className="whitespace-nowrap text-secondary">{f[flag]}</span>;
}
