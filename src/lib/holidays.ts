/**
 * The classroom is decorated for holidays and school days, by the date in Marikina. Dates are month-day and both ends count.
 * `?theme=halloween` shows one at any time, `?theme=none` shows none. The decorations are made by model/holidays.py.
 */
export const holidays = [
  { id: "newyear", from: "12-30", to: "01-06" },
  { id: "valentines", from: "02-07", to: "02-15" },
  { id: "independence", from: "06-06", to: "06-14" },
  { id: "graduation", from: "06-22", to: "07-12" }, // a guess: set these to the college's own ceremony
  { id: "school", from: "08-01", to: "08-31" },
  { id: "halloween", from: "10-20", to: "11-02" },
  { id: "christmas", from: "11-16", to: "12-29" },
] as const;
export type Holiday = (typeof holidays)[number]["id"];

/** Days the calendar on the monitor names. Only ones with a fixed date. */
const days: Record<string, string> = {
  "01-01": "New Year's Day", "02-14": "Valentine's Day", "04-09": "Araw ng Kagitingan", "05-01": "Labor Day", "06-12": "Independence Day", "08-21": "Ninoy Aquino Day",
  "10-31": "Halloween", "11-01": "All Saints' Day", "11-30": "Bonifacio Day", "12-08": "Immaculate Conception", "12-25": "Christmas Day", "12-30": "Rizal Day", "12-31": "New Year's Eve",
};
const two = (n: number) => String(n).padStart(2, "0");
export const dayName = (month: number, day: number): string | undefined => days[`${two(month)}-${two(day)}`];

export function holidayNow(): Holiday | undefined {
  const asked = new URLSearchParams(location.search).get("theme");
  if (asked) return holidays.find((h) => h.id === asked)?.id;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", month: "2-digit", day: "2-digit" }).format(new Date());
  return holidays.find(({ from, to }) => (from <= to ? today >= from && today <= to : today >= from || today <= to))?.id;
}
