export interface ZipEntry { name: string; size: number; stream(): ReadableStream<Uint8Array>; bytes(): Promise<ArrayBuffer> }

const u16 = (d: DataView, at: number) => d.getUint16(at, true);
const u32 = (d: DataView, at: number) => d.getUint32(at, true);
const big = (d: DataView, at: number) => Number(d.getBigUint64(at, true));

/** Reads a zip without loading it whole: a health export or a scan disc can be very large. */
export async function openZip(file: Blob): Promise<ZipEntry[]> {
  const tail = new DataView(await file.slice(Math.max(0, file.size - 66_000)).arrayBuffer());
  const base = Math.max(0, file.size - 66_000);
  let end = tail.byteLength - 22;
  while (end >= 0 && u32(tail, end) !== 0x06054b50) end--;
  if (end < 0) throw new Error("not a zip");
  let count = u16(tail, end + 10), size = u32(tail, end + 12), at = u32(tail, end + 16);
  if (at === 0xffffffff || count === 0xffff) { // zip64
    const locator = end - 20;
    if (locator < 0 || u32(tail, locator) !== 0x07064b50) throw new Error("broken zip");
    const record = new DataView(await file.slice(big(tail, locator + 8), big(tail, locator + 8) + 56).arrayBuffer());
    count = big(record, 32); size = big(record, 40); at = big(record, 48);
  }
  if (at + size > base + end + 22) throw new Error("broken zip");
  const dir = new DataView(await file.slice(at, at + size).arrayBuffer());
  const out: ZipEntry[] = [];
  const names = new TextDecoder();
  for (let i = 0, p = 0; i < count && p + 46 <= dir.byteLength && u32(dir, p) === 0x02014b50; i++) {
    const flags = u16(dir, p + 8), method = u16(dir, p + 10);
    let packed = u32(dir, p + 20), full = u32(dir, p + 24), start = u32(dir, p + 42);
    const n = u16(dir, p + 28), extra = u16(dir, p + 30), comment = u16(dir, p + 32);
    const name = names.decode(new Uint8Array(dir.buffer, p + 46, n));
    for (let e = p + 46 + n; e + 4 <= p + 46 + n + extra; e += 4 + u16(dir, e + 2)) {
      if (u16(dir, e) !== 1) continue;
      let q = e + 4;
      if (full === 0xffffffff) { full = big(dir, q); q += 8; }
      if (packed === 0xffffffff) { packed = big(dir, q); q += 8; }
      if (start === 0xffffffff) start = big(dir, q);
    }
    p += 46 + n + extra + comment;
    if (name.endsWith("/") || flags & 1 || (method !== 0 && method !== 8) || name.startsWith("__MACOSX/")) continue;
    const stream = () => {
      const pipe = new TransformStream<Uint8Array, Uint8Array>();
      void (async () => {
        const head = new DataView(await file.slice(start, start + 30).arrayBuffer());
        const from = start + 30 + u16(head, 26) + u16(head, 28);
        const raw = file.slice(from, from + packed).stream() as ReadableStream<Uint8Array>;
        await (method === 8 ? raw.pipeThrough(new DecompressionStream("deflate-raw") as unknown as ReadableWritablePair<Uint8Array, Uint8Array>) : raw).pipeTo(pipe.writable);
      })().catch((e) => pipe.writable.abort(e).catch(() => undefined));
      return pipe.readable;
    };
    out.push({ name, size: full, stream, bytes: () => new Response(stream() as unknown as BodyInit).arrayBuffer() });
  }
  return out;
}
