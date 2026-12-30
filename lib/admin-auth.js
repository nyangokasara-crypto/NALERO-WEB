const crypto = require("crypto");

const normalizeEmail = email => String(email || "").trim().toLowerCase();

const safeEqual = (a, b) => {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

async function githubJson(path, method = "GET", body) {
  const repo = process.env.ORDERS_REPO;
  const token = process.env.GITHUB_TOKEN;
  if (!repo || !token) throw new Error("Weka ORDERS_REPO na GITHUB_TOKEN");

  const response = await fetch(`https://api.github.com/repos/${repo}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "nalero"
    },
    body: body && JSON.stringify(body),
    cache: "no-store"
  });
  if (response.status === 404 && method === "GET") return null;
  if (!response.ok) throw Object.assign(new Error(`GitHub ${response.status}`), { status: response.status });
  return response.json();
}

async function readAdmins() {
  const file = await githubJson("/contents/data/admins.json");
  if (!file) return [];
  const data = JSON.parse(Buffer.from(file.content, "base64").toString());
  return Array.isArray(data) ? data : [];
}

async function saveAdmins(admins, file) {
  return githubJson("/contents/data/admins.json", "PUT", {
    message: "Sasisha orodha ya wasimamizi",
    sha: file?.sha,
    content: Buffer.from(JSON.stringify(admins, null, 2)).toString("base64")
  });
}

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
  const generalEmail = normalizeEmail(process.env.ADMIN_EMAIL);
  const generalPassword = process.env.ADMIN_PASSWORD;

  if (generalEmail && generalPassword &&
      safeEqual(email, generalEmail) &&
      safeEqual(String(body.siri || ""), generalPassword)) {
    return { role: "general_admin", email: generalEmail, name: "General Admin" };
  }

  if (!process.env.ORDERS_REPO || !process.env.GITHUB_TOKEN) return null;
  const admins = await readAdmins();
  const admin = admins.find(item =>
    normalizeEmail(item.email) === email && item.active !== false
  );
  if (!admin || !verifyPassword(body.siri, admin.salt, admin.hash)) return null;
  return { role: "admin", email: admin.email, name: admin.name };
}

module.exports = {
  authenticate,
  createPassword,
  githubJson,
  normalizeEmail,
  readAdmins,
  saveAdmins
};
