import { useEffect, useRef, useState } from "react";
import type { CardLink, Officer } from "../lib/content";

const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
};

type Props = { officer: Officer; /** Enlarged in the middle of the screen. */ picked: boolean; /** Turned to its back. */ open: boolean; onPick: (picked: boolean) => void; onToggle: (open: boolean) => void };

function Links({ title, links }: { title: string; links: CardLink[] }) {
  return (
    <>
      <h4>{title}</h4>
      {links.length ? <ul>
        {links.map((l) => (
          <li key={l.href}>
            <a href={l.href} {...(l.href.startsWith("http") && { target: "_blank", rel: "noreferrer" })}>{l.label}</a>
          </li>
        ))}
      </ul> : <p>To be announced</p>}
    </>
  );
}

/** A module on the motherboard. Front: photo and name on its screen. Back: contact details, socials and folders.
 * Pressing it selects and enlarges it; only its Details key turns it. */
export default function OfficerCard({ officer: o, picked, open, onPick, onToggle }: Props) {
  const front = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const [lost, setLost] = useState<string | null>(null); // a photo that could not load
  const who = o.name ?? o.position;
  const contact: CardLink[] = [];
  if (o.email) contact.push({ label: o.email, href: `mailto:${o.email}` });
  if (o.phone) contact.push({ label: o.phone, href: `tel:${o.phone.replace(/[^+\d]/g, "")}` });

  // Keep keyboard focus on the side that is showing.
  useEffect(() => {
    if (open) close.current?.focus({ preventScroll: true });
    else if (wasOpen.current && (document.activeElement === document.body || close.current?.parentElement?.contains(document.activeElement)))
      front.current?.focus({ preventScroll: true });
    wasOpen.current = open;
  }, [open]);

  return (
    <li className={picked ? "officer picked" : "officer"} data-id={o.id} onKeyDown={(e) => { if (e.key !== "Escape" || !picked) return; if (open) onToggle(false); else onPick(false); }}>
      <div className="package">
        <div className={open ? "flip open" : "flip"}>
          <div className="front" inert={open}>
            <div className={o.name ? "display" : "display vacant"}>
              {o.name ? <><p className="position">{o.position}</p>
              <div className="portrait">
                {o.photo && o.photo !== lost ? <img src={o.photo} alt="" loading="lazy" onError={() => setLost(o.photo)} /> : <span aria-hidden="true">{initials(o.name)}</span>}
              </div></> : <p className="line">To be announced</p>}
              <h3>{who}</h3>
              {o.line && <p className="line">{o.line}</p>}
            </div>
            <button type="button" className="press" aria-pressed={picked} aria-label={picked ? `Put ${who} back` : `Select ${who}`} onClick={() => onPick(!picked)} />
            <button ref={front} type="button" className="key" aria-label={`Show details for ${who}`} onClick={() => onToggle(true)}><span aria-hidden="true">Details</span></button>
          </div>
          <div
            className="back"
            inert={!open}
            role="group"
            aria-label={`Details for ${who}`}
          >
            <div className="display">
              <p className="position">{o.position}</p>
              <div className="details">
                <Links title="Contact" links={contact} />
                <Links title="Socials" links={o.socials} />
                <Links title="Folders" links={o.folders} />
              </div>
            </div>
            <button ref={close} type="button" className="key" aria-label={`Close details for ${who}`} onClick={() => onToggle(false)}><span aria-hidden="true">Close</span></button>
          </div>
        </div>
      </div>
    </li>
  );
}
