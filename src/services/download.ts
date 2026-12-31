interface FrameSaver { save(file: { filename: string; data: Blob }): Promise<unknown> }
type FrameHost = { use?: (capability: "downloads") => Promise<FrameSaver | null> };

/** Inside an embedded preview the browser blocks downloads and hides the real address. */
export const EMBEDDED = typeof window !== "undefined" && window.self !== window.top;

const hostSaver: Promise<FrameSaver | null> = (async () => {
  const host = EMBEDDED ? (window as unknown as { claude?: FrameHost }).claude : undefined;
  return (await host?.use?.("downloads").catch(() => null)) ?? null;
})();

/** Saves a file and resolves to the name it was offered with, or null when the browser refused. */
export async function download(name: string, content: BlobPart, type: string): Promise<string | null> {
  const blob = new Blob([content], { type });
  try {
    if (EMBEDDED) {
      const saver = await hostSaver;
      if (!saver) return null;
      const filename = /\.(json|png|svg)$/.test(name) ? name : `${name}.txt`; // preview hosts reject script extensions
      await saver.save({ filename, data: blob });
      return filename;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return name;
  } catch {
    return null;
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers and embedded frames without clipboard permission
    const area = document.createElement("textarea");
    area.value = text;
    area.style.cssText = "position:fixed;opacity:0";
    document.body.append(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}
