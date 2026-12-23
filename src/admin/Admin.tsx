import type { Session, User } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { Officer } from "../lib/content";
import AccessList from "./AccessList";
import CardForm from "./CardForm";
import { db, explain, must, type Access } from "./db";
import Files from "./Files";
import { Button, Loading, mayLeave, Note, useJob } from "./job";
import News from "./News";

export default function Admin() {
  const [session, setSession] = useState<Session | null | undefined>();
  // Kept when the sign in ends by itself, so what they were writing is still there afterwards.
  const [user, setUser] = useState<User>();
  const leaving = useRef(false);

  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (next) setUser(next.user); else if (leaving.current) setUser(undefined);
      leaving.current = false;
    });
    return () => data.subscription.unsubscribe();
  }, []);

  function leave() {
    if (!mayLeave()) return;
    leaving.current = true;
    db.auth.signOut({ scope: "local" }); // this device is signed out at once, also without a connection
  }

  return (
    <>
      <header>
        <a href="/">MPC - ACEL</a>
        {session && <button type="button" className="plain" onClick={leave}>Sign out</button>}
      </header>
      <main>
        {session === undefined ? <Loading /> : !session && <SignIn ended={!!user} />}
        {user && <div hidden={!session}><Desk key={user.id} email={user.email!.toLowerCase()} /></div>}
      </main>
    </>
  );
}

function SignIn({ ended }: { ended: boolean }) {
  const job = useJob();

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    job.run("send", "Signing in", async () => {
      must(await db.auth.signInWithPassword({ email: String(f.get("email")).trim(), password: String(f.get("password")) }));
      return "";
    });
  }

  return (
    <form onSubmit={submit} className="narrow">
      <h1>Officer sign in</h1>
      {ended && <p className="notice">Your sign in has ended. Sign in again to go on where you were.</p>}
      <label>Email<input name="email" type="email" autoComplete="username" required /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
      <Button job={job}>Sign in</Button>
      <Note job={job} />
      <p>No account yet, or forgot your password? Ask the site admin.</p>
    </form>
  );
}

function Desk({ email }: { email: string }) {
  const [officers, setOfficers] = useState<Officer[]>();
  const [access, setAccess] = useState<Access[]>([]);
  const [picked, setPicked] = useState<number>();
  const [problem, setProblem] = useState("");

  const load = useCallback(async () => {
    setProblem("");
    const [o, a] = await Promise.all([
      db.from("officers").select("*").order("sort").order("id"),
      db.from("access").select("*").order("email"),
    ]);
    const error = o.error ?? a.error;
    if (error) return setProblem(explain(error));
    setAccess(a.data as Access[]);
    setOfficers(o.data as Officer[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  const failed = problem && <p role="alert">{problem} <button type="button" className="plain" onClick={load}>Try again</button></p>;
  if (!officers) return failed || <Loading />;

  const me = access.find((a) => a.email === email);
  const isAdmin = !!me?.is_admin;
  const current = officers.find((o) => o.id === (isAdmin ? picked ?? me?.officer_id ?? officers[0]?.id : me?.officer_id));

  if (!isAdmin && !current)
    return (
      <div className="narrow">
        <h1>No card yet</h1>
        <p>{email} is signed in, but it is not linked to an officer card. Ask the site admin to add this email.</p>
        <button type="button" onClick={load}>Check again</button>
        {failed}
      </div>
    );

  return (
    <>
      {failed}
      <section>
        <h1>{isAdmin ? "Officer cards" : "Your card"}</h1>
        {isAdmin && (
          <label>Card to edit
            <select value={current?.id} onChange={(e) => { if (mayLeave()) setPicked(+e.target.value); }}>
              {officers.map((o) => <option key={o.id} value={o.id}>{o.position}{o.name ? `: ${o.name}` : ""}</option>)}
            </select>
          </label>
        )}
        {current && <CardForm key={current.id} officer={current} isAdmin={isAdmin} onSaved={load} />}
      </section>
      {isAdmin && <News />}
      {isAdmin && <Files />}
      {isAdmin && <AccessList list={access} officers={officers} me={email} onChange={load} />}
      <Password email={email} />
    </>
  );
}

function Password({ email }: { email: string }) {
  const job = useJob();
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    // Nobody can get a forgotten password back by email here, so a typing mistake would lock them out.
    if (f.get("password") !== f.get("again")) return job.setNote("The two passwords are not the same.");
    job.run("send", "Changing password", async () => {
      must(await db.auth.updateUser({ password: String(f.get("password")) }));
      form.reset();
      return "Password changed.";
    });
  }
  return (
    <section>
      <h2>Change password</h2>
      <form onSubmit={submit}>
        <input type="text" autoComplete="username" value={email} readOnly hidden />
        <label>New password (10 characters or more)<input name="password" type="password" autoComplete="new-password" minLength={10} required /></label>
        <label>New password again<input name="again" type="password" autoComplete="new-password" minLength={10} required /></label>
        <Button job={job}>Change password</Button>
        <Note job={job} />
      </form>
    </section>
  );
}
