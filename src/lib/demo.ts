import { addDays, format, startOfWeek } from "date-fns";
import { uid, type Activity } from "./family";

/**
 * Modo demostración: permite entrar sin usuario ni contraseña.
 * Todo se guarda solo en el navegador del visitante (localStorage), sin tocar
 * la base de datos real. Al salir, los datos de ejemplo se borran.
 */
/** Esta copia es solo de demostración: no se conecta a ninguna cuenta real. */
export const DEMO_ONLY = true;

const FLAG = "planificador-demo";
const PUSH = "planificador-demo:push";
const ACT = "planificador-demo:activities";
const SHOP = "planificador-demo:shopping";
const MEALS = "planificador-demo:meals";
const EVENT = "planificador-demo-change";

export type DemoShoppingItem = { id: string; name: string; done: boolean; created_at: string };

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* almacenamiento no disponible */ }
}

export function isDemo(): boolean {
  try { return localStorage.getItem(FLAG) === "1"; } catch { return false; }
}

export function enterDemo() {
  try { localStorage.setItem(FLAG, "1"); } catch { /* ignorar */ }
  if (!localStorage.getItem(ACT)) seed();
  window.dispatchEvent(new Event(EVENT));
}

export function exitDemo() {
  try { [FLAG, ACT, SHOP, MEALS, PUSH].forEach((k) => localStorage.removeItem(k)); } catch { /* ignorar */ }
  window.dispatchEvent(new Event(EVENT));
}

export function onDemoChange(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

export const demoPush = {
  isOn: () => read<boolean>(PUSH, false),
  set: (on: boolean) => write(PUSH, on),
};

export const demoActivities = {
  load: () => read<Activity[]>(ACT, []),
  save: (list: Activity[]) => write(ACT, list),
};
export const demoShopping = {
  load: () => read<DemoShoppingItem[]>(SHOP, []),
  save: (list: DemoShoppingItem[]) => write(SHOP, list),
  add: (names: string[]) => {
    const now = new Date().toISOString();
    const items = names.map((name) => ({ id: uid(), name, done: false, created_at: now }));
    write(SHOP, [...read<DemoShoppingItem[]>(SHOP, []), ...items]);
    return items;
  },
};
export const demoMeals = {
  load: () => read<Record<string, string>>(MEALS, {}),
  set: (id: string, text: string) => write(MEALS, { ...read<Record<string, string>>(MEALS, {}), [id]: text }),
};

function seed() {
  const today = new Date();
  const d = (n: number) => format(addDays(today, n), "yyyy-MM-dd");
  const base = { participants: [], reminders: [], recurrence: { freq: "none" as const }, completedDates: [] };
  const activities: Activity[] = [
    { ...base, id: uid(), title: "Revisión pediatra", date: d(1), start: "10:30", responsible: "noelia", participants: ["julia"], category: "medicos", location: "Centro de salud", reminders: [{ type: "dayBefore" }] },
    { ...base, id: uid(), title: "Natación", date: d(0), start: "17:30", end: "18:30", responsible: "jordi", participants: ["nil"], category: "actividades", recurrence: { freq: "weekly" } },
    { ...base, id: uid(), title: "Paseo con los perros", date: d(0), start: "08:00", responsible: "jordi", participants: ["loki", "nami"], category: "paseos", recurrence: { freq: "daily" } },
    { ...base, id: uid(), title: "Reunión de tutoría", date: d(3), start: "16:00", responsible: "noelia", participants: ["nil"], category: "colegio" },
    { ...base, id: uid(), title: "Vacuna anual", date: d(5), start: "12:00", responsible: "jordi", participants: ["nami"], category: "veterinario" },
    { ...base, id: uid(), title: "Pagar recibo de la luz", date: d(2), responsible: "noelia", category: "gestiones" },
    { ...base, id: uid(), title: "Cena con los abuelos", date: d(6), start: "21:00", responsible: "jordi", participants: ["julia", "nil"], category: "comidas" },
  ];
  write(ACT, activities);
  demoShopping.save([]);
  demoShopping.add(["Leche", "Pan", "Fruta", "Yogures", "Pienso perros"]);
  const monday = startOfWeek(today, { weekStartsOn: 1 });
  const meals: Record<string, string> = {};
  const plan = [["Lentejas", "Tortilla de patatas"], ["Macarrones", "Crema de verduras"], ["Pollo al horno", "Pizza casera"]];
  plan.forEach(([comida, cena], i) => {
    const key = format(addDays(monday, i), "yyyy-MM-dd");
    meals[`${key}:comida`] = comida!;
    meals[`${key}:cena`] = cena!;
  });
  write(MEALS, meals);
}
