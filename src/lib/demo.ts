import { addDays, format, startOfWeek } from "date-fns";
import { uid, occurrencesBetween, type Activity, type MemberId } from "./family";
import { clearPersonalAccess, hasLocalAccess } from "./personal-access";

/**
 * Modo demostración: requiere la clave visible de ejemplo.
 * Todo se guarda solo en el navegador del visitante (localStorage), sin tocar
 * la base de datos real. Al salir, se cierra la sesión; los datos de ejemplo se conservan.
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
  return hasLocalAccess();
}

export function enterDemo() {
  if (!hasLocalAccess()) return;
  try { localStorage.setItem(FLAG, "1"); if (!localStorage.getItem(ACT)) seed(); } catch { /* almacenamiento no disponible */ }
  window.dispatchEvent(new Event(EVENT));
}

export function exitDemo() {
  clearPersonalAccess();
  try { localStorage.removeItem(FLAG); } catch { /* ignorar */ }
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

const legacyMembers: Record<number, string> = {"1692767645":"adult1","896035491":"adult2","1279066314":"child1","228849900":"child2","3438918404":"pet1","2570703050":"pet2"};
function neutralMember(v: MemberId): MemberId {
  if (typeof v !== "string") return v;
  let h = 2166136261;
  for (let i=0;i<v.length;i++) h=Math.imul(h^v.charCodeAt(i),16777619)>>>0;
  return (legacyMembers[h] || v) as MemberId;
}
function neutralActivities(rows: Activity[]): Activity[] {
  if (!Array.isArray(rows)) return [];
  return rows.map(a => a && typeof a === "object" ? {...a, responsible:neutralMember(a.responsible), participants:Array.isArray(a.participants)?a.participants.map(neutralMember):a.participants} : a);
}

export const demoActivities = {
  load: () => { const rows=read<Activity[]>(ACT, []); const normalized=neutralActivities(rows); if(JSON.stringify(rows)!==JSON.stringify(normalized)) write(ACT,normalized); return normalized; },
  save: (list: Activity[]) => write(ACT, neutralActivities(list)),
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
    { ...base, id: uid(), title: "Revisión pediatra", date: d(1), start: "10:30", responsible: "adult1", participants: ["child1"], category: "medicos", location: "Centro de salud", reminders: [{ type: "dayBefore" }] },
    { ...base, id: uid(), title: "Natación", date: d(0), start: "17:30", end: "18:30", responsible: "adult2", participants: ["child2"], category: "actividades", recurrence: { freq: "weekly" } },
    { ...base, id: uid(), title: "Paseo con los perros", date: d(0), start: "08:00", responsible: "adult2", participants: ["pet1", "pet2"], category: "paseos", recurrence: { freq: "daily" } },
    { ...base, id: uid(), title: "Reunión de tutoría", date: d(3), start: "16:00", responsible: "adult1", participants: ["child2"], category: "colegio" },
    { ...base, id: uid(), title: "Vacuna anual", date: d(5), start: "12:00", responsible: "adult2", participants: ["pet2"], category: "veterinario" },
    { ...base, id: uid(), title: "Pagar recibo de la luz", date: d(2), responsible: "adult1", category: "gestiones" },
    { ...base, id: uid(), title: "Cena con los abuelos", date: d(6), start: "21:00", responsible: "adult2", participants: ["child1", "child2"], category: "comidas" },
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

/** The native portfolio bridge, scoped to the same-origin local demonstration. */
type BridgeInput={id:string;title:string;date:string;time?:string;endTime?:string;source?:string;location?:string;description?:string;reminderMinutes?:number};
const validDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v+"T12:00:00Z")) && new Date(v+"T12:00:00Z").toISOString().slice(0,10)===v;
const validClock = (v: unknown): v is string => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const assertLocal = () => { if (!DEMO_ONLY || !hasLocalAccess()) throw Error("Acceso de demostración requerido"); };
export const plannerBridge = {
  add(input: BridgeInput): Activity {
    assertLocal();
    if(!input || typeof input.id!=="string" || !/^[a-z0-9_-]{4,150}$/i.test(input.id) || typeof input.title!=="string" || !input.title.trim() || input.title.length>200 || !validDay(input.date) || input.time!==undefined&&!validClock(input.time) || input.endTime!==undefined&&(!validClock(input.endTime)||input.time!==undefined&&input.endTime<=input.time)) throw Error("Datos de agenda inválidos");
    enterDemo(); const rows=demoActivities.load(), old=rows.find(a=>a.id===input.id); if(old)return old;
    const minutes=Number(input.reminderMinutes??15), row:Activity={id:input.id,title:input.title,date:input.date,start:input.time,end:input.endTime,responsible:"adult2",participants:[],category:input.source==="Surca"?"escapadas":"actividades",location:typeof input.location==="string"?input.location.slice(0,200):undefined,notes:[String(input.description||"").slice(0,3000),"Procedencia: "+String(input.source||"Oficina Virtual de Agentes").slice(0,100)].filter(Boolean).join("\n"),reminders:Number.isSafeInteger(minutes)&&minutes>0&&minutes<=10080?[{type:"before",minutes}]:[],recurrence:{freq:"none"},completedDates:[]};
    demoActivities.save([...rows,row]); window.dispatchEvent(new Event("jec-planner-activities")); return row;
  },
  read(): Activity[] { assertLocal(); enterDemo(); return demoActivities.load(); },
  conflicts(input: {id?:string;date:string;time:string;endTime?:string}) {
    assertLocal(); enterDemo(); if(!validDay(input.date)||!validClock(input.time)||input.endTime!==undefined&&!validClock(input.endTime))throw Error("Fecha u hora inválida");
    const start=new Date(input.date+"T00:00:00"), end=new Date(start); end.setHours(23,59,59,999);
    const limit=input.endTime||input.time;
    return occurrencesBetween(demoActivities.load(),start,end).filter(o=>!o.completed&&o.activity.id!==input.id&&o.activity.start&&o.activity.start<limit&&(o.activity.end?o.activity.end>input.time:o.activity.start>=input.time)).map(o=>({title:o.activity.title,date:input.date,start:o.activity.start,end:o.activity.end||o.activity.start}));
  }
};
export function installPlannerBridge() { if (typeof window !== "undefined" && hasLocalAccess() && DEMO_ONLY) (window as Window & {JEC_Planner?: typeof plannerBridge}).JEC_Planner=plannerBridge; }
