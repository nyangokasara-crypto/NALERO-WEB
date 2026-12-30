const crypto = require("crypto");
const { authenticate, createPassword, normalizeEmail, readAdmins, saveAdmins } = require("../lib/admin-auth");
const { readJson, writeJson } = require("../lib/store");

const clean = (v, n = 120) => String(v || "").trim().slice(0, n);

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Hairuhusiwi" });
  const b = req.body || {};
  try {
    if (b.kitendo === "tuma") {
      if (b.website) return res.status(200).json({ ok: true }); // mtego wa spam
      const o = { jina: clean(b.jina), simu: clean(b.simu, 20), eneo: clean(b.eneo), huduma: clean(b.huduma),
                  tarehe: clean(b.tarehe, 10), maelezo: clean(b.maelezo, 500), hali: "Mpya" };
      if (!o.jina || !o.eneo || !o.huduma || !/^\+?[\d ]{9,15}$/.test(o.simu) || !/^\d{4}-\d{2}-\d{2}$/.test(o.tarehe))
        return res.status(400).json({ error: "Jaza taarifa zote kwa usahihi" });
      writeJson("maombi.json", [{ id: crypto.randomUUID(), ...o }, ...readJson("maombi.json")]);
      return res.status(200).json({ ok: true });
    }

    const admin = await authenticate(b);
    if (!admin) return res.status(401).json({ error: "Barua pepe au neno la siri si sahihi" });

    if (b.kitendo === "ongeza_msimamizi" || b.kitendo === "futa_msimamizi" || b.kitendo === "orodha_wasimamizi") {
      if (admin.role !== "general_admin")
        return res.status(403).json({ error: "Kitendo hiki kinaruhusiwa na General Admin pekee" });

      const admins = readAdmins();

      if (b.kitendo === "ongeza_msimamizi") {
        const email = normalizeEmail(b.jina_barua);
        const name = clean(b.jina, 80);
        const password = String(b.nenosiri || "");
        if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
          return res.status(400).json({ error: "Jaza jina na barua pepe sahihi" });
        if (password.length < 8)
          return res.status(400).json({ error: "Neno la siri liwe na herufi angalau 8" });
        if (admins.some(item => normalizeEmail(item.email) === email))
          return res.status(409).json({ error: "Msimamizi huyu tayari yupo" });
        admins.push({ name, email, role: "admin", active: true, ...createPassword(password) });
        saveAdmins(admins);
      } else if (b.kitendo === "futa_msimamizi") {
        const email = normalizeEmail(b.jina_barua);
        const next = admins.filter(item => normalizeEmail(item.email) !== email);
        if (next.length === admins.length)
          return res.status(404).json({ error: "Msimamizi hajapatikana" });
        saveAdmins(next);
      }

      const visible = admins
        .filter(item => b.kitendo !== "futa_msimamizi" || normalizeEmail(item.email) !== normalizeEmail(b.jina_barua))
        .map(({ name, email, role, active }) => ({ name, email, role, active }));
      return res.status(200).json({ role: admin.role, email: admin.email, admins: visible });
    }

    let list = readJson("maombi.json");
    if (b.kitendo === "thibitisha" || b.kitendo === "futa") {
      list = b.kitendo === "futa"
        ? list.filter(o => o.id !== b.id)
        : list.map(o => o.id === b.id ? { ...o, hali: "Limethibitishwa" } : o);
      writeJson("maombi.json", list);
    }
    res.status(200).json({ list, role: admin.role, email: admin.email });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: b.kitendo === "tuma" ? "Imeshindikana kutuma. Tafadhali tupigie simu." : e.message });
  }
};
