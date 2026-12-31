import type { Profile } from "../../data/profiles";
import type { Extra, PlanId } from "../../data/plans";
import type { Diagnosis } from "../../engines/mri/bench";

type PlanText = { name: string; who: string; features: string[] };

export interface SpacesDictionary {
  nav: { home: string; guides: string; visit: string; account: string; switch: string; practise: string };
  back: string; backTo: (p: string) => string; undo: string; continue: string; close: string; notNow: string; simulated: string;
  welcome: { title: string; body: string; create: string; signIn: string; guest: string; urgent: string; call: (n: string) => string; hero: string };
  account: { backTitle: string; backBody: string; missing: (p: string) => string; title: string; body: string; google: string; apple: string; email: string; name: string; namePlaceholder: string; notice: string; guest: string };
  space: { title: string; body: string; can: string; attest: string; choose: string; free: string; items: Record<Profile, { name: string; line: string; can: string[]; picture: string }> };
  plan: {
    title: Record<Profile, string>; body: string; monthly: string; yearly: string; yearlyHint: string; month: string; year: string; billed: (v: string) => string; free: string; trial: string; trialNote: (d: number) => string; pay: string; stayFree: string; look: string; save: (n: number) => string;
    seats: (n: number) => string; all: string; fewer: string; best: string; taxes: string; current: string; plans: Record<PlanId, PlanText>;
  };
  pay: { title: string; body: string; method: string; mercado: string; appstore: string; play: string; code: string; codeHint: string; codeOk: (m: number) => string; codeBad: string; apply: string; today: string; then: string; confirm: string; notice: string; renews: string };
  ready: { title: (n: string) => string; trial: (d: string) => string; paid: string; founder: (d: string) => string; enter: (s: string) => string; first: Record<Profile, string> };
  gate: { account: string; accountBody: string; plan: (s: string) => string; planBody: string; see: string; create: string };
  me: { stop: string; stopAsk: string; stopYes: string; keepPlan: string; stopped: string; signOutNote: string; title: string; guest: string; via: Record<string, string>; plan: string; trialUntil: (d: string) => string; renewal: string; change: string; spaces: string; enter: string; unlock: string; language: string; country: string; data: string; dataBody: string; erase: string; eraseAsk: string; eraseYes: string; signOut: string; cancel: string };
  ask: { label: string; send: string };
  patient: {
    hello: (n: string) => string; intro: string; rehearse: string; rehearseBody: string; pad: string; padHold: string; padIn: string; padOut: string; padAgain: string; left: (s: number) => string; sound: string; soundOff: string; soundNote: string;
    moved: string; still: string; result: (mm: string) => string; blurred: string; sharp: string; some: string; slider: string; image: string; visit: string; visitBody: string; visitOpen: string; urgent: string; urgentBody: string; guides: string; allGuides: string; ask: string; askAbout: string;
  };
  guides: { title: string; body: string; search: string; none: string; askChat: string };
  visit: { removed: (n: string) => string; title: string; body: string; me: string; add: string; name: string; save: string; remove: string; memory: string; kept: string; unlock: string };
  student: { hello: (n: string) => string; challenge: string; body: string; question: string; right: string; wrong: (f: string) => string; asked: string; repaired: string; next: string; lab: string; score: (a: number, n: number) => string; streak: (n: number) => string; path: string; pathBody: string; continue: string; done: string; ask: string; why: Record<Diagnosis, string>; loading: string };
  clinician: { hello: (n: string) => string; body: string; cases: Record<"lung" | "heart" | "field", { tab: string; question: string }>; start: string; now: string; reset: string; reading: string; none: string; evidence: string; limits: string; lab: string; ask: string; severity: string; severities: [string, string, string]; notice: string };
  researcher: { cleared: string; hello: (n: string) => string; body: string; system: string; parameter: string; metric: string; predict: string; up: string; down: string; same: string; run: string; running: string; held: string; failed: string; end: string; notebook: string; empty: string; cols: [string, string, string, string]; csv: string; clear: string; bench: string; benchBody: string; benchRows: [string, string, string]; benchOpen: string; ask: string; hint: string; lab: string };
}
export type { Extra };

