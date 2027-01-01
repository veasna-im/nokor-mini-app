import { makeBot } from "./bot.js";
import { makeServer } from "./server.js";
import { openStore } from "./store.js";

try {
  process.loadEnvFile?.();
} catch {
  // No .env file: the settings come from the environment.
}

const botToken = process.env.BOT_TOKEN;
const appUrl = process.env.APP_URL;
if (!botToken || !/^https:\/\//.test(appUrl || "")) {
  console.error("Set BOT_TOKEN and APP_URL (starting with https://). See .env.example.");
  process.exit(1);
}

const store = await openStore(process.env.DATA_FILE || "./data/users.json");
const server = await makeServer({ botToken, store });
const port = Number(process.env.PORT || 8080);
server.listen(port, () => console.log(`Web server on port ${port}.`));
makeBot({ botToken, appUrl, store }).run();

for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit(0));
