import { useEffect, useState, type FormEvent } from "react";
import type { CardLink, Officer } from "../lib/content";
import { changed, db, EMAIL, LINK, must } from "./db";
import { Button, Note, unsaved, useJob } from "./job";

const TYPES = ["image/jpeg", "image/png", "image/webp"];

type Props = { officer: Officer; isAdmin: boolean; onSaved: () => void };

/** Photos from a phone are far over 3 MB and carry the place where they were taken. The card needs neither. */
async function shrink(file: File) {
  const picture = await createImageBitmap(file).catch(() => { throw { message: "That file could not be opened. Use a JPG, PNG or WebP photo." }; });
  const k = Math.min(1, 1400 / Math.max(picture.width, picture.height)), canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * k); canvas.height = Math.round(picture.height * k);
  const paint = canvas.getContext("2d")!;
  paint.imageSmoothingQuality = "high";
  paint.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  const as = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.86));
  let blob = await as("image/webp");
  if (blob?.type !== "image/webp") { // Safari cannot write WebP
    paint.globalCompositeOperation = "destination-over"; paint.fillStyle = "#eff3ff"; paint.fillRect(0, 0, canvas.width, canvas.height);
    blob = await as("image/jpeg");
  }
  if (!blob) throw { message: "That photo could not be prepared. Try another one." };
  return blob;
}

export default function CardForm({ officer, isAdmin, onSaved }: Props) {
  const [photo, setPhoto] = useState(officer.photo);
  const [socials, setSocials] = useState(officer.socials);
  const [folders, setFolders] = useState(officer.folders);
  const job = useJob();
  const touched = () => { unsaved.card = true; };
  useEffect(() => () => { unsaved.card = false; }, []);

  function upload(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = ""; // so the same photo can be chosen again after a failure
    if (!file) return;
    if (!TYPES.includes(file.type)) return job.setNote("Use a JPG, PNG or WebP photo.");
    job.run("photo", "Uploading photo", async () => {
      const small = await shrink(file), photos = db.storage.from("officer-photos");
      const path = `${officer.id}/${crypto.randomUUID()}.${small.type === "image/webp" ? "webp" : "jpg"}`;
      must(await photos.upload(path, small, { contentType: small.type, cacheControl: "31536000" })); // every photo has its own name
      setPhoto(photos.getPublicUrl(path).data.publicUrl);
      touched();
      return "Photo ready. Save the card to publish it.";
    });
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (key: string) => String(f.get(key) ?? "").trim() || null;
    job.run("send", "Saving the card", async () => {
      unsaved.card = false; // what is typed from here on is new again
      try {
        changed(must(await db
          .from("officers")
          .update({
            name: text("name"), line: text("line"), email: text("email"), phone: text("phone"),
            photo, socials: tidy(socials), folders: tidy(folders),
            ...(isAdmin && { position: text("position") }),
          })
          .eq("id", officer.id)
          .select("id")));
      } catch (error) { touched(); throw error; }
      onSaved();
      return "Card saved. It is live on the site now.";
    });
  }

  return (
    <form onSubmit={submit} onChange={touched}>
      <p className="notice">Everything on this card is public. Use a school or organization email, and share folders as view only.</p>
      {isAdmin && <label>Position<input name="position" defaultValue={officer.position} maxLength={60} pattern=".*\S.*" title="A few words" required /></label>}
      <label>Name<input name="name" defaultValue={officer.name ?? ""} maxLength={80} /></label>
      <label>One short line about you<input name="line" defaultValue={officer.line ?? ""} maxLength={160} /></label>
      <div className="photo">
        {photo && <img src={photo} alt="Current photo" />}
        <label>{job.busy === "photo" ? "Uploading the photo" : "Photo (portrait)"}
          <input type="file" accept={TYPES.join()} disabled={!!job.busy} data-busy={job.busy === "photo" || undefined} onChange={(e) => upload(e.currentTarget)} />
        </label>
        {photo && <Button job={job} name="" type="button" className="plain" onClick={() => { if (job.busy) return; setPhoto(null); touched(); job.setNote("Photo removed from the card. Save the card to publish this."); }}>Remove photo</Button>}
      </div>
      <label>Contact email<input name="email" type="email" pattern={EMAIL} title="A complete email address" defaultValue={officer.email ?? ""} maxLength={120} /></label>
      <label>Phone (optional)<input name="phone" type="tel" pattern="[+0-9 \(\)\-]{5,25}" title="Numbers, spaces, +, - and brackets" defaultValue={officer.phone ?? ""} /></label>
      <LinkRows title="Socials" example="Facebook" links={socials} onChange={(l) => { setSocials(l); touched(); }} />
      <LinkRows title="Folders" example="Projects" links={folders} onChange={(l) => { setFolders(l); touched(); }} />
      <Button job={job}>Save card</Button>
      <Note job={job} />
    </form>
  );
}

const tidy = (links: CardLink[]) => links.map((l) => ({ label: l.label.trim(), href: l.href }));

function LinkRows({ title, example, links, onChange }: { title: string; example: string; links: CardLink[]; onChange: (l: CardLink[]) => void }) {
  const set = (i: number, part: Partial<CardLink>) => onChange(links.map((l, k) => (k === i ? { ...l, ...part } : l)));
  const remove = (i: number, set: HTMLFieldSetElement) => {
    onChange(links.filter((_, k) => k !== i));
    requestAnimationFrame(() => set.querySelector<HTMLElement>(":scope > button")?.focus()); // this row's button is gone
  };
  return (
    <fieldset>
      <legend>{title}</legend>
      {links.map((l, i) => (
        <div className="row" key={i}>
          <input aria-label={`${title} name ${i + 1}`} placeholder={example} value={l.label} maxLength={40} pattern=".*\S.*" title="A short name" autoFocus={!l.label && !l.href} required onChange={(e) => set(i, { label: e.target.value })} />
          <input aria-label={`${title} link ${i + 1}`} type="url" pattern={LINK} title="A link that starts with https:// and has no spaces" placeholder="https://" value={l.href} maxLength={500} required onChange={(e) => set(i, { href: e.target.value.trim() })} />
          <button type="button" className="plain" aria-label={`Remove ${title} link ${i + 1}`} onClick={(e) => remove(i, e.currentTarget.closest("fieldset")!)}>Remove</button>
        </div>
      ))}
      {links.length < 8 && <button type="button" className="plain" onClick={() => onChange([...links, { label: "", href: "" }])}>Add link</button>}
    </fieldset>
  );
}
