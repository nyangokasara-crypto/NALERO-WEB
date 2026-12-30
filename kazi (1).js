const crypto = require("crypto");
const { ADMIN_EMAIL, ADMIN_PASSWORD, GITHUB_TOKEN, GITHUB_REPO } = process.env;
const hash = s => crypto.createHash("sha256").update(String(s)).digest();

async function gh(path, method = "GET", body) {
  const r = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/${path}`, {
    method,
    headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: "application/vnd.github+json", "User-Agent": "nalero" },
    body: body && JSON.stringify(body),
    cache: "no-store"
  });
  if (r.status === 404 && method === "GET") return null;
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  return r.json();
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Hairuhusiwi" });
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !GITHUB_TOKEN || !GITHUB_REPO)
    return res.status(500).json({ error: "Weka Environment Variables kwenye Vercel" });
  const { email, siri, kitendo, kichwa, maelezo, picha, id } = req.body || {};
  if (String(email).toLowerCase() !== ADMIN_EMAIL.trim().toLowerCase() || !crypto.timingSafeEqual(hash(siri), hash(ADMIN_PASSWORD)))
    return res.status(401).json({ error: "Barua pepe au neno la siri si sahihi" });
  try {
    const file = await gh("data/kazi.json");
    let list = file ? JSON.parse(Buffer.from(file.content, "base64").toString()) : [];
    const save = message => gh("data/kazi.json", "PUT", {
      message, sha: file?.sha,
      content: Buffer.from(JSON.stringify(list, null, 2)).toString("base64")
    });

    if (kitendo === "ongeza") {
      if (!kichwa || !String(picha).startsWith("/9j/")) return res.status(400).json({ error: "Kichwa na picha vinahitajika" });
      const newId = Date.now().toString();
      const path = `images/${newId}.jpg`;
      await gh(path, "PUT", { message: "Picha mpya", content: picha });
      list.unshift({ id: newId, kichwa, maelezo, picha: "/" + path });
      await save("Kazi mpya");
    } else if (kitendo === "futa") {
      const item = list.find(k => k.id === id);
      if (item) {
        list = list.filter(k => k.id !== id);
        await save("Futa kazi");
        const img = await gh(item.picha.slice(1));
        if (img) await gh(item.picha.slice(1), "DELETE", { message: "Futa picha", sha: img.sha });
      }
    }
    res.status(200).json({ list });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
