// Checks that a page on the internet can open inside Nokor IM.
// Use: npm run check-site -- https://app.example.com/
import { NOKOR_FRAMES } from "../src/server.js";

const problems = [];
let url;
try {
  url = new URL(process.argv[2]);
} catch {
  console.error("Use: npm run check-site -- https://app.example.com/");
  process.exit(2);
}

if (url.protocol !== "https:") problems.push("The address must start with https://");
if (url.hash || url.username) problems.push("The address can't have a # part or a user name");
if (Buffer.byteLength(url.href) > 512) problems.push("The address is longer than 512 bytes");
if (/^[\d.]+$|^\[|^localhost$|\.(local|internal)$|\.$/.test(url.hostname)) {
  problems.push("The address needs a public host name");
}

if (!problems.length) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (new URL(res.url).origin !== url.origin) problems.push(`It redirects to another site: ${res.url}`);
    if (!res.ok) problems.push(`The page answers ${res.status}`);
    if (!/^text\/html/.test(res.headers.get("content-type") || "")) problems.push("The page isn't text/html");
    if (res.headers.has("x-frame-options")) {
      problems.push("Remove the X-Frame-Options header. A proxy or host may be adding it");
    }
    const csp = res.headers.get("content-security-policy") || "";
    const rule = /(?:^|[;,])\s*frame-ancestors\s+([^;,]*)/i.exec(csp);
    if (!rule) problems.push("There is no frame-ancestors in Content-Security-Policy");
    else {
      const allowed = rule[1].trim().split(/\s+/);
      for (const frame of NOKOR_FRAMES) {
        if (!allowed.includes(frame)) problems.push(`frame-ancestors doesn't allow ${frame}`);
      }
    }
  } catch (error) {
    problems.push(`Can't open the page: ${error.cause?.code || error.message}`);
  }
}

for (const problem of problems) console.error(`✗ ${problem}`);
if (!problems.length) console.log("✓ The page can open inside Nokor IM.");
process.exitCode = problems.length ? 1 : 0;
