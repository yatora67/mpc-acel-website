import { createClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "../lib/config";

/** Left alone, a request on a bad connection would wait for ever. A photo gets more time. */
const patient: typeof fetch = async (input, init) => {
  const late = AbortSignal.timeout(init?.body instanceof FormData ? 90000 : 20000);
  try {
    return await fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, late]) : late });
  } catch (e) {
    throw late.aborted ? new DOMException("No answer in time", "AbortError") : e; // by this name it is not tried again
  }
};

export const db = createClient(SUPABASE_URL, SUPABASE_KEY, { global: { fetch: patient } });

export type Access = { email: string; officer_id: number | null; is_admin: boolean };

/** Same rules as the checks in supabase/migrations, so a mistake shows at the field itself. */
export const LINK = "https://\\S{3,}", EMAIL = "[^\\s@]+@[^\\s@]+\\.[^\\s@]+";

/** The answer, or the error to pass to `explain`. */
export function must<R extends { data: unknown; error: { message: string } | null; status?: number }>({ data, error, status }: R) {
  if (error) throw Object.assign({ status }, error, { message: error.message });
  return data as NonNullable<R["data"]>;
}

/** The access rules skip rows without an error, so nothing changed means it was not allowed. */
export function changed(rows: unknown[]) {
  if (!rows.length) throw { message: "", code: "42501" };
}

/** Turns errors into something an officer can act on. */
export function explain(error: unknown): string {
  const { message = "", code, status = 0 } = error as { message?: string; code?: string; status?: number };
  if (/invalid login/i.test(message)) return "That email and password do not match. Check both and try again.";
  if (/rate limit|too many/i.test(message)) return "Too many tries. Wait a few minutes and try again.";
  if (/in time|timed out/i.test(message)) return "The server did not answer in time. Check whether the change is there before you try again.";
  if (/reauthentication/i.test(message)) return "Sign out, sign in again, then change your password.";
  if (/jwt/i.test(message)) return "Your sign in has ended. Sign out and sign in again.";
  if (code === "23514") {
    if (/_email_/.test(message)) return "That email address is not complete.";
    if (/_phone_/.test(message)) return "The phone number can have numbers, spaces, +, - and brackets.";
    if (/_(href|socials|folders|photo)_/.test(message)) return "Each link needs a name and an address that starts with https:// and has no spaces.";
    return "Something is empty, too long or not in the right format.";
  }
  if (code === "23502") return "Something required is empty.";
  if (code === "23505") return "That email is already on the list.";
  if (code === "42501" || /row-level security/i.test(message)) return "Nothing was changed. Your account is not allowed to do this, or it was already removed.";
  if (/fetch|network|load failed|connection/i.test(message)) return "Could not reach the server. Check your connection and try again.";
  if (status >= 500 || /^HTTP 5/.test(message)) return "The server has a problem right now. Try again in a few minutes.";
  return message || "Something went wrong. Try again.";
}