export const spacesEn: SpacesDictionary = {
  nav: { home: "Home", guides: "Guides", visit: "My visit", account: "Account", switch: "Change space", practise: "Practise" },
  backTo: (p) => `Back to ${p}`, undo: "Undo", back: "Back", continue: "Continue", close: "Close", notNow: "Not now", simulated: "Simulated",
  welcome: {
    title: "Medicine at your level, with simulations you can move",
    body: "One space for patients, one for students, one for clinicians and one for researchers. You choose yours before you start.",
    create: "Create an account", signIn: "I already have an account", guest: "Try without an account",
    urgent: "Is it an emergency?", call: (n) => `Call ${n}`, hero: "A simulated brain image, built up wave by wave from k-space",
  },
  account: {
    backTitle: "Welcome back", backBody: "Choose how you signed in. Your spaces and data on this device come back.", missing: (p) => `There is no account for “${p}” on this device.`, title: "Create your account", body: "Your account keeps your space and your plan.",
    google: "Continue with Google", apple: "Continue with Apple", email: "Continue with email", name: "What should we call you?", namePlaceholder: "Optional",
    notice: "Prototype: sign-in is simulated. It asks for no password and sends nothing.", guest: "Try without an account",
  },
  space: {
    title: "How will you use PhasorA?", body: "Each space has its own tools, language and safety rules. You can change later.", can: "In this space", choose: "Choose this space", free: "Try it",
    attest: "I work or train in health care, and I will not enter data that identifies a patient.",
    items: {
      patient: { name: "Patient", line: "For you, or someone you care for", picture: "The same scan, still and with movement", can: ["Rehearse an MRI scan", "Read guides in plain language", "Prepare a page for your visit"] },
      student: { name: "Student", line: "Health and engineering", picture: "What went wrong in this image?", can: ["Find the fault in an image", "Learn with 12 interactive lessons", "Run the Lab and export code"] },
      clinician: { name: "Clinician", line: "Health professionals", picture: "One breath of an injured lung", can: ["Order a case and build its differential", "Review results and scans", "Adjust a ventilator on a simulated lung"] },
      researcher: { name: "Researcher", line: "Graduate students and research groups", picture: "A parameter sweep, solved here", can: ["State a prediction and test it", "Keep a notebook of experiments", "Measure models with PhasorA-Bench"] },
    },
  },
  plan: {
    title: { patient: "Start free", student: "A plan to study", clinician: "A plan for clinical work", researcher: "A plan for research" },
    body: "Try it for 14 days without a card. Emergency notices and patient guides are always free.",
    monthly: "Monthly", yearly: "Yearly", yearlyHint: "2 months free", month: "a month", year: "a year", billed: (v) => `${v} once a year`, free: "Free", trial: "Try 14 days free", trialNote: (d) => `${d} days free, no card. Then you decide.`, pay: "Subscribe now", stayFree: "Continue free", look: "Only look around", save: (n) => `Saves ${n} %`,
    seats: (n) => `${n} people`, all: "See all plans", fewer: "See fewer plans", best: "For you", taxes: "Trial prices in Chilean pesos, tax included. They may change before launch.", current: "Your plan",
    plans: {
      free: { name: "Patient", who: "To understand and prepare", features: ["Guides in plain language", "MRI rehearsal", "Open and order your results", "Visit sheet", "Emergency notice"] },
      patient_plus: { name: "Patient Plus", who: "To follow up over time", features: ["Everything in Patient", "Keep conversations and watch data on your device", "One sheet per family member", "Download your sheets"] },
      student: { name: "Student", who: "To learn by doing", features: ["Fault challenges", "12 lessons and quizzes", "Full Lab", "Code to export"] },
      clinician: { name: "Clinician", who: "An assistant for your work", features: ["Differential, notes and referrals", "Assisted reading of exams", "12 calculators with their source", "Simulated cases and evidence"] },
      researcher: { name: "Researcher", who: "To test hypotheses", features: ["Experiment bench and notebook", "Parameter sweeps", "Reproducible code", "PhasorA-Bench"] },
      academic: { name: "Academic", who: "Student and Researcher together", features: ["Everything in Student", "Everything in Researcher"] },
      lab: { name: "Laboratory", who: "For a research group", features: ["Researcher for 5 people", "One bill"] },
    },
  },
  pay: {
    title: "Confirm your subscription", body: "Check the plan before you pay.", method: "Payment method", mercado: "Mercado Pago", appstore: "App Store", play: "Google Play",
    code: "Founder code", codeHint: `For the demo, use FUNDADOR`, codeOk: (m) => `${m} months free`, codeBad: "That code does not exist", apply: "Apply", today: "Today", then: "After that",
    confirm: "Simulate payment", notice: "Prototype: nothing is charged and no card is requested.", renews: "Renews by itself. You can cancel at any time.",
  },
  ready: { title: (n) => (n ? `All set, ${n}` : "All set"), trial: (d) => `Your trial lasts until ${d}. You will not be charged.`, paid: "Your subscription is active in this prototype. Nothing was charged.", founder: (d) => `Your founder access lasts until ${d}.`, enter: (s) => `Open ${s}`,
    first: { patient: "Start by rehearsing your scan.", student: "Start by finding a fault in an image.", clinician: "Start by writing a case, without names.", researcher: "Start by testing a prediction." } },
  gate: { account: "Create an account to go on", accountBody: "The activity on the home page is open to everyone. The rest of this space needs an account.", plan: (s) => `This is part of the ${s} space`, planBody: "Try it for 14 days, without a card.", see: "See plans", create: "Create an account" },
  me: { stop: "Cancel plan", stopAsk: "You go back to the free plan now. Your data stays on this device.", stopYes: "Yes, cancel", keepPlan: "Keep my plan", stopped: "Plan cancelled. You are on the free plan.", signOutNote: "Signing out keeps them here for when you come back.", title: "Your account", guest: "Without an account", via: { google: "Google account, simulated", apple: "Apple account, simulated", email: "Email account, simulated", guest: "Nothing is kept under a name" }, plan: "Plan", trialUntil: (d) => `Free until ${d}`, renewal: "Active, with no real charge", change: "Change plan", spaces: "Spaces", enter: "Open", unlock: "Unlock", language: "Language", country: "Country for emergency numbers", data: "Your data", dataBody: "Everything stays on this device. Deleting it cannot be undone.", erase: "Delete my data", eraseAsk: "Delete your account, conversations, sheets and progress from this device?", eraseYes: "Yes, delete everything", signOut: "Sign out", cancel: "Cancel" },
  ask: { label: "Ask the chat", send: "Ask" },
  patient: {
    hello: (n) => (n ? `Hello, ${n}` : "Hello"), intro: "What would you like to prepare today?",
    rehearse: "Rehearse your MRI scan", rehearseBody: "In the scanner you need to stay very still. Hold the circle for 15 seconds without moving, and see how your picture would turn out.",
    pad: "Hold here", padHold: "Do not move", padIn: "Breathe in", padOut: "Breathe out slowly", padAgain: "Try again", left: (s) => `${s} s`, sound: "Hear the noise", soundOff: "Stop the noise", soundNote: "An imitation. The real scanner is much louder, so you get ear protection.",
    moved: "With movement", still: "Without movement", result: (mm) => `You moved about ${mm} mm`, sharp: "The picture is sharp. This is what the team needs.", some: "The picture starts to show doubles. It may still be useful.", blurred: "The picture shows doubles, and the team might have to repeat it.", slider: "Or move the head yourself", image: "Simulated brain image",
    visit: "Prepare your visit", visitBody: "Write down what is happening to you and what you want to ask. You take one page with you.", visitOpen: "Fill in my page",
    urgent: "Is it an emergency?", urgentBody: "Do not wait for an answer here.", guides: "Guides", allGuides: "See all guides", ask: "Write your question in your own words", askAbout: "Ask about this",
  },
  guides: { title: "Guides", body: "Short explanations, each with its source.", search: "Search a test or a word", none: "No guide mentions that. You can ask in the chat.", askChat: "Ask the chat" },
  visit: { removed: (n) => `Sheet of ${n} deleted`, title: "My visit", body: "One page to take to your appointment.", me: "Me", add: "Add a person", name: "Name or relationship", save: "Add", remove: "Remove", memory: "This page is lost when you close the app.", kept: "Kept only on this device.", unlock: "Keep and add family" },
  student: {
    hello: (n) => (n ? `Your turn, ${n}` : "Your turn"), challenge: "What went wrong in this scan?", body: "Look at the image and choose. The simulator then repairs it.", question: "The fault is", right: "Correct", wrong: (f) => `It was: ${f}`, asked: "As acquired", repaired: "Repaired", next: "Next image", lab: "Open in the Lab",
    score: (a, n) => `${a} of ${n} correct`, streak: (n) => `${n} in a row`, path: "Your lessons", pathBody: "Each one has something to move and a question at the end.", continue: "Continue", done: "Completed", ask: "Ask about a concept, or ask for a simulation", loading: "Loading the image…",
    why: {
      aliasing: "Too few samples were measured. What is missing folds or streaks over the image.", motion: "The patient moved. Pieces measured at different moments no longer fit, and doubles appear.", noise: "Too few averages. Random grain covers the detail.", flip: "The flip angle was wrong, so the tissues give the wrong signal and contrast.", te: "The echo time was wrong, so contrast or signal is lost.",
      lambda_high: "Too much regularisation. The image looks smooth, as if painted, and fine detail disappears.", lambda_low: "Too little regularisation. Noise and undersampling artefacts stay in.", matrix: "The matrix was too coarse. Each pixel covers too much tissue and edges look blocky or blurred.", none: "Nothing was wrong. Recognising a good scan also counts.",
    },
  },
  clinician: {
    hello: (n) => (n ? `Case bench, ${n}` : "Case bench"), body: "Change one setting and compare with the starting point. Simulated physiology, not a patient.",
    cases: { lung: { tab: "Ventilation", question: "Injured lung: how much does each breath stretch the part that is still open?" }, heart: { tab: "Heart", question: "Weak heart: what changes with contractility and what with filling?" }, field: { tab: "Low-field MRI", question: "At 0.55 T, how much scan time does it take to recover the contrast?" } },
    start: "Start", now: "Now", reset: "Back to the start", reading: "What the physical rules say", none: "No rule is triggered with these values.", evidence: "Evidence", limits: "Limits", lab: "Open in the Lab", ask: "Ask a clinical or technical question, without identifying data", severity: "Open lung", severities: ["Healthy", "Moderate", "Severe"], notice: "Not for treatment decisions.",
  },
  researcher: {
    cleared: "Notebook emptied", hello: (n) => (n ? `Experiment bench, ${n}` : "Experiment bench"), body: "Say what you expect before you look at the result.", system: "System", parameter: "If I raise", metric: "then this", predict: "will", up: "Rise", down: "Fall", same: "Stay the same", run: "Test it", running: "Simulating…", held: "The simulator agrees", failed: "The simulator disagrees", end: "From the lowest to the highest value",
    notebook: "Notebook", empty: "Your experiments will be listed here, right or wrong.", cols: ["Experiment", "Prediction", "Result", ""], csv: "Download CSV", clear: "Clear", bench: "PhasorA-Bench", benchBody: "Share of 88 faulty scans repaired", benchRows: ["Random guess", "Always the same two changes", "Statistical rules"], benchOpen: "Open the benchmark", ask: "Describe the artefact, the hypothesis or the experiment", hint: "Digital phantoms and simplified physics: evidence about the model, not about patients.", lab: "Open in the Lab",
  },
};
