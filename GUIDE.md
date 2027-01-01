# Nokor IM mini apps: the full guide

This describes Nokor IM 0.132.0 (January 2027). What isn't described here isn't available.

1. [How it works](#1-how-it-works)
2. [Create the bot](#2-create-the-bot)
3. [The bot API](#3-the-bot-api)
4. [Know who opened it](#4-know-who-opened-it)
5. [Headers your page must send](#5-headers-your-page-must-send)
6. [What the window allows](#6-what-the-window-allows)
7. [Put it online](#7-put-it-online)
8. [Design for phones and for Khmer](#8-design-for-phones-and-for-khmer)
9. [Rules](#9-rules)
10. [Hand it in, test it, share it](#10-hand-it-in-test-it-share-it)
11. [When something doesn't work](#11-when-something-doesnt-work)

## 1. How it works

A mini app has two parts, and both are yours:

- **A bot** in Nokor IM, which sends people a button.
- **A web page** on your own https address, with a server behind it.

What happens when someone opens it:

1. The person writes `/start` to your bot. Your bot answers with a button.
2. The person taps the button. The first time, Nokor IM shows your mini app's name, site and description and asks whether they agree to share their name, username and user number. Your page isn't loaded before they agree.
3. Nokor IM opens your page in a window and adds signed **launch data** after the `#` of the address.
4. Your page sends the launch data to your server. Your server checks the signature with the bot token, and now knows who it is.
5. From there on it is an ordinary website that talks to its own server.

There is **no script to load and no functions to call**. If you know Telegram: the launch data is signed in the same way, but `window.Telegram.WebApp` with its main button, theme, haptics and the rest does not exist.

## 2. Create the bot

In Nokor IM, open the chat with `@BotFather` and send:

| Command | What it does |
|---|---|
| `/newbot` | Asks for a name (1–64 characters) and a username, then gives you the token. The username has 5–32 characters from `a-z`, `0-9` and `_`, starts with a letter and ends in `bot` |
| `/setdescription` | What people read about the bot (up to 512 characters) |
| `/setabouttext` | A short line for the profile (up to 70 characters) |
| `/setbotpicture` | The bot's picture. Mini apps have no icon of their own |
| `/setcommands` | The list of commands. Your program can also set it with `setMyCommands` |
| `/setminiapp` | Hands in the mini app, or shows how it goes ([section 10](#10-hand-it-in-test-it-share-it)) |
| `/deleteminiapp` | Removes the mini app |
| `/revoke` | Gives you a new token and stops the old one. Use it at once if the token got out |
| `/cancel` | Stops what you were doing |

One person can have up to 20 bots, and each bot can have one mini app.

**The token is a password.** Anyone who has it can speak as your bot and sign in to your mini app as anyone. Keep it in an environment variable on your server, and out of the page, the repository, logs and error messages.

## 3. The bot API

The address is:

```text
https://api.nokorim.com/bot<token>/<method>
```

Send a POST with a JSON body. The answer is `{"ok":true,"result":…}` or `{"ok":false,"error_code":400,"description":"Bad Request: …"}`.

The API follows Telegram's Bot API, so the common libraries work once you change the address:

| Library | Setting (`SERVER` is `https://api.nokorim.com`) |
|---|---|
| grammY | `new Bot(token, { client: { apiRoot: SERVER } })` |
| Telegraf | `new Telegraf(token, { telegram: { apiRoot: SERVER } })` |
| node-telegram-bot-api | `{ baseApiUrl: SERVER }` |
| python-telegram-bot | `.base_url(SERVER + "/bot").base_file_url(SERVER + "/file/bot")` |
| aiogram 3 | `AiohttpSession(api=TelegramAPIServer.from_base(SERVER))` |

Not every Telegram method exists. A missing one answers 404 `method not found`. A mini app usually needs only these:

| Method | Notes |
|---|---|
| `getMe` | Checks the token |
| `getUpdates` | `offset`, `limit` (1–100), `timeout` (0–50 seconds), `allowed_updates`. Updates are kept for 24 hours. Run only one copy at a time |
| `setWebhook`, `deleteWebhook` | Instead of `getUpdates`, see below |
| `sendMessage` | `chat_id`, `text`, `parse_mode`, `reply_markup`. In a private chat, `chat_id` is the person's user id |
| `editMessageText` | Leaving out `reply_markup` removes the buttons |
| `answerCallbackQuery` | Call it after every tap on a `callback_data` button, within 10 seconds |
| `setMyCommands` | One list for everybody, with no separate list for each language. Write both languages in the description |

**Limits:** 30 calls a second for each bot, with bursts of up to 60. At 429, wait for `parameters.retry_after` seconds.

**Errors to plan for:** 401 means the token is wrong or revoked. 403 means the person blocked the bot, or never wrote to it: a bot can't write first. Stop sending to that person.

### The button

```json
{
  "chat_id": 42,
  "text": "Tap to open.",
  "reply_markup": {
    "inline_keyboard": [[
      { "text": "Open", "web_app": { "url": "https://app.example.com/" } }
    ]]
  }
}
```

- It works in **private chats** only, and only on inline keyboards.
- The button text has 1–128 characters.
- Use inline buttons for everything else too: reply keyboards are not shown on phones.
- `url` can be any page on your approved site, and can have a query such as `?room=5`. It can't have a `#` part.
- Before `/setminiapp`, and for other people before approval, `sendMessage` answers 400 with the reason. Catch this and send a plain text instead, as the starter does.
- The button stops working when the bot edits it away.
- Put some text beside the button. Very old versions of the app show the message without it.

### /start and start links

A `/start` update looks like this:

```json
{
  "update_id": 1001,
  "message": {
    "message_id": 1,
    "date": 1800000000,
    "chat": { "id": 42, "type": "private", "first_name": "Dara", "username": "dara" },
    "from": { "id": 42, "is_bot": false, "first_name": "Dara", "username": "dara" },
    "text": "/start room-5",
    "entities": [{ "type": "bot_command", "offset": 0, "length": 6 }]
  }
}
```

`username` is missing when the person has none. There is never a last name or a language.

The link `https://nokorim.com/@your_bot?start=room-5` opens your bot's chat with a Start button. When the person taps it, your bot gets `/start room-5`. The value has 1–64 characters from `A-Z`, `a-z`, `0-9`, `_` and `-`. To carry it into the page, put it in the button's address: `https://app.example.com/?room=room-5`. Anyone can read, change or guess it, so treat it as a hint and never as permission.

**Set commands.** On phones, a new bot chat opened without a start link is empty: it shows no Start button and no description. People then type `/start` or use the ☰ menu, which appears only when the bot has commands. Share start links, because they do show a Start button on phones.

### Webhook or getUpdates

`getUpdates` is simpler: it needs no public address for the bot and works anywhere. The starter uses it.

With `setWebhook`, updates are sent to your https address:

- Set `secret_token`, and refuse every request whose `X-Telegram-Bot-Api-Secret-Token` header differs.
- The address needs a valid certificate. Redirects aren't followed.
- Answer 200 quickly. After any other answer the same update comes again, and later ones wait behind it.
- The same `update_id` may come twice. Handle it once.

## 4. Know who opened it

Your page is opened at an address like this:

```text
https://app.example.com/#tgWebAppData=<launch data>&tgWebAppVersion=6.0
```

**In the page**, read it, take it out of the address, and send it to your server unchanged:

```js
var launchData = new URLSearchParams(location.hash.slice(1)).get("tgWebAppData");
if (launchData) history.replaceState(null, "", location.pathname + location.search);
// then POST { launchData: launchData } to your own server
```

It is a query string with these fields:

| Field | What it is |
|---|---|
| `user` | JSON text: `id` (number), `first_name` (the name people see), `username` (missing if there is none) |
| `auth_date` | When it was opened, in Unix seconds |
| `query_id` | A random text, new for every opening |
| `hash` | The signature, 64 hex characters |

You never get the language, phone number, photo, last name, contacts or chats, nor which app or theme the person uses. The user id stays the same, so use it as the key for what you save. Names and usernames can change.

**On your server**, check it:

1. Parse it as a query string and take `hash` out.
2. Write all other fields as `key=value`, sorted by key, joined with a newline. Include fields you don't know. Use the decoded text of `user` exactly as it came: don't parse the JSON and write it again.
3. `secret = HMAC-SHA256(key: "WebAppData", message: bot token)`, as raw bytes.
4. `wanted = HMAC-SHA256(key: secret, message: the text from step 2)`, as lower-case hex.
5. Compare `wanted` with `hash` in constant time. If they differ, refuse.
6. Refuse it if `auth_date` is more than an hour away from now.
7. If one opening must count only once, such as for a daily reward, also remember `query_id` and refuse it the second time.

Node.js: see [starter/src/launch.js](starter/src/launch.js). Python:

```python
import hashlib, hmac, json, time
from urllib.parse import parse_qsl

def check_launch_data(raw: str, bot_token: str, max_age: int = 3600) -> dict | None:
    pairs = parse_qsl(raw, keep_blank_values=True)
    fields = dict(pairs)
    if len(fields) != len(pairs):
        return None
    given = fields.pop("hash", "")
    text = "\n".join(f"{key}={fields[key]}" for key in sorted(fields))
    secret = hmac.new(b"WebAppData", bot_token.encode(), hashlib.sha256).digest()
    wanted = hmac.new(secret, text.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(wanted.encode(), given.encode()):
        return None
    if abs(time.time() - int(fields["auth_date"])) > max_age:
        return None
    return json.loads(fields["user"])
```

Libraries that check Telegram's `initData` **with the bot token** work too. Those that check the separate `signature` field don't, because Nokor IM doesn't send it.

### A known answer for your test

Put this in your tests. The token is made up. Set the clock to `1800000000`, or turn the age check off.

Token:

```text
1234567:EXAMPLE-not-a-real-token-000000000000
```

Launch data (one line):

```text
auth_date=1800000000&hash=f2a450f4607e4145914a8817d3ff0ee9f9b17eea5ee0822f0b17d5df620533aa&query_id=AAExampleQueryId01&user=%7B%22id%22%3A42%2C%22first_name%22%3A%22Dara+%5Cu0026+%5C%22Co%5C%22+%E1%9E%81%E1%9F%92%E1%9E%98%E1%9F%82%E1%9E%9A%22%2C%22username%22%3A%22dara%22%7D
```

The text from step 2 (three lines, no newline at the end):

```text
auth_date=1800000000
query_id=AAExampleQueryId01
user={"id":42,"first_name":"Dara \u0026 \"Co\" ខ្មែរ","username":"dara"}
```

It must be accepted. After any change to it, such as `42` to `43`, it must be refused.

### Your own session

Check the launch data once, when the page opens. Then give the page a short-lived token of your own, for example for 12 hours, and have it sent in an `Authorization` header. Don't use cookies: your page is inside another site's page, where browsers may drop them.

Keep that token in `sessionStorage`, inside `try`/`catch`, so that a reload works. When new launch data arrives, always sign in with it and forget the old token: it may be another person.

## 5. Headers your page must send

Your page is shown inside a small page of Nokor IM. Your server must allow this, or people see an empty window:

```text
Content-Security-Policy: frame-ancestors https://api.nokorim.com https://im.nokorim.com https://im.khs.biz
```

- **All three are needed.** The phone and desktop apps and the web app use different ones, so with one missing it works for some people and not for others.
- **Send no `X-Frame-Options`.** Hosting companies, proxies and frameworks often add it by themselves. Turn it off.

We suggest a strict policy for the rest as well, as in [starter/src/server.js](starter/src/server.js): scripts, styles and connections only from your own site, `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`.

Check your live site with the starter:

```sh
npm run check-site -- https://app.example.com/
```

## 6. What the window allows

Your page runs in a sandboxed frame with scripts, forms and its own origin allowed. Differences between platforms remain, so test on each one.

| You want to | What to do |
|---|---|
| Open another page of your site | Works |
| Open another site | Blocked, by a link or a redirect, and your mini app can be gone until it is opened again. Show the address as text, or let your bot send a `url` button |
| Open a new tab or pop-up | Nothing opens |
| Show a frame of another site (video, map) | Don't. It doesn't load on phones and desktop |
| Sign in through another site | Not possible. The launch data already says who it is |
| Load scripts, fonts or pictures | Serve them from your own site |
| Call your server | `fetch` and WebSocket work |
| Use `alert`, `confirm`, `prompt` | They do nothing, and `confirm` always answers no. Build the question into the page |
| Save something | **On your server.** `localStorage`, `sessionStorage` and IndexedDB work only while the window is open |
| Use cookies | Don't rely on them |
| Use a service worker or offline mode | Don't rely on it |
| Let people choose a file | Not supported |
| Offer a download | Not possible |
| Use the camera, microphone, location or motion sensors | Refused |
| Copy to the clipboard | `navigator.clipboard` is blocked. Show the text so that people can select it |
| Use fullscreen or the share sheet | Not available |
| Play sound | Start it after a tap |
| Know the theme | CSS `prefers-color-scheme`. It follows the phone or computer, not a theme chosen inside Nokor IM |
| Know the language | You aren't told. Offer a choice in the page and save it on your server |
| Close the window from the page | Not possible. People use the app's own *Close* button |

**The window can close at any moment**: the Back button on Android closes it at once, and so do a call, the app lock and a change of account. On phones, connections are cut while the app is in the background. So save after every step, and when the page comes back, connect again and ask your server for the current state.

**Draw your own back button** if your mini app has more than one screen.

**Size.** On phones the window is as wide as the screen, between two bars that belong to the app. On the desktop it is 420 × 720 and can be changed, down to 320 × 480. In the web app it covers the whole area below the bar. The app already shows your mini app's name, so you don't need a title bar.

**Nothing is kept between openings** on phones and desktop, not even the browser's cache of your files. Keep the page small, because people download it every time.

## 7. Put it online

You need:

- **A domain name only for this mini app**, such as `quiz.example.com`. Choose it for good: with another scheme, host or port it counts as a new site, and everyone is asked to agree again.
- **https with a valid certificate.** IP addresses, `localhost` and private names aren't accepted.
- **A server that keeps running**, for the page, its API and the bot, and a place for the saved data that survives a restart.

With the starter on a server that has Docker:

```sh
cp .env.example .env    # fill in BOT_TOKEN and APP_URL
docker build -t my-mini-app .
docker run -d --name my-mini-app --restart unless-stopped \
  --env-file .env -e DATA_FILE=/data/users.json \
  -v my-mini-app-data:/data -p 127.0.0.1:8080:8080 my-mini-app
```

In front of it, a web server such as [Caddy](https://caddyserver.com) gets the certificate by itself. The whole `Caddyfile`:

```text
quiz.example.com {
    reverse_proxy 127.0.0.1:8080
}
```

A page on static hosting isn't enough by itself, because the token may never be in the page and something must check the launch data. Serverless functions with a database work too. Then use a webhook for the bot instead of `getUpdates`.

Send the HTML with `Cache-Control: no-cache`, so that people get your updates. Back up the saved data, and keep the last version so that you can go back.

The starter saves everything in one file, which is fine for one small server. Move to a database before you run more than one copy or expect many people.

## 8. Design for phones and for Khmer

**Old phones.** Nokor IM runs on iOS 17 and on Android 8 and newer, where the system web view may be years old. One piece of newer JavaScript can stop the whole script and leave an empty page. Write or compile for about Chrome 80:

- JavaScript to avoid or compile: `??=`, `.at()`, `replaceAll`, `replaceChildren`, class fields, `Object.hasOwn`, `structuredClone`, and, to be safe, `?.` and `??`.
- CSS to avoid: `gap` in flex boxes, `inset`, `aspect-ratio`, `dvh`, `:is()`, `:has()` and nesting.
- Show a plain HTML message if the script didn't start. The starter does this with CSS alone.

**Light and dark.** Set the background and text colours yourself in both. The window behind your page is white, also in dark mode.

**Touch.** Make buttons at least 44 pixels high. Everything must work with taps, without hovering. On a board or canvas where people drag, set `touch-action: none`, and offer taps as well.

**Khmer.** Many people who use Nokor IM read Khmer, so offer Khmer and English.

- Use a line height of about 1.7. Khmer has signs above and below the line, which are cut off otherwise.
- Use fonts with Khmer: `system-ui, "Noto Sans Khmer", "Khmer OS", sans-serif`.
- Never split Khmer text by character, for example to animate it or to shorten it. One visible letter can be several characters.
- Khmer has no spaces between words. Use `overflow-wrap: break-word`, and leave room in buttons.

**Names.** Show them with `textContent`, never `innerHTML`. They can have any characters and can be long.

## 9. Rules

These are the rules you accept when you hand it in:

- It does what its description says, and nothing hidden.
- No payments, no buying or selling, no gambling. This includes buttons and links that lead to a payment, and paid features, credits, subscriptions, tips and game items.
- Nothing sexual, hateful, violent or illegal. No scams, and no pretending to be someone else.
- You use what you learn about people only to run the mini app, you don't pass it on, and you delete it when they ask.
- An administrator looks at it first and can switch it off at any time.

In practice this also means:

- It must suit people aged 13. With a higher age mark, nobody can open it.
- The page stays what was approved. For another purpose or another site, hand it in again.
- If people can post something others see, let them report and block, and act on reports.
- Say on the page who runs it, how to reach you, what you save, and how to delete it.
- Write only to people who asked for it. Reminders need an off switch.

People can report a mini app, stop sharing with it, or block the bot. Your bot isn't told when someone stops sharing, and what you already saved stays with you. That is why "Delete my data" belongs in both the page and the bot.

## 10. Hand it in, test it, share it

**On your computer.** `npm run preview` in the starter shows your page in a similar frame with a made-up person. It can't prove that everything works in the real apps.

**Hand it in.** The page must already be online. Send `/setminiapp` to `@BotFather`. It asks for:

1. The address of the start page: https, up to 512 bytes, no `#` part.
2. The name people see, up to 64 characters.
3. One or two sentences about what it does, up to 512 characters. People read this before they open it the first time.
4. `I accept`, for the rules.

**Test before approval.** Only you can open it, and only in the **desktop or web app**, not on a phone. Write `/start` to your bot from the account that owns it.

**Approval.** An administrator approves it with an age mark, or declines it with a note. You aren't sent a message: send `/setminiapp` to see the status and the note. We can't promise how long it takes.

**Changes.** You can update your page at any time, as long as it stays what was approved. To change the address, name or description, finish `/setminiapp` again. **This puts it back to waiting**, and until it is approved again nobody else can open it. Choose the name and description well the first time.

**Test on phones** once it is approved: one Android phone and one iPhone, if you can. Open it, use it, leave the app and come back, close it, and open it again.

**Share it.**

- `https://nokorim.com/@your_bot?start=hello` opens the bot's chat with a Start button.
- `https://nokorim.com/@your_bot?startapp` opens the bot's chat with an *Open* button for the mini app. It can't carry a value.
- People also find all approved mini apps in **Settings → Mini apps**. Someone who opens yours from there may never have written to your bot, so the bot can't write to them, and your page must not depend on `/start`.

## 11. When something doesn't work

| What you see | Likely reason |
|---|---|
| An empty window | `X-Frame-Options` is sent, or `frame-ancestors` is missing one of the three addresses. Run `check-site` |
| It works on the web but not in the apps, or the other way round | One of the three addresses is missing |
| An empty page on one old phone only | JavaScript or CSS that is too new ([section 8](#8-design-for-phones-and-for-khmer)) |
| The launch data is always refused | The token belongs to another bot or was revoked, the `user` JSON was written again before checking, or the server's clock is wrong |
| It works until the page is reloaded | The launch data was taken out of the address and no session was kept in `sessionStorage` |
| Progress is gone after closing | It was saved on the device instead of on your server |
| `web_app url must be on the mini app's site` | The button's address has another scheme, host or port than the one you handed in |
| `the bot has no mini app` | Finish `/setminiapp` first |
| `the mini app isn't approved, or it is switched off` | The bot wrote to someone else before approval |
| `web_app buttons work in private chats only` | The bot tried to send the button to a group |
| "try it in the desktop or web app" on a phone | It isn't approved yet |
| 409 from `getUpdates` | Two copies of the bot are running, or a webhook is set. Call `deleteWebhook` |
| 403 from `sendMessage` | The person blocked the bot or never wrote to it |
| Nothing happens after `/start` | The bot's program isn't running, or its token was revoked |
