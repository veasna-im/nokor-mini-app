// The web server: the page's files, and the small API the page calls.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { checkLaunchData, checkSession, makeSession } from "./launch.js";

const FILES = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/privacy.html": ["privacy.html", "text/html; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/style.css": ["style.css", "text/css; charset=utf-8"],
};

// The pages that hold a mini app inside Nokor IM. All of them are needed:
// the phone and desktop apps and the web app use different ones.
export const NOKOR_FRAMES = [
  "https://api.nokorim.com",
  "https://im.nokorim.com",
  "https://im.khs.biz",
];

function headers(extraFrames) {
  return {
    "Content-Security-Policy": [
      "default-src 'none'",
      "script-src 'self'",
      "style-src 'self'",
      "img-src 'self' data:",
      "font-src 'self'",
      "connect-src 'self'",
      "base-uri 'none'",
      "form-action 'none'",
      `frame-ancestors ${[...NOKOR_FRAMES, ...extraFrames].join(" ")}`,
    ].join("; "),
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    // Do not add X-Frame-Options: it would stop the page from opening in Nokor IM.
  };
}

class HttpError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

async function readJson(req) {
  const parts = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > 16384) throw new HttpError(413, "too_large");
    parts.push(part);
  }
  try {
    const body = JSON.parse(Buffer.concat(parts).toString("utf8"));
    if (body && typeof body === "object") return body;
  } catch {
    // Falls through to the error below.
  }
  throw new HttpError(400, "bad_json");
}

// At most 60 calls in 10 seconds for each person.
function makeLimiter(most = 60, windowMs = 10_000) {
  let counts = new Map();
  let started = Date.now();
  return (id) => {
    if (Date.now() - started > windowMs) {
      counts = new Map();
      started = Date.now();
    }
    counts.set(id, (counts.get(id) || 0) + 1);
    if (counts.get(id) > most) throw new HttpError(429, "slow_down");
  };
}

export async function makeServer({ botToken, store, extraFrames = [] }) {
  const common = headers(extraFrames);
  const limit = makeLimiter();
  const files = {};
  for (const [path, [name, type]] of Object.entries(FILES)) {
    files[path] = { type, body: await readFile(new URL(`../public/${name}`, import.meta.url)) };
  }

  async function api(req, path) {
    if (req.method === "POST" && path === "/api/login") {
      const { launchData } = await readJson(req);
      const launch = checkLaunchData(launchData, botToken);
      if (!launch) throw new HttpError(401, "bad_launch_data");
      const id = String(launch.user.id);
      limit(id);
      // The name goes back to the page to be shown. It is not saved.
      return {
        session: makeSession(id, botToken),
        name: String(launch.user.first_name || ""),
        state: store.get(id),
      };
    }

    // Everything else needs the session. Never trust a user id sent by the page.
    const id = checkSession((req.headers.authorization || "").replace(/^Bearer /, ""), botToken);
    if (!id) throw new HttpError(401, "signed_out");
    limit(id);

    if (req.method === "GET" && path === "/api/state") return { state: store.get(id) };
    if (req.method === "POST" && path === "/api/add") return { state: await store.add(id) };
    if (req.method === "POST" && path === "/api/lang") {
      const { lang } = await readJson(req);
      if (lang !== "en" && lang !== "km") throw new HttpError(400, "bad_lang");
      return { state: await store.setLang(id, lang) };
    }
    if (req.method === "POST" && path === "/api/delete") {
      await store.remove(id);
      return { state: store.get(id) };
    }
    throw new HttpError(404, "not_found");
  }

  return createServer(async (req, res) => {
    const send = (status, type, body, cache) => {
      res.writeHead(status, {
        ...common,
        "Content-Type": type,
        "Content-Length": Buffer.byteLength(body),
        "Cache-Control": cache,
      });
      res.end(req.method === "HEAD" ? undefined : body);
    };
    const sendJson = (status, value) =>
      send(status, "application/json; charset=utf-8", JSON.stringify(value), "no-store");

    try {
      const path = (req.url || "/").split("?")[0];
      if (path === "/healthz") return sendJson(200, { ok: true });
      if (path.startsWith("/api/")) return sendJson(200, await api(req, path));
      const file = Object.hasOwn(files, path) ? files[path] : null;
      if (!file) throw new HttpError(404, "not_found");
      if (req.method !== "GET" && req.method !== "HEAD") throw new HttpError(405, "bad_method");
      send(200, file.type, file.body, "no-cache");
    } catch (error) {
      if (!(error instanceof HttpError)) console.error("request failed:", error.message);
      if (!res.headersSent) {
        sendJson(error.status || 500, { error: error.status ? error.message : "server_error" });
      }
    }
  });
}
