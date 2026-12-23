/** Every section in travel order, with the part of the computer it lives in. The one list all code uses. Those with an icon are programs on the monitor. */
export const sections = [
  { id: "top", name: "Home", part: "Power" },
  { id: "about", name: "About", part: "Monitor" },
  { id: "officers", name: "Officers", part: "Processor", icon: "M7.500 9.500a3 3 0 1 0 0-6a3 3 0 0 0 0 6M2 16.500c0-3 2.500-4.500 5.500-4.500s5.500 1.500 5.500 4.500M13 3.800a3 3 0 0 1 0 5.400M15 12.400c2 .5 3 2 3 4.100" },
  { id: "work", name: "What we do", part: "Memory", icon: "M3 6h14v9.500H3zM7.500 6V3.500h5V6M3 10.500h14" },
  { id: "announcements", name: "News", part: "Network card", icon: "M3 8v4h3l7 4V4L6 8zM15.500 7.500a4 4 0 0 1 0 5" },
  { id: "connect", name: "Connect", label: "Connect with us", part: "Wi-Fi antenna", icon: "M2.500 8a11 11 0 0 1 15 0M5 11a7.300 7.300 0 0 1 10 0M7.600 13.800a3.600 3.600 0 0 1 4.800 0M10 16.600v.1" },
  { id: "shop", name: "Shop", part: "Graphics card", icon: "M4 7h12l1 10H3zM7 9V6a3 3 0 0 1 6 0v3" },
  { id: "files", name: "Files", part: "Storage drive", icon: "M2.500 5h5l1.800 2h8.200v9h-15z" },
  { id: "join", name: "Join", part: "USB port" },
] as const;
export type SectionId = (typeof sections)[number]["id"];
/** The parts the light visits. "top" is the power button, before the light sets out. */
export const route = sections.map((s) => s.id).filter((id) => id !== "top") as Exclude<SectionId, "top">[];
