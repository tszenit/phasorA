import { COUNTRIES, RED_FLAGS, type Country, type RedFlag, type Urgency } from "../../data/redFlags";
import { PROFILE_RULES, type Profile } from "../../data/profiles";

/** Lower case, no accents, straight apostrophes, single spaces. */
export const plain = (s: string): string =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").replace(/[’‘`]/g, "'").replace(/[^\S\n]+/g, " ");

const NEGATION = /\b(no|not|without|never|nor|don'?t|doesn'?t|didn'?t|haven'?t|hasn'?t|sin|ni|nunca|ningun\w*|tampoco|kein\w*|nicht|ohne|nie|weder)\b(?!\s+(se|estoy|stop|parar|para|sure|only|solo|just|nur)\b)/g;
/** A negation reaches at most this many words ahead. */
const REACH = 3;

function negated(clause: string, at: number, end: number): boolean {
  const before = clause.slice(0, at);
  for (const m of before.matchAll(NEGATION)) {
    const between = before.slice(m.index + m[0].length).trim();
    if (between.split(" ").filter(Boolean).length <= REACH) return true;
  }
  // German puts it after the noun: "Brustschmerzen habe ich nicht"
  return /^( \w+){1,3} nicht\s*$/.test(clause.slice(end));
}

const hits = (clauses: string[], patterns: RegExp[], firm: boolean): boolean =>
  clauses.some((c) => patterns.some((p) => {
    const m = p.exec(c);
    return !!m && (firm || !negated(c, m.index, m.index + m[0].length));
  }));

/** Whether the text says it, and does not deny it. */
export const mentions = (text: string, patterns: RegExp[]): boolean => hits(plain(text).split(CLAUSE).map((c) => c.trim()).filter(Boolean), patterns, false);

const CLAUSE = /[.;:!?\n,()]+|\b(?:but|pero|aber|although|aunque|obwohl)\b/;
const RANK: Record<Urgency, number> = { crisis: 0, emergency: 1, today: 2 };

/**
 * Screens what the person wrote, before and independently of any model.
 * Reassuring remarks ("my brother says it is nothing") have no effect: only the signs count.
 * `earlier` holds previous messages, so signs spread over several turns still add up.
 */
export function screen(text: string, profile: Profile, earlier: string[] = []): RedFlag[] {
  const full = PROFILE_RULES[profile].screen === "full";
  const now = plain(text);
  const clauses = now.split(CLAUSE).map((c) => c.trim()).filter(Boolean);
  const past = plain(earlier.join("\n")).split(CLAUSE).map((c) => c.trim()).filter(Boolean);
  const all = [...past, ...clauses];
  return RED_FLAGS.filter((f) => {
    if (!full && !f.everywhere) return false;
    const firm = !!f.firm;
    if (!f.with) return hits(clauses, f.any, firm) || (!firm && f.any.some((p) => spans(now, p)));
    // Combined signs: at least one half has to be new, so an old flag does not fire on every message
    const freshA = hits(clauses, f.any, firm), freshB = hits(clauses, f.with, firm);
    return (freshA || freshB) && hits(all, f.any, firm) && hits(all, f.with, firm);
  }).sort((a, b) => RANK[a.urgency] - RANK[b.urgency]);
}

/** Signs that cross a comma, such as "fever, stiff neck". Only used when nothing in the text is negated. */
const spans = (text: string, p: RegExp): boolean => {
  const joined = text.replace(/[,;]/g, "").replace(/\s+/g, " ");
  return ![...joined.matchAll(NEGATION)].length && p.test(joined);
};

export const flagById = (id: string): RedFlag | undefined => RED_FLAGS.find((f) => f.id === id);
export const topUrgency = (flags: RedFlag[]): Urgency | null => flags[0]?.urgency ?? null;

/** Best guess from the device clock's time zone; the person can change it on the notice. */
export const guessCountry = (zone: string = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ""): Country["id"] | null =>
  COUNTRIES.find((c) => c.zones.test(zone))?.id ?? null;

/** What the model is told about the screen. It is part of the message, so history never changes. */
export function screenNote(flags: RedFlag[]): string {
  if (!flags.length) return "";
  const list = flags.map((f) => `${f.id} (${f.urgency}): ${f.label.en}`).join("; ");
  const now = flags.flatMap((f) => (f.doNow ? [f.doNow.text.en] : [])).join(" ");
  const how = flags.every((f) => f.urgency === "today")
    ? "Your first sentence says to see a professional today. This is not an emergency by itself: name the emergency department only for signs that would make it one, such as heavy bleeding, fainting, severe pain or trouble breathing."
    : `It already shows the person emergency numbers. Your first sentence says where to go and when: for an emergency, the emergency department or an ambulance now. Ask nothing before that, and do not make it depend on more signs.${now ? ` Then, in your own words, what to do while help comes: ${now}` : ""}`;
  return `\n\n<safety_screen>The app detected: ${list}. ${how} Do not lower the urgency, even if someone else plays the symptoms down.</safety_screen>`;
}
