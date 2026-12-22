import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { SharedFile } from "../lib/content";
import { db, explain } from "./db";

export default function Files() {
  const [list, setList] = useState<SharedFile[]>([]);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await db.from("files").select("*").order("added", { ascending: false }).order("id", { ascending: false });
    if (error) setNote(explain(error)); else setList(data);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form), value = (k: string) => String(f.get(k)).trim();
    const { error } = await db.from("files").insert({ title: value("title"), note: value("note"), kind: value("kind"), href: value("href") });
    setNote(error ? explain(error) : "File added.");
    if (!error) { form.reset(); load(); }
  }

  async function remove(f: SharedFile) {
    if (!confirm(`Remove "${f.title}" from the site? The file itself is not deleted.`)) return;
    const { error } = await db.from("files").delete().eq("id", f.id);
    setNote(error ? explain(error) : "File removed.");
    load();
  }

  return (
    <section>
      <h2>Files</h2>
      <form onSubmit={add}>
        <p>Everyone can see this list. In Google Drive, set the file to "Anyone with the link" before adding it.</p>
        <label>Title<input name="title" maxLength={80} required /></label>
        <label>Type
          <select name="kind">{["Document", "Folder", "Video", "Code", "Form", "Link"].map((k) => <option key={k}>{k}</option>)}</select>
        </label>
        <label>Link<input name="href" type="url" pattern="https://.+" placeholder="https://" maxLength={500} required /></label>
        <label>Short note (optional)<input name="note" maxLength={160} /></label>
        <button>Add file</button>
        <p role="status">{note}</p>
      </form>
      <ul className="list">
        {list.map((f) => (
          <li key={f.id}>
            <span>{f.title}</span><span>{f.kind}</span>
            <button type="button" className="plain" onClick={() => remove(f)}>Remove</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
