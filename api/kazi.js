const { authenticate } = require("../lib/admin-auth");
const { readJson, writeFile, writeJson, removeFile } = require("../lib/store");

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Hairuhusiwi" });
  const body = req.body || {};
  const { kitendo, kichwa, maelezo, picha, id } = body;
  let admin;
  try {
    admin = await authenticate(body);
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
  if (!admin) return res.status(401).json({ error: "Barua pepe au neno la siri si sahihi" });
  try {
    let list = readJson("kazi.json");

    if (kitendo === "ongeza") {
      if (!kichwa || !String(picha).startsWith("/9j/")) return res.status(400).json({ error: "Kichwa na picha vinahitajika" });
      const newId = Date.now().toString();
      const path = `images/${newId}.jpg`;
      writeFile(path, Buffer.from(picha, "base64"));
      list.unshift({ id: newId, kichwa, maelezo, picha: "/" + path });
      writeJson("kazi.json", list);
    } else if (kitendo === "futa") {
      const item = list.find(k => k.id === id);
      if (item) {
        list = list.filter(k => k.id !== id);
        writeJson("kazi.json", list);
        removeFile(item.picha.slice(1));
      }
    }
    res.status(200).json({ list, role: admin.role, email: admin.email });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
