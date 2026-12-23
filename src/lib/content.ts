import { SUPABASE_KEY, SUPABASE_URL } from "./config";

export type CardLink = { label: string; href: string };

export type Officer = {
  id: number;
  sort: number;
  position: string;
  name: string | null;
  line: string | null;
  photo: string | null;
  /** Everything below is public on the back of the card. */
  email: string | null;
  phone: string | null;
  socials: CardLink[];
  folders: CardLink[];
};

export type Announcement = { id: number; title: string; body: string; date: string };

export type SharedFile = { id: number; title: string; note: string; kind: string; href: string };

// Officers, announcements and files are edited at /admin. The wording below lives here.
// Draft wording: please check it with the organization before publishing.
export const about = "ACEL brings together the students who lead computer engineering at Marikina Polytechnic College.";

export const work = [
  { title: "Learn", body: "Study sessions and workshops, run by students for students." },
  { title: "Build", body: "Projects that leave the classroom, from first sketch to working hardware." },
  { title: "Lead", body: "Room to organize, speak up and take care of the people beside you." },
];

/** The organization's own pages. Leave one as null to hide it. Never an officer's personal profile. */
export const connect: { facebook: string | null; discord: string | null; email: string } = {
  facebook: "https://www.facebook.com/share/1E2JJ8cFvT/",
  discord: "https://discord.gg/fBKr3cXwQ",
  email: "acel@mpc.edu.ph",
};

/** Shown until the database answers, or if it cannot be reached. */
export const seats: Officer[] = [
  "President", "Vice President, External", "Vice President, Internal", "Secretary", "Auditor", "Treasurer",
  "P.R.O.", "Business Manager", "4th Year Representative", "3rd Year Representative", "2nd Year Representative",
  "1st Year Representative", "Multimedia Officer", "Multimedia Officer", "Technical Officer", "Technical Officer",
  "Social Media Officer",
].map((position, i) => ({
  id: i + 1, sort: i + 1, position, name: null, line: null, photo: null, email: null, phone: null, socials: [], folders: [],
}));

async function read<T>(query: string, again = true): Promise<T[]> {
  const from = Date.now();
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${query}`, {
      headers: { apikey: SUPABASE_KEY },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`Database answered ${res.status}`);
    return await res.json();
  } catch (error) {
    // A dropped connection is often back a moment later. After a long wait, trying again would only wait longer.
    if (!again || Date.now() - from > 4000) throw error;
    await new Promise((done) => setTimeout(done, 1500));
    return read<T>(query, false);
  }
}

export const loadOfficers = () => read<Officer>("officers?select=*&order=sort,id");
export const loadAnnouncements = () => read<Announcement>("announcements?select=*&order=date.desc,id.desc&limit=100");
export const loadFiles = () => read<SharedFile>("files?select=*&order=added.desc,id.desc&limit=60");
