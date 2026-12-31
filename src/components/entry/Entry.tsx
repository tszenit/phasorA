import { ArrowLeft, ArrowRight, Check, Mail, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DEFAULT_MRI, normalizeMri } from "../../data/parameters";
import { FOUNDER_CODE, FOUNDER_MONTHS, OFFER, pesos, PLAN_IDS, PLANS, planOf, total, type PlanId, type Provider } from "../../data/plans";
import { PROFILES } from "../../data/profiles";
import { useI18n } from "../../i18n";
import { buildUp } from "../../services/buildup";
import { DEMO, platform } from "../../services/demo";
import { runJob } from "../../services/jobs";
import { useAccount } from "../../store/account";
import { stepBack } from "../../store/nav";
import { useStore } from "../../store";
import type { Lang } from "../../store/types";
import { displayMax, paint } from "../lab/ImageCanvas";
import { N } from "../../engines/mri/types";
import { Wordmark } from "../layout/Header";
import { useAmbulance } from "../patient/CallButton";
import { Button, cx, Mark, Segmented, useMedia, useReducedMotion } from "../ui";
import { PlanCard } from "./PlanCard";
import { Preview } from "./Preview";

const FRAMES = 34;

/** A brain image forming from the centre of k-space outwards. Computed once per visit. */
function Forming() {
  const { t } = useI18n();
  const ref = useRef<HTMLCanvasElement>(null);
  const calm = useReducedMotion() || !!DEMO;
  useEffect(() => {
    let live = true;
    let raf = 0;
    const params = normalizeMri({ ...DEFAULT_MRI, r: 1 });
    void runJob({ kind: "mri", params, methods: [], fast: true }).catch(() => null).then((parts) => {
      const image = parts?.acquisition?.reference;
      if (!live || !image || !ref.current) return;
      const max = displayMax(image, params);
      if (calm) return paint(ref.current, image, max);
      const frames = buildUp(image, FRAMES);
      const t0 = performance.now();
      let shown = -1;
      const tick = (now: number) => {
        if (!live || !ref.current) return;
        // The first frame can carry a time just before t0
        const i = Math.max(0, Math.min(FRAMES - 1, Math.floor((now - t0) / 95)));
        if (i !== shown) paint(ref.current, frames[(shown = i)], max);
        if (i < FRAMES - 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    return () => { live = false; cancelAnimationFrame(raf); };
  }, [calm]);
  return <canvas ref={ref} width={N} height={N} role="img" aria-label={t.spaces.welcome.hero} className="size-full object-contain" />;
}

function Head({ title, body }: { title: string; body?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  // Each step announces itself and starts the reading order again
  useEffect(() => { if (!DEMO) ref.current?.focus({ preventScroll: true }); }, []);
  return <><h1 ref={ref} tabIndex={-1} className="title-lg text-balance focus:outline-none">{title}</h1>{body && <p className="mt-2 max-w-[56ch] text-base leading-relaxed text-secondary">{body}</p>}</>;
}

const big = "flex min-h-13 w-full items-center justify-center gap-2.5 rounded-xl px-5 text-base font-semibold transition-colors disabled:opacity-40";
const solid = `${big} bg-primary text-canvas hover:bg-primary/88`;
const line = `${big} border border-strong hover:border-primary hover:bg-elevated`;

function Welcome() {
  const { t, lang } = useI18n();
  const setLang = useStore((s) => s.setLang);
  const set = useAccount((s) => s.set);
  const number = useAmbulance();
  const x = t.spaces.welcome;
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <div className="relative min-h-[29dvh] overflow-hidden bg-black lg:min-h-0"><div className="absolute inset-0 max-lg:-inset-y-6"><Forming /></div></div>
      <div className="flex flex-col px-6 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-12 lg:px-14 lg:py-10">
        <div className="flex items-center justify-between gap-4">
          <p className="flex items-center gap-2.5 text-xl font-semibold tracking-[-0.015em]"><Mark size={28} /><span><Wordmark /></span></p>
          <select aria-label={t.nav.language} value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="h-11 rounded-lg border border-strong bg-input px-2.5 text-base"><option value="es">Español</option><option value="en">English</option><option value="de">Deutsch</option></select>
        </div>
        <div className="my-auto max-w-[520px] py-5 lg:py-7">
          <h1 className="title-xl text-balance">{x.title}</h1>
          <p className="mt-4 text-[1.0625rem] leading-relaxed text-secondary">{x.body}</p>
          <div className="mt-5 grid gap-2.5 sm:max-w-[380px] lg:mt-7">
            <button type="button" className={solid} onClick={() => set({ step: "account", returning: false })}>{x.create}<ArrowRight size={18} aria-hidden="true" /></button>
            <button type="button" className={line} onClick={() => set({ step: "account", returning: true })}>{x.signIn}</button>
            <button type="button" className="min-h-11 text-base font-medium text-secondary underline underline-offset-4 hover:text-primary" onClick={() => set({ step: "space", provider: "guest" })}>{x.guest}</button>
          </div>
        </div>
        {number && <p className="text-base text-secondary">{x.urgent} <a href={`tel:${number}`} className="font-semibold text-primary underline underline-offset-4">{x.call(number)}</a></p>}
      </div>
    </div>
  );
}

function AccountStep() {
  const { t } = useI18n();
  const { flow, set, signIn } = useAccount();
  const x = t.spaces.account;
  const [name, setName] = useState(flow?.name ?? "");
  const back = !!flow?.returning;
  const [missing, setMissing] = useState<Provider | null>(null);
  const go = (p: Provider) => setMissing(signIn(p, name.trim().slice(0, 40)) ? null : p);
  const label = { google: x.google, apple: x.apple, email: x.email } as Record<Provider, string>;
  return (
    <div className="mx-auto w-full max-w-[420px]">
      <Head title={back ? x.backTitle : x.title} body={back ? x.backBody : x.body} />
      {missing && <div role="alert" className="mt-5 rounded-xl border border-amber bg-amber-dim p-4"><p className="text-base">{x.missing(label[missing])}</p><Button size="md" variant="primary" className="mt-3" onClick={() => { set({ returning: false }); setMissing(null); }}>{t.spaces.welcome.create}</Button></div>}
      {!back && <label className="mt-7 block"><span className="mb-1.5 block text-base font-medium">{x.name}</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={x.namePlaceholder} autoComplete="off" className="h-13 w-full rounded-xl border border-strong bg-input px-4 text-base placeholder:text-secondary focus:border-primary" /></label>}
      <div className="mt-5 grid gap-2.5">
        <button type="button" className={solid} onClick={() => go("google")}>{x.google}</button>
        <button type="button" className={line} onClick={() => go("apple")}>{x.apple}</button>
        <button type="button" className={line} onClick={() => go("email")}><Mail size={18} aria-hidden="true" />{x.email}</button>
      </div>
      <p className="mt-5 rounded-lg bg-elevated p-3.5 text-[0.9375rem] leading-relaxed">{x.notice}</p>
      {!flow?.inside && <button type="button" className="mt-3 min-h-11 text-base font-medium text-secondary underline underline-offset-4 hover:text-primary" onClick={() => set({ step: "space", provider: "guest" })}>{x.guest}</button>}
    </div>
  );
}

function SpaceStep() {
  const { t } = useI18n();
  const { flow, set, finish } = useAccount();
  const x = t.spaces.space;
  const ok = flow!.attested;
  const space = flow!.space;
  const item = x.items[space];
  const guest = flow!.provider === "guest";
  const blocked = space === "clinician" && !ok;
  const wide = useMedia("(min-width: 1024px)");
  const next = () => (guest ? finish("free") : set({ step: "plan", plan: OFFER[space][0] }));
  const detail = (
    <>
      <figure className="overflow-hidden rounded-xl border bg-black"><div className="h-[200px] lg:h-[min(38dvh,340px)]"><Preview key={space} space={space} /></div></figure>
      <p className="mt-2 text-sm text-secondary">{item.picture}</p>
      <ul className="mt-4 space-y-2 text-base">{item.can.map((c) => <li key={c} className="flex gap-2.5"><Check size={18} className="mt-0.5 shrink-0 text-teal" aria-hidden="true" />{c}</li>)}</ul>
      {space === "clinician" && <label className="mt-4 flex min-h-11 items-start gap-3 text-[0.9375rem] leading-relaxed"><input type="checkbox" checked={ok} onChange={(e) => set({ attested: e.target.checked })} className="mt-0.5 size-5 shrink-0 accent-[var(--accent-teal)]" />{x.attest}</label>}
      <button type="button" className={cx(solid, "mt-5")} disabled={blocked} onClick={next}>{guest ? x.free : x.choose}<ArrowRight size={18} aria-hidden="true" /></button>
    </>
  );
  return (
    <div className="mx-auto w-full max-w-[1080px]">
      <Head title={x.title} body={x.body} />
      <div className="mt-7 grid gap-x-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div role="radiogroup" aria-label={x.title} className="grid content-start gap-2.5">
          {PROFILES.map((p) => (
            <div key={p} data-space={p === "patient" ? undefined : p}>
              <button type="button" role="radio" aria-checked={p === space} onClick={() => set({ space: p })} className={cx("flex min-h-[4.75rem] w-full items-center justify-between gap-4 rounded-xl border px-5 py-3 text-left transition-colors", p === space ? "border-teal bg-panel" : "border-strong hover:border-primary")}>
                <span><span className="block text-xl font-semibold tracking-[-0.01em]">{x.items[p].name}</span><span className="block text-base text-secondary">{x.items[p].line}</span></span>
                <span aria-hidden="true" className={cx("grid size-6 shrink-0 place-items-center rounded-full border-2", p === space ? "border-teal bg-teal text-canvas" : "border-strong")}>{p === space && <Check size={14} strokeWidth={3.5} />}</span>
              </button>
              {p === space && !wide && <div className="pt-4 pb-5">{detail}</div>}
            </div>
          ))}
        </div>
        {wide && <div data-space={space === "patient" ? undefined : space}>{detail}</div>}
      </div>
    </div>
  );
}

function PlanStep() {
  const { t } = useI18n();
  const { flow, account, set, finish, look } = useAccount();
  const [all, setAll] = useState(false);
  const x = t.spaces.plan;
  const f = flow!;
  // The order stays put while the person compares, even when a choice moves them to another space
  const [mine] = useState(() => OFFER[f.space]);
  const [asks] = useState(() => !f.attested);
  const blocked = f.space === "clinician" && !f.attested;
  const list: readonly PlanId[] = all ? [...mine, ...PLAN_IDS.filter((p) => !mine.includes(p))] : mine;
  const free = f.plan === "free";
  const current = account ? planOf(account) : null;
  // Someone who already pays leaves this step without losing the plan
  const stay = f.space === "patient" && (!current || current === "free");
  const pick = (plan: PlanId) => set({ plan, ...(PLANS[plan].spaces.includes(f.space) ? {} : { space: PLANS[plan].spaces[PLANS[plan].spaces.length - 1] }) });
  return (
    <div className="mx-auto w-full max-w-[620px]" data-space={f.space === "patient" ? undefined : f.space}>
      <Head title={x.title[f.space]} body={x.body} />
      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Segmented label={x.title[f.space]} value={f.billing} onChange={(billing) => set({ billing })} options={[{ value: "monthly" as const, label: x.monthly }, { value: "yearly" as const, label: x.yearly }]} />
        <span className="text-[0.9375rem] font-medium text-teal">{x.yearly}: {x.yearlyHint}</span>
      </div>
      <div role="radiogroup" aria-label={x.title[f.space]} className="mt-4 grid gap-2.5">
        {list.map((id) => <PlanCard key={id} id={id} billing={f.billing} on={id === f.plan} onPick={() => pick(id)} note={id === current && account?.provider !== "guest" ? x.current : undefined} />)}
      </div>
      <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="mt-2 min-h-11 text-base font-medium text-secondary underline underline-offset-4 hover:text-primary">{all ? x.fewer : x.all}</button>
      {asks && f.space === "clinician" && <label className="mt-2 mb-4 flex min-h-11 items-start gap-3 text-[0.9375rem] leading-relaxed"><input type="checkbox" checked={f.attested} onChange={(e) => set({ attested: e.target.checked })} className="mt-0.5 size-5 shrink-0 accent-[var(--accent-teal)]" />{t.spaces.space.attest}</label>}
      <div className="mt-3 grid gap-2.5">
        {free ? <button type="button" className={solid} onClick={() => finish("free")}>{x.stayFree}<ArrowRight size={18} aria-hidden="true" /></button>
          : <><button type="button" className={solid} disabled={blocked} onClick={() => finish("trial")}>{x.trial}</button>
            <div className="grid grid-cols-2 gap-2.5"><button type="button" className={line} disabled={blocked} onClick={() => set({ step: "pay" })}>{x.pay}</button><button type="button" className={line} onClick={() => (stay ? finish("free") : look())}>{stay ? x.stayFree : x.look}</button></div></>}
      </div>
      <p className="mt-4 text-sm text-secondary">{x.taxes}</p>
    </div>
  );
}

function PayStep() {
  const { t } = useI18n();
  const { flow, finish } = useAccount();
  const [code, setCode] = useState("");
  const [state, setState] = useState<"none" | "ok" | "bad">("none");
  const x = t.spaces.pay;
  const f = flow!;
  const p = platform();
  // Phones pay through their store; the web pays through the local processor
  const method = p === "ios" || p === "ipados" ? x.appstore : p === "android" ? x.play : x.mercado;
  const amount = pesos(total(f.plan, f.billing));
  const every = f.billing === "yearly" ? t.spaces.plan.year : t.spaces.plan.month;
  const row = (label: string, value: string, strong = false) => <div className="flex justify-between gap-4 border-t py-3"><dt className="text-secondary">{label}</dt><dd className={cx("text-right tabular-nums", strong && "text-lg font-semibold")}>{value}</dd></div>;
  return (
    <div className="mx-auto w-full max-w-[460px]" data-space={f.space === "patient" ? undefined : f.space}>
      <Head title={x.title} body={x.body} />
      <dl className="mt-6 text-base">
        {row(t.spaces.me.plan, t.spaces.plan.plans[f.plan].name)}
        {row(x.method, method)}
        {row(x.today, state === "ok" ? "$0" : amount, true)}
        {row(x.then, `${amount} ${every}`)}
      </dl>
      <form className="border-t pt-4" onSubmit={(e) => { e.preventDefault(); setState(code.trim().toUpperCase() === FOUNDER_CODE ? "ok" : "bad"); }}>
        <label htmlFor="code" className="text-base font-medium">{x.code}</label>
        <div className="mt-1.5 flex gap-2"><input id="code" value={code} onChange={(e) => { setCode(e.target.value); setState("none"); }} aria-describedby="code-h" autoComplete="off" autoCapitalize="characters" className="h-12 min-w-0 flex-1 rounded-xl border border-strong bg-input px-4 text-base uppercase" /><Button type="submit" size="md" className="h-12" disabled={!code.trim()}>{x.apply}</Button></div>
        <p id="code-h" role="status" className={cx("mt-1.5 text-[0.9375rem]", state === "ok" ? "font-medium text-ok" : state === "bad" ? "text-warn" : "text-secondary")}>{state === "ok" ? x.codeOk(FOUNDER_MONTHS) : state === "bad" ? x.codeBad : x.codeHint}</p>
      </form>
      <button type="button" className={cx(solid, "mt-6")} onClick={() => finish(state === "ok" ? "founder" : "paid")}>{x.confirm}</button>
      <p className="mt-4 rounded-lg bg-elevated p-3.5 text-[0.9375rem] leading-relaxed">{x.notice} {x.renews}</p>
    </div>
  );
}

function Ready() {
  const { t, lang } = useI18n();
  const { flow, account, resume } = useAccount();
  const x = t.spaces.ready;
  const f = flow!;
  const date = account?.trialEnds ? new Date(account.trialEnds).toLocaleDateString({ en: "en-GB", es: "es-CL", de: "de-DE" }[lang], { day: "numeric", month: "long", year: "numeric" }) : null;
  const long = !!account?.trialEnds && account.trialEnds - Date.now() > 30 * 86_400_000;
  return (
    <div className="mx-auto w-full max-w-[460px]" data-space={f.space === "patient" ? undefined : f.space}>
      <span className="mb-5 grid size-14 place-items-center rounded-full bg-teal text-canvas" aria-hidden="true"><Check size={28} strokeWidth={3} /></span>
      <Head title={x.title(f.name)} body={date ? (long ? x.founder(date) : x.trial(date)) : x.paid} />
      <p className="mt-4 text-lg font-medium">{x.first[f.space]}</p>
      <button type="button" className={cx(solid, "mt-6")} onClick={resume}>{x.enter(t.spaces.space.items[f.space].name)}<ArrowRight size={18} aria-hidden="true" /></button>
    </div>
  );
}

const ORDER = ["account", "space", "plan", "pay"] as const;

export function Entry() {
  const { t } = useI18n();
  const { flow, close } = useAccount();
  const root = useRef<HTMLDivElement>(null);
  const step = flow?.step ?? "welcome";
  useEffect(() => { root.current?.scrollTo({ top: 0 }); }, [step]);
  const at = ORDER.indexOf(step as (typeof ORDER)[number]);
  const back = useMemo(() => {
    if (!flow || at < 0) return null;
    if (flow.inside && (step === "account" || step === "plan")) return null;
    if (step === "account" || (step === "space" && flow.provider === "guest")) return "welcome" as const;
    return ORDER[at - 1];
  }, [flow, at, step]);
  if (!flow) return null;
  if (step === "welcome") return <div data-space="entry"><Welcome /></div>;
  const body: Record<string, ReactNode> = { account: <AccountStep />, space: <SpaceStep />, plan: <PlanStep />, pay: <PayStep />, ready: <Ready /> };
  return (
    <div ref={root} className="h-dvh overflow-y-auto">
      <header className="sticky top-0 z-10 bg-canvas/95">
        <div className="mx-auto grid h-16 max-w-[1240px] grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 sm:px-8">
          <div>{back && <Button variant="ghost" size="md" className="-ml-3" onClick={() => stepBack(back)}><ArrowLeft size={18} aria-hidden="true" />{t.spaces.back}</Button>}</div>
          <p className="flex items-center gap-2 text-base font-semibold"><Mark size={22} /><span><Wordmark /></span></p>
          <div className="text-right">{flow.inside && step !== "ready" && <Button variant="ghost" size="md" className="-mr-3" onClick={close}><X size={18} aria-hidden="true" />{t.spaces.close}</Button>}</div>
        </div>
      </header>
      <main id="main" className="px-5 pt-4 pb-[max(3rem,env(safe-area-inset-bottom))] sm:px-8 sm:pt-8"><div key={step} className="step-in">{body[step]}</div></main>
    </div>
  );
}
