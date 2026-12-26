import type React from "react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { addDays } from "date-fns";
import { toast } from "sonner";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { DEMO_ONLY, demoActivities, exitDemo } from "./demo";
import { occurrencesBetween, reminderLabel, reminderTime, uid, type Activity } from "./family";

/**
 * Shared data layer backed by Lovable Cloud. Every screen reads/writes through
 * this provider; the connected store synchronizes authorized devices; the public example uses local records.
 */
type EditorState = { open: boolean; activity?: Activity | undefined; date?: string | undefined };

type Store = {
  activities: Activity[];
  ready: boolean;
  save: (a: Activity) => void;
  remove: (id: string) => void;
  duplicate: (a: Activity) => void;
  toggleComplete: (id: string, date: string) => void;
  editor: EditorState;
  openEditor: (activity?: Activity, date?: string) => void;
  closeEditor: () => void;
  signOut: () => Promise<void>;
  email: string | undefined;
  demo: boolean;
};

const g = globalThis as { __familyCtx?: React.Context<Store | null> };
const Ctx = (g.__familyCtx ??= createContext<Store | null>(null));

type Auth = { session: Session | null; loading: boolean };

export function useSession(): Auth {
  const [state, setState] = useState<Auth>({ session: null, loading: !DEMO_ONLY });
  useEffect(() => {
    if (DEMO_ONLY) return;
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setState({ session, loading: false }));
    supabase.auth.getSession().then(({ data: d }) => setState({ session: d.session, loading: false }));
    return () => data.subscription.unsubscribe();
  }, []);
  return state;
}

const persist = async (a: Activity) => {
  const { error } = await supabase
    .from("activities")
    .upsert({ id: a.id, data: a as unknown as Json, updated_at: new Date().toISOString() });
  if (error) toast.error("No se pudo guardar", { description: error.message });
};

export function FamilyProvider({ session, demo = false, children }: { session: Session | null; demo?: boolean; children: ReactNode }) {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [ready, setReady] = useState(false);
  const [editor, setEditor] = useState<EditorState>({ open: false });
  const listRef = useRef<Activity[]>([]);
  listRef.current = activities;

  useEffect(() => {
    if (demo) return;
    let alive = true;
    let unsubscribe: (() => void) | undefined;
    void import("./push").then(({ listenToPush }) => listenToPush((title, body) => toast(title, { description: body })))
      .then((cleanup) => { if (alive) unsubscribe = cleanup; else cleanup(); }).catch(() => {});
    return () => { alive = false; unsubscribe?.(); };
  }, [demo]);

  useEffect(() => {
    if (demo) {
      const refresh = () => setActivities(demoActivities.load());
      const onStorage = (event: StorageEvent) => { if(event.key === "planificador-demo:activities") refresh(); };
      refresh(); setReady(true);
      window.addEventListener("jec-planner-activities", refresh);
      window.addEventListener("storage", onStorage);
      return () => {window.removeEventListener("jec-planner-activities", refresh);window.removeEventListener("storage", onStorage);};
    }
    let alive = true;
    const load = async () => {
      const { data, error } = await supabase.from("activities").select("data");
      if (!alive) return;
      if (error) toast.error("No se pudieron cargar los datos", { description: error.message });
      setActivities((data ?? []).map((r) => r.data as unknown as Activity));
      setReady(true);
    };
    load();
    const ch = supabase
      .channel("activities-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "activities" }, (p) => {
        if (p.eventType === "DELETE") {
          const id = (p.old as { id?: string }).id;
          setActivities((l) => l.filter((x) => x.id !== id));
        } else {
          const a = (p.new as { data: Activity }).data;
          setActivities((l) => (l.some((x) => x.id === a.id) ? l.map((x) => (x.id === a.id ? a : x)) : [...l, a]));
        }
      })
      .subscribe();
    return () => {
      alive = false;
      supabase.removeChannel(ch);
    };
  }, [demo, session?.user.id]);

  // In-app reminders: check every 30s while the app is open.
  const fired = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!ready) return;
    const check = () => {
      const now = new Date();
      for (const o of occurrencesBetween(activities, addDays(now, -1), addDays(now, 2))) {
        if (o.completed) continue;
        for (const r of o.activity.reminders) {
          const t = reminderTime(r, o.date, o.activity.start);
          const k = `${o.key}_${JSON.stringify(r)}`;
          const diff = now.getTime() - t.getTime();
          if (diff >= 0 && diff < 60_000 && !fired.current.has(k)) {
            fired.current.add(k);
            const body = `${reminderLabel(r)}${o.activity.start ? ` · ${o.activity.start}` : ""}`;
            toast(`⏰ ${o.activity.title}`, { description: body });
          }
        }
      }
    };
    check();
    const i = setInterval(check, 30_000);
    return () => clearInterval(i);
  }, [activities, ready]);

  const save = useCallback((a: Activity) => {
    setActivities((list) => {
      const next = list.some((x) => x.id === a.id) ? list.map((x) => (x.id === a.id ? a : x)) : [...list, a];
      if (demo) demoActivities.save(next);
      return next;
    });
    if (!demo) void persist(a);
  }, [demo]);
  const remove = useCallback((id: string) => {
    setActivities((l) => {
      const next = l.filter((x) => x.id !== id);
      if (demo) demoActivities.save(next);
      return next;
    });
    if (demo) return;
    void supabase.from("activities").delete().eq("id", id).then(({ error }) => {
      if (error) toast.error("No se pudo borrar", { description: error.message });
    });
  }, [demo]);
  const duplicate = useCallback(
    (a: Activity) => save({ ...a, id: uid(), title: `${a.title} (copia)`, completedDates: [] }),
    [save],
  );
  const toggleComplete = useCallback(
    (id: string, date: string) => {
      const x = listRef.current.find((a) => a.id === id);
      if (!x) return;
      save({
        ...x,
        completedDates: x.completedDates.includes(date)
          ? x.completedDates.filter((d) => d !== date)
          : [...x.completedDates, date],
      });
    },
    [save],
  );

  return (
    <Ctx.Provider
      value={{
        activities, ready, save, remove, duplicate, toggleComplete, editor,
        openEditor: (activity, date) => setEditor({ open: true, activity, date }),
        closeEditor: () => setEditor({ open: false }),
        signOut: async () => {
          if (demo || !session) { exitDemo(); return; }
          const key = `family-push:${session.user.email ?? ""}`;
          const token = localStorage.getItem(key);
          if (token) {
            const { error } = await supabase.from("push_devices").delete().eq("token", token).eq("user_id", session.user.id);
            if (error) { toast.error("No se pudieron desactivar los avisos; inténtalo de nuevo antes de cerrar sesión"); return; }
            localStorage.removeItem(key);
            await import("./push").then(({ disablePush }) => disablePush()).catch(() => {});
          }
          await supabase.auth.signOut();
        },
        email: session?.user.email,
        demo,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useFamily() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useFamily outside provider");
  return c;
}
