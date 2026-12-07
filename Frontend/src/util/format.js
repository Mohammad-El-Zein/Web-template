// Formatierung von Preisen und Daten passend zur Sprache (arabisch mit lateinischen Ziffern)
export const localeOf = (lang) => (lang === "ar" ? "ar-u-nu-latn" : lang === "en" ? "en-GB" : "de-DE");

export const formatPrice = (value, lang) =>
  new Intl.NumberFormat(localeOf(lang), { style: "currency", currency: "EUR" }).format(Number(value) || 0);

// Heutiges Datum (YYYY-MM-DD) in der Zeitzone des Restaurants
export const localDate = (timeZone, date = new Date()) => {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
};

// Minuten seit Mitternacht in der Zeitzone des Restaurants
export const localMinutes = (timeZone, date = new Date()) => {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
    const get = (type) => Number(parts.find((p) => p.type === type)?.value);
    return get("hour") * 60 + get("minute");
  } catch {
    return date.getHours() * 60 + date.getMinutes();
  }
};

export const addDays = (isoDate, days) => {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

// Wochentag eines Datums (MONDAY ... SUNDAY)
export const weekdayOf = (isoDate) =>
  ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"][new Date(`${isoDate}T12:00:00Z`).getUTCDay()];

// Datum als Text, z. B. formatDay("2026-12-07", "de", { weekday: "short", day: "numeric", month: "short" })
export const formatDay = (isoDate, lang, options) =>
  new Intl.DateTimeFormat(localeOf(lang), { timeZone: "UTC", ...options }).format(new Date(`${isoDate}T12:00:00Z`));

export const toMinutes = (time) => {
  const [h, m] = String(time || "").split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
};

export const toTime = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

// Ortszeit des Restaurants (Datum + "HH:mm") als Zeitpunkt (Date), auch über Sommer-/Winterzeit hinweg
export const zonedToDate = (isoDate, time, timeZone) => {
  const [y, mo, d] = isoDate.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const wanted = Date.UTC(y, mo - 1, d, h, mi);
  const offsetAt = (ms) => {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date(ms));
    const get = (type) => Number(parts.find((p) => p.type === type)?.value);
    return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute")) - ms;
  };
  let guess = wanted - offsetAt(wanted);
  guess = wanted - offsetAt(guess);
  return new Date(guess);
};
