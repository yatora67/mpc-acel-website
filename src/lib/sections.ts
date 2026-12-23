/** Every section in travel order, with the part of the computer it lives in. The one list all code uses. */
export const sections = [
  { id: "top", name: "Home", part: "Power" },
  { id: "about", name: "About", part: "Monitor" },
  { id: "officers", name: "Officers", part: "Processor" },
  { id: "work", name: "What we do", part: "Memory" },
  { id: "announcements", name: "News", part: "Network card" },
  { id: "connect", name: "Connect", label: "Connect with us", part: "Wi-Fi antenna" },
  { id: "shop", name: "Shop", part: "Graphics card" },
  { id: "files", name: "Files", part: "Storage drive" },
  { id: "join", name: "Join", part: "USB port" },
] as const;
export type SectionId = (typeof sections)[number]["id"];
/** The parts the light visits. "top" is the power button, before the light sets out. */
export const route = sections.map((s) => s.id).filter((id) => id !== "top") as Exclude<SectionId, "top">[];
