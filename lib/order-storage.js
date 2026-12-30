const fs = require("node:fs");
const crypto = require("node:crypto");
const {
  filePath,
  readJson: readStoreJson,
  removeFile,
  writeJson: writeStoreJson
} = require("./store");

function readOptionalJson(path) {
  return fs.existsSync(filePath(path)) ? readStoreJson(path) : null;
}

function readJson(path, fallback = []) {
  const data = readOptionalJson(path);
  return { data: data === null ? fallback : data, sha: null };
}

function writeJson(path, data) {
  return writeStoreJson(path, data);
}

function listJsonFiles(directory) {
  let names;
  try {
    names = fs.readdirSync(filePath(directory), { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  return names
    .filter(entry => entry.isFile() && entry.name.endsWith(".json"))
    .map(entry => ({ name: entry.name }));
}

function logAdminAction(admin, action, recordId, details = {}) {
  const { data: logs } = readJson("activity.json");
  if (!Array.isArray(logs)) throw new Error("Rekodi za shughuli za admin si sahihi");
  logs.unshift({
    id: `${Date.now()}-${crypto.randomBytes(6).toString("hex")}`,
    at: new Date().toISOString(),
    admin: admin.email,
    action,
    recordId,
    details
  });
  writeJson("activity.json", logs.slice(0, 500));
}

module.exports = {
  listJsonFiles,
  logAdminAction,
  readJson,
  readOptionalJson,
  removeFile,
  writeJson
};
