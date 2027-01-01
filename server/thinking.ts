const OPEN = "<think>", CLOSE = "</think>";

/**
 * Hides the draft reasoning that some open models write between <think> tags when their server does not separate it.
 * It is a draft, not an answer, and a patient should not read it as one. Text arrives in pieces, so a tag can be cut in two.
 */
export function withoutThinking(): { push(text: string): string; end(): string } {
  let held = "", inside = false, started = false;
  const cut = (text: string, tag: string) => {
    // How much of the end could still turn into the tag
    for (let n = Math.min(tag.length - 1, text.length); n > 0; n--) if (tag.startsWith(text.slice(-n))) return text.length - n;
    return text.length;
  };
  const push = (text: string): string => {
    held += text;
    let out = "";
    for (;;) {
      const tag = inside ? CLOSE : OPEN, at = held.indexOf(tag);
      if (at >= 0) {
        if (!inside) out += held.slice(0, at);
        held = held.slice(at + tag.length);
        inside = !inside;
        continue;
      }
      const safe = cut(held, tag);
      if (!inside) out += held.slice(0, safe);
      held = held.slice(safe);
      break;
    }
    // The blank lines left where the reasoning was
    if (!started) out = out.trimStart();
    if (out) started = true;
    return out;
  };
  return { push, end: () => { const rest = inside ? "" : held; held = ""; return rest; } };
}
