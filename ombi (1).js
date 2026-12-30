const crypto = require("crypto");
const { ADMIN_EMAIL, ADMIN_PASSWORD, GITHUB_TOKEN, ORDERS_REPO } = process.env;
const hash = s => crypto.createHash("sha256").update(String(s)).digest();

async function gh(path, method = "GET", body) {
  const r = await fetch(`https://api.github.com/repos/${ORDERS_REPO}${path}`, {
    method,
    headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: "application/vnd.github+json", "User-Agent": "nalero" },
    body: body && JSON.stringify(body),
    cache: "no-store"
  });
  if (r.status === 404 && method === "GET") return null;
  if (!r.ok) throw Object.assign(new Error(`GitHub ${r.status}`), { status: r.status });
  return r.json();
}
const encode = o => Buffer.from(JSON.stringify(o)).toString("base64");
const decode = f => JSON.parse(Buffer.from(f.content, "base64").toString());
const clean = (v, n = 120) => String(v || "").trim().slice(0, n);

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Hairuhusiwi" });
  const b = req.body || {};
  try {
    // Taarifa za wateja zinahifadhiwa kwenye repository PRIVATE tu
    const repo = await gh("");
    if (!repo?.private) throw new Error("ORDERS_REPO lazima iwepo na iwe Private");

    if (b.kitendo === "tuma") {
      if (b.website) return res.status(200).json({ ok: true }); // mtego wa spam
      const o = { jina: clean(b.jina), simu: clean(b.simu, 20), eneo: clean(b.eneo), huduma: clean(b.huduma),
                  tarehe: clean(b.tarehe, 10), maelezo: clean(b.maelezo, 500), hali: "Mpya" };
      if (!o.jina || !o.eneo || !o.huduma || !/^\+?[\d ]{9,15}$/.test(o.simu) || !/^\d{4}-\d{2}-\d{2}$/.test(o.tarehe))
        return res.status(400).json({ error: "Jaza taarifa zote kwa usahihi" });
      const path = `/contents/maombi/${Date.now()}-${crypto.randomBytes(3).toString("hex")}.json`;
      for (let i = 0; ; i++) {
        try { await gh(path, "PUT", { message: "Ombi jipya", content: encode(o) }); break; }
        catch (e) { if (e.status !== 409 || i === 3) throw e; await new Promise(r => setTimeout(r, 500)); }
      }
      return res.status(200).json({ ok: true });
    }

    if (!ADMIN_EMAIL || !ADMIN_PASSWORD || String(b.email).toLowerCase() !== ADMIN_EMAIL.trim().toLowerCase() || !crypto.timingSafeEqual(hash(b.siri), hash(ADMIN_PASSWORD)))
      return res.status(401).json({ error: "Barua pepe au neno la siri si sahihi" });

    if (b.kitendo === "thibitisha" || b.kitendo === "futa") {
      if (!/^[\w-]+\.json$/.test(b.id)) return res.status(400).json({ error: "Ombi halijulikani" });
      const path = `/contents/maombi/${b.id}`;
      const f = await gh(path);
      if (f && b.kitendo === "futa") await gh(path, "DELETE", { message: "Futa ombi", sha: f.sha });
      else if (f) await gh(path, "PUT", { message: "Thibitisha ombi", sha: f.sha, content: encode({ ...decode(f), hali: "Limethibitishwa" }) });
    }
    const files = ((await gh("/contents/maombi")) || []).slice(-30).reverse();
    const list = await Promise.all(files.map(async x => ({ id: x.name, ...decode(await gh(`/contents/maombi/${x.name}`)) })));
    res.status(200).json({ list });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: b.kitendo === "tuma" ? "Imeshindikana kutuma. Tafadhali tupigie simu." : e.message });
  }
};
