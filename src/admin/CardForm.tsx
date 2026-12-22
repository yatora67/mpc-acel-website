import { useState, type FormEvent } from "react";
import type { CardLink, Officer } from "../lib/content";
import { db, explain } from "./db";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

type Props = { officer: Officer; isAdmin: boolean; onSaved: () => void };

export default function CardForm({ officer, isAdmin, onSaved }: Props) {
  const [photo, setPhoto] = useState(officer.photo);
  const [socials, setSocials] = useState(officer.socials);
  const [folders, setFolders] = useState(officer.folders);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function upload(file: File | undefined) {
    if (!file) return;
    if (!TYPES[file.type]) return setNote("Use a JPG, PNG or WebP photo.");
    if (file.size > 3 * 1024 * 1024) return setNote("That photo is over 3 MB. Use a smaller one.");
    setBusy(true);
    setNote("Uploading photo");
    const path = `${officer.id}/${crypto.randomUUID()}.${TYPES[file.type]}`;
    const { error } = await db.storage.from("officer-photos").upload(path, file);
    setBusy(false);
    if (error) return setNote(explain(error));
    setPhoto(db.storage.from("officer-photos").getPublicUrl(path).data.publicUrl);
    setNote("Photo ready. Save the card to publish it.");
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (key: string) => String(f.get(key) ?? "").trim() || null;
    setBusy(true);
    const { data, error } = await db
      .from("officers")
      .update({
        name: text("name"), line: text("line"), email: text("email"), phone: text("phone"),
        photo, socials, folders,
        ...(isAdmin && { position: text("position") }),
      })
      .eq("id", officer.id)
      .select();
    setBusy(false);
    if (error) return setNote(explain(error));
    if (!data.length) return setNote("Your account is not allowed to change this card.");
    setNote("Card saved. It is live on the site now.");
    onSaved();
  }

  return (
    <form onSubmit={submit}>
      <p className="notice">Everything on this card is public. Use a school or organization email, and share folders as view only.</p>
      {isAdmin && <label>Position<input name="position" defaultValue={officer.position} maxLength={60} required /></label>}
      <label>Name<input name="name" defaultValue={officer.name ?? ""} maxLength={80} /></label>
      <label>One short line about you<input name="line" defaultValue={officer.line ?? ""} maxLength={160} /></label>
      <div className="photo">
        {photo && <img src={photo} alt="Current photo" />}
        <label>Photo (portrait, up to 3 MB)
          <input type="file" accept={Object.keys(TYPES).join()} disabled={busy} onChange={(e) => upload(e.target.files?.[0])} />
        </label>
        {photo && <button type="button" className="plain" onClick={() => setPhoto(null)}>Remove photo</button>}
      </div>
      <label>Contact email<input name="email" type="email" defaultValue={officer.email ?? ""} maxLength={120} /></label>
      <label>Phone (optional)<input name="phone" type="tel" pattern="[+0-9 \(\)\-]{5,25}" title="Numbers, spaces, +, - and brackets" defaultValue={officer.phone ?? ""} /></label>
      <LinkRows title="Socials" example="Facebook" links={socials} onChange={setSocials} />
      <LinkRows title="Folders" example="Projects" links={folders} onChange={setFolders} />
      <button disabled={busy}>Save card</button>
      <p role="status">{note}</p>
    </form>
  );
}

function LinkRows({ title, example, links, onChange }: { title: string; example: string; links: CardLink[]; onChange: (l: CardLink[]) => void }) {
  const set = (i: number, part: Partial<CardLink>) => onChange(links.map((l, k) => (k === i ? { ...l, ...part } : l)));
  return (
    <fieldset>
      <legend>{title}</legend>
      {links.map((l, i) => (
        <div className="row" key={i}>
          <input aria-label={`${title} name ${i + 1}`} placeholder={example} value={l.label} maxLength={40} required onChange={(e) => set(i, { label: e.target.value })} />
          <input aria-label={`${title} link ${i + 1}`} type="url" pattern="https://.+" title="A link that starts with https://" placeholder="https://" value={l.href} maxLength={500} required onChange={(e) => set(i, { href: e.target.value.trim() })} />
          <button type="button" className="plain" onClick={() => onChange(links.filter((_, k) => k !== i))}>Remove</button>
        </div>
      ))}
      {links.length < 8 && <button type="button" className="plain" onClick={() => onChange([...links, { label: "", href: "" }])}>Add link</button>}
    </fieldset>
  );
}
