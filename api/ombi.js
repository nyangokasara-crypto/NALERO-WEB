const crypto = require("node:crypto");
const {
  authenticate,
  createPassword,
  normalizeEmail,
  readAdmins,
  saveAdmins
} = require("../lib/admin-auth");
const { readJson, writeJson } = require("../lib/store");
const { logAdminAction } = require("../lib/order-storage");

const clean = (value, limit = 120) => String(value || "").trim().slice(0, limit);
const normalizedPhone = value => String(value || "").replace(/\D/g, "").replace(/^0/, "255");

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Hairuhusiwi" });
  const body = req.body || {};
  try {
    if (body.kitendo === "tuma") {
      if (body.website) return res.status(200).json({ ok: true });
      const request = {
        id: crypto.randomUUID(),
        jina: clean(body.jina),
        simu: clean(body.simu, 24),
        eneo: clean(body.eneo, 240),
        huduma: clean(body.huduma),
        tarehe: clean(body.tarehe, 10),
        maelezo: clean(body.maelezo, 2000),
        hali: "Pending Approval",
        requestDate: new Date().toISOString().slice(0, 10),
        createdAt: new Date().toISOString()
      };
      if (!request.jina || !request.eneo || !request.huduma || !request.maelezo ||
          !/^\+?[\d ()-]{9,20}$/.test(request.simu) || normalizedPhone(request.simu).length < 9 ||
          !/^\d{4}-\d{2}-\d{2}$/.test(request.tarehe)) {
        return res.status(400).json({ error: "Jaza taarifa zote kwa usahihi" });
      }
      const list = readJson("maombi.json");
      writeJson("maombi.json", [{ ...request, id: request.id }, ...list]);
      return res.status(200).json({ ok: true, id: request.id });
    }

    const admin = await authenticate(body);
    if (!admin) return res.status(401).json({ error: "Barua pepe au neno la siri si sahihi" });

    if (["ongeza_msimamizi", "futa_msimamizi", "orodha_wasimamizi"].includes(body.kitendo)) {
      if (admin.role !== "general_admin") {
        return res.status(403).json({ error: "Kitendo hiki kinaruhusiwa na General Admin pekee" });
      }
      const admins = readAdmins();
      if (body.kitendo === "ongeza_msimamizi") {
        const newEmail = normalizeEmail(body.jina_barua);
        const name = clean(body.jina, 80);
        const password = String(body.nenosiri || "");
        if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
          return res.status(400).json({ error: "Jaza jina na barua pepe sahihi" });
        }
        if (password.length < 8) return res.status(400).json({ error: "Neno la siri liwe na herufi angalau 8" });
        if (admins.some(item => normalizeEmail(item.email) === newEmail)) {
          return res.status(409).json({ error: "Msimamizi huyu tayari yupo" });
        }
        admins.push({ name, email: newEmail, role: "admin", active: true, ...createPassword(password) });
        saveAdmins(admins);
        logAdminAction(admin, "add_admin", newEmail);
      } else if (body.kitendo === "futa_msimamizi") {
        const targetEmail = normalizeEmail(body.jina_barua);
        const remaining = admins.filter(item => normalizeEmail(item.email) !== targetEmail);
        if (remaining.length === admins.length) return res.status(404).json({ error: "Msimamizi hajapatikana" });
        saveAdmins(remaining);
        logAdminAction(admin, "remove_admin", targetEmail);
        return res.status(200).json({
          role: admin.role,
          email: admin.email,
          admins: remaining.map(({ name, email, role, active }) => ({ name, email, role, active }))
        });
      }
      return res.status(200).json({
        role: admin.role,
        email: admin.email,
        admins: admins.map(({ name, email, role, active }) => ({ name, email, role, active }))
      });
    }

    let list = readJson("maombi.json");
    if (body.kitendo === "thibitisha" || body.kitendo === "futa") {
      if (!/^[\w-]{8,100}(?:\.json)?$/.test(String(body.id || ""))) {
        return res.status(400).json({ error: "Ombi halijulikani" });
      }
      if (body.kitendo === "futa") {
        list = list.filter(request => request.id !== body.id);
        logAdminAction(admin, "delete_legacy_request", body.id);
      } else {
        list = list.map(request => request.id === body.id
          ? { ...request, hali: "Approved", updatedAt: new Date().toISOString() }
          : request);
        logAdminAction(admin, "approve_legacy_request", body.id);
      }
      writeJson("maombi.json", list);
    }
    return res.status(200).json({ list, role: admin.role, email: admin.email });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Imeshindikana kuhifadhi mabadiliko" });
  }
};
