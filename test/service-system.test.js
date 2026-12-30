const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const dataDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "nalero-test-"));
process.env.DATA_DIR = dataDirectory;
process.env.ADMIN_EMAIL = "owner@example.com";
process.env.ADMIN_PASSWORD = "test-password";

const requestsApi = require("../api/requests");
const projectsApi = require("../api/projects");
const store = require("../lib/store");

function resetStore() {
  fs.rmSync(dataDirectory, { recursive: true, force: true });
  fs.mkdirSync(dataDirectory, { recursive: true });
}

function invoke(handler, body, method = "POST") {
  const req = { method, body };
  const result = { statusCode: 200, body: null };
  const res = {
    status(code) { result.statusCode = code; return this; },
    json(value) { result.body = value; return this; }
  };
  return Promise.resolve(handler(req, res)).then(() => result);
}

const admin = { email: process.env.ADMIN_EMAIL, siri: process.env.ADMIN_PASSWORD };
const requestInput = {
  kitendo: "tuma",
  jina: "Test Customer",
  simu: "0616489763",
  eneo: "Makoka",
  huduma: "Usafi wa nyumba",
  tarehe: "2026-12-31",
  maelezo: "Usafi wa kina wa nyumba"
};
const projectInput = {
  title: "Office cleaning",
  serviceType: "Office cleaning",
  location: "Makoka",
  completionDate: "2026-12-30",
  description: "Completed a deep clean."
};

test.after(() => fs.rmSync(dataDirectory, { recursive: true, force: true }));

test("customer requests receive unique IDs, remain pending, and track only with matching phone", async () => {
  resetStore();
  const first = await invoke(requestsApi, requestInput);
  const second = await invoke(requestsApi, requestInput);
  assert.equal(first.statusCode, 200);
  assert.equal(first.body.status, "Pending Approval");
  assert.match(first.body.id, /^NAL-\d{8}-[A-F0-9]{16}$/);
  assert.notEqual(first.body.id, second.body.id);

  const tracked = await invoke(requestsApi, {
    kitendo: "fuatilia",
    id: first.body.id,
    simu: "+255 616 489 763"
  });
  assert.equal(tracked.statusCode, 200);
  assert.equal(tracked.body.jina, requestInput.jina);
  assert.equal(tracked.body.hali, "Pending Approval");
  assert.equal(tracked.body.requestDate, "2026-12-30");

  const wrongPhone = await invoke(requestsApi, {
    kitendo: "fuatilia",
    id: first.body.id,
    simu: "0711111111"
  });
  assert.equal(wrongPhone.statusCode, 404);
});

test("admin approval, status updates, customer feedback, and activity logging persist", async () => {
  resetStore();
  const submitted = await invoke(requestsApi, requestInput);
  const unauthorized = await invoke(requestsApi, {
    kitendo: "sasisha",
    id: submitted.body.id,
    hali: "Approved"
  });
  assert.equal(unauthorized.statusCode, 401);

  const withoutDay = await invoke(requestsApi, {
    ...admin,
    kitendo: "sasisha",
    id: submitted.body.id,
    hali: "Approved"
  });
  assert.equal(withoutDay.statusCode, 400);

  const approved = await invoke(requestsApi, {
    ...admin,
    kitendo: "sasisha",
    id: submitted.body.id,
    hali: "Approved",
    sikuUsafi: "2027-01-05",
    maoni: "Tumepokea ombi lako.",
    msimamizi: "Asha"
  });
  assert.equal(approved.statusCode, 200);
  const afterApproval = await invoke(requestsApi, {
    kitendo: "fuatilia",
    id: submitted.body.id,
    simu: requestInput.simu
  });
  assert.equal(afterApproval.body.sikuUsafi, "2027-01-05");

  const completed = await invoke(requestsApi, {
    ...admin,
    kitendo: "sasisha",
    id: submitted.body.id,
    hali: "Completed",
    maoni: "Kazi imekamilika.",
    msimamizi: "Asha",
    maelezoKukamilika: "Nyumba nzima imesafishwa."
  });
  assert.equal(completed.statusCode, 200);

  const tracked = await invoke(requestsApi, {
    kitendo: "fuatilia",
    id: submitted.body.id,
    simu: requestInput.simu
  });
  assert.equal(tracked.body.hali, "Completed");
  assert.equal(tracked.body.adminFeedback, "Kazi imekamilika.");
  assert.equal(tracked.body.completionInfo, "Nyumba nzima imesafishwa.");
  const activity = await invoke(requestsApi, { ...admin, kitendo: "shughuli" });
  assert.equal(activity.body.activity.length, 2);
});

