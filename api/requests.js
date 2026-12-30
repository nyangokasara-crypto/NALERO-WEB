const crypto = require("node:crypto");
const { authenticate } = require("../lib/admin-auth");
const {
  listJsonFiles,
  logAdminAction,
  readJson,
  readOptionalJson,
  removeFile,
  writeJson
} = require("../lib/order-storage");

const STATUSES = ["Pending Approval", "Approved", "In Progress", "Completed", "Rejected"];
const clean = (value, limit = 500) => String(value || "").trim().slice(0, limit);
const normalizedStatus = status => ({
  Mpya: "Pending Approval",
  Limethibitishwa: "Approved"
}[status] || (STATUSES.includes(status) ? status : "Pending Approval"));
const normalizedPhone = value => String(value || "").replace(/\D/g, "").replace(/^0/, "255");
const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const requestFile = id => {
  const value = String(id || "");
  if (!/^[\w-]{8,100}(?:\.json)?$/.test(value)) return null;
  return `maombi/${value.endsWith(".json") ? value : `${value}.json`}`;
};

function legacyRequests() {
  const { data } = readJson("maombi.json");
  if (!Array.isArray(data)) throw new Error("Orodha ya maombi si sahihi");
  return data;
}

function findRequest(id) {
  const legacy = legacyRequests();
  const legacyIndex = legacy.findIndex(request => request.id === id);
  if (legacyIndex >= 0) return { request: legacy[legacyIndex], legacy, legacyIndex };
  const path = requestFile(id);
  if (!path) return null;
  const request = readOptionalJson(path);
  return request ? { request, path } : null;
}

function listRequests() {
  const requests = legacyRequests();
  for (const file of listJsonFiles("maombi")) {
    const request = readOptionalJson(`maombi/${file.name}`);
    if (request) requests.push({ ...request, id: request.id || file.name.replace(/\.json$/, "") });
  }
  return requests.sort((a, b) => String(b.createdAt || "").localeCompare(a.createdAt || ""));
}

async function submit(body) {
  if (body.website) return { ok: true, spam: true };
  const request = {
    jina: clean(body.jina, 120),
    simu: clean(body.simu, 24),
    eneo: clean(body.eneo, 240),
    huduma: clean(body.huduma, 120),
    tarehe: clean(body.tarehe, 10),
    maelezo: clean(body.maelezo, 2000)
  };
  const phoneDigits = request.simu.replace(/\D/g, "");
  if (!request.jina || !request.eneo || !request.huduma || !request.maelezo ||
      !/^\+?[\d ()-]{9,20}$/.test(request.simu) || phoneDigits.length < 9 ||
      phoneDigits.length > 15 || !validDate(request.tarehe)) {
    return { error: "Jaza taarifa zote kwa usahihi" };
  }
  const id = `NAL-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${crypto.randomBytes(8).toString("hex").toUpperCase()}`;
  const now = new Date();
  const record = {
    ...request,
    id,
    hali: "Pending Approval",
    adminFeedback: "",
    assignedStaff: "",
    completionInfo: "",
    requestDate: now.toISOString().slice(0, 10),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString()
  };
  writeJson(`maombi/${id}.json`, record);
  return { ok: true, id, status: record.hali };
}

async function track(body) {
  const phone = String(body.simu || "");
  const phoneDigits = phone.replace(/\D/g, "");
  if (!String(body.id || "") || !/^[\d +()-]{9,24}$/.test(phone) || phoneDigits.length < 9 || phoneDigits.length > 15) return null;
  const record = findRequest(body.id);
  if (!record) return null;
  const request = record.request;
  if (normalizedPhone(request.simu) !== normalizedPhone(body.simu)) return null;
  return {
    id: request.id || body.id,
    jina: request.jina,
    huduma: request.huduma,
    tarehe: request.tarehe,
    requestDate: request.requestDate || request.createdAt?.slice(0, 10) || request.tarehe,
    hali: normalizedStatus(request.hali),
    adminFeedback: request.adminFeedback || "",
    sikuUsafi: ["Approved", "In Progress", "Completed"].includes(normalizedStatus(request.hali))
      ? request.sikuUsafi || ""
      : "",
    completionInfo: request.hali === "Completed" ? request.completionInfo || "" : ""
  };
}

