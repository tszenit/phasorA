import { FileText, Image, Paperclip, X } from "lucide-react";
import { useRef, useState } from "react";
import { useI18n, type Dictionary } from "../../i18n";
import type { Attachment } from "../../services/chat/types";
import { attachExam, pictureOf } from "../../services/exam/attach";
import { readFiles, type Names, type Problem } from "../../services/exam/read";
import { useStore } from "../../store";
import { useChat } from "../../store/chat";
import { cx } from "../ui";

export const ACCEPT = ".pdf,.txt,.csv,.dcm,.dicom,.ima,.zip,image/*,application/pdf,application/dicom,application/zip,text/plain";
export const namesOf = (t: Dictionary): Names => ({ document: t.clinic.exams.document, picture: t.clinic.exams.picture, scan: t.clinic.exams.scan });
export const problemText = (t: Dictionary, p: Problem): string => `${p.name}: ${t.clinic.exams.problems[p.code]}${p.detail ? ` (${p.detail})` : ""}`;
const MOST = 8;

/** Opens files next to a text box, or takes them from a drop or a paste. */
export function useAttach(files: Attachment[], setFiles: (next: (old: Attachment[]) => Attachment[]) => void) {
  const { t } = useI18n();
  const [reading, setReading] = useState(false);
  const notify = useStore((s) => s.notify);
  const pictures = useChat((s) => s.connection.pictures);
  const add = async (list: File[]) => {
    if (!list.length || reading) return;
    setReading(true);
    const { exams, problems } = await readFiles(list, namesOf(t));
    let room = Math.min(MOST, pictures || MOST) - files.filter((f) => f.kind === "image").length;
    const out: Attachment[] = [];
    for (const e of exams) {
      if (e.kind === "scan" && room <= 0) continue;
      const got = await attachExam(e, Math.min(room, 6)).catch(() => []);
      room -= got.filter((a) => a.kind === "image").length;
      out.push(...got);
    }
    setReading(false);
    if (out.length) setFiles((old) => [...old, ...out]);
    if (problems.length) notify(problemText(t, problems[0]));
  };
  return { reading, add };
}

export function AttachButton({ onFiles, busy, className, label }: { onFiles: (f: File[]) => void; busy: boolean; className?: string; label?: boolean }) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const a = t.clinic.attach;
  return (
    <>
      <input ref={input} type="file" multiple accept={ACCEPT} className="hidden" tabIndex={-1} aria-hidden="true" onChange={(e) => { onFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
      <button type="button" onClick={() => input.current?.click()} aria-label={a.add} title={a.add} aria-busy={busy} className={cx("flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg px-2 text-sm text-secondary hover:bg-elevated hover:text-primary max-md:h-11 max-md:min-w-11", className)}>
        <Paperclip size={17} aria-hidden="true" />{busy ? a.reading : label ? a.add : null}
      </button>
    </>
  );
}

/** What is attached, as pictures and names. */
export function AttachList({ files, onRemove }: { files: Attachment[]; onRemove?: (id: string) => void }) {
  const { t } = useI18n();
  const a = t.clinic.attach;
  if (!files.length) return null;
  // Several slices of a sent scan show as one strip
  const slices = onRemove ? [] : files.filter((f) => f.kind === "image" && pictureOf(f.id));
  const strip = slices.length > 2 ? slices : [];
  const rest = strip.length ? files.filter((f) => !strip.includes(f)) : files;
  return (
    <ul className="flex flex-wrap gap-2">
      {strip.length > 0 && (
        <li className="max-w-full rounded-lg border bg-panel p-1 text-sm">
          <span className="flex flex-wrap gap-1">{strip.map((f) => <img key={f.id} src={`data:${pictureOf(f.id)!.media};base64,${pictureOf(f.id)!.data}`} alt={f.name} title={f.name} className="size-12 rounded-md bg-black object-contain max-sm:size-11" />)}</span>
          <span className="block px-1.5 pt-1 pb-0.5">{a.pictures(strip.length)}</span>
        </li>
      )}
      {rest.map((f) => {
        const picture = f.kind === "image" ? pictureOf(f.id) : undefined;
        return (
          <li key={f.id} className="flex h-12 max-w-full items-center gap-2 rounded-lg border bg-panel pr-1 pl-1 text-sm">
            {picture ? <img src={`data:${picture.media};base64,${picture.data}`} alt="" className="size-10 rounded-md bg-black object-contain" /> : <span className="grid size-10 place-items-center rounded-md bg-elevated text-secondary">{f.kind === "image" ? <Image size={17} aria-hidden="true" /> : <FileText size={17} aria-hidden="true" />}</span>}
            <span className="min-w-0 pr-1.5"><span className="block max-w-[22ch] truncate">{f.name}</span>{f.kind === "image" && !picture && <span className="block text-xs text-secondary">{a.gone}</span>}</span>
            {onRemove && <button type="button" onClick={() => onRemove(f.id)} aria-label={`${a.remove}: ${f.name}`} className="grid size-8 place-items-center rounded-md text-secondary hover:bg-elevated hover:text-primary max-md:size-10"><X size={14} /></button>}
          </li>
        );
      })}
    </ul>
  );
}
