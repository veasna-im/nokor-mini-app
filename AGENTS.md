# Instructions for AI coding agents

You are helping someone build a mini app for Nokor IM: a web page that opens inside the messenger, together with a bot that offers it. Read [GUIDE.md](GUIDE.md) completely before you write code. It is the only reference you need, and it wins over what you remember about Telegram: the two look alike, but much of Telegram's Mini App interface does not exist here.

## How to work

1. **Settle the idea.** Check it against the rules in GUIDE.md section 9 and the window's limits in section 6. If it needs payments, the camera, location, file uploads or downloads, say so now and suggest a version without them.
2. **Copy `starter/`** into the person's project and build on it. It already does sign-in, sessions, saving, deleting, both languages, dark mode, the security headers and the bot. Another language or framework is fine if the person wants it. Then keep the same behaviour, and port the test with the known answer from GUIDE.md section 4.
3. **Build and test** with `npm test` and `npm run preview`. Look at the preview at 320 × 480, at a phone size and at 420 × 720, in light and dark.
4. **Replace every placeholder**, including those in `privacy.html`, and the names and texts of the counter.
5. **Help put it online** (GUIDE.md section 7), then run `npm run check-site -- https://their-address/`.
6. **Tell the person their steps**, one at a time: `/newbot`, the token into `.env`, `/setminiapp`, trying it on desktop or web, waiting for approval, trying it on phones. You can't do these for them.

## Must

- Check the launch data on the server with the bot token before believing who someone is. Take the user id only from there or from your own signed session, never from a field the page sends.
- Keep the bot token on the server, in the environment. Never put it in the page, the repository, a log or an error message. The bot API address contains it, so never log that address. Don't ask the person to paste it into the chat with you.
- Save progress on your server after every step. The window can close at any moment, and what the page stored on the device is then gone.
- Send `frame-ancestors` with all three addresses from GUIDE.md section 5, and no `X-Frame-Options`.
- Build dialogs, a back button and messages into the page itself.
- Set the page's own background and text colours for light and dark.
- Let people delete their data, in the page and with a bot command.
- Answer `/start` with a short text and the `web_app` button, and set the bot's commands.
- Write for old phones: about Chrome 80 and iOS 17. Avoid newer JavaScript and CSS, or compile for them (GUIDE.md section 8).
- Show text from people with `textContent`, never `innerHTML`.

## Must not

- Don't load `telegram-web-app.js` and don't call `window.Telegram.WebApp`. Nokor IM has no script to load and no functions to call.
- Don't use `alert`, `confirm`, `prompt`, `window.open`, links to other sites, sign-in through other sites, frames of other sites, service workers, downloads, file fields, the camera, the microphone, location, fullscreen or notifications. They fail or do nothing.
- Don't rely on cookies, on `localStorage` after closing, or on the `Origin` and `Referer` headers.
- Don't add payments, anything for sale, or a link that leads to a payment.
- Don't put trackers, advertising or analytics of other companies in the page.
- Don't invent features. If GUIDE.md doesn't describe it, treat it as not available and say so.

## Done means

- [ ] `npm test` passes, with tests for the new parts.
- [ ] The preview works: open, use, reload, open again with the progress still there, delete the data.
- [ ] Nothing is cut off at 320 × 480, and everything works with taps alone.
- [ ] The page says who runs it, how to reach them, and what it saves.
- [ ] No token or `.env` file is in the repository or its history.
- [ ] `npm run check-site` passes on the live address.
- [ ] The person has the list of steps only they can do, and knows what you couldn't test, such as real phones.
