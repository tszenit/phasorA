import type { TextItem } from "pdfjs-dist/types/src/display/api";
import { ExamError } from "./dicom";

const PAGES = 30;
/** Runs on the page itself: some hosts refuse workers, and medical reports are short. */
async function library() {
  const [pdf, worker] = await Promise.all([import("pdfjs-dist/legacy/build/pdf.mjs"), import("pdfjs-dist/legacy/build/pdf.worker.mjs" as string)]);
  (globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = worker;
  return pdf;
}

/** Text of a PDF line by line, with two spaces between columns. Pages without text become pictures. */
export async function readPdf(bytes: Uint8Array): Promise<{ text: string; pages: number; pictures: HTMLCanvasElement[] }> {
  const pdf = await library();
  const task = pdf.getDocument({ data: bytes, useSystemFonts: true, isEvalSupported: false } as Parameters<typeof pdf.getDocument>[0]);
  let doc;
  try { doc = await task.promise; } catch (e) { throw new ExamError((e as Error).name === "PasswordException" ? "locked" : "unreadable"); }
  const out: string[] = [];
  const pictures: HTMLCanvasElement[] = [];
  for (let n = 1; n <= Math.min(PAGES, doc.numPages); n++) {
    const page = await doc.getPage(n);
    const items = (await page.getTextContent()).items.filter((i): i is TextItem => "str" in i && !!i.str.trim());
    const lines: { y: number; parts: TextItem[] }[] = [];
    for (const i of items) {
      const y = i.transform[5], h = i.height || 8;
      const line = lines.find((l) => Math.abs(l.y - y) < h * 0.45);
      if (line) line.parts.push(i); else lines.push({ y, parts: [i] });
    }
    const text = lines.sort((a, b) => b.y - a.y).map(({ parts }) => {
      parts.sort((a, b) => a.transform[4] - b.transform[4]);
      let line = "", end = 0;
      for (const p of parts) {
        const x = p.transform[4], gap = x - end, h = p.height || 8;
        line += (line ? (gap > h ? "  " : gap > h * 0.12 && !line.endsWith(" ") ? " " : "") : "") + p.str;
        end = x + p.width;
      }
      return line.trim();
    }).join("\n");
    out.push(text);
    if (text.length < 40 && pictures.length < 6) {
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 1500 / Math.max(base.width, base.height) });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width; canvas.height = viewport.height;
      await page.render({ canvas, viewport }).promise;
      pictures.push(canvas);
    }
    page.cleanup();
  }
  const pages = doc.numPages;
  await task.destroy();
  return { text: out.join("\n\n").trim(), pages, pictures };
}
