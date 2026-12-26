import { format, isToday, isTomorrow, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { Bell, Check, Copy, MapPin, Pencil, Repeat, Trash2 } from "lucide-react";
import { category, memberName, MEMBERS, reminderLabel, type CategoryId, type MemberId, type Occurrence } from "@/lib/family";
import { useFamily } from "@/lib/store";
import { cn } from "@/lib/utils";

export const memberBg: Record<MemberId, string> = {
  adult1: "bg-m-adult1", adult2: "bg-m-adult2", child1: "bg-m-child1", child2: "bg-m-child2",
  pet1: "bg-m-pet1", pet2: "bg-m-pet2",
};
export const catBg: Record<CategoryId, string> = {
  medicos: "bg-c-medicos", colegio: "bg-c-colegio", actividades: "bg-c-actividades", casa: "bg-c-casa",
  compras: "bg-c-compras", gestiones: "bg-c-gestiones", paseos: "bg-c-paseos", veterinario: "bg-c-veterinario",
  escapadas: "bg-c-escapadas", comidas: "bg-c-comidas", otros: "bg-c-otros",
};

export function Avatar({ id, size = "md" }: { id: MemberId; size?: "xs" | "sm" | "md" | "lg" }) {
  const m = MEMBERS.find((x) => x.id === id);
  if (!m) return null;
  return (
    <span
      title={m.name}
      className={cn(
        "inline-grid shrink-0 place-items-center overflow-hidden rounded-full font-bold text-primary-foreground ring-2 ring-card",
        memberBg[id],
        size === "xs" && "h-4 w-4 text-[9px] ring-1",
        size === "sm" && "h-6 w-6 text-[11px]",
        size === "md" && "h-8 w-8 text-sm",
        size === "lg" && "h-12 w-12 text-lg",
      )}
    >
      {m.initial}
    </span>
  );
}

export function dayLabel(date: string) {
  const d = parseISO(date);
  if (isToday(d)) return "Hoy";
  if (isTomorrow(d)) return "Mañana";
  return format(d, "EEEE d 'de' MMMM", { locale: es });
}

export type AvatarSize = "xs" | "sm" | "md" | "lg";

export function ParticipantAvatars({ participants, size = "sm" }: { participants: MemberId[]; size?: AvatarSize }) {
  if (!participants.length) return null;
  return (
    <span className="flex flex-wrap items-center gap-0.5" aria-label={`Para: ${participants.map(memberName).join(", ")}`}>
      {Array.from(new Set(participants)).map((id) => <Avatar key={id} id={id} size={size} />)}
    </span>
  );
}

export function ParticipantTiles({ participants, maxPx = 44, minPx = 20 }: { participants: MemberId[]; maxPx?: number; minPx?: number }) {
  const ids = Array.from(new Set(participants));
  if (!ids.length) return null;
  const n = ids.length;
  return (
    <span
      className="grid w-full min-w-0 gap-0.5"
      style={{
        gridTemplateColumns: `repeat(auto-fit, minmax(${minPx}px, 1fr))`,
        maxWidth: maxPx * n + (n - 1) * 2,
      }}
      aria-label={`Para: ${ids.map(memberName).join(", ")}`}
    >
      {ids.map((id) => {
        const m = MEMBERS.find((x) => x.id === id);
        return (
          <span key={id} title={m?.name} className={cn("aspect-square w-full min-w-0 overflow-hidden rounded-full", memberBg[id])}>
            <span className="grid h-full w-full place-items-center text-[10px] font-bold text-primary-foreground">{m?.initial}</span>
          </span>
        );
      })}
    </span>
  );
}

export function ActivityCard({ o, showDate = true, compact = false, participantsOnly = false, participantSize = "sm" }: { o: Occurrence; showDate?: boolean; compact?: boolean; participantsOnly?: boolean; participantSize?: AvatarSize }) {
  const { toggleComplete, openEditor, duplicate, remove } = useFamily();
  const a = o.activity;
  const c = category(a.category);
  const people = Array.from(new Set([a.responsible, ...a.participants]));
  return (
    <div className={cn("card-soft group relative flex gap-3 overflow-hidden p-3 pl-4", o.completed && "opacity-60")}>
      <span className={cn("absolute inset-y-0 left-0 w-1.5", catBg[a.category])} />
      <button
        aria-label={o.completed ? "Marcar como pendiente" : "Marcar como completada"}
        onClick={() => toggleComplete(a.id, o.date)}
        className={cn(
          "mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition",
          o.completed ? "border-success bg-success text-primary-foreground" : "border-input hover:border-success",
        )}
      >
        {o.completed && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <button onClick={() => openEditor(a)} className="text-left">
            <p className={cn("font-semibold leading-tight", o.completed && "line-through")}>
              <span className="mr-1">{c.emoji}</span>
              {a.title}
            </p>
          </button>
          {participantsOnly ? <ParticipantAvatars participants={a.participants} size={participantSize} /> : (
            <div className="flex -space-x-1.5">
              {people.map((p) => <Avatar key={p} id={p} size="sm" />)}
            </div>
          )}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {showDate && <span className="capitalize">{dayLabel(o.date)} · </span>}
          {a.start ? `${a.start}${a.end ? `–${a.end}` : ""}` : "Todo el día"}
          {" · "}
          {memberName(a.responsible)}
        </p>
        {!compact && (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {a.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{a.location}</span>}
            {a.reminders.length > 0 && (
              <span className="inline-flex items-center gap-1"><Bell className="h-3 w-3" />{a.reminders.map(reminderLabel).join(", ")}</span>
            )}
            {a.recurrence.freq !== "none" && <span className="inline-flex items-center gap-1"><Repeat className="h-3 w-3" />Se repite</span>}
          </div>
        )}
        {!compact && (
          <div className="mt-2 flex gap-1 transition md:absolute md:bottom-2 md:right-2 md:mt-0 md:rounded-lg md:bg-card md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100">
            <IconBtn label="Editar" onClick={() => openEditor(a)}><Pencil className="h-3.5 w-3.5" /></IconBtn>
            <IconBtn label="Duplicar" onClick={() => duplicate(a)}><Copy className="h-3.5 w-3.5" /></IconBtn>
            <IconBtn label="Eliminar" onClick={() => confirm(`¿Eliminar "${a.title}"?`) && remove(a.id)}><Trash2 className="h-3.5 w-3.5" /></IconBtn>
          </div>
        )}
      </div>
    </div>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
      {children}
    </button>
  );
}

export function Empty({ text }: { text: string }) {
  return <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{text}</p>;
}
