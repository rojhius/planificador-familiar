import { initializeApp, getApps } from "firebase/app";
import { getMessaging, getToken, isSupported, deleteToken, onMessage } from "firebase/messaging";

const appId = import.meta.env['VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_APP_ID'];
const vapidKey = import.meta.env['VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_VAPID_KEY'];
const config = {
  apiKey: import.meta.env['VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_WEB_API_KEY'],
  projectId: import.meta.env['VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_PROJECT_ID'],
  appId,
  messagingSenderId: appId?.split(":")[1] ?? "",
};
export type PushStatus = "registered" | "not-configured" | "unsupported" | "open-in-new-tab" | "denied";
export async function enablePush(): Promise<{ status: PushStatus; token?: string }> {
  if (!config.apiKey || !config.projectId || !appId || !vapidKey || !config.messagingSenderId) return { status: "not-configured" };
  if (!("Notification" in window) || !(await isSupported())) return { status: "unsupported" };
  if (window.top !== window.self) return { status: "open-in-new-tab" };
  const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permission !== "granted") return { status: "denied" };
  const registration = await navigator.serviceWorker.register(`/firebase-messaging-sw.js?${new URLSearchParams(config)}`);
  if (!registration.active) {
    await new Promise<void>((resolve, reject) => {
      const worker = registration.installing ?? registration.waiting;
      if (!worker) { reject(new Error("No se pudo iniciar el servicio de avisos")); return; }
      const timeout = setTimeout(() => reject(new Error("El servicio de avisos tarda en iniciar. Inténtalo de nuevo.")), 15000);
      const check = () => {
        if (worker.state === "activated") { clearTimeout(timeout); resolve(); }
        else if (worker.state === "redundant") { clearTimeout(timeout); reject(new Error("No se pudo iniciar el servicio de avisos")); }
      };
      worker.addEventListener("statechange", check);
      check();
    });
  }
  const messaging = getMessaging(getApps()[0] ?? initializeApp(config));
  const token = await getToken(messaging, { vapidKey, serviceWorkerRegistration: registration });
  return token ? { status: "registered", token } : { status: "denied" };
}
export async function disablePush() {
  if (await isSupported()) await deleteToken(getMessaging(getApps()[0] ?? initializeApp(config)));
}
export async function listenToPush(callback: (title: string, body: string) => void) {
  if (!config.apiKey || !(await isSupported())) return () => {};
  return onMessage(getMessaging(getApps()[0] ?? initializeApp(config)), (message) => {
    callback(message.data?.['title'] ?? "Recordatorio familiar", message.data?.['body'] ?? "");
  });
}