import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  differenceInCalendarMonths,
  format,
  parseISO,
  startOfDay,
  subDays,
} from "date-fns";
import { fromZonedTime, formatInTimeZone } from "date-fns-tz";

export type MemberId = "adult1" | "adult2" | "child1" | "child2" | "pet1" | "pet2";
export type CategoryId = "medicos" | "colegio" | "actividades" | "casa" | "compras" | "gestiones" | "paseos" | "veterinario" | "escapadas" | "comidas" | "otros";

export const MEMBERS: { id: MemberId; name: string; initial: string }[] = [
  { id: "adult1", name: "Clara", initial: "C" },
  { id: "adult2", name: "Marc", initial: "M" },
  { id: "child1", name: "Iris", initial: "I" },
  { id: "child2", name: "Leo", initial: "L" },
  { id: "pet1", name: "Toby", initial: "T" },
  { id: "pet2", name: "Luna", initial: "L" },
];

/** Mascotas: aparecen en la familia y pueden ser destinatarias, pero no responsables. */
export const PET_IDS: MemberId[] = ["pet1", "pet2"];
/** Sólo los adultos pueden figurar como responsables; los peques siguen siendo destinatarios. */
export const ADULT_IDS: MemberId[] = ["adult1", "adult2"];
export const RESPONSIBLES: { id: MemberId; name: string; initial: string }[] = MEMBERS.filter((m) => ADULT_IDS.includes(m.id));

export const CATEGORIES: { id: CategoryId; name: string; emoji: string }[] = [
  { id: "medicos", name: "Médicos", emoji: "🩺" },
  { id: "colegio", name: "Colegio", emoji: "🎒" },
  { id: "actividades", name: "Actividades", emoji: "🎭" },
  { id: "casa", name: "Casa", emoji: "🏡" },
  { id: "compras", name: "Compras", emoji: "🛒" },
  { id: "gestiones", name: "Gestiones", emoji: "📄" },
  { id: "paseos", name: "Paseos", emoji: "🐾" },
  { id: "veterinario", name: "Veterinario", emoji: "💉" },
  { id: "escapadas", name: "Escapada familiar", emoji: "🧳" },
  { id: "comidas", name: "Comidas y cenas", emoji: "🍽️" },
  { id: "otros", name: "Otros", emoji: "✨" },
];

export type Reminder =
  | { type: "dayBefore" }
  | { type: "sameDay" }
  | { type: "before"; minutes: number }
  /** Custom day and time, Madrid local "yyyy-MM-ddTHH:mm". */
  | { type: "at"; at: string };

export type Recurrence = {
  freq: "none" | "daily" | "weekly" | "monthly" | "custom";
  /** For custom: repeat every `interval` days */
  interval?: number;
  until?: string | undefined;
};

export type Activity = {
  id: string;
  title: string;
  date: string; // yyyy-MM-dd
  start?: string | undefined; // HH:mm
  end?: string | undefined;
  responsible: MemberId;
  participants: MemberId[];
  category: CategoryId;
  location?: string | undefined;
  notes?: string | undefined;
  reminders: Reminder[];
  recurrence: Recurrence;
  completedDates: string[];
};

export type Occurrence = { activity: Activity; date: string; key: string; completed: boolean };

export const memberName = (id: MemberId) => MEMBERS.find((m) => m.id === id)?.name ?? id;
export const category = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)!;

export const REMINDER_OPTIONS: { label: string; value: Reminder }[] = [
  { label: "El día anterior", value: { type: "dayBefore" } },
  { label: "El mismo día", value: { type: "sameDay" } },
  { label: "2 horas antes", value: { type: "before", minutes: 120 } },
  { label: "1 hora antes", value: { type: "before", minutes: 60 } },
  { label: "15 minutos antes", value: { type: "before", minutes: 15 } },
];

export const reminderKey = (r: Reminder) => (r.type === "before" ? `before-${r.minutes}` : r.type === "at" ? `at-${r.at}` : r.type);
export const reminderLabel = (r: Reminder) => {
  if (r.type === "dayBefore") return "El día anterior";
  if (r.type === "sameDay") return "El mismo día";
  if (r.type === "at") {
    const [d = "", t = ""] = r.at.split("T");
    const [, mo, da] = d.split("-");
    return `${da}/${mo} a las ${t}`;
  }
  if (r.minutes % 60 === 0) return `${r.minutes / 60} h antes`;
  return `${r.minutes} min antes`;
};

