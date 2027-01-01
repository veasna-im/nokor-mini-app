# Build a mini app for Nokor IM

A mini app is a web page of yours that opens inside [Nokor IM](https://nokorim.com). People open it from a button in your bot's chat, and you know who they are without a sign-up form. It can be a game, a quiz, a booking form, a school timetable, or a tool for your shop.

This repository has everything you or your AI coding agent needs to build one.

## Start with an AI coding agent

Open your agent (Claude Code, Codex, Cursor, Gemini CLI or another) in an empty folder and paste this, with your own idea on the last line:

```text
Clone https://github.com/veasna-im/nokor-mini-app and read AGENTS.md and GUIDE.md
in it completely. Follow them to build a mini app for Nokor IM. Start from a copy
of the starter folder, show me the result with the local preview, and then tell me
step by step what I have to do myself.

My idea: a daily quiz with five questions about Cambodian history.
```

## What you do yourself

Your agent writes the code. These steps need you:

1. **Create the bot.** In Nokor IM, open the chat with `@BotFather` and send `/newbot`. It gives you a token. Keep it secret, and put it in the `.env` file on your server, not in a chat with your agent.
2. **Get an https address.** The mini app needs a server with its own domain name, such as `quiz.example.com`, and a valid certificate.
3. **Hand it in.** Send `/setminiapp` to `@BotFather`, and answer its questions.
4. **Try it** in the Nokor IM desktop or web app. Until it is approved, only you can open it, and not on a phone.
5. **Wait for approval.** An administrator looks at it. Send `/setminiapp` again at any time to see how it goes.
6. **Try it on phones**, then share `https://nokorim.com/@your_bot?start=hello`.

## Try the starter now

You need [Node.js](https://nodejs.org) 20.12 or newer, and nothing else.

```sh
cd starter
npm test
npm run preview
```

Open http://localhost:8081/. You see a small counter in a frame like the one in Nokor IM, with a made-up person signed in. No bot and no token are needed.

## What is here

| File | For |
|---|---|
| [GUIDE.md](GUIDE.md) | The full guide: the bot, signing people in, what the window allows, hosting, rules |
| [AGENTS.md](AGENTS.md) | Instructions for AI coding agents |
| [starter/](starter) | A complete small mini app with its bot, tests, a local preview and a check for your live site |

## The most important rules

- No payments, no buying or selling, no gambling.
- Nothing sexual, hateful, violent or illegal. It must suit people aged 13.
- Use what you learn about people only to run the mini app.

The full list is in [GUIDE.md](GUIDE.md#9-rules).

The guide describes Nokor IM 0.132.0 (January 2027). The code in this repository is under the [MIT License](LICENSE), so you can use it in your own mini app.
