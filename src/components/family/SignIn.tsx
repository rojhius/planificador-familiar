import { useState, type FormEvent, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DEMO_ONLY } from "@/lib/demo";

type Msg = { ok: boolean; text: string } | null;

function Card({ subtitle, children }: { subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center bg-background px-5">
      <div className="w-full max-w-sm rounded-3xl border bg-card p-7 shadow-sm">
        <p className="font-display text-3xl leading-none">Planificador</p>
        <p className="mb-6 font-display text-3xl italic text-primary">familiar</p>
        <p className="mb-5 text-sm text-muted-foreground">{subtitle}</p>
        {children}
      </div>
    </div>
  );
}

const inputCls = "w-full rounded-xl border bg-background px-4 py-3";
const btnCls = "w-full rounded-full bg-primary py-3 font-bold text-primary-foreground disabled:opacity-60";
const linkCls = "mt-4 w-full text-center text-sm font-semibold text-muted-foreground underline";

export function SignIn({ onDemo }: { onDemo?: () => void } = {}) {
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")).trim().toLowerCase();
    const password = String(f.get("password") ?? "");
    setBusy(true);
    setMsg(null);
    if (DEMO_ONLY) {
      await new Promise((r) => setTimeout(r, 500));
      setMsg({ ok: false, text: mode === "in" ? "Correo o contraseña incorrectos, o falta confirmar el correo."
        : mode === "up" ? "Este correo no tiene acceso a la app familiar."
        : "No se ha podido enviar el correo. Inténtalo de nuevo en unos minutos." });
      setBusy(false);
      return;
    }
    if (mode === "forgot") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      setMsg(error
        ? { ok: false, text: "No se ha podido enviar el correo. Inténtalo de nuevo en unos minutos." }
        : { ok: true, text: "Te hemos enviado un correo con un enlace para elegir una contraseña nueva." });
    } else if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMsg({ ok: false, text: "Correo o contraseña incorrectos, o falta confirmar el correo." });
    } else {
      const { error } = await supabase.auth.signUp({
        email, password, options: { emailRedirectTo: window.location.origin },
      });
      const weak = error && /weak|pwned|easy to guess|password/i.test(error.message);
      setMsg(error
        ? { ok: false, text: weak
            ? "Esa contraseña es demasiado común o débil. Elige otra más larga y única (por ejemplo, una frase con números)."
            : "Este correo no tiene acceso a la app familiar." }
        : { ok: true, text: "¡Listo! Revisa tu correo y pulsa el enlace para confirmar la cuenta." });
    }
    setBusy(false);
  }

  const go = (m: typeof mode) => { setMode(m); setMsg(null); };
  const subtitle = mode === "in" ? "Entra con tu cuenta familiar."
    : mode === "up" ? "Crea tu cuenta (solo Noelia y Jordi)."
    : "Escribe tu correo y te enviaremos un enlace para elegir una contraseña nueva.";

  return (
    <Card subtitle={subtitle}>
      <form onSubmit={onSubmit} className="space-y-3">
        <input name="email" type="email" required placeholder="Correo" autoComplete="email" className={inputCls} />
        {mode !== "forgot" && (
          <input name="password" type="password" required minLength={6} placeholder="Contraseña"
            autoComplete={mode === "in" ? "current-password" : "new-password"} className={inputCls} />
        )}
        {msg && <p className={`text-sm ${msg.ok ? "text-primary" : "text-destructive"}`}>{msg.text}</p>}
        <button disabled={busy} className={btnCls}>
          {mode === "in" ? "Entrar" : mode === "up" ? "Crear cuenta" : "Enviar enlace"}
        </button>
      </form>
      {mode === "in" && (
        <button onClick={() => go("forgot")} className={linkCls}>¿Has olvidado tu contraseña?</button>
      )}
      <button onClick={() => go(mode === "in" ? "up" : "in")} className={linkCls}>
        {mode === "in" ? "¿Primera vez? Crea tu cuenta" : "Volver a entrar"}
      </button>
      {mode === "in" && onDemo && (
        <div className="mt-6 border-t pt-5">
          <button type="button" onClick={onDemo}
            className="w-full rounded-full border-2 border-primary py-3 font-bold text-primary transition hover:bg-primary hover:text-primary-foreground">
            Entrar sin usuario y contraseña
          </button>
        </div>
      )}
    </Card>
  );
}

export function ResetPassword({ hasSession, onDone }: { hasSession: boolean; onDone: () => void }) {
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password"));
    if (password !== String(f.get("confirm"))) { setMsg({ ok: false, text: "Las dos contraseñas no coinciden." }); return; }
    if (DEMO_ONLY) { onDone(); return; }
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      const weak = /weak|pwned|easy to guess/i.test(error.message);
      setMsg({ ok: false, text: weak
        ? "Esa contraseña es demasiado común o débil. Elige otra más larga y única."
        : "No se ha podido guardar. Vuelve a pedir el enlace desde la pantalla de acceso." });
      return;
    }
    onDone();
  }

  if (!hasSession) {
    return (
      <Card subtitle="El enlace ha caducado o ya se ha usado. Pide uno nuevo desde la pantalla de acceso.">
        <button onClick={onDone} className={btnCls}>Ir a la pantalla de acceso</button>
      </Card>
    );
  }

  return (
    <Card subtitle="Elige tu nueva contraseña.">
      <form onSubmit={onSubmit} className="space-y-3">
        <input name="password" type="password" required minLength={6} placeholder="Nueva contraseña" autoComplete="new-password" className={inputCls} />
        <input name="confirm" type="password" required minLength={6} placeholder="Repite la contraseña" autoComplete="new-password" className={inputCls} />
        {msg && <p className="text-sm text-destructive">{msg.text}</p>}
        <button disabled={busy} className={btnCls}>Guardar contraseña</button>
      </form>
    </Card>
  );
}
