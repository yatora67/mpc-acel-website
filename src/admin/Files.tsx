import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { SharedFile } from "../lib/content";
import { changed, db, explain, LINK, must } from "./db";
import { Button, List, Note, useJob } from "./job";

export default function Files() {
  const [list, setList] = useState<SharedFile[]>();
  const [problem, setProblem] = useState("");
  const job = useJob();

  const load = useCallback(async () => {
    setProblem("");
    const { data, error } = await db.from("files").select("*").order("added", { ascending: false }).order("id", { ascending: false });
    if (error) setProblem(explain(error)); else setList(data);
  }, []);
  useEffect(() => { load(); }, [load]);

  function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form), value = (k: string) => String(f.get(k)).trim();
    job.run("send", "Adding the file", async () => {
      // Read again also after a failure: the answer may have got lost although it was added.
      try { must(await db.from("files").insert({ title: value("title"), note: value("note"), kind: value("kind"), href: value("href") })); } finally { load(); }
      form.reset();
      return "File added. It is live on the site now.";
    });
  }

  function remove(f: SharedFile) {
    if (job.busy || !confirm(`Remove "${f.title}" from the site? The file itself is not deleted.`)) return;
    job.run(`${f.id}`, "Removing", async () => {
      try { changed(must(await db.from("files").delete().eq("id", f.id).select("id"))); } finally { await load(); }
      return "File removed.";
    });
  }

  return (
    <section>
      <h2>Files</h2>
      <form onSubmit={add}>
        <p>Everyone can see this list. In Google Drive, set the file to "Anyone with the link" before adding it.</p>
        <label>Title<input name="title" maxLength={80} pattern=".*\S.*" title="A few words" required /></label>
        <label>Type
          <select name="kind">{["Document", "Folder", "Video", "Code", "Form", "Link"].map((k) => <option key={k}>{k}</option>)}</select>
        </label>
        <label>Link<input name="href" type="url" pattern={LINK} title="A link that starts with https:// and has no spaces" placeholder="https://" maxLength={500} required /></label>
        <label>Short note (optional)<input name="note" maxLength={160} /></label>
        <Button job={job}>Add file</Button>
        <Note job={job} />
      </form>
      <List items={list} problem={problem} retry={load} empty="Nothing shared yet." row={(f) => ({
        id: f.id, cells: [f.title, f.kind],
        action: <Button job={job} name={`${f.id}`} type="button" className="plain" aria-label={`Remove ${f.title}`} onClick={() => remove(f)}>Remove</Button>,
      })} />
    </section>
  );
}
