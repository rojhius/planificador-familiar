import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const tokenInput = z.object({ token: z.string().min(20).max(4096) });
export const registerPushDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator(tokenInput)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("push_devices").upsert({ token: data.token, user_id: context.userId, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return { registered: true };
  });
export const removePushDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator(tokenInput)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("push_devices").delete().eq("token", data.token).eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { removed: true };
  });
export const testPushDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator(tokenInput)
  .handler(async ({ data, context }) => {
    const { data: device, error } = await context.supabase.from("push_devices").select("token").eq("token", data.token).eq("user_id", context.userId).maybeSingle();
    if (error || !device) throw new Error("Activa los avisos primero");
    const { sendPush } = await import("./push-send.server");
    const result = await sendPush(device.token, "Planificador familiar", "Los avisos están activados en este móvil.", "family-test");
    if (!result.ok) {
      if (result.stale) await context.supabase.from("push_devices").delete().eq("token", device.token);
      throw new Error(`Firebase [${result.status}]: ${result.error}`);
    }
    return { sent: true };
  });