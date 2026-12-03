import { useEffect, useState } from "react";
import { Bell, BellOff, Send } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { registerPushDevice, removePushDevice, testPushDevice } from "@/lib/push.functions";
import { useFamily } from "@/lib/store";
import type { PushStatus } from "@/lib/push";
import { demoPush } from "@/lib/demo";

const statusText: Record<PushStatus, string> = {
  registered: "Avisos activados en este móvil",
  "not-configured": "Completa la conexión de Firebase con «Include web push».",
  unsupported: "Este navegador no admite avisos. En iPhone, añade la app a la pantalla de inicio y ábrela desde ahí.",
  "open-in-new-tab": "Abre la app en una pestaña propia o desde la pantalla de inicio para activar los avisos.",
  denied: "Los avisos están bloqueados. Permítelos en los ajustes del navegador para esta app.",
};
export function PushSettings() {
  const { email } = useFamily();
  const [token, setToken] = useState<string>();
  const [status, setStatus] = useState<PushStatus>();
  const [busy, setBusy] = useState(false);
  const register = useServerFn(registerPushDevice);
  const remove = useServerFn(removePushDevice);
  const test = useServerFn(testPushDevice);
  const storageKey = `family-push:${email ?? ""}`;
  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    if (saved && "Notification" in window && Notification.permission === "granted") {
      setToken(saved); setStatus("registered");
      // Refresh registration tokens when this device opens the app again.
      void import("@/lib/push").then(async ({ enablePush }) => {
        const result = await enablePush();
        if (result.token) {
          await register({ data: { token: result.token } });
          if (saved !== result.token) await remove({ data: { token: saved } });
          localStorage.setItem(storageKey, result.token); setToken(result.token);
        }
      }).catch(() => { setStatus(undefined); });
    }
  }, [storageKey, register, remove]);
  const activate = async () => {
    setBusy(true);
    try {
      const { enablePush } = await import("@/lib/push");
      const result = await enablePush();
      if (result.token) {
        await register({ data: { token: result.token } });
        localStorage.setItem(storageKey, result.token); setToken(result.token);
      }
      setStatus(result.status);
    } catch (error) { toast.error("No se pudieron activar los avisos", { description: error instanceof Error ? error.message : "Inténtalo de nuevo" }); }
    finally { setBusy(false); }
  };
  const deactivate = async () => {
    if (!token) return;
    setBusy(true);
    try {
      await remove({ data: { token } });
      const { disablePush } = await import("@/lib/push");
      await disablePush();
      localStorage.removeItem(storageKey); setToken(undefined); setStatus(undefined);
    } catch (error) { toast.error("No se pudieron desactivar los avisos", { description: error instanceof Error ? error.message : undefined }); }
    finally { setBusy(false); }
  };
  return (
    <section className="mb-8 border-b pb-6">
      <h2 className="mb-3 text-xl">Avisos en este móvil</h2>
      <div className="flex flex-wrap items-center gap-2">
        {status === "registered" && token ? <>
          <Button variant="outline" disabled={busy} onClick={deactivate}><BellOff />Desactivar avisos</Button>
          <Button variant="secondary" disabled={busy} onClick={async () => {
            setBusy(true);
            try { await test({ data: { token } }); toast.success("Aviso de prueba enviado"); }
            catch (error) { toast.error("No se pudo enviar la prueba", { description: error instanceof Error ? error.message : undefined }); }
            finally { setBusy(false); }
          }}><Send />Probar aviso</Button>
        </> : <Button disabled={busy} onClick={activate}><Bell />{busy ? "Activando…" : "Activar avisos"}</Button>}
        {status === "open-in-new-tab" && <Button asChild variant="outline"><a href={`${typeof window !== "undefined" ? window.location.origin : ""}/familia`} target="_blank" rel="noopener noreferrer">Abrir app</a></Button>}
      </div>
      {status && <p role="status" className="mt-3 max-w-xl text-sm text-muted-foreground">{statusText[status]}</p>}
    </section>
  );
}

/** Avisos del modo invitado: se pueden activar y probar, pero no se envía ninguna notificación real. */
export function DemoPushSettings() {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setOn(demoPush.isOn()); }, []);
  const wait = () => new Promise((r) => setTimeout(r, 600));
  const activate = async () => { setBusy(true); await wait(); demoPush.set(true); setOn(true); setBusy(false); };
  const deactivate = async () => { setBusy(true); await wait(); demoPush.set(false); setOn(false); setBusy(false); };
  return (
    <section className="mb-8 border-b pb-6">
      <h2 className="mb-3 text-xl">Avisos en este móvil</h2>
      <div className="flex flex-wrap items-center gap-2">
        {on ? <>
          <Button variant="outline" disabled={busy} onClick={() => void deactivate()}><BellOff />Desactivar avisos</Button>
          <Button variant="secondary" disabled={busy} onClick={() => toast.success("Aviso de prueba enviado")}><Send />Probar aviso</Button>
        </> : <Button disabled={busy} onClick={() => void activate()}><Bell />{busy ? "Activando…" : "Activar avisos"}</Button>}
      </div>
      {on && <p role="status" className="mt-3 max-w-xl text-sm text-muted-foreground">{statusText.registered}</p>}
    </section>
  );
}
