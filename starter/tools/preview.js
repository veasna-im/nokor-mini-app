// Shows the mini app on this computer in a frame like the one in Nokor IM.
// It uses a made-up token and a made-up person, and never talks to Nokor IM.
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { signLaunchData } from "../src/launch.js";
import { makeServer } from "../src/server.js";
import { openStore } from "../src/store.js";

const appPort = Number(process.env.PORT || 8080);
const framePort = appPort + 1;
const botToken = "1:preview-only-not-a-real-token";

const store = await openStore(join(await mkdtemp(join(tmpdir(), "mini-app-")), "users.json"));
// "localhost" and "127.0.0.1" are different sites to a browser, as they are in the real app.
const app = await makeServer({ botToken, store, extraFrames: [`http://localhost:${framePort}`] });
app.listen(appPort, "127.0.0.1");

createServer((req, res) => {
  if (req.url !== "/") {
    res.writeHead(404);
    return res.end();
  }
  const launchData = signLaunchData(
    {
      query_id: randomBytes(32).toString("base64url"),
      user: JSON.stringify({ id: 42, first_name: "Dara សុខ", username: "dara" }),
      auth_date: String(Math.floor(Date.now() / 1000)),
    },
    botToken,
  );
  const src = `http://127.0.0.1:${appPort}/#tgWebAppData=${encodeURIComponent(launchData)}&amp;tgWebAppVersion=6.0`;
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
  res.end(`<!DOCTYPE html><meta name="viewport" content="width=device-width"><title>Preview</title>
<style>body{margin:0;background:#888}iframe{display:block;border:0;background:#fff;width:100%;max-width:420px;height:100vh;max-height:720px;margin:auto}</style>
<iframe src="${src}" credentialless referrerpolicy="no-referrer" sandbox="allow-scripts allow-forms allow-same-origin"
 allow="camera 'none'; microphone 'none'; geolocation 'none'; display-capture 'none'; payment 'none'; clipboard-read 'none'"></iframe>`);
}).listen(framePort, "localhost", () => {
  console.log(`Open http://localhost:${framePort}/ (each reload is a new opening)`);
});
