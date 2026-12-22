import { useEffect, useState } from "react";

/** The classroom stands in Marikina, so every visitor sees the light and weather there right now. */
const PLACE = "latitude=14.65&longitude=121.1";
const SOURCE = `https://api.open-meteo.com/v1/forecast?${PLACE}&current=weather_code,cloud_cover&daily=sunrise,sunset&timezone=Asia%2FManila&forecast_days=1`;

export type Sky = {
  night: number; // 0 is full day, 1 is full night
  minute: number; rise: number; set: number; // minutes after midnight in Marikina
  cloud: number; rain: number; storm: boolean;
  text: string;
};
type Weather = { code: number; cloud: number; rise: number; set: number };
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const minutes = (t: string) => { const [h, m] = t.slice(-5).split(":").map(Number); return h * 60 + m; };

/** Weather codes: https://open-meteo.com/en/docs (WMO 4677) */
function describe(code: number, cloud: number) {
  if (code >= 95) return { word: "thunderstorm", rain: 1 };
  if (code === 65 || code === 67 || code === 82) return { word: "heavy rain", rain: 1 };
  if (code === 63 || code === 66 || code === 81) return { word: "rain", rain: 0.7 };
  if (code >= 51) return { word: "light rain", rain: 0.4 };
  if (code >= 45) return { word: "fog", rain: 0 };
  return { word: cloud > 0.8 ? "cloudy" : cloud > 0.35 ? "partly cloudy" : "clear", rain: 0 };
}

/** `?time=21:30&weather=95` shows another moment, to preview the page. */
const preview = new URLSearchParams(location.search);

function now(w?: Weather): Sky {
  const clock = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Manila", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
  const asked = preview.get("time") ?? "", at = /^\d\d:\d\d$/.test(asked) ? asked : clock, t = minutes(at);
  const rise = w?.rise ?? 355, set = w?.set ?? 1080; // about 5:55 and 18:00 all year
  const night = 1 - clamp((t - rise + 40) / 45) * clamp((set + 42 - t) / 45);
  const code = Number(preview.get("weather") ?? w?.code ?? 0), sky = describe(code, w?.cloud ?? 0);
  const cloud = sky.rain ? Math.max(0.8, w?.cloud ?? 0) : code === 3 || code === 45 || code === 48 ? 1 : w?.cloud ?? 0;
  const word = describe(code, cloud).word, h = Number(at.slice(0, 2));
  const time = `${h % 12 || 12}:${at.slice(3)} ${h < 12 ? "AM" : "PM"}`;
  return { night, minute: t, rise, set, cloud, rain: sky.rain, storm: code >= 95, text: `Marikina, ${time}${w || preview.has("weather") ? `, ${word}` : ""}` };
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
  const dark = sky.night > 0.5;
  useEffect(() => {
    document.documentElement.dataset.mode = dark ? "night" : "day";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#14205c" : "#eff3ff");
  }, [dark]);
  return sky;
}