async function update(body, admin) {
  if (!String(body.id || "")) return { status: 400, error: "Request ID si sahihi" };
  const record = findRequest(body.id);
  if (!record) return { status: 404, error: "Ombi halijapatikana" };
  const request = record.request;
  const status = clean(body.hali, 40);
  if (!STATUSES.includes(status)) return { status: 400, error: "Hali ya ombi haikubaliki" };

  // Ombi lililoidhinishwa lazima liwe na siku ya usafi ili mteja aione.
  const cleaningDate = clean(body.sikuUsafi ?? request.sikuUsafi, 10);
  if (["Approved", "In Progress"].includes(status) && !validDate(cleaningDate)) {
    return { status: 400, error: "Chagua siku ya kufanya usafi kabla ya kuidhinisha" };
  }

  request.hali = status;
  request.sikuUsafi = validDate(cleaningDate) ? cleaningDate : "";
  request.adminFeedback = clean(body.maoni, 1000);
  request.assignedStaff = clean(body.msimamizi, 120);
  request.completionInfo = status === "Completed" ? clean(body.maelezoKukamilika, 1200) : "";
  request.updatedAt = new Date().toISOString();
  if (record.path) writeJson(record.path, request);
  else {
    record.legacy[record.legacyIndex] = request;
    writeJson("maombi.json", record.legacy);
  }
  await logAdminAction(admin, "update_request", request.id || body.id, {
    status,
    sikuUsafi: request.sikuUsafi,
    assignedStaff: request.assignedStaff
  });
  return { ok: true, request };
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const body = req.body || {};
  try {
    if (body.kitendo === "tuma") {
      const result = await submit(body);
      if (result.error) return res.status(400).json({ error: result.error });
      return res.status(200).json(result);
    }
    if (body.kitendo === "fuatilia") {
      const request = await track(body);
      if (!request) return res.status(404).json({ error: "Request haijapatikana. Hakiki Request ID na namba ya simu." });
      return res.status(200).json(request);
    }

    const admin = await authenticate(body);
    if (!admin) return res.status(401).json({ error: "Barua pepe au neno la siri si sahihi" });
    if (body.kitendo === "orodha") {
      return res.status(200).json({ list: await listRequests(), role: admin.role, email: admin.email });
    }
    if (body.kitendo === "shughuli") {
      const { data } = await readJson("activity.json", []);
      if (!Array.isArray(data)) throw new Error("Rekodi za shughuli si sahihi");
      return res.status(200).json({ activity: data.slice(0, 100) });
    }
    if (body.kitendo === "sasisha") {
      const result = await update(body, admin);
      if (result.status) {
        const { status, ...payload } = result;
        return res.status(status).json(payload);
      }
      return res.status(200).json(result);
    }
    if (body.kitendo === "futa") {
      if (!String(body.id || "")) return res.status(400).json({ error: "Request ID si sahihi" });
      const record = findRequest(body.id);
      if (!record) return res.status(404).json({ error: "Ombi halijapatikana" });
      const request = record.request;
      if (record.path) removeFile(record.path);
      else {
        record.legacy.splice(record.legacyIndex, 1);
        writeJson("maombi.json", record.legacy);
      }
      await logAdminAction(admin, "delete_request", request.id || body.id);
      return res.status(200).json({ ok: true, list: await listRequests() });
    }
    return res.status(400).json({ error: "Kitendo hakitambuliki" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      error: body.kitendo === "tuma"
        ? "Imeshindikana kutuma. Tafadhali jaribu tena."
        : "Imeshindikana kuhifadhi mabadiliko. Hakiki mipangilio ya hifadhi na ujaribu tena."
    });
  }
};

// Zinatumiwa pia na msaidizi wa AI.
Object.assign(module.exports, { track, listRequests, normalizedStatus });
