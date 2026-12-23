import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { explain } from "./db";

/** One request to the server at a time. While it runs, `busy` names what was pressed and further presses do nothing. */
export function useJob() {
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const running = useRef(false);
  /** `work` returns what to say afterwards, or throws the error. */
  async function run(name: string, doing: string, work: () => Promise<string>) {
    if (running.current) return;
    running.current = true;
    setBusy(name);
    setNote(doing);
    try { setNote(await work()); } catch (e) { setNote(explain(e)); }
    running.current = false;
    setBusy("");
  }
  return { busy, note, setNote, run };
}
export type Job = ReturnType<typeof useJob>;

/** Not `disabled` while it waits: that would throw keyboard users back to the top of the page. */
export function Button({ job, name = "send", ...rest }: { job: Job; name?: string } & ComponentProps<"button">) {
  return <button {...rest} aria-disabled={!!job.busy} data-busy={(!!name && job.busy === name) || undefined} />;
}

/** What is happening or has happened. The result is brought into view, and takes the focus when the button that was pressed is gone. */
export function Note({ job: { busy, note } }: { job: Job }) {
  const box = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (busy || !note) return;
    if (document.activeElement === document.body) box.current!.focus();
    box.current!.scrollIntoView({ block: "nearest" });
  }, [busy, note]);
  return <p ref={box} role="status" tabIndex={-1}>{note}</p>;
}

type ListProps<T> = { items: T[] | undefined; problem?: string; retry?: () => void; empty: string; row: (item: T) => { id: string | number; cells: ReactNode[]; action?: ReactNode } };
export function List<T>({ items, problem, retry, empty, row }: ListProps<T>) {
  return (
    <>
      {problem && <p role="alert">{problem} <button type="button" className="plain" onClick={retry}>Load the list again</button></p>}
      {items ? !items.length && <p>{empty}</p> : !problem && <Loading />}
      {!!items?.length && (
        <ul className="list">
          {items.map((item) => { const { id, cells, action } = row(item); return <li key={id}>{cells.map((c, i) => <span key={i}>{c}</span>)}{action}</li>; })}
        </ul>
      )}
    </>
  );
}

export function Loading() {
  const [long, setLong] = useState(false);
  useEffect(() => { const t = setTimeout(() => setLong(true), 5000); return () => clearTimeout(t); }, []);
  return <p role="status">{long ? "Still loading. Check your connection if this stays." : "Loading"}</p>;
}

/** Whether the card on the screen has changes that are not saved. */
export const unsaved = { card: false };
export const mayLeave = () => !unsaved.card || confirm("The card has changes that are not saved. Leave without saving them?");
addEventListener("beforeunload", (e) => { if (unsaved.card) e.preventDefault(); });
