const { authenticate } = require("../lib/admin-auth");
const { readJson, writeFile, writeJson, removeFile } = require("../lib/store");
const { logAdminAction } = require("../lib/order-storage");

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Hairuhusiwi" });
  const body = req.body || {};
  const { kitendo, kichwa, maelezo, picha, id } = body;
  let admin;
  try {
    admin = await authenticate(body);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
  if (!admin) return res.status(401).json({ error: "Barua pepe au neno la siri si sahihi" });
  try {
    let list = readJson("kazi.json");

    if (kitendo === "ongeza") {
      const image = String(picha || "");
      const bytes = Buffer.from(image, "base64");
      if (!kichwa || !/^[A-Za-z0-9+/]+={0,2}$/.test(image) ||
          !image.startsWith("/9j/") || !bytes.length || bytes.length > 1500000 ||
          bytes.toString("base64") !== image) {
        return res.status(400).json({ error: "Kichwa na picha ya JPG isiyo kubwa kuliko 1.5 MB vinahitajika" });
      }
      const newId = Date.now().toString();
      const path = `images/${newId}.jpg`;
      writeFile(path, bytes);
      list.unshift({ id: newId, kichwa: String(kichwa).slice(0, 120), maelezo: String(maelezo || "").slice(0, 2000), picha: "/" + path });
      writeJson("kazi.json", list);
      logAdminAction(admin, "add_gallery_job", newId);
    } else if (kitendo === "futa") {
      const item = list.find(k => k.id === id);
      if (item) {
        list = list.filter(k => k.id !== id);
        writeJson("kazi.json", list);
        removeFile(item.picha.slice(1));
        logAdminAction(admin, "delete_gallery_job", id);
      }
    }
    res.status(200).json({ list, role: admin.role, email: admin.email });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
};
