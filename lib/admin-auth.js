const crypto = require("crypto");
const { readJson, writeJson } = require("./store");

const GENERAL_ADMIN = "nyangokasara@gmail.com";

const normalizeEmail = email => String(email || "").trim().toLowerCase();

const safeEqual = (a, b) => {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

const readAdmins = () => readJson("admins.json");
const saveAdmins = admins => writeJson("admins.json", admins);

function createPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.pbkdf2Sync(String(password), salt, 120000, 32, "sha256").toString("hex");
  return { salt, hash };
}

function verifyPassword(password, salt, hash) {
  const actual = crypto.pbkdf2Sync(String(password), salt, 120000, 32, "sha256").toString("hex");
  return safeEqual(actual, hash);
}

async function authenticate(body = {}) {
  const email = normalizeEmail(body.email);
  const generalEmail = normalizeEmail(process.env.ADMIN_EMAIL || GENERAL_ADMIN);
  const generalPassword = process.env.ADMIN_PASSWORD;

  if (generalEmail && generalPassword &&
      safeEqual(email, generalEmail) &&
      safeEqual(String(body.siri || ""), generalPassword)) {
    return { role: "general_admin", email: generalEmail, name: "General Admin" };
  }

  const admins = readAdmins();
  const admin = admins.find(item =>
    normalizeEmail(item.email) === email && item.active !== false
  );
  if (!admin || !verifyPassword(body.siri, admin.salt, admin.hash)) return null;
  return { role: "admin", email: admin.email, name: admin.name };
}

module.exports = {
  authenticate,
  createPassword,
  normalizeEmail,
  readAdmins,
  saveAdmins
};
