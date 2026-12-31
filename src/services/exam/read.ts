import { ExamError, isDicom, readItem, toScans, type Scan } from "./dicom";
import { readLabs, type LabRow } from "./labs";
import { scrub } from "./scrub";
import { openZip } from "./zip";

export type Exam =
  | { id: string; kind: "text"; name: string; text: string; removed: number; labs: LabRow[]; sample?: boolean }
  | { id: string; kind: "scan"; name: string; scan: Scan; sample?: boolean };
export interface Problem { name: string; code: ExamError["code"]; detail: string }

const TEXT = /\.(txt|csv|tsv|md|json|xml|hl7|rtf)$/i;
const MAX = 1_500_000_000, MAX_TEXT = 60_000;
const newId = () => `x${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const head = async (f: Blob, n = 160) => new Uint8Array(await f.slice(0, n).arrayBuffer());
/** A file name often carries the name of the person */
const label = (kind: string, n: number) => `${kind}${n > 0 ? ` ${n + 1}` : ""}`;

export function textExam(raw: string, name: string, sample = false): Extract<Exam, { kind: "text" }> {
  const { text, removed } = scrub(raw.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_TEXT));
  return { id: newId(), kind: "text", name, text, removed, labs: readLabs(text), ...(sample ? { sample } : {}) };
}

/** A photo or a rendered page, handled like a one-slice scan. */
export function pictureScan(canvas: HTMLCanvasElement, name: string): Scan {
  const { width: w, height: h } = canvas;
  const rgba = canvas.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, w, h).data;
  const data = new Float32Array(w * h);
  for (let i = 0; i < data.length; i++) data[i] = 0.299 * rgba[4 * i] + 0.587 * rgba[4 * i + 1] + 0.114 * rgba[4 * i + 2];
  return { id: newId(), name, modality: "", facts: [], count: 1, spacing: null, window: null, inverted: false, colour: true, burned: true, frame: async () => ({ w, h, data, rgba }) };
}

async function picture(file: Blob): Promise<HTMLCanvasElement> {
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new ExamError("format", file.type.split("/")[1] ?? ""); }
  const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement("canvas");
  // Drawing it again also drops what the camera wrote in the file, such as the place
  c.width = Math.max(1, Math.round(bitmap.width * scale)); c.height = Math.max(1, Math.round(bitmap.height * scale));
  c.getContext("2d")!.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  return c;
}

export interface Names { document: string; picture: string; scan: string }

/** Opens whatever the person chose: PDF, photos, text, DICOM files or a zip with them. Nothing leaves the device. */
export async function readFiles(files: File[], names: Names): Promise<{ exams: Exam[]; problems: Problem[] }> {
  const exams: Exam[] = [], problems: Problem[] = [];
  const slices: NonNullable<ReturnType<typeof readItem>>[] = [];
  let docs = 0, pics = 0, broken = 0;
  const one = async (file: Blob, name: string, depth: number): Promise<void> => {
    if (file.size > MAX) throw new ExamError("large");
    if (!file.size) throw new ExamError("empty");
    const b = await head(file);
    if (b[0] === 0x50 && b[1] === 0x4b && depth === 0) {
      let found = 0;
      for (const e of (await openZip(file).catch(() => { throw new ExamError("unreadable"); })).filter((x) => x.size > 0 && x.size < 300_000_000).slice(0, 4000)) {
        try {
          const inner = new Blob([await e.bytes()]);
          const start = await head(inner);
          // A scan disc is full of programs and pages: only exams are taken out of it
          if (!isDicom(start) && !(start[0] === 0x25 && start[1] === 0x50) && !/\.(jpe?g|png|webp)$/i.test(e.name)) continue;
          await one(inner, e.name, 1);
          found++;
        } catch { broken++; }
      }
      if (!found) throw new ExamError("empty");
      return;
    }
    if (isDicom(b)) {
      const item = readItem(new Uint8Array(await file.arrayBuffer()));
      if (item) slices.push(item); else if (!depth) throw new ExamError("empty");
      return;
    }
    if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) {
      const { readPdf } = await import("./pdf");
      const { text, pictures } = await readPdf(new Uint8Array(await file.arrayBuffer()));
      if (text.length >= 40) exams.push(textExam(text, label(names.document, docs++)));
      for (const p of pictures) exams.push({ id: newId(), kind: "scan", name: label(names.picture, pics), scan: pictureScan(p, label(names.picture, pics++)) });
      if (text.length < 40 && !pictures.length) throw new ExamError("empty");
      return;
    }
    if (file.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i.test(name)) {
      const n = label(names.picture, pics++);
      exams.push({ id: newId(), kind: "scan", name: n, scan: pictureScan(await picture(file), n) });
      return;
    }
    if (TEXT.test(name) || file.type.startsWith("text/")) {
      if (file.size > 5_000_000) throw new ExamError("large");
      const text = await file.text();
      if (!text.trim()) throw new ExamError("empty");
      exams.push(textExam(text, label(names.document, docs++)));
      return;
    }
    // Old scanners write files without the usual header
    let item: ReturnType<typeof readItem> = null;
    try { item = readItem(new Uint8Array(await file.arrayBuffer())); } catch { /* not one of those either */ }
    if (!item) throw new ExamError("format", /\.\w{1,6}$/.exec(name)?.[0] ?? "");
    slices.push(item);
  };
  for (const f of files) {
    try { await one(f, f.name, 0); } catch (e) { problems.push({ name: f.name, code: e instanceof ExamError ? e.code : "unreadable", detail: e instanceof ExamError ? e.detail : "" }); }
  }
  if (slices.length) {
    for (const scan of toScans(slices, (m, n) => label([names.scan, m].filter(Boolean).join(" "), n))) {
      // One picture decoded now tells whether the format can be shown at all
      try { await scan.frame(Math.floor(scan.count / 2)); exams.push({ id: scan.id, kind: "scan", name: scan.name, scan }); } catch (e) { problems.push({ name: scan.name, code: e instanceof ExamError ? e.code : "unreadable", detail: e instanceof ExamError ? e.detail : "" }); }
    }
  }
  if (broken && !exams.length && !problems.length) problems.push({ name: files[0]?.name ?? "", code: "unreadable", detail: "" });
  return { exams, problems };
}
