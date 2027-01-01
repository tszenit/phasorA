import { isProfile, PROFILES, type Profile } from "../../data/profiles";
import type { Lang } from "../../store/types";
import { readLabs } from "../exam/labs";
import { plain } from "./safety";
import { readSymptoms } from "./triage";
import type { Attachment } from "./types";

/** One folder of /especialidades, in the Agent Skills format. */
export interface Skill {
  id: string; description: string; body: string;
  name: Record<Lang, string>; summary: Record<Lang, string>; example: Record<Lang, string>;
  spaces: Profile[];
  /** false: its official source is not loaded yet, and it says so when it answers */
  ready: boolean;
  /** Who reviewed it, or null while no health professional has */
  reviewed: string | null;
  opens: RegExp[];
}

const ORDER = ["sintomas", "examenes-laboratorio", "informes-imagenes", "medicamentos", "calculo-clinico", "caso-clinico", "evidencia", "guias-chilenas", "preparar-consulta", "resonancia-imagen", "neuroingenieria", "estudio-investigacion"];
const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const value = (raw: string): string => { const v = raw.trim(); return v.startsWith('"') ? String(JSON.parse(v)) : v; };
/** Reads the front matter these files use: plain pairs, and one level of pairs under "metadata". */
export function parseSkill(folder: string, text: string): Skill {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(text);
  if (!m) throw new Error(`${folder}: SKILL.md needs its front matter`);
  const top: Record<string, string> = {}, meta: Record<string, string> = {};
  for (const line of m[1].split(/\r?\n/)) {
    const pair = /^(\s*)([\w-]+):\s*(.*)$/.exec(line);
    if (pair?.[3]) (pair[1] ? meta : top)[pair[2]] = value(pair[3]);
  }
  const { name = "", description = "" } = top;
  if (name !== folder || name.length > 64 || !NAME.test(name)) throw new Error(`${folder}: the name must match the folder`);
  if (!description || description.length > 1024) throw new Error(`${folder}: the description needs 1 to 1024 characters`);
  const three = (key: string): Record<Lang, string> => ({ en: meta[`${key}-en`] ?? name, es: meta[`${key}-es`] ?? name, de: meta[`${key}-de`] ?? name });
  const phrase = (p: string) => new RegExp(`(?<![a-z0-9])${plain(p).trim().replace(/[.*+?^${}()|[\]\\/]/g, "\\$&").replace(/\\\*$/, "[a-z0-9]*")}(?![a-z0-9])`);
  return {
    id: name, description, body: m[2].trim(), name: three("nombre"), summary: three("resumen"), example: three("ejemplo"),
    spaces: (meta.espacios ?? "").split(/[\s,]+/).filter(isProfile), ready: meta.estado !== "en-preparacion",
    reviewed: !meta["revision-clinica"] || meta["revision-clinica"] === "pendiente" ? null : meta["revision-clinica"],
    opens: (meta["abre-con"] ?? "").split(",").map((p) => p.trim()).filter(Boolean).map(phrase),
  };
}

const files = import.meta.glob<string>("../../../especialidades/*/SKILL.md", { query: "?raw", import: "default", eager: true });
const rank = (id: string) => (ORDER.includes(id) ? ORDER.indexOf(id) : ORDER.length);
export const SKILLS: Skill[] = Object.entries(files).map(([path, text]) => parseSkill(path.split("/").at(-2)!, text)).sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id));
export const skillById = (id: string): Skill | undefined => SKILLS.find((s) => s.id === id);
export const skillsOf = (profile: Profile): Skill[] => SKILLS.filter((s) => s.spaces.includes(profile));

/** Which specialities a message opens, best first. Code decides the clear cases; the model can open the others. */
export function route(message: string, profile: Profile, attachments: Attachment[] = []): string[] {
  const text = plain(message);
  const scores = new Map<string, { n: number; at: number }>();
  for (const s of skillsOf(profile)) {
    const at = s.opens.map((r) => text.search(r)).filter((i) => i >= 0);
    if (at.length) scores.set(s.id, { n: at.length, at: Math.min(...at) });
  }
  const force = (id: string) => { if (skillById(id)?.spaces.includes(profile)) scores.set(id, { n: 100, at: 0 }); };
  const symptoms = readSymptoms(message);
  if (symptoms && (profile === "patient" || (profile === "clinician" && symptoms.symptoms[0] !== "unwell"))) force("sintomas");
  if (attachments.length) force(attachments.some((a) => a.kind === "text" && readLabs(a.text).length) ? "examenes-laboratorio" : "informes-imagenes");
  return [...scores].sort(([, a], [, b]) => b.n - a.n || a.at - b.at).slice(0, 2).map(([id]) => id);
}

/** Whether a question is about health or biomedicine, in any space. Those searches stay on trusted sites. */
export const isMedical = (message: string): boolean => PROFILES.some((p) => route(message, p).length > 0);

/** The instructions of the opened specialities, as part of the message that opened them. */
export const skillNote = (ids: string[]): string => ids.flatMap((id) => skillById(id) ?? []).map((s) => `\n\n<speciality name="${s.id}">\n${s.body}\n</speciality>`).join("");
