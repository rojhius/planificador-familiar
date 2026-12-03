import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { duePushReminders, reminderLabel, type Activity } from "@/lib/family";

export const Route = createFileRoute("/api/public/jobs/send-reminders")({
  server: { handlers: {
    POST: async ({ request }) => {
      const failure = await authenticateCronRequest(request);
      if (failure) return failure;
      const body = await request.json().catch(() => null);
      if (body?.kind !== "family-reminders") return Response.json({ error: "Invalid request" }, { status: 400 });
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { sendPush } = await import("@/lib/push-send.server");
      const [activities, devices] = await Promise.all([
        supabaseAdmin.from("activities").select("data"),
        supabaseAdmin.from("push_devices").select("token"),
      ]);
      if (activities.error || devices.error) return Response.json({ error: "Reminder data unavailable" }, { status: 500 });
      const now = new Date();
      // Job runs once daily; a 24 h catch-up window covers "day before" and "same day".
      const due = duePushReminders((activities.data ?? []).map((r) => r.data as unknown as Activity), now, 24 * 3_600_000);
      let sent = 0;
      let failed = 0;
      // Persisted per-device claims prevent duplicate sends across overlapping callbacks.
      for (const reminder of due) {
        for (const device of devices.data ?? []) {
          const tokenHash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(device.token))), (b) => b.toString(16).padStart(2, "0")).join("");
          const key = `${reminder.deliveryKey}:${tokenHash}`;
          const inserted = await supabaseAdmin.from("push_deliveries").insert({ delivery_key: key, token: device.token, claimed_at: now.toISOString(), attempts: 1 });
          if (inserted.error) {
            if (inserted.error.code !== "23505") { failed++; continue; }
            const reclaimed = await supabaseAdmin.from("push_deliveries").update({ claimed_at: now.toISOString(), attempts: 2 })
              .eq("delivery_key", key).eq("status", "pending").eq("attempts", 1).lt("claimed_at", new Date(now.getTime() - 90_000).toISOString()).select("delivery_key");
            if (reclaimed.error || !reclaimed.data?.length) continue;
          }
          const result = await sendPush(device.token, reminder.activity.title,
            `${reminderLabel(reminder.reminder)}${reminder.activity.start ? ` · ${reminder.activity.start}` : ""}`, key);
          if (result.ok) {
            await supabaseAdmin.from("push_deliveries").update({ status: "sent", sent_at: now.toISOString() }).eq("delivery_key", key); sent++;
          } else {
            failed++;
            if (result.stale) await supabaseAdmin.from("push_devices").delete().eq("token", device.token);
            else if (!result.retryable) await supabaseAdmin.from("push_deliveries").update({ status: "failed" }).eq("delivery_key", key);
          }
        }
      }
      await supabaseAdmin.from("push_deliveries").delete().lt("claimed_at", new Date(now.getTime() - 30 * 86400_000).toISOString());
      return Response.json({ sent, failed }, { status: failed ? 502 : 200 });
    },
  } },
});