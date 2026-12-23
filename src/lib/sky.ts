import { useEffect, useState } from "react";

/** The classroom stands in Marikina, so every visitor sees the light and weather there right now. */
const PLACE = "latitude=14.65&longitude=121.1";
const SOURCE = `https://api.open-meteo.com/v1/forecast?${PLACE}&current=weather_code,cloud_cover&daily=sunrise,sunset&timezone=Asia%2FManila&forecast_days=1`;

export type Sky = {
  night: number; // 0 is full day, 1 is full night
  minute: number; rise: number; set: number; // minutes after midnight in Marikina
  cloud: number; rain: number; storm: boolean;
  known: boolean; // false while there is no weather report
};
/** How the taskbar on the monitor writes it. */
export const clockText = ({ minute }: Sky) => `${Math.floor(minute / 60) % 12 || 12}:${String(minute % 60).padStart(2, "0")} ${minute < 720 ? "AM" : "PM"}`;
export const dayText = () => new Date().toLocaleDateString("en", { timeZone: "Asia/Manila", weekday: "short", day: "numeric", month: "short" });
export const weatherText = (s: Sky) => s.storm ? "Thunderstorm" : s.rain > 0.5 ? "Rain" : s.rain ? "Light rain" : s.cloud > 0.6 ? "Cloudy" : s.night > 0.5 ? "Clear night" : "Sunny";
type Weather = { code: number; cloud: number; rise: number; set: number };
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const minutes = (t: string) => { const [h, m] = t.slice(-5).split(":").map(Number); return h * 60 + m; };

/** How hard it rains for a weather code: https://open-meteo.com/en/docs (WMO 4677) */
function rainfall(code: number) {
  if (code >= 95 || code === 65 || code === 67 || code === 82) return 1;
  if (code >= 71 && code <= 77) return 0;
  return code === 63 || code === 66 || code === 81 ? 0.7 : code >= 51 ? 0.4 : 0;
}

/** `?time=21:30&weather=95` shows another moment, to preview the page. */
const preview = new URLSearchParams(location.search);

function now(w?: Weather): Sky {
  const clock = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Manila", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
  const asked = preview.get("time") ?? "", at = /^\d\d:\d\d$/.test(asked) ? asked : clock, t = minutes(at);
  const rise = w?.rise ?? 355, set = w?.set ?? 1080; // about 5:55 and 18:00 all year
  const night = 1 - clamp((t - rise + 40) / 45) * clamp((set + 42 - t) / 45);
  const code = Number(preview.get("weather") ?? w?.code ?? 0), rain = rainfall(code);
  const cloud = rain ? Math.max(0.8, w?.cloud ?? 0) : code === 3 || code === 45 || code === 48 ? 1 : w?.cloud ?? 0;
  return { night, minute: t, rise, set, cloud, rain, storm: code >= 95, known: !!w || preview.has("weather") };
}

async function load(): Promise<Weather | undefined> {
  try {
    const r = await fetch(SOURCE, { signal: AbortSignal.timeout(8000), referrerPolicy: "no-referrer" });
    if (!r.ok) return;
    const d = await r.json();
    const w = { code: d.current.weather_code, cloud: d.current.cloud_cover / 100, rise: minutes(d.daily.sunrise[0]), set: minutes(d.daily.sunset[0]) };
    if (Object.values(w).every(Number.isFinite)) return w;
  } catch { /* no weather: the clock alone still sets the light */ }
}

export function useSky() {
  const [sky, setSky] = useState(() => now());
  useEffect(() => {
    let weather: Weather | undefined, last = 0, gone = false;
    const tick = async () => {
      if (document.hidden) return;
      setSky(now(weather));
      if (Date.now() - last < 15 * 60_000) return;
      last = Date.now();
      weather = (await load()) ?? weather;
      if (!gone) setSky(now(weather));
    };
    void tick();
    const timer = setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => { gone = true; clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, []);
  return sky;
}
