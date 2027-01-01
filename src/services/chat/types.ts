import type { CalcInput } from "../../data/calculators";
import type { DemoId } from "../../data/guides";
import type { Profile, ToolName } from "../../data/profiles";
import type { SignId } from "../../data/symptoms";
import type { ReconMethod } from "../../engines/mri/types";
import type { Discipline, Lang, Params } from "../../store/types";

/** One simulator setting: everything needed to reproduce it. */
export type Setting = { [K in Discipline]: { discipline: K; params: Params[K]; method: ReconMethod } }[Discipline];
export type MetricId = "psnr" | "ssim" | "nrmse" | "cnr" | "scanTime" | "snr" | "accuracy" | "ef" | "edp" | "strokeVolume" | "peakStress" | "driving" | "power" | "strain" | "plateau";
export type Expectation = "increase" | "decrease" | "no_change";
export type LibraryKind = "guide" | "lesson" | "model" | "application";

export interface Paper { title: string; authors: string; year: string; journal: string; url: string; preprint: boolean }
export interface QuizQuestion { prompt: string; options: string[]; answer: number; why: string }
export interface VisitSheet { reason: string; since: string; details: string[]; history: string[]; medicines: string[]; questions: string[] }
export interface Finding { claim: string; mechanism: string; operator: string; falsifier: string; unverified: string[]; confidence: number }

/** Something the person attached. Text is kept without identifiers; pictures live in memory only, under the same id. */
export interface Attachment { id: string; kind: "text" | "image"; name: string; text: string }
export interface TurnImage { media: "image/jpeg"; /** base64 */ data: string }

export type Certainty = "clear" | "possible" | "uncertain";
export interface ExamValue { name: string; value: string; unit: string; range: string; /** Computed here from the printed range, never by the model */ flag: "low" | "high" | "in" | "unknown"; meaning: string; /** The number is really in the document */ found: boolean }
export interface ExamReview { what: string; quality: string; findings: { text: string; where: string; certainty: Certainty; why: string }[]; values: ExamValue[]; limits: string[]; urgent: string; next: string[]; /** Read from a picture by a language model */ fromImage: boolean; /** Ordered without a language model */ local?: boolean }
export interface Differential { summary: string; items: { name: string; likelihood: "high" | "medium" | "low"; mustNotMiss: boolean; favour: string[]; against: string[]; test: string }[]; missing: string[]; redFlags: string[] }
export interface Note { type: "soap" | "referral" | "discharge" | "patient"; title: string; sections: { heading: string; text: string }[]; missing: string[] }

/** Fixed questions about a symptom, asked when no language model is there to ask them. */
export interface Triage { symptoms: string[]; temperature?: number; child: boolean; /** The person's own words, for the appointment sheet */ said: string; signs: SignId[]; done: boolean; sheet?: VisitSheet }

/** What the person sees. Plain data, so it can be saved and drawn again from the simulator. */
export type Card =
  | { kind: "run"; setting: Setting }
  | { kind: "compare"; before: Setting; after: Setting; metric: MetricId; values: [number, number]; expect?: Expectation; held?: boolean; demo?: DemoId; finding?: Finding }
  | { kind: "sweep"; setting: Setting; parameter: string; metric: MetricId; points: { x: number; y: number }[] }
  | { kind: "script"; setting: Setting; index: number }
  | { kind: "library"; hits: { kind: LibraryKind; id: string }[] }
  | { kind: "papers"; query: string; items: Paper[] }
  | { kind: "quiz"; questions: QuizQuestion[] }
  | { kind: "visit"; sheet: VisitSheet }
  | { kind: "exam"; review: ExamReview }
  | { kind: "differential"; differential: Differential }
  | { kind: "note"; note: Note }
  | { kind: "calc"; id: string; values: CalcInput }
  | { kind: "triage"; triage: Triage }
  /** Something to remember: saved only when the person says so */
  | { kind: "memory"; text: string; state: "ask" | "saved" | "no" | "secret" | "patient"; id?: string }
  /** The list of what is saved, always as it is now */
  | { kind: "memories" };

export type Block =
  | { type: "text"; text: string }
  | { type: "tool"; id: string; name: ToolName; status: "running" | "done" | "error"; card?: Card; error?: string; output?: string };

export type Source = "preview" | "server" | "local";
/** `ids` are the DOIs and PMIDs written in what the search returned, so the ones in the answer can be checked against them */
export interface WebSource { title: string; url: string; ids?: string[] }

export interface Message {
  id: string;
  role: "user" | "assistant";
  blocks: Block[];
  attachments?: Attachment[];
  /** Raised by the screen that runs before the model */
  flags?: string[];
  /** When and where it was written: the model is told both */
  at?: number;
  zone?: string;
  /** Specialities this message opened */
  opened?: string[];
  /** It needs recent facts, and whether the search was there for it */
  fresh?: "on" | "off";
  source?: Source;
  sources?: WebSource[];
  /** References in the answer that no tool returned */
  unchecked?: string[];
  error?: ChatError;
  /** Answered by code alone: the time, a date, a sum or the memory */
  exact?: boolean;
  /** The model failed and the fixed rules answered instead */
  rules?: boolean;
  /** The answer hit the length limit */
  truncated?: boolean;
  /** Server mode: the exact turns exchanged with the model, replayed unchanged */
  turns?: Turn[];
}
export type ChatError = "network" | "limited" | "access" | "refused" | "session" | "large" | "stopped" | "failed";

export interface Conversation { id: string; title: string; profile: Profile; lang: Lang; created: number; updated: number; messages: Message[] }

export interface ToolCall { id: string; name: string; input: unknown }
export type Turn =
  | { role: "user"; text: string; images?: TurnImage[] }
  | { role: "assistant"; text: string; calls: ToolCall[]; raw?: unknown }
  | { role: "tool"; results: { id: string; output: string; failed?: boolean }[] };

export const textOf = (m: Message): string => m.blocks.filter((b) => b.type === "text").map((b) => b.text).join("\n\n").trim();
