import { Phone } from "lucide-react";
import { COUNTRIES } from "../../data/redFlags";
import { useI18n } from "../../i18n";
import { useChat } from "../../store/chat";
import { cx } from "../ui";

export function useAmbulance(): string | null {
  const id = useChat((s) => s.country);
  return COUNTRIES.find((c) => c.id === id)?.ambulance.split(" / ")[0] ?? null;
}

/** One tap to the emergency number of the chosen country. */
export function CallButton({ className }: { className?: string }) {
  const { t } = useI18n();
  const number = useAmbulance();
  if (!number) return <p className="text-base font-medium">{t.chat.safety.otherAmbulance}</p>;
  return (
    <a href={`tel:${number}`} className={cx("inline-flex min-h-12 items-center justify-center gap-2.5 rounded-lg bg-primary px-5 text-base font-semibold text-canvas hover:bg-primary/88", className)}>
      <Phone size={18} aria-hidden="true" />{t.spaces.welcome.call(number)}
    </a>
  );
}
