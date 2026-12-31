import dicomParser, { type DataSet } from "dicom-parser";

/** One decoded picture. `data` holds real values (Hounsfield units in CT); `rgba` replaces it in colour pictures. */
export interface Pixels { w: number; h: number; data: Float32Array; rgba?: Uint8ClampedArray }
export interface Scan {
  id: string;
  name: string;
  modality: string;
  /** Technical facts only. Names, dates and numbers of the person are never read out of the file. */
  facts: [string, string][];
  count: number;
  /** Millimetres per pixel, down and across */
  spacing: [number, number] | null;
  window: { w: number; l: number } | null;
  /** Lower values shown brighter (MONOCHROME1) */
  inverted: boolean;
  colour: boolean;
  /** The file says that text may be written on the picture */
  burned: boolean;
  frame(i: number): Promise<Pixels>;
}
export class ExamError extends Error {
  constructor(readonly code: "unreadable" | "format" | "empty" | "locked" | "large", readonly detail = "") { super(`${code} ${detail}`); }
}

const NATIVE = ["1.2.840.10008.1.2", "1.2.840.10008.1.2.1"];
const BASELINE = "1.2.840.10008.1.2.4.50";
const LOSSLESS = ["1.2.840.10008.1.2.4.57", "1.2.840.10008.1.2.4.70"];
const RLE = "1.2.840.10008.1.2.5";
const NAMES: Record<string, string> = {
  "1.2.840.10008.1.2.2": "Big Endian", "1.2.840.10008.1.2.1.99": "Deflated", "1.2.840.10008.1.2.4.51": "JPEG 12 bit", "1.2.840.10008.1.2.4.80": "JPEG-LS", "1.2.840.10008.1.2.4.81": "JPEG-LS",
  "1.2.840.10008.1.2.4.90": "JPEG 2000", "1.2.840.10008.1.2.4.91": "JPEG 2000", "1.2.840.10008.1.2.4.201": "HTJ2K", "1.2.840.10008.1.2.4.202": "HTJ2K", "1.2.840.10008.1.2.4.203": "HTJ2K",
};

interface Item { set: DataSet; syntax: string; w: number; h: number; frames: number; series: string; order: number; position: number }

const num = (d: DataSet, tag: string, i = 0): number | undefined => {
  const v = d.floatString(tag, i);
  return v === undefined || !Number.isFinite(v) ? undefined : v;
};

export const isDicom = (b: Uint8Array): boolean => b.length > 132 && b[128] === 68 && b[129] === 73 && b[130] === 67 && b[131] === 77;

export function readItem(bytes: Uint8Array): Item | null {
  let set: DataSet;
  try { set = dicomParser.parseDicom(bytes); } catch { throw new ExamError("unreadable"); }
  const h = set.uint16("x00280010") ?? 0, w = set.uint16("x00280011") ?? 0;
  if (!w || !h || !set.elements.x7fe00010) return null; // reports and directories inside a disc
  const at = [0, 1, 2].map((i) => num(set, "x00200032", i) ?? 0);
  const o = [0, 1, 2, 3, 4, 5].map((i) => num(set, "x00200037", i) ?? 0);
  const normal = [o[1] * o[5] - o[2] * o[4], o[2] * o[3] - o[0] * o[5], o[0] * o[4] - o[1] * o[3]];
  return {
    set, w, h, syntax: set.string("x00020010") ?? NATIVE[0], frames: Math.max(1, set.intString("x00280008") ?? 1),
    series: `${set.string("x0020000e") ?? ""}/${w}x${h}`, order: set.intString("x00200013") ?? 0, position: at[0] * normal[0] + at[1] * normal[1] + at[2] * normal[2],
  };
}

function unpackRle(src: Uint8Array, size: number, bytesPer: number): Uint8Array {
  const d = new DataView(src.buffer, src.byteOffset, src.byteLength);
  const segments = d.getUint32(0, true);
  const out = new Uint8Array(size * segments);
  for (let s = 0; s < segments; s++) {
    let p = d.getUint32(4 + 4 * s, true);
    const end = s + 1 < segments ? d.getUint32(8 + 4 * s, true) : src.length;
    // Segments hold the most significant byte first, one colour after another
    const sample = Math.floor(s / bytesPer), byte = bytesPer - 1 - (s % bytesPer), step = segments;
    let q = sample * bytesPer + byte;
    while (p < end && q < out.length) {
      const n = (src[p++] << 24) >> 24;
      if (n >= 0) for (let i = 0; i <= n && q < out.length; i++, q += step) out[q] = src[p++];
      else if (n !== -128) { const v = src[p++]; for (let i = 0; i < 1 - n && q < out.length; i++, q += step) out[q] = v; }
    }
  }
  return out;
}

