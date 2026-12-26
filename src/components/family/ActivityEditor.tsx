import { useEffect, useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  CATEGORIES, MEMBERS, REMINDER_OPTIONS, reminderKey, reminderLabel, RESPONSIBLES, uid,
  type Activity, type MemberId, type Recurrence,
} from "@/lib/family";
import { useFamily } from "@/lib/store";

const empty = (date?: string): Activity => ({
  id: uid(), title: "", date: date ?? format(new Date(), "yyyy-MM-dd"), start: "", end: "",
  responsible: "adult2", participants: [], category: "otros", location: "", notes: "",
  reminders: [{ type: "before", minutes: 60 }], recurrence: { freq: "none" }, completedDates: [],
});

export function ActivityEditor() {
  const { editor, closeEditor, save, activities } = useFamily();
  const [a, setA] = useState<Activity>(empty());
  const [customMin, setCustomMin] = useState("30");
  const [customDay, setCustomDay] = useState("");
  const [customTime, setCustomTime] = useState("09:00");
  const isEdit = !!editor.activity && activities.some((x) => x.id === editor.activity!.id);

  useEffect(() => {
    if (editor.open) setA(editor.activity ? structuredClone(editor.activity) : empty(editor.date));
  }, [editor]);

  const set = <K extends keyof Activity>(k: K, v: Activity[K]) => setA((p) => ({ ...p, [k]: v }));
  const toggleP = (id: MemberId) =>
    set("participants", a.participants.includes(id) ? a.participants.filter((x) => x !== id) : [...a.participants, id]);
  const hasRem = (k: string) => a.reminders.some((r) => reminderKey(r) === k);
  const toggleRem = (r: Activity["reminders"][number]) =>
    set("reminders", hasRem(reminderKey(r)) ? a.reminders.filter((x) => reminderKey(x) !== reminderKey(r)) : [...a.reminders, r]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const title = a.title.trim();
    if (!title) { toast.error("Ponle un nombre a la actividad"); return; }
    if (a.start && a.end && a.end < a.start) { toast.error("La hora de fin es anterior a la de inicio"); return; }
    save({ ...a, title: title.slice(0, 120), start: a.start || undefined, end: a.end || undefined });
    toast.success(isEdit ? "Actividad actualizada" : "Actividad añadida");
    closeEditor();
  };

  return (
    <Dialog open={editor.open} onOpenChange={(o) => !o && closeEditor()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{isEdit ? "Editar actividad" : "Nueva actividad"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <input autoFocus className="field text-lg font-semibold" placeholder="¿Qué hay que hacer?" maxLength={120}
            value={a.title} onChange={(e) => set("title", e.target.value)} />

          <div className="grid grid-cols-3 gap-2">
            <L t="Fecha"><input type="date" required className="field" value={a.date} onChange={(e) => set("date", e.target.value)} /></L>
            <L t="Inicio"><input type="time" className="field" value={a.start ?? ""} onChange={(e) => set("start", e.target.value)} /></L>
            <L t="Fin"><input type="time" className="field" value={a.end ?? ""} onChange={(e) => set("end", e.target.value)} /></L>
          </div>

          <L t="Categoría">
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => (
                <button type="button" key={c.id} data-on={a.category === c.id} className="chip" onClick={() => set("category", c.id)}>
                  {c.emoji} {c.name}
                </button>
              ))}
            </div>
          </L>

          <L t="Responsable">
            <div className="flex flex-wrap gap-1.5">
              {RESPONSIBLES.map((m) => (
                <button type="button" key={m.id} data-on={a.responsible === m.id} className="chip" onClick={() => set("responsible", m.id)}>{m.name}</button>
              ))}
            </div>
          </L>
          <L t="¿Para quién es?">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                data-on={a.participants.length === MEMBERS.length}
                className="chip"
                onClick={() => set("participants", a.participants.length === MEMBERS.length ? [] : MEMBERS.map((m) => m.id))}
              >
                Todos
              </button>
              {MEMBERS.map((m) => (
                <button type="button" key={m.id} data-on={a.participants.includes(m.id)} className="chip" onClick={() => toggleP(m.id)}>{m.name}</button>
              ))}
            </div>
          </L>

          <L t="Avisos">
            <div className="flex flex-wrap gap-1.5">
              {REMINDER_OPTIONS.map((o) => (
                <button type="button" key={reminderKey(o.value)} data-on={hasRem(reminderKey(o.value))} className="chip" onClick={() => toggleRem(o.value)}>{o.label}</button>
              ))}
              {a.reminders.filter((r) => !REMINDER_OPTIONS.some((o) => reminderKey(o.value) === reminderKey(r))).map((r) => (
                <button type="button" key={reminderKey(r)} data-on className="chip" onClick={() => toggleRem(r)}>
                  {reminderLabel(r)} ✕
                </button>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2 text-sm">
              <input type="number" min={1} max={10080} className="field w-24" value={customMin} onChange={(e) => setCustomMin(e.target.value)} />
              <span className="text-muted-foreground">minutos antes</span>
              <button type="button" className="chip" onClick={() => {
                const n = Math.round(Number(customMin));
                if (n > 0 && n <= 10080 && !hasRem(`before-${n}`)) toggleRem({ type: "before", minutes: n });
              }}>+ Añadir</button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">Personalizado:</span>
              <input type="date" aria-label="Día del aviso" className="field w-auto" value={customDay} onChange={(e) => setCustomDay(e.target.value)} />
              <input type="time" aria-label="Hora del aviso" className="field w-auto" value={customTime} onChange={(e) => setCustomTime(e.target.value)} />
              <button type="button" className="chip" onClick={() => {
                if (!customDay || !customTime) return;
                const r = { type: "at" as const, at: `${customDay}T${customTime}` };
                if (!hasRem(reminderKey(r))) toggleRem(r);
              }}>+ Añadir</button>
            </div>
          </L>

          <div className="grid grid-cols-2 gap-2">
            <L t="Se repite">
              <select className="field" value={a.recurrence.freq}
                onChange={(e) => set("recurrence", { ...a.recurrence, freq: e.target.value as Recurrence["freq"] })}>
                <option value="none">No se repite</option>
                <option value="daily">Cada día</option>
                <option value="weekly">Cada semana</option>
                <option value="monthly">Cada mes</option>
                <option value="custom">Personalizado</option>
              </select>
            </L>
            {a.recurrence.freq === "custom" ? (
              <L t="Cada cuántos días">
                <input type="number" min={1} max={365} className="field" value={a.recurrence.interval ?? 2}
                  onChange={(e) => set("recurrence", { ...a.recurrence, interval: Math.max(1, Number(e.target.value)) })} />
              </L>
            ) : a.recurrence.freq !== "none" ? (
              <L t="Hasta (opcional)">
                <input type="date" className="field" value={a.recurrence.until ?? ""}
                  onChange={(e) => set("recurrence", { ...a.recurrence, until: e.target.value || undefined })} />
              </L>
            ) : <div />}
          </div>

          <L t="Ubicación"><input className="field" maxLength={200} placeholder="Opcional" value={a.location ?? ""} onChange={(e) => set("location", e.target.value)} /></L>
          <L t="Notas"><textarea className="field min-h-20" maxLength={1000} placeholder="Opcional" value={a.notes ?? ""} onChange={(e) => set("notes", e.target.value)} /></L>

          <div className="sticky bottom-0 -mx-6 flex justify-end gap-2 border-t bg-card px-6 pt-3">
            <button type="button" onClick={closeEditor} className="rounded-full px-4 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted">Cancelar</button>
            <button type="submit" className="rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground hover:opacity-90">
              {isEdit ? "Guardar cambios" : "Añadir"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function L({ t, children }: { t: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-muted-foreground">{t}</span>
      {children}
    </label>
  );
}
