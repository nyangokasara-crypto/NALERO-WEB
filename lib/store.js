// Taarifa zinahifadhiwa kama faili ndani ya Railway Volume.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

function dataDir() {
  const dir = process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH;
  if (dir) return path.resolve(dir);
  // Kwenye Railway bila Volume, faili hupotea kila deploy, kwa hiyo tunakataa kuhifadhi.
  if (process.env.RAILWAY_ENVIRONMENT) throw new Error("Weka Volume kwenye service ya Railway ili kuhifadhi taarifa");
  return path.join(__dirname, "..", ".data");
}

function filePath(name) {
  const root = dataDir();
  const target = path.resolve(root, String(name));
  if (target !== root && !target.startsWith(`${root}${path.sep}`))
    throw new Error("Jina la faili si salama");
  return target;
}

function readJson(name) {
  try {
    return JSON.parse(fs.readFileSync(filePath(name), "utf8"));
  } catch (e) {
    if (e.code === "ENOENT") return [];
    throw e;
  }
}

// Andika faili la muda kisha ulibadilishe jina, ili faili lisiharibike katikati.
function writeFile(name, content) {
  const target = filePath(name);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const temporary = `${target}.${process.pid}.${crypto.randomBytes(6).toString("hex")}.tmp`;
  try {
    fs.writeFileSync(temporary, content, { flag: "wx" });
    fs.renameSync(temporary, target);
  } catch (error) {
    fs.rmSync(temporary, { force: true });
    throw error;
  }
}

const writeJson = (name, value) => writeFile(name, JSON.stringify(value, null, 2));
const removeFile = name => fs.rmSync(filePath(name), { force: true });

module.exports = { filePath, readJson, writeFile, writeJson, removeFile };
