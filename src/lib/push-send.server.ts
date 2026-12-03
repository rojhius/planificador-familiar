export async function sendPush(token: string, title: string, body: string, tag: string) {
  const projectKey = process.env['LOVABLE_API_KEY'];
  const connectionKey = process.env['FIREBASE_MESSAGING_API_KEY'];
  if (!projectKey || !connectionKey) throw new Error("Firebase no está configurado");
  const response = await fetch("https://connector-gateway.lovable.dev/firebase_messaging/v1/projects/_/messages:send", {
    method: "POST",
    headers: { Authorization: `Bearer ${projectKey}`, "X-Connection-Api-Key": connectionKey, "Content-Type": "application/json" },
    body: JSON.stringify({ message: { token, data: { title, body, tag }, webpush: { headers: { TTL: "300", Urgency: "high" } } } }),
  });
  if (!response.ok) {
    const errorBody = await response.text();
    // Provider bodies can contain registration tokens; redact those before logging or returning.
    const safeBody = errorBody.split(token).join("[device]");
    console.error(`Firebase request failed [${response.status}]: ${safeBody}`);
    return { ok: false as const, status: response.status, error: safeBody, stale: safeBody.includes("UNREGISTERED") || (response.status === 400 && safeBody.includes("registration token")), retryable: response.status === 429 || response.status >= 500 };
  }
  return { ok: true as const };
}