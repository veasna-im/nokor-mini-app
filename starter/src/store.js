// Saved data in one JSON file: enough for a small app on one server.
// For more people or more than one process, replace this file with a database.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const fresh = () => ({ count: 0, lang: "en" });

export async function openStore(file) {
  let users = {};
  try {
    users = JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    // A damaged file must stop the start. Starting empty would wipe everybody's progress.
    if (error.code !== "ENOENT") throw error;
  }
  await mkdir(dirname(file), { recursive: true });

  let last = Promise.resolve();
  const save = () => {
    const run = async () => {
      await writeFile(`${file}.new`, JSON.stringify(users));
      await rename(`${file}.new`, file);
    };
    const next = last.then(run);
    last = next.catch(() => {});
    return next;
  };

  const get = (id) => ({ ...fresh(), ...users[id] });
  return {
    get,
    async add(id) {
      users[id] = { ...get(id), count: get(id).count + 1 };
      await save();
      return get(id);
    },
    async setLang(id, lang) {
      users[id] = { ...get(id), lang };
      await save();
      return get(id);
    },
    async remove(id) {
      delete users[id];
      await save();
    },
  };
}
