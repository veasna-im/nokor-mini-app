import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { makeBot } from "../src/bot.js";
import { signLaunchData } from "../src/launch.js";
import { makeServer, NOKOR_FRAMES } from "../src/server.js";
import { openStore } from "../src/store.js";

const TOKEN = "1:test-only-not-a-real-token";
const tempFile = async () => join(await mkdtemp(join(tmpdir(), "mini-app-")), "users.json");

test("the page can be framed by Nokor IM, and the API keeps people apart", async (t) => {
  const file = await tempFile();
  const server = await makeServer({ botToken: TOKEN, store: await openStore(file) });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, body, session) =>
    fetch(base + path, {
      method: "POST",
      headers: session ? { Authorization: `Bearer ${session}` } : {},
      body: JSON.stringify(body),
    });
  const login = async (id) => {
    const launchData = signLaunchData(
      { auth_date: String(Math.floor(Date.now() / 1000)), query_id: "q", user: JSON.stringify({ id, first_name: "A" }) },
      TOKEN,
    );
    return (await (await post("/api/login", { launchData })).json()).session;
  };

  const page = await fetch(base);
  assert.equal(page.status, 200);
  assert.equal(page.headers.get("x-frame-options"), null);
  for (const frame of NOKOR_FRAMES) assert.ok(page.headers.get("content-security-policy").includes(frame));
  assert.equal((await fetch(`${base}/src/main.js`)).status, 404);

  assert.equal((await post("/api/add", {})).status, 401);
  assert.equal((await post("/api/login", { launchData: "user=x&hash=y" })).status, 401);
  assert.equal((await post("/api/login", { launchData: "x".repeat(20000) })).status, 413);

  const [one, two] = [await login(1), await login(2)];
  await Promise.all([post("/api/add", {}, one), post("/api/add", {}, one), post("/api/add", {}, two)]);
  const again = await openStore(file);
  assert.equal(again.get("1").count, 2);
  assert.equal(again.get("2").count, 1);

  await post("/api/delete", {}, one);
  assert.equal((await openStore(file)).get("1").count, 0);
  assert.equal((await openStore(file)).get("2").count, 1);
});

test("the bot sends the button, and a plain text when the button is refused", async () => {
  const sent = [];
  let refuse = false;
  const fakeFetch = async (url, { body }) => {
    const params = JSON.parse(body);
    const method = url.split("/").pop();
    sent.push([method, params]);
    const bad = refuse && params.reply_markup;
    return Response.json(
      bad ? { ok: false, error_code: 400, description: "Bad Request: not approved" } : { ok: true, result: {} },
    );
  };
  const store = await openStore(await tempFile());
  const appUrl = "https://app.example.com/";
  const bot = makeBot({ botToken: TOKEN, appUrl, store, fetch: fakeFetch });
  const message = (text, type = "private") => ({
    update_id: 1,
    message: { message_id: 1, chat: { id: 42, type }, from: { id: 42, is_bot: false }, text },
  });

  await bot.handle(message("/start"));
  assert.equal(sent[0][1].reply_markup.inline_keyboard[0][0].web_app.url, appUrl);

  refuse = true;
  sent.length = 0;
  await bot.handle(message("/start room-5"));
  assert.equal(sent.length, 2);
  assert.equal(sent[1][1].reply_markup, undefined);

  sent.length = 0;
  await bot.handle(message("hello", "group"));
  assert.equal(sent.length, 0);

  refuse = false;
  await store.add("42");
  await bot.handle({
    update_id: 2,
    callback_query: { id: "c", data: "delete", from: { id: 42 }, message: { message_id: 5, chat: { id: 42 } } },
  });
  assert.equal(store.get("42").count, 0);
  assert.deepEqual(sent.map(([method]) => method), ["answerCallbackQuery", "editMessageText"]);
});

test("an error never contains the bot token", async () => {
  const bot = makeBot({
    botToken: TOKEN,
    appUrl: "https://app.example.com/",
    fetch: async (url) => { throw new Error(`failed: ${url}`); },
  });
  await assert.rejects(bot.call("getMe"), (error) => !error.message.includes(TOKEN));
});