/** Does a (possibly recurring) activity happen on `day`? */
export function occursOn(a: Activity, day: string): boolean {
  if (day < a.date) return false;
  if (a.recurrence.until && day > a.recurrence.until) return false;
  const base = parseISO(a.date);
  const d = parseISO(day);
  switch (a.recurrence.freq) {
    case "none":
      return day === a.date;
    case "daily":
      return true;
    case "weekly":
      return differenceInCalendarDays(d, base) % 7 === 0;
    case "monthly":
      return d.getDate() === base.getDate() && differenceInCalendarMonths(d, base) >= 0;
    case "custom": {
      const n = Math.max(1, a.recurrence.interval ?? 1);
      return differenceInCalendarDays(d, base) % n === 0;
    }
  }
}

export function occurrencesBetween(list: Activity[], from: Date, to: Date): Occurrence[] {
  const out: Occurrence[] = [];
  for (let d = startOfDay(from); d <= to; d = addDays(d, 1)) {
    const day = format(d, "yyyy-MM-dd");
    for (const a of list) {
      if (occursOn(a, day)) {
        out.push({ activity: a, date: day, key: `${a.id}_${day}`, completed: a.completedDates.includes(day) });
      }
    }
  }
  return out.sort((x, y) =>
    x.date === y.date ? (x.activity.start ?? "99").localeCompare(y.activity.start ?? "99") : x.date.localeCompare(y.date),
  );
}

/** When a reminder should fire for a given occurrence. Untimed activities count as 09:00. */
export function reminderTime(r: Reminder, date: string, start?: string): Date {
  const [h = 9, m = 0] = (start ?? "09:00").split(":").map(Number);
  const at = parseISO(date);
  at.setHours(h, m, 0, 0);
  if (r.type === "dayBefore") {
    const d = subDays(parseISO(date), 1);
    d.setHours(19, 0, 0, 0);
    return d;
  }
  if (r.type === "at") return parseISO(r.at);
  if (r.type === "sameDay") {
    const d = parseISO(date);
    d.setHours(8, 0, 0, 0);
    return d;
  }
  return new Date(at.getTime() - r.minutes * 60_000);
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

/** Push delivery uses Madrid wall-clock time regardless of the server timezone. */
export function pushReminderTime(r: Reminder, date: string, start?: string): Date {
  if (r.type === "dayBefore") {
    const previous = format(subDays(parseISO(date), 1), "yyyy-MM-dd");
    return fromZonedTime(`${previous}T19:00:00`, "Europe/Madrid");
  }
  if (r.type === "sameDay") return fromZonedTime(`${date}T08:00:00`, "Europe/Madrid");
  // Push checks run once each morning, so custom reminders go out in that day's check.
  if (r.type === "at") return fromZonedTime(`${r.at.slice(0, 10)}T07:00:00`, "Europe/Madrid");
  return new Date(fromZonedTime(`${date}T${start || "09:00"}:00`, "Europe/Madrid").getTime() - r.minutes * 60_000);
}

export function duePushReminders(activities: Activity[], now: Date, windowMs = 300_000) {
  const today = formatInTimeZone(now, "Europe/Madrid", "yyyy-MM-dd");
  // Custom reminders can be up to seven days before an occurrence.
  const occurrences = occurrencesBetween(activities, subDays(parseISO(today), 1), addDays(parseISO(today), 8));
  const seenAt = new Set<string>();
  return occurrences.flatMap((o) => o.completed ? [] : o.activity.reminders.flatMap((r) => {
    const at = pushReminderTime(r, o.date, o.activity.start);
    const delay = now.getTime() - at.getTime();
    // Once-daily runs use a wide window, so skip reminders whose event already started.
    const [h = 9, m = 0] = (o.activity.start ?? "09:00").split(":").map(Number);
    const startAt = fromZonedTime(`${o.date}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`, "Europe/Madrid");
    if (!(delay >= 0 && delay < windowMs && startAt.getTime() > now.getTime())) return [];
    // A custom date is absolute: send it once even for recurring activities.
    if (r.type === "at") { const k = `${o.activity.id}:${r.at}`; if (seenAt.has(k)) return []; seenAt.add(k); }
    return true
      ? [{ ...o, reminder: r, at, deliveryKey: `${o.key}:${reminderKey(r)}:${at.toISOString()}` }]
      : [];
  }));
}

export { addMonths };