function encapsulated(set: DataSet, frame: number, frames: number): Uint8Array {
  const el = set.elements.x7fe00010;
  const parts = el.fragments ?? [];
  if (frames === 1) return dicomParser.readEncapsulatedPixelDataFromFragments(set, el, 0, parts.length) as Uint8Array;
  if (el.basicOffsetTable?.length) return dicomParser.readEncapsulatedImageFrame(set, el, frame) as Uint8Array;
  if (parts.length === frames) return dicomParser.readEncapsulatedPixelDataFromFragments(set, el, frame) as Uint8Array;
  return dicomParser.readEncapsulatedImageFrame(set, el, frame, dicomParser.createJPEGBasicOffsetTable(set, el)) as Uint8Array;
}

async function decode(item: Item, frame: number): Promise<Pixels> {
  const { set, w, h, syntax, frames } = item;
  const size = w * h;
  const bits = set.uint16("x00280100") ?? 16, stored = set.uint16("x00280101") ?? bits;
  const signed = set.uint16("x00280103") === 1;
  const samples = set.uint16("x00280002") ?? 1;
  const slope = num(set, "x00281053") ?? 1, shift = num(set, "x00281052") ?? 0;
  const photometric = (set.string("x00280004") ?? "").trim();
  const bytesPer = Math.ceil(bits / 8);
  const el = set.elements.x7fe00010;
  const data = new Float32Array(size);

  if (syntax === BASELINE) {
    const jpeg = encapsulated(set, frame, frames);
    const bitmap = await createImageBitmap(new Blob([jpeg as BlobPart], { type: "image/jpeg" }));
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(bitmap, 0, 0, w, h);
    const { data: rgba } = g.getImageData(0, 0, w, h);
    for (let i = 0; i < size; i++) data[i] = rgba[4 * i] * slope + shift;
    return samples === 3 ? { w, h, data, rgba } : { w, h, data };
  }

  let raw: Uint8Array;
  let little = true;
  if (NATIVE.includes(syntax)) {
    const length = size * samples * bytesPer;
    raw = new Uint8Array(set.byteArray.buffer, set.byteArray.byteOffset + el.dataOffset + frame * length, Math.min(length, Math.max(0, el.length - frame * length)));
    if (raw.length < length) throw new ExamError("unreadable");
  } else if (LOSSLESS.includes(syntax)) {
    const { Decoder } = await import("jpeg-lossless-decoder-js");
    const packed = encapsulated(set, frame, frames);
    const out = new Decoder().decompress(packed.slice().buffer as ArrayBuffer) as ArrayBuffer;
    raw = new Uint8Array(out);
    little = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
  } else if (syntax === RLE) {
    raw = unpackRle(encapsulated(set, frame, frames), size, bytesPer);
  } else throw new ExamError("format", NAMES[syntax] ?? syntax);

  if (samples === 3) {
    if (bytesPer !== 1) throw new ExamError("format", "RGB 16 bit");
    const planar = set.uint16("x00280006") === 1 && syntax !== RLE;
    const ybr = photometric.startsWith("YBR_FULL") && photometric !== "YBR_FULL_422";
    if (photometric === "YBR_FULL_422" && NATIVE.includes(syntax)) throw new ExamError("format", photometric);
    const rgba = new Uint8ClampedArray(size * 4);
    for (let i = 0; i < size; i++) {
      const [a, b, c] = planar ? [raw[i], raw[i + size], raw[i + 2 * size]] : [raw[3 * i], raw[3 * i + 1], raw[3 * i + 2]];
      rgba[4 * i] = ybr ? a + 1.402 * (c - 128) : a;
      rgba[4 * i + 1] = ybr ? a - 0.344136 * (b - 128) - 0.714136 * (c - 128) : b;
      rgba[4 * i + 2] = ybr ? a + 1.772 * (b - 128) : c;
      rgba[4 * i + 3] = 255;
      data[i] = rgba[4 * i];
    }
    return { w, h, data, rgba };
  }
  if (photometric === "PALETTE COLOR") throw new ExamError("format", photometric);
  if (bits !== 8 && bits !== 16) throw new ExamError("format", `${bits} bit`);
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const high = (set.uint16("x00280102") ?? stored - 1) + 1 - stored;
  const mask = 2 ** stored - 1, sign = 2 ** (stored - 1);
  for (let i = 0; i < size; i++) {
    let v = bits === 8 ? raw[i] : view.getUint16(2 * i, little);
    v = (v >> high) & mask;
    if (signed && v & sign) v -= mask + 1;
    data[i] = v * slope + shift;
  }
  return { w, h, data };
}

