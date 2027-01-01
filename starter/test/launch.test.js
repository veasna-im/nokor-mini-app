import assert from "node:assert/strict";
import test from "node:test";
import { checkLaunchData, checkSession, makeSession, signLaunchData } from "../src/launch.js";

// The known answer from GUIDE.md. The token is made up.
const TOKEN = "1234567:EXAMPLE-not-a-real-token-000000000000";
const RAW =
  "auth_date=1800000000&hash=f2a450f4607e4145914a8817d3ff0ee9f9b17eea5ee0822f0b17d5df620533aa" +
  "&query_id=AAExampleQueryId01&user=%7B%22id%22%3A42%2C%22first_name%22%3A%22Dara+%5Cu0026+%5C%22Co%5C%22" +
  "+%E1%9E%81%E1%9F%92%E1%9E%98%E1%9F%82%E1%9E%9A%22%2C%22username%22%3A%22dara%22%7D";
const now = 1800000000;

test("accepts the known launch data", () => {
  const launch = checkLaunchData(RAW, TOKEN, { now });
  assert.deepEqual(launch.user, { id: 42, first_name: 'Dara & "Co" ខ្មែរ', username: "dara" });
  assert.equal(launch.queryId, "AAExampleQueryId01");
});

test("refuses changed, old, future, doubled and foreign data", () => {
  assert.equal(checkLaunchData(RAW.replace("%3A42", "%3A43"), TOKEN, { now }), null);
  assert.equal(checkLaunchData(RAW, TOKEN, { now: now + 3601 }), null);
  assert.equal(checkLaunchData(RAW, TOKEN, { now: now - 3601 }), null);
  assert.equal(checkLaunchData(`${RAW}&user=x`, TOKEN, { now }), null);
  assert.equal(checkLaunchData(RAW, "1234567:another-token", { now }), null);
  assert.equal(checkLaunchData(RAW.replace(/hash=[^&]*/, "hash="), TOKEN, { now }), null);
  assert.equal(checkLaunchData(undefined, TOKEN, { now }), null);
});

test("accepts signed fields that may be added later", () => {
  const raw = signLaunchData({ auth_date: String(now), user: '{"id":7}', something_new: "x" }, TOKEN);
  assert.equal(checkLaunchData(raw, TOKEN, { now }).user.id, 7);
});

test("sessions end and can't be changed", () => {
  const session = makeSession(42, TOKEN, { now, lifetime: 60 });
  assert.equal(checkSession(session, TOKEN, { now }), "42");
  assert.equal(checkSession(session, TOKEN, { now: now + 61 }), null);
  assert.equal(checkSession(session.replace("42.", "43."), TOKEN, { now }), null);
  assert.equal(checkSession("", TOKEN, { now }), null);
});
