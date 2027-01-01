// The bot: answers /start with the button that opens the mini app.
// It asks for updates itself (getUpdates), so it needs no public address.
const API = "https://api.nokorim.com";
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const COMMANDS = [
  { command: "start", description: "Open the app · បើកកម្មវិធី" },
  { command: "delete", description: "Delete my data · លុបទិន្នន័យរបស់ខ្ញុំ" },
];

export function makeBot({ botToken, appUrl, store, fetch = globalThis.fetch }) {
  // The address holds the token, so no error from here may contain the address.
  async function call(method, params = {}, seconds = 15) {
    let answer;
    try {
      const res = await fetch(`${API}/bot${botToken}/${method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
        signal: AbortSignal.timeout(seconds * 1000),
      });
      answer = await res.json();
    } catch {
      throw Object.assign(new Error(`${method}: no answer from the server`), { code: 0 });
    }
    if (answer.ok) return answer.result;
    throw Object.assign(new Error(`${method}: ${answer.description}`), {
      code: answer.error_code,
      retryAfter: answer.parameters?.retry_after,
    });
  }

  async function sendStart(chatId) {
    const text = "Tap the button to open the app.\nចុចប៊ូតុងដើម្បីបើកកម្មវិធី។";
    const button = { text: "Open · បើក", web_app: { url: appUrl } };
    try {
      await call("sendMessage", {
        chat_id: chatId,
        text,
        reply_markup: { inline_keyboard: [[button]] },
      });
    } catch (error) {
      if (error.code !== 400) throw error;
      // Not handed in, not approved yet, or switched off. The reason is in the text.
      console.error(error.message);
      await call("sendMessage", {
        chat_id: chatId,
        text: "The app isn't open to everyone yet. Please try again later.\n" +
          "កម្មវិធីនេះមិនទាន់បើកសម្រាប់អ្នកទាំងអស់គ្នាទេ។ សូមសាកម្តងទៀតនៅពេលក្រោយ។",
      });
    }
  }

  async function handle(update) {
    const message = update.message;
    if (message && message.chat.type === "private" && message.from && !message.from.is_bot) {
      const command = (message.text || "").split(/[\s@]/)[0];
      if (command === "/delete") {
        await call("sendMessage", {
          chat_id: message.chat.id,
          text: "Delete everything this app saved about you?\nលុបអ្វីៗទាំងអស់ដែលកម្មវិធីនេះបានរក្សាទុកអំពីអ្នកមែនទេ?",
          reply_markup: { inline_keyboard: [[{ text: "Delete · លុប", callback_data: "delete" }]] },
        });
      } else {
        await sendStart(message.chat.id);
      }
    }

    const query = update.callback_query;
    if (query && query.data === "delete") {
      await store.remove(String(query.from.id));
      await call("answerCallbackQuery", { callback_query_id: query.id });
      if (query.message) {
        await call("editMessageText", {
          chat_id: query.message.chat.id,
          message_id: query.message.message_id,
          text: "Your data is deleted.\nទិន្នន័យរបស់អ្នកត្រូវបានលុបហើយ។",
        });
      }
    }
  }

  async function run() {
    let offset = 0;
    let ready = false;
    let wait = 1000;
    for (;;) {
      try {
        if (!ready) {
          const me = await call("getMe");
          await call("setMyCommands", { commands: COMMANDS });
          console.log(`Bot @${me.username} is running.`);
          ready = true;
        }
        const updates = await call(
          "getUpdates",
          { offset, timeout: 30, allowed_updates: ["message", "callback_query"] },
          45,
        );
        wait = 1000;
        for (const update of updates) {
          // Move on even if one update fails, so it can't block all the others.
          offset = update.update_id + 1;
          try {
            await handle(update);
          } catch (error) {
            console.error(error.message);
          }
        }
      } catch (error) {
        console.error(error.message);
        if (error.code === 401) {
          console.error("The bot token is wrong or was revoked. The bot has stopped.");
          return;
        }
        await sleep(error.retryAfter ? error.retryAfter * 1000 : wait);
        wait = Math.min(wait * 2, 60_000);
      }
    }
  }

  return { call, handle, run };
}
