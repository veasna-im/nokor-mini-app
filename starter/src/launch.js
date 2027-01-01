// Checks the signed launch data, and makes this app's own short-lived session.
import { createHmac, timingSafeEqual } from "node:crypto";

const hmac = (key, text) => createHmac("sha256", key).update(text).digest();

function sameHex(a, b) {
  const x = Buffer.from(String(a), "hex");
  const y = Buffer.from(String(b), "hex");
  return x.length === 32 && y.length === 32 && timingSafeEqual(x, y);
}

/** Signs fields the way Nokor IM does. Only tests and the local preview need it. */
export function signLaunchData(fields, botToken) {
  const text = Object.keys(fields).sort().map((k) => `${k}=${fields[k]}`).join("\n");
  const hash = hmac(hmac("WebAppData", botToken), text).toString("hex");
  return new URLSearchParams({ ...fields, hash }).toString();
}

/**
 * Returns { user, queryId, authDate } when the data is genuine and fresh, otherwise null.
 * `raw` is the exact text of tgWebAppData, still encoded as a query string.
 */
export function checkLaunchData(raw, botToken, { maxAge = 3600, now = Date.now() / 1000 } = {}) {
  if (typeof raw !== "string" || raw.length > 8192 || !botToken) return null;
  const params = new URLSearchParams(raw);
  const hash = params.get("hash") || "";
  params.delete("hash");

  const entries = [...params.entries()];
  if (new Set(entries.map(([k]) => k)).size !== entries.length) return null;
  entries.sort(([a], [b]) => (a < b ? -1 : 1));
  const text = entries.map(([k, v]) => `${k}=${v}`).join("\n");
  const wanted = hmac(hmac("WebAppData", botToken), text).toString("hex");
  if (!sameHex(wanted, hash)) return null;

  const authDate = Number(params.get("auth_date"));
  if (!Number.isInteger(authDate) || Math.abs(now - authDate) > maxAge) return null;

  try {
    const user = JSON.parse(params.get("user"));
    if (!Number.isSafeInteger(user.id)) return null;
    return { user, queryId: params.get("query_id"), authDate };
  } catch {
    return null;
  }
}

// The session key comes from the bot token, so /revoke at @BotFather ends all sessions too.
const sessionKey = (botToken) => hmac("my-mini-app-session", botToken);

export function makeSession(userId, botToken, { lifetime = 12 * 3600, now = Date.now() / 1000 } = {}) {
  const body = `${userId}.${Math.floor(now + lifetime)}`;
  return `${body}.${hmac(sessionKey(botToken), body).toString("hex")}`;
}

/** Returns the user id as text, or null. */
export function checkSession(session, botToken, { now = Date.now() / 1000 } = {}) {
  const match = /^(\d{1,16})\.(\d{1,12})\.([0-9a-f]{64})$/.exec(session || "");
  if (!match) return null;
  const wanted = hmac(sessionKey(botToken), `${match[1]}.${match[2]}`).toString("hex");
  return sameHex(wanted, match[3]) && Number(match[2]) > now ? match[1] : null;
}
