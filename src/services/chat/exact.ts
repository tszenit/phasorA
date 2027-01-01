import { dictionaries } from "../../i18n";
import type { Profile } from "../../data/profiles";
import type { Lang } from "../../store/types";
import { findItems, isHealth, isSecret, useMemory, type MemoryItem } from "../../store/memory";
import { daysBetween, sayDay, sayNumber, sayTime, type Clock, type Intent } from "./everyday";
import type { LocalStep } from "./local";
import type { Card } from "./types";

/** Memory items each space may see. Facts about health belong to the person, so they never reach work about others. */
export const visible = (items: MemoryItem[], profile: Profile): MemoryItem[] => (profile === "patient" ? items : items.filter((i) => !i.health));

/** What happens with something worth remembering. Only the person's own request saves it; health facts always ask. */
export function proposeMemory(text: string, profile: Profile, asked: boolean): Extract<Card, { kind: "memory" }> {
  if (isSecret(text)) return { kind: "memory", text: "", state: "secret" };
  const health = isHealth(text);
  if (health && profile === "clinician") return { kind: "memory", text: "", state: "patient" };
  if (!asked || health || !useMemory.getState().on) return { kind: "memory", text, state: "ask" };
  const item = useMemory.getState().add(text);
  return item ? { kind: "memory", text: item.text, state: "saved", id: item.id } : { kind: "memory", text, state: "ask" };
}

const QUICK = ["hello", "thanks", "bye", "who", "feeling"] as const;
/** Small talk goes to the model when there is one; without it, code answers that too. */
export const isSmallTalk = (i: Intent): boolean => (QUICK as readonly string[]).includes(i.kind);

/** The answer to a request that has exactly one. */
export function exactAnswer(intent: Intent, profile: Profile, lang: Lang, clock: Clock): LocalStep[] {
  const t = dictionaries[lang].chat.exact;
  switch (intent.kind) {
    case "time": return [{ text: intent.zone ? (intent.place ? t.timeIn(intent.place, sayTime({ now: clock.now, zone: intent.zone }, lang)) : t.time(sayTime(clock, lang))) : t.noPlace(intent.place) }];
    case "day": return [{ text: intent.asked === "today" ? t.today(sayDay(intent.day, lang)) : t.day(sayDay(intent.day, lang)) }];
    case "count": {
      const n = daysBetween(intent.from, intent.to);
      const weeks = n >= 14 ? ` ${t.weeks(Math.floor(n / 7), n % 7)}` : "";
      return [{ text: (intent.past ? t.since(n, sayDay(intent.from, lang)) : t.until(n, sayDay(intent.to, lang))) + weeks }];
    }
    case "sum": return [{ text: t.sum(intent.expression.replace(/\*/g, " × ").replace(/\//g, " ÷ ").replace(/(\d)\.(\d)/g, lang === "en" ? "$1.$2" : "$1,$2"), sayNumber(intent.value, lang)) }];
    case "reminder": return [{ text: t.reminder }];
    case "memories": {
      const n = visible(useMemory.getState().items, profile).length;
      return n ? [{ text: t.memories(n) }, { card: { kind: "memories" } }] : [{ text: t.noMemories }];
    }
    case "remember": {
      const card = proposeMemory(intent.text, profile, true);
      return [{ text: card.state === "saved" ? t.saved : card.state === "ask" ? t.ask : card.state === "secret" ? t.secret : t.patient }, ...(card.text ? [{ card }] : [])];
    }
    case "forget": {
      const { items, remove } = useMemory.getState();
      if (intent.all) return visible(items, profile).length ? [{ text: t.forgetAll }, { card: { kind: "memories" } }] : [{ text: t.noMemories }];
      const found = findItems(visible(items, profile), intent.text);
      if (found.length !== 1) return found.length ? [{ text: t.forgetWhich }, { card: { kind: "memories" } }] : [{ text: t.forgetNone }];
      remove([found[0].id]);
      return [{ text: t.forgot(found[0].text) }];
    }
    case "hello": return [{ text: t.hello[profile] }];
    case "feeling": return [{ text: t.feeling }];
    case "thanks": return [{ text: t.thanks }];
    case "bye": return [{ text: t.bye }];
    case "who": return [{ text: t.who[profile] }];
  }
}