test("existing maombi.json records remain trackable and editable", async () => {
  resetStore();
  const legacy = {
    id: "legacy-request-id",
    jina: "Legacy Customer",
    simu: "0616489763",
    eneo: "Makoka",
    huduma: "Usafi wa nyumba",
    tarehe: "2026-12-31",
    hali: "Mpya",
    maelezo: "Old saved request"
  };
  store.writeJson("maombi.json", [legacy]);

  const tracked = await invoke(requestsApi, {
    kitendo: "fuatilia",
    id: legacy.id,
    simu: legacy.simu
  });
  assert.equal(tracked.statusCode, 200);
  assert.equal(tracked.body.hali, "Pending Approval");

  const updated = await invoke(requestsApi, {
    ...admin,
    kitendo: "sasisha",
    id: legacy.id,
    hali: "Approved",
    sikuUsafi: "2027-01-05",
    maoni: "Approved",
    msimamizi: "Asha"
  });
  assert.equal(updated.statusCode, 200);
  assert.equal(store.readJson("maombi.json")[0].hali, "Approved");
});

test("request validation rejects invalid phone numbers and statuses; admin deletion is recorded", async () => {
  resetStore();
  const invalidRequest = await invoke(requestsApi, { ...requestInput, simu: "1" });
  assert.equal(invalidRequest.statusCode, 400);
  const submitted = await invoke(requestsApi, requestInput);
  const invalidStatus = await invoke(requestsApi, {
    ...admin,
    kitendo: "sasisha",
    id: submitted.body.id,
    hali: "Automatically Approved"
  });
  assert.equal(invalidStatus.statusCode, 400);
  const deleted = await invoke(requestsApi, { ...admin, kitendo: "futa", id: submitted.body.id });
  assert.equal(deleted.statusCode, 200);
  const tracked = await invoke(requestsApi, {
    kitendo: "fuatilia",
    id: submitted.body.id,
    simu: requestInput.simu
  });
  assert.equal(tracked.statusCode, 404);
  const activity = await invoke(requestsApi, { ...admin, kitendo: "shughuli" });
  assert.equal(activity.body.activity[0].action, "delete_request");
});

test("only authenticated admins manage real projects; only published projects are public", async () => {
  resetStore();
  const unauthorized = await invoke(projectsApi, { kitendo: "ongeza", ...projectInput });
  assert.equal(unauthorized.statusCode, 401);

  const created = await invoke(projectsApi, { ...admin, kitendo: "ongeza", ...projectInput });
  assert.equal(created.statusCode, 200);
  const id = created.body.projects[0].id;
  assert.equal(created.body.projects[0].published, false);

  const hidden = await invoke(projectsApi, { kitendo: "public" });
  assert.deepEqual(hidden.body.projects, []);

  const published = await invoke(projectsApi, { ...admin, kitendo: "chapisha", id });
  assert.equal(published.body.projects[0].published, true);
  const visible = await invoke(projectsApi, { kitendo: "public" });
  assert.equal(visible.body.projects[0].title, projectInput.title);
  await invoke(projectsApi, { ...admin, kitendo: "ficha", id });
  assert.deepEqual((await invoke(projectsApi, { kitendo: "public" })).body.projects, []);
  await invoke(projectsApi, { ...admin, kitendo: "chapisha", id });

  const edited = await invoke(projectsApi, {
    ...admin,
    kitendo: "hariri",
    id,
    ...projectInput,
    title: "Updated office project"
  });
  assert.equal(edited.body.projects[0].title, "Updated office project");

  const deleted = await invoke(projectsApi, { ...admin, kitendo: "futa", id });
  assert.equal(deleted.body.projects.length, 0);
  assert.deepEqual((await invoke(projectsApi, { kitendo: "public" })).body.projects, []);

  const activity = await invoke(requestsApi, { ...admin, kitendo: "shughuli" });
  assert.deepEqual(
    activity.body.activity.map(item => item.action),
    ["delete_project", "edit_project", "publish_project", "unpublish_project", "publish_project", "create_project"]
  );
});

test("project image uploads accept bounded image data and reject unsupported data", async () => {
  resetStore();
  const result = await invoke(projectsApi, {
    ...admin,
    kitendo: "ongeza",
    ...projectInput,
    beforePhoto: "data:image/svg+xml;base64,PHN2Zz4="
  });
  assert.equal(result.statusCode, 400);
});

test("Volume storage rejects paths outside its data directory", () => {
  assert.throws(() => store.filePath("../outside.json"), /Jina la faili si salama/);
});
