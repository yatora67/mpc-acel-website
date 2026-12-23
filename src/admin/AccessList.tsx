import type { FormEvent } from "react";
import type { Officer } from "../lib/content";
import { changed, db, EMAIL, must, type Access } from "./db";
import { Button, List, Note, useJob } from "./job";

type Props = { list: Access[]; officers: Officer[]; me: string; onChange: () => Promise<void> };

export default function AccessList({ list, officers, me, onChange }: Props) {
  const job = useJob();
  const title = (id: number | null) => {
    const o = officers.find((x) => x.id === id);
    return o ? o.name ?? o.position : "No card";
  };

  function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    job.run("send", "Adding", async () => {
      try {
        must(await db.from("access").insert({
          email: String(f.get("email")).trim().toLowerCase(),
          officer_id: Number(f.get("officer")) || null,
          is_admin: f.get("admin") === "on",
        }));
      } finally { onChange(); }
      form.reset();
      return "Added. They also need an account: see the README for how to create one.";
    });
  }

  function remove(a: Access) {
    if (job.busy || !confirm(`Stop ${a.email} from editing?`)) return;
    job.run(a.email, "Removing", async () => {
      try { changed(must(await db.from("access").delete().eq("email", a.email).select("email"))); } finally { await onChange(); }
      return `${a.email} can no longer edit.`;
    });
  }

  return (
    <section>
      <h2>Who can edit</h2>
      <form onSubmit={add}>
        <label>Email<input name="email" type="email" pattern={EMAIL} title="A complete email address" required /></label>
        <label>Their card
          <select name="officer" defaultValue="">
            <option value="">No card</option>
            {officers.map((o) => <option key={o.id} value={o.id}>{o.position}{o.name ? `: ${o.name}` : ""}</option>)}
          </select>
        </label>
        <label className="check"><input name="admin" type="checkbox" /> Admin: can edit every card, post news and files, and change this list</label>
        <Button job={job}>Add person</Button>
        <Note job={job} />
      </form>
      <List items={list} empty="" row={(a) => ({
        id: a.email, cells: [a.email, `${title(a.officer_id)}${a.is_admin ? ", admin" : ""}`],
        action: a.email !== me && <Button job={job} name={a.email} type="button" className="plain" aria-label={`Remove ${a.email}`} onClick={() => remove(a)}>Remove</Button>,
      })} />
    </section>
  );
}
