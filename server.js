const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const kazi = require("./api/kazi");
const ombi = require("./api/ombi");
const requests = require("./api/requests");
const projects = require("./api/projects");
const msaidizi = require("./api/msaidizi");
const { filePath, readJson } = require("./lib/store");

const root = __dirname;
const routes = {
  "/api/kazi": kazi,
  "/api/ombi": ombi,
  "/api/requests": requests,
  "/api/projects": projects,
  "/api/msaidizi": msaidizi
};
const types = {
  ".html": "text/html; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml"
};
const maxBodyBytes = 10 * 1024 * 1024;

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    let size = 0;
    let tooLarge = false;
    req.setEncoding("utf8");
    req.on("data", chunk => {
      if (tooLarge) return;
      size += Buffer.byteLength(chunk);
      if (size > maxBodyBytes) {
        tooLarge = true;
        body = "";
        return;
      }
      body += chunk;
    });
    req.on("end", () => {
      if (tooLarge) return reject(Object.assign(new Error("Ombi ni kubwa sana"), { status: 413 }));
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(Object.assign(new Error("Taarifa za ombi si JSON sahihi"), { status: 400 }));
      }
    });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const handler = routes[url.pathname];
  if (handler) {
    if (req.method !== "POST") {
      res.writeHead(405, { Allow: "POST", "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ error: "Hairuhusiwi" }));
    }
    try {
      req.body = await readBody(req);
    } catch (error) {
      if (!res.headersSent) {
        res.writeHead(error.status || 400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: error.message }));
      }
      return;
    }
    const response = {
      status(code) {
        res.statusCode = code;
        return this;
      },
      json(value) {
        if (!res.headersSent) {
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.setHeader("Cache-Control", "no-store");
        }
        res.end(JSON.stringify(value));
        return this;
      }
    };
    try {
      await handler(req, response);
    } catch (error) {
      console.error(error);
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "Hitilafu ya seva" }));
      }
    }
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    return res.end();
  }
  let target;
  if (url.pathname === "/" || url.pathname === "/index.html") {
    target = path.join(root, "index.html");
  } else if (url.pathname === "/site.js") {
    target = path.join(root, "site.js");
  } else if (url.pathname === "/msaidizi.js") {
    target = path.join(root, "msaidizi.js");
  } else if (url.pathname === "/data/kazi.json") {
    try {
      const list = readJson("kazi.json");
      res.writeHead(200, {
        "Content-Type": types[".json"],
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      });
      return res.end(req.method === "HEAD" ? undefined : JSON.stringify(list));
    } catch (error) {
      console.error(error);
      res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ error: "Hifadhi ya data haipatikani" }));
    }
  } else if (/^\/images\/\d+\.jpg$/.test(url.pathname)) {
    try {
      target = filePath(url.pathname.slice(1));
    } catch (error) {
      console.error(error);
    }
  }
  if (!target) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Haijapatikana");
  }
  fs.stat(target, (error, stats) => {
    if (error || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Haijapatikana");
    }
    res.writeHead(200, {
      "Content-Type": types[path.extname(target).toLowerCase()] || "application/octet-stream",
      "Content-Length": stats.size,
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin"
    });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(target).pipe(res);
  });
});

server.listen(Number(process.env.PORT) || 3000, "0.0.0.0", () => {
  console.log(`NALERO inasikiliza kwenye port ${server.address().port}`);
});
