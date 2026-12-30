// Taarifa zinahifadhiwa kama faili ndani ya Railway Volume.
const fs = require("node:fs");
const path = require("node:path");

function dataDir() {
  const dir = process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH;
  if (dir) return dir;
  // Kwenye Railway bila Volume, faili hupotea kila deploy, kwa hiyo tunakataa kuhifadhi.
  if (process.env.RAILWAY_ENVIRONMENT) throw new Error("Weka Volume kwenye service ya Railway ili kuhifadhi taarifa");
  return path.join(__dirname, "..", ".data");
}

const filePath = name => path.join(dataDir(), name);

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
  fs.writeFileSync(`${target}.tmp`, content);
  fs.renameSync(`${target}.tmp`, target);
}

const writeJson = (name, value) => writeFile(name, JSON.stringify(value, null, 2));
const removeFile = name => fs.rmSync(filePath(name), { force: true });

module.exports = { filePath, readJson, writeFile, writeJson, removeFile };
