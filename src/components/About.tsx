import { useEffect, useRef } from "react";
import { about, work } from "../lib/content";

/** Everything about the organization, opened with "More" on the monitor. Longer texts, such as a history or a mission, belong here. */
export default function About({ open, close }: { open: boolean; close: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = box.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={box} className="dates about-more" aria-labelledby="about-more" onClose={close} onClick={(e) => { const on = e.target as HTMLElement; if (on === e.currentTarget || on.closest("a")) box.current!.close(); }}>
      <div>
        <header>
          <h2 id="about-more">Alliance of Computer Engineering Leaders</h2>
          <button type="button" className="round" aria-label="Close" onClick={() => box.current!.close()}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 4.5l11 11M15.5 4.5l-11 11" /></svg></button>
        </header>
        <p>{about}</p>
        <ul>{work.map((w) => <li key={w.title}><h3>{w.title}</h3><p>{w.body}</p></li>)}</ul>
        <nav aria-label="Go on"><a href="#officers">Meet the officers</a><a href="#connect">Connect with us</a></nav>
      </div>
    </dialog>
  );
}
