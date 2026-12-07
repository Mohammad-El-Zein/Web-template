import { addDays, localDate, localMinutes, toMinutes, toTime, weekdayOf, zonedToDate } from "./format";

const STEP = 15;

// Zeitfenster eines Datums in Minuten: eigene Öffnungszeiten (über Mitternacht bis 24:00)
// plus der Teil nach Mitternacht vom Vortag
const windowsOf = (hours, isoDate) => {
  const own = (hours?.days?.[weekdayOf(isoDate)] || []).map((s) => [toMinutes(s.open), toMinutes(s.close)]);
  const prev = (hours?.days?.[weekdayOf(addDays(isoDate, -1))] || []).map((s) => [toMinutes(s.open), toMinutes(s.close)]);
  const list = [];
  own.forEach(([o, c]) => {
    if (o === null || c === null || o === c) return;
    list.push([o, c < o ? 24 * 60 : c]);
  });
  prev.forEach(([o, c]) => {
    if (o !== null && c !== null && c < o) list.push([0, c]);
  });
  return list;
};

// Mögliche Abhol-/Lieferzeiten eines Tages ("HH:mm"), alle 15 Min., frühestens jetzt + Zubereitungszeit
// und frühestens Öffnung + Zubereitungszeit (die Küche muss erst anfangen)
export const preorderTimes = (settings, isoDate, now = new Date()) => {
  const { openingHours, ordering } = settings;
  const tz = openingHours.timeZone;
  const lead = ordering.preparationMinutes;
  const earliestToday = isoDate === localDate(tz, now) ? localMinutes(tz, now) + lead : 0;
  const times = new Set();
  windowsOf(openingHours, isoDate).forEach(([open, close]) => {
    const from = Math.max(open + lead, earliestToday);
    for (let m = Math.ceil(from / STEP) * STEP; m < close; m += STEP) times.add(m);
  });
  return [...times].sort((a, b) => a - b).map(toTime);
};

// Tage mit mindestens einer möglichen Zeit: heute bis heute + preorderDaysAhead
export const preorderDays = (settings, now = new Date()) => {
  const today = localDate(settings.openingHours.timeZone, now);
  return Array.from({ length: settings.ordering.preorderDaysAhead + 1 }, (_, i) => addDays(today, i))
    .filter((d) => preorderTimes(settings, d, now).length > 0);
};

// Ortszeit des Restaurants als ISO-Zeitpunkt für das Backend
export const preorderInstant = (settings, isoDate, time) => zonedToDate(isoDate, time, settings.openingHours.timeZone).toISOString();
