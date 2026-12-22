import { useEffect, useRef } from "react";
import type { CardLink, Officer } from "../lib/content";

const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
};

type Props = { officer: Officer; open: boolean; onToggle: (open: boolean) => void };

function Links({ title, links }: { title: string; links: CardLink[] }) {
  if (!links.length) return null;
  return (
    <>
      <h4>{title}</h4>
      <ul>
        {links.map((l) => (
          <li key={l.href}>
            <a href={l.href} {...(l.href.startsWith("http") && { target: "_blank", rel: "noreferrer" })}>{l.label}</a>
          </li>
        ))}
      </ul>
    </>
  );
}

/** A module on the motherboard. Front: photo and name on its screen. Back: contact details, socials and folders. */
export default function OfficerCard({ officer: o, open, onToggle }: Props) {
  const front = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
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
    <li className="officer" onKeyDown={(e) => { if (open && e.key === "Escape") onToggle(false); }}>
      <div className="package">
        <div className={open ? "flip open" : "flip"}>
          <div className="front" inert={open}>
            <div className="display">
              <p className="position">{o.position}</p>
              <div className="portrait">
                {o.photo ? <img src={o.photo} alt="" loading="lazy" /> : o.name && <span aria-hidden="true">{initials(o.name)}</span>}
              </div>
              <h3>{o.name ?? "To be announced"}</h3>
              {o.line && <p className="line">{o.line}</p>}
            </div>
            <button ref={front} type="button" className="press" aria-label={`Show details for ${who}`} onClick={() => onToggle(true)}>
              <span aria-hidden="true">Details</span>
            </button>
          </div>
          <div
            className="back"
            inert={!open}
            role="group"
            aria-label={`Details for ${who}`}
            onClick={(e) => { if (!(e.target as HTMLElement).closest("a, button")) onToggle(false); }}
          >
            <div className="display">
              <p className="position">{o.position}</p>
              <div className="details">
                <Links title="Contact" links={contact} />
                <Links title="Socials" links={o.socials} />
                <Links title="Folders" links={o.folders} />
                {!contact.length && !o.socials.length && !o.folders.length && <p>No details added yet.</p>}
              </div>
            </div>
            <button ref={close} type="button" className="press" aria-label={`Close details for ${who}`} onClick={() => onToggle(false)}>
              <span aria-hidden="true">Close</span>
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}
