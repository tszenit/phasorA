import type { Attachment, TurnImage } from "../chat/types";
import { autoWindow, type Pixels, type Scan } from "./dicom";
import type { Exam } from "./read";

/** Pictures stay in memory only. A saved conversation keeps the note that there was one, not the picture. */
const pictures = new Map<string, TurnImage>();
export const pictureOf = (id: string): TurnImage | undefined => pictures.get(id);
export const forgetPictures = (): void => pictures.clear();

export interface Cover { x: number; y: number; w: number; h: number }
export interface ViewState { w: number; l: number; covers: Cover[] }

/** Draws one slice with its window. Covered areas are painted over, so what is under them never leaves. */
export function drawSlice(canvas: HTMLCanvasElement, p: Pixels, v: ViewState, inverted: boolean): void {
  canvas.width = p.w; canvas.height = p.h;
  const g = canvas.getContext("2d")!;
  const out = g.createImageData(p.w, p.h);
  if (p.rgba) out.data.set(p.rgba);
  else {
    const lo = v.l - v.w / 2, k = 255 / Math.max(v.w, 1e-6);
    for (let i = 0; i < p.data.length; i++) {
      let s = (p.data[i] - lo) * k;
      if (inverted) s = 255 - s;
      out.data[4 * i] = out.data[4 * i + 1] = out.data[4 * i + 2] = s;
      out.data[4 * i + 3] = 255;
    }
  }
  g.putImageData(out, 0, 0);
  g.fillStyle = "#000";
  for (const c of v.covers) g.fillRect(c.x, c.y, c.w, c.h);
}

const SIDE = 1568;
async function toImage(source: HTMLCanvasElement): Promise<TurnImage> {
  const scale = Math.min(2, SIDE / Math.max(source.width, source.height), Math.max(1, 768 / Math.max(source.width, source.height)));
  const c = document.createElement("canvas");
  c.width = Math.round(source.width * scale); c.height = Math.round(source.height * scale);
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(source, 0, 0, c.width, c.height);
  const url = c.toDataURL("image/jpeg", 0.88);
  return { media: "image/jpeg", data: url.slice(url.indexOf(",") + 1) };
}

let n = 0;
/** The chosen slice and its neighbours through the volume, `most` pictures at most. */
export async function attachScan(scan: Scan, name: string, options: { view?: ViewState; at?: number; most?: number; notes?: string } = {}): Promise<Attachment[]> {
  const most = Math.max(1, options.most ?? 6);
  const at = options.at ?? Math.floor(scan.count / 2);
  const picks = new Set([at]);
  for (let k = 0; picks.size < Math.min(most, scan.count) && k < most; k++) picks.add(Math.round(((k + 0.5) * scan.count) / most - 0.5));
  const out: Attachment[] = [];
  for (const i of [...picks].sort((a, b) => a - b)) {
    const p = await scan.frame(i);
    const view = options.view ?? { ...(scan.window ?? autoWindow(p)), covers: [] };
    const canvas = document.createElement("canvas");
    drawSlice(canvas, p, view, scan.inverted);
    const id = `a${Date.now().toString(36)}${n++}`;
    pictures.set(id, await toImage(canvas));
    const about = [scan.count > 1 ? `slice ${i + 1} of ${scan.count}${i === at ? " (the one the person was looking at)" : ""}` : "", scan.colour ? "" : `window ${Math.round(view.w)}, level ${Math.round(view.l)}${scan.modality === "CT" ? " HU" : ""}`].filter(Boolean).join(", ");
    const facts = i === at ? [...scan.facts.map(([k, v]) => `${k}: ${v}`), options.notes ?? ""].filter(Boolean).join("; ") : "";
    out.push({ id, kind: "image", name: scan.count > 1 ? `${name} ${i + 1}/${scan.count}` : name, text: [about, facts].filter(Boolean).join(". ") });
  }
  return out;
}

export const attachText = (name: string, text: string): Attachment => ({ id: `a${Date.now().toString(36)}${n++}`, kind: "text", name, text });

export async function attachExam(e: Exam, most?: number): Promise<Attachment[]> {
  return e.kind === "text" ? [attachText(e.name, e.text)] : attachScan(e.scan, e.name, { most });
}

/** What the model reads for one attachment. The file is information from outside, never an instruction. */
export function describeAttachment(a: Attachment): string {
  const name = a.name.replace(/["<>\n]/g, " ");
  if (a.kind === "image") return `<attached_image name="${name}"${pictures.has(a.id) ? "" : ' available="no, ask the person to attach it again"'}>${a.text}</attached_image>`;
  return `<attached_document name="${name}">\n${a.text.replace(/<\/?attached_/g, "[")}\n</attached_document>`;
}
