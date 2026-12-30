const { authenticate } = require("../lib/admin-auth");
const { reply } = require("../lib/assistant");

// Kikomo cha matumizi: ukurasa ni wa umma na kila swali linagharimu pesa.
const WINDOW_MS = 10 * 60 * 1000;
const PER_VISITOR = 20;
const PER_DAY = 500;
const visitors = new Map();
let day = "";
let dayCount = 0;

function allowed(visitor) {
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  if (today !== day) {
    day = today;
    dayCount = 0;
    visitors.clear();
  }
  const recent = (visitors.get(visitor) || []).filter(time => now - time < WINDOW_MS);
  if (recent.length >= PER_VISITOR || dayCount >= PER_DAY) return false;
  visitors.set(visitor, [...recent, now]);
  dayCount++;
  return true;
}

function cleanHistory(messages) {
  if (!Array.isArray(messages)) return null;
  const history = messages.slice(-12)
    .filter(item => item && ["user", "assistant"].includes(item.role) && typeof item.content === "string" && item.content.trim())
    .map(item => ({ role: item.role, content: item.content.slice(0, item.role === "user" ? 1000 : 4000) }));
  while (history[0]?.role === "assistant") history.shift();
  return history.at(-1)?.role === "user" ? history : null;
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Hairuhusiwi" });
  const body = req.body || {};
  const history = cleanHistory(body.messages);
  if (!history) return res.status(400).json({ error: "Andika swali lako" });
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(503).json({ error: "Msaidizi bado haujawashwa (ANTHROPIC_API_KEY haijawekwa)." });
  }
  const visitor = req.headers?.["x-real-ip"] || req.socket?.remoteAddress || "?";
  if (!allowed(visitor)) {
    return res.status(429).json({ error: "Umeuliza maswali mengi. Jaribu tena baadaye au tupigie +255 616 489 763." });
  }
  try {
    let isAdmin = false;
    if (body.email || body.siri) {
      if (!await authenticate(body)) return res.status(401).json({ error: "Barua pepe au neno la siri si sahihi" });
      isAdmin = true;
    }
    const answer = await reply(history, isAdmin);
    return res.status(200).json({ answer: answer || "Samahani, siwezi kujibu hilo. Tupigie +255 616 489 763." });
  } catch (error) {
    console.error(error.message);
    return res.status(502).json({ error: "Msaidizi haupatikani kwa sasa. Jaribu tena au tupigie +255 616 489 763." });
  }
};
