import { handle, MAX_BODY } from "../lib/summarize.js";

/** Vercel Node.js adapter; the LLM credential is never available to the client. */
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Метод не поддерживается." });
  }
  const host = req.headers.host;
  if (typeof host !== "string" || !/^[a-z0-9.-]+(?::\d+)?$/i.test(host))
    return res.status(400).json({ error: "Неверный адрес запроса." });
  const origin = resolveOrigin(
    process.env.MEETING_DESK_ORIGIN,
    host,
    process.env.NODE_ENV,
  );
  if (!origin)
    return res.status(503).json({ error: "Сервис ещё не настроен." });
  const headers = new Headers();
  for (const name of [
    "Origin",
    "Sec-Fetch-Site",
    "Content-Type",
    "Content-Length",
    "X-Meeting-Access",
  ]) {
    const value = req.headers[name.toLowerCase()];
    if (typeof value === "string") headers.set(name, value);
  }
  const body =
    typeof req.body === "string" ? req.body : JSON.stringify(req.body ?? null);
  if (Buffer.byteLength(body, "utf8") > MAX_BODY)
    return res.status(413).json({ error: "Текст слишком длинный." });
  // Only the hosting platform's trusted client-IP header is used; no client-supplied fallback.
  const clientId =
    typeof req.headers["x-vercel-forwarded-for"] === "string"
      ? req.headers["x-vercel-forwarded-for"].split(",")[0].trim().slice(0, 64)
      : "unknown";
  const response = await handle(
    new Request(origin + "/api/summarize", { method: "POST", headers, body }),
    {
      INFERAFT_API_KEY: process.env.INFERAFT_API_KEY,
      MEETING_DESK_ACCESS_CODE: process.env.MEETING_DESK_ACCESS_CODE,
      MEETING_DESK_PUBLIC_DEMO: process.env.MEETING_DESK_PUBLIC_DEMO,
      MEETING_DESK_DEMO_EXPIRES_AT: process.env.MEETING_DESK_DEMO_EXPIRES_AT,
    },
    { clientId, expectedOrigin: origin },
  );
  for (const [key, val] of response.headers) res.setHeader(key, val);
  return res.status(response.status).send(await response.text());
}

/** A production deployment must opt into exactly one canonical HTTPS origin. */
export function resolveOrigin(configured, host, nodeEnv) {
  if (typeof configured !== "string" || !configured) return null;
  try {
    const url = new URL(configured);
    if (
      url.origin !== configured ||
      url.host !== host ||
      url.username ||
      url.password
    )
      return null;
    if (url.protocol === "https:") return url.origin;
    if (
      nodeEnv !== "production" &&
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(url.hostname)
    )
      return url.origin;
  } catch {}
  return null;
}
