import type { HealthId } from "../../services/exam/health";

export const clinicEn = {
  exams: {
    title: "Exams", nav: "Exams", tabs: { files: "Exams", watch: "Watch and phone" },
    body: "Open results, reports or scans. They are read on this device and only leave it if you ask for a review.",
    open: "Open files", opening: "Opening…", accepts: "PDF, photo, text, DICOM or the ZIP of a scan disc", drop: "Drop them here",
    try: "Try an example", samples: { blood: "Blood test", scan: "MRI scan" }, sample: "Simulated example, not a real person", remove: "Close this exam", removed: "Exam closed",
    document: "Document", picture: "Picture", scan: "Scan", memory: "Files are forgotten when you close the app.",
    problems: { unreadable: "could not be read. It may be damaged.", format: "uses a format this app cannot open", empty: "has no exam inside.", locked: "is locked with a password. Save a copy without it.", large: "is too large." },
    cols: ["Test", "Result", "Printed range", "Compared"], flags: { low: "Low", high: "High", in: "In range", unknown: "Not compared" },
    outside: (n: number, all: number) => (n ? `${n} of ${all} outside the printed range` : `All ${all} inside the printed range`),
    rangeNote: "Compared with the range printed on the report itself. Being outside it is not a diagnosis.", noValues: "I found no values with a printed range. The full text is below.",
    text: "Text that would be sent", textHint: "Correct it, or delete what you do not want to share.", scrubbed: (n: number) => (n === 1 ? "I removed 1 detail that could identify you. Check the rest." : `I removed ${n} details that could identify you. Check the rest.`),
    facts: {} as Record<string, string>,
    slice: "Slice", window: "Window", level: "Level", presets: { auto: "Automatic", brain: "Brain", lung: "Lung", bone: "Bone", soft: "Soft tissue" }, preset: "Contrast",
    tools: { window: "Contrast", measure: "Measure", region: "Region", cover: "Cover" }, tool: "Tool", clear: "Clear marks",
    hints: { window: "Drag sideways for contrast, up or down for brightness. The wheel changes the slice.", measure: "Drag from one point to another.", region: "Drag to draw a region and read its mean value.", cover: "Drag over any name written on the picture. What you cover is never sent." },
    region: (mean: string, sd: string, area: string) => `Mean ${mean}, deviation ${sd}, ${area}`, noScale: "The file gives no scale, so distances are in pixels.", burned: "This picture may have a name written on it. Cover it before you send it.",
    question: "What would you like to know? (optional)", review: "Review with PhasorA", ask: { patient: "Explain this exam to me.", other: "Review this exam." },
    sendsText: "The text above is sent to the model.", sendsPictures: (n: number) => (n === 1 ? "The picture is sent to the model, without the data of the file." : `${n} slices are sent to the model as pictures, without the data of the file.`),
    noModel: "No model is connected. I can order printed values, but not interpret text or pictures.", noPictures: "The connected model does not take pictures here.",
    limit: "Language models still misread scans far more often than radiologists: 30 % against 83 % correct in a test with 50 hard cases.", limitSource: "Study", second: "Use it to understand and to prepare questions. The report of the radiologist is the one that counts.",
  },
  watch: {
    body: "Bring the data your watch keeps on the phone and compare this week with what is usual for you.",
    import: "Import file", reading: (mb: string) => `Reading… ${mb} MB`, sample: "Try an example", simulated: "Simulated example, not a real person", failed: "I found no health records in that file.",
    how: "How to get the file", steps: ["iPhone and Apple Watch: Health app, your picture, Export All Health Data. Choose the ZIP.", "Android and other brands: export your data from the app of the watch, or from Google Takeout, and choose the ZIP or CSV."],
    direct: "A direct connection needs the phone app: a website is not allowed to read Apple Health or Health Connect.",
    names: { resting: "Resting pulse", hrv: "Pulse variability", steps: "Steps", sleep: "Sleep", oxygen: "Blood oxygen", breaths: "Breathing rate", heart: "Mean pulse", systolic: "Systolic pressure", diastolic: "Diastolic pressure", weight: "Weight" } as Record<HealthId, string>,
    week: "Last 7 days", usual: "Your usual", change: { up: "Above your usual", down: "Below your usual", usual: "As usual", unknown: "More days needed to compare" },
    until: (days: number, date: string) => `${days} days, until ${date}`, range: "Period", ranges: ["30 days", "90 days", "1 year"], daily: "Each day", mean: "7-day mean",
    save: "Keep on this device", saved: "Kept on this device only", unsaved: "Forgotten when you close the app", erase: "Delete data", erased: "Watch data deleted", ask: "Ask in the chat", question: "What do these data from my watch show?",
    visit: "Add to my visit", added: "Added to your visit sheet", line: (list: string) => `Watch, mean of the last 7 days: ${list}`, item: (name: string, last: string, usual: string | null) => `${name} ${last}${usual ? ` (usual ${usual})` : ""}`,
    note: "A watch estimates. It can miss problems and raise false alarms. If you feel unwell, how you feel comes first.",
  },
  assistant: {
    title: "Assistant", body: "Write the case once and choose what you need. You decide and sign.", placeholder: "Age, sex, reason, time course, examination, medicines, results. Without names or ID numbers.", label: "Clinical case", need: "What do you need?",
    tasks: {
      order: ["Order the case", "Order this case: summary, active problems, what is missing and what cannot wait."], differential: ["Differential", "Build a prioritised differential for this case."], soap: ["Clinical note", "Write a SOAP note with these facts."],
      patient: ["Instructions for the patient", "Write the instructions for the patient in plain words."], referral: ["Referral letter", "Write a referral letter with these facts."], evidence: ["Evidence", "Which evidence and guidelines apply to this case, and how strong are they?"],
    } as Record<string, [string, string]>,
    scrubbed: (n: number) => `Identifying details removed before sending: ${n}`, empty: "Write the case or attach an exam first.", bench: "Physiology bench", noModel: "These tasks need the language model. Without it, calculators and the bench below still work.",
    calculators: "Calculators", calculator: "Calculator", source: "Source",
  },
  attach: { pictures: (n: number) => `${n} pictures`, add: "Attach an exam or picture", remove: "Remove", notice: "The model will receive these files. Check that they show no names.", gone: "Picture not kept", reading: "Reading files…" },
  cards: {
    exam: { quality: "What it allows", findings: "What can be seen", values: "Values", limits: "What cannot be judged", urgent: "Needs attention today", next: "Next", certainty: { clear: "Clear", possible: "Possible", uncertain: "Uncertain" }, ghost: "Not in the document", picture: "Read from pictures by a language model. The radiologist's report decides.", document: "Values compared by the app with the printed range. The explanation comes from a language model.", local: "Values read and compared by the app, without a language model." },
    differential: { favour: "For", against: "Against", test: "What separates it", missing: "Still to find out", redFlags: "Act now if", miss: "Must not be missed", likelihood: { high: "More likely", medium: "Possible", low: "Less likely" }, note: "Order proposed by a language model from the facts you gave." },
    note: { types: { soap: "Clinical note", referral: "Referral letter", discharge: "Discharge summary", patient: "Instructions for the patient" }, draft: "Draft", missing: "Confirm before signing", copy: "Copy", download: "Download" },
    calc: { out: (range: string) => `Outside ${range}` },
  },
};
export type ClinicDictionary = typeof clinicEn;
