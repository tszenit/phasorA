import { ArrowRight, Lock, LogOut, Trash2 } from "lucide-react";
import { useState } from "react";
import { canUse, planOf, type PlanId } from "../../data/plans";
import { PROFILES } from "../../data/profiles";
import { COUNTRIES } from "../../data/redFlags";
import { useI18n } from "../../i18n";
import { useAccount } from "../../store/account";
import { useStore } from "../../store";
import { useChat } from "../../store/chat";
import type { Lang } from "../../store/types";
import { Button, cx } from "../ui";

const select = "h-12 w-full rounded-lg border border-strong bg-input px-3 text-base";

export function AccountView() {
  const { t, lang, pick } = useI18n();
  const { account, open, enter, signOut, erase, cancelPlan } = useAccount();
  const setLang = useStore((s) => s.setLang);
  const { profile, country, setCountry } = useChat();
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const notify = useStore((s) => s.notify);
  const x = t.spaces.me;
  const plan: PlanId = planOf(account);
  const guest = !account || account.provider === "guest";
  const until = account?.trialEnds && plan !== "free" ? new Date(account.trialEnds).toLocaleDateString({ en: "en-GB", es: "es-CL", de: "de-DE" }[lang], { day: "numeric", month: "long", year: "numeric" }) : null;
  return (
    <div className="mx-auto max-w-[760px] px-4 py-6 sm:px-8 sm:py-9">
      <h1 className="title-lg">{account?.name || (guest ? x.guest : x.title)}</h1>
      <p className="mt-1 text-base text-secondary">{x.via[account?.provider ?? "guest"]}</p>
      <section className="mt-7 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-elevated p-5">
        <div><h2 className="text-sm text-secondary">{x.plan}</h2><p className="text-xl font-semibold">{t.spaces.plan.plans[plan].name}</p><p className="text-[0.9375rem] text-secondary">{until ? x.trialUntil(until) : plan === "free" ? t.spaces.plan.free : x.renewal}</p></div>
        <Button size="md" variant="primary" onClick={() => open(guest ? "account" : "plan", { plan: plan === "free" ? (profile === "patient" ? "patient_plus" : profile) : plan })}>{guest ? t.spaces.gate.create : x.change}</Button>
      </section>
      {plan !== "free" && (leaving
        ? <div role="alert" className="mt-3 rounded-xl border border-strong p-4"><p className="text-base">{x.stopAsk}</p><div className="mt-3 flex flex-wrap gap-2"><Button size="md" variant="primary" onClick={() => { cancelPlan(); setLeaving(false); notify(x.stopped); }}>{x.stopYes}</Button><Button size="md" onClick={() => setLeaving(false)}>{x.keepPlan}</Button></div></div>
        : <button type="button" onClick={() => setLeaving(true)} className="mt-1 min-h-11 px-1 text-[0.9375rem] font-medium text-secondary underline underline-offset-4 hover:text-primary">{x.stop}</button>)}
      <section className="mt-8">
        <h2 className="title-md">{x.spaces}</h2>
        <ul className="mt-2">
          {PROFILES.map((p) => {
            const ok = canUse(account, p) === "ok";
            return (
              <li key={p} className="border-b">
                <button type="button" onClick={() => enter(p)} aria-current={p === profile ? "true" : undefined} className="flex min-h-16 w-full items-center gap-4 rounded-lg px-1 py-2.5 text-left hover:bg-elevated">
                  <span className="min-w-0 flex-1"><span className={cx("block text-base", p === profile && "font-semibold")}>{t.spaces.space.items[p].name}</span><span className="block text-sm text-secondary">{t.spaces.space.items[p].line}</span></span>
                  <span className="flex items-center gap-1.5 text-sm font-medium text-secondary">{ok ? <>{x.enter}<ArrowRight size={15} aria-hidden="true" /></> : <><Lock size={14} aria-hidden="true" />{t.spaces.space.free}</>}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="mt-8 grid gap-5 sm:grid-cols-2">
        <label><span className="mb-1.5 block text-base font-medium">{x.language}</span><select className={select} value={lang} onChange={(e) => setLang(e.target.value as Lang)}><option value="es">Español</option><option value="en">English</option><option value="de">Deutsch</option></select></label>
        <label><span className="mb-1.5 block text-base font-medium">{x.country}</span><select className={select} value={country ?? ""} onChange={(e) => setCountry(e.target.value)}>{COUNTRIES.map((c) => <option key={c.id} value={c.id}>{pick(c.name)}</option>)}<option value="">{t.chat.safety.other}</option></select></label>
      </section>
      <section className="mt-9 border-t pt-6">
        <h2 className="title-md">{x.data}</h2><p className="mt-1 text-base text-secondary">{x.dataBody}{!guest && ` ${x.signOutNote}`}</p>
        <div className="mt-4 flex flex-wrap gap-2">{!guest && <Button size="md" onClick={signOut}><LogOut size={16} aria-hidden="true" />{x.signOut}</Button>}<Button size="md" variant="ghost" onClick={() => setAsking(true)}><Trash2 size={16} aria-hidden="true" />{x.erase}</Button></div>
        {asking && <div role="alert" className="mt-4 rounded-xl border border-amber bg-amber-dim p-4"><p className="text-base font-medium">{x.eraseAsk}</p><div className="mt-3 flex flex-wrap gap-2"><Button size="md" variant="primary" onClick={erase}>{x.eraseYes}</Button><Button size="md" onClick={() => setAsking(false)}>{x.cancel}</Button></div></div>}
      </section>
    </div>
  );
}