const FACTS: [string, string, string?][] = [
  ["x00080060", "Modality"], ["x00180015", "Body part"], ["x00180020", "Sequence"], ["x00180050", "Slice thickness", "mm"], ["x00180060", "Tube voltage", "kVp"], ["x00181151", "Tube current", "mA"],
  ["x00180087", "Field", "T"], ["x00180080", "TR", "ms"], ["x00180081", "TE", "ms"], ["x00181314", "Flip angle", "°"], ["x00185101", "View"], ["x00181210", "Kernel"],
];

/** Groups files into series and orders the slices. Descriptions typed by a person are left out: they can hold names. */
export function toScans(items: Item[], label: (modality: string, n: number) => string): Scan[] {
  const groups = new Map<string, Item[]>();
  for (const i of items) groups.set(i.series, [...(groups.get(i.series) ?? []), i]);
  return [...groups.values()].map((group, n): Scan => {
    group.sort((a, b) => (Math.abs(a.position - b.position) > 1e-3 ? a.position - b.position : a.order - b.order));
    const first = group[0], set = group[Math.floor(group.length / 2)].set;
    const frames = group.flatMap((item) => Array.from({ length: item.frames }, (_, frame) => ({ item, frame })));
    const ready = new Map<number, Promise<Pixels>>();
    const modality = (set.string("x00080060") ?? "").trim();
    const row = num(set, "x00280030", 0) ?? num(set, "x00181164", 0), col = num(set, "x00280030", 1) ?? num(set, "x00181164", 1);
    const w = num(set, "x00281051"), l = num(set, "x00281050");
    return {
      id: `s${Date.now().toString(36)}${n}${Math.random().toString(36).slice(2, 5)}`, name: label(modality, n), modality, count: frames.length,
      facts: [...FACTS.flatMap(([tag, name, unit]): [string, string][] => {
        const v = set.string(tag)?.trim();
        // Numbers and short codes only
        return v && /^[\w .,/\\+-]{1,24}$/.test(v) ? [[name, unit ? `${Number(v) ? Number(Number(v).toPrecision(4)) : v} ${unit}` : v]] : [];
      }), ["Matrix", `${first.w} × ${first.h}`]],
      spacing: row && col ? [row, col] : null, window: w && l !== undefined && w > 0 ? { w, l } : null,
      inverted: set.string("x00280004")?.trim() === "MONOCHROME1", colour: (set.uint16("x00280002") ?? 1) === 3, burned: set.string("x00280301")?.trim().toUpperCase() !== "NO" && ["US", "SC", "XC", "ES", "OT", "DX", "CR", "RF", "XA"].includes(modality),
      frame: (i) => {
        const known = ready.get(i);
        if (known) return known;
        const next = decode(frames[i].item, frames[i].frame);
        ready.set(i, next);
        next.catch(() => ready.delete(i));
        if (ready.size > 12) ready.delete(ready.keys().next().value as number);
        return next;
      },
    };
  });
}

/** A window that shows most of the picture when the file gives none. */
export function autoWindow(p: Pixels): { w: number; l: number } {
  const sample = Float32Array.from({ length: Math.min(20_000, p.data.length) }, (_, i, ) => p.data[Math.floor((i * p.data.length) / Math.min(20_000, p.data.length))]).sort();
  const lo = sample[Math.floor(sample.length * 0.01)], hi = sample[Math.floor(sample.length * 0.995)];
  return { w: Math.max(1, hi - lo), l: (hi + lo) / 2 };
}
