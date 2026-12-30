const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const dataDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "nalero-ai-"));
process.env.DATA_DIR = dataDirectory;
process.env.ADMIN_EMAIL = "owner@example.com";
process.env.ADMIN_PASSWORD = "test-password";
process.env.ANTHROPIC_API_KEY = "test-key";

const api = require("../api/msaidizi");

test.after(() => fs.rmSync(dataDirectory, { recursive: true, force: true }));

async function ask(body) {
  const result = { statusCode: 200 };
  const res = {
    status(code) { result.statusCode = code; return this; },
    json(value) { result.body = value; return this; }
  };
  await api({ method: "POST", body: { messages: [{ role: "user", content: "maombi?" }], ...body } }, res);
  return result;
}

// Modeli bandia inayojaribu kuita zana ya admin.
function fakeModel(t) {
  const sent = [];
  t.mock.method(global, "fetch", async (url, options) => {
    const payload = JSON.parse(options.body);
    sent.push(payload);
    const content = sent.length % 2
      ? { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "orodha_maombi", input: {} }] }
      : { stop_reason: "end_turn", content: [{ type: "text", text: "sawa" }] };
    return { ok: true, json: async () => content };
  });
  return sent;
}

test("public visitors get no admin data or secrets", async t => {
  const sent = fakeModel(t);
  assert.equal((await ask({})).body.answer, "sawa");
  assert.deepEqual(sent[0].tools.map(tool => tool.name), ["fuatilia_ombi"]);
  assert.match(sent[1].messages.at(-1).content[0].content, /Hairuhusiwi/);
  assert.doesNotMatch(JSON.stringify(sent), /test-password|test-key/);
});

test("verified admins can read requests; wrong passwords are rejected", async t => {
  const sent = fakeModel(t);
  assert.equal((await ask({ email: "owner@example.com", siri: "wrong" })).statusCode, 401);
  assert.equal(sent.length, 0);
  await ask({ email: "owner@example.com", siri: "test-password" });
  assert.match(sent[1].messages.at(-1).content[0].content, /"jumla":0/);
  assert.doesNotMatch(JSON.stringify(sent), /test-password/);
});
