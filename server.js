const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const kazi = require("./api/kazi");
const ombi = require("./api/ombi");
const { filePath, readJson } = require("./lib/store");

const root = __dirname;
const routes = {
  "/api/kazi": kazi,
  "/api/ombi": ombi
};
const types = {
  ".html": "text/html; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml"
};
const maxBodyBytes = 10 * 1024 * 1024;

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.setEncoding("utf8");
    req.on("data", chunk => {
      body += chunk;
      if (Buffer.byteLength(body) > maxBodyBytes) {
        reject(Object.assign(new Error("Ombi ni kubwa sana"), { status: 413 }));
        req.destroy();
      }
    });
    req.on("end", () => {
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
        if (!res.headersSent) res.setHeader("Content-Type", "application/json; charset=utf-8");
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
  // Ni ukurasa, orodha ya kazi na picha tu vinavyoonekana na umma.
  let target;
  if (url.pathname === "/" || url.pathname === "/index.html") {
    target = path.join(root, "index.html");
  } else if (url.pathname === "/data/kazi.json") {
    let list = [];
    try { list = readJson("kazi.json"); } catch (error) { console.error(error.message); }
    res.writeHead(200, { "Content-Type": types[".json"], "Cache-Control": "no-store" });
    return res.end(req.method === "HEAD" ? undefined : JSON.stringify(list));
  } else if (/^\/images\/\d+\.jpg$/.test(url.pathname)) {
    try { target = filePath(url.pathname.slice(1)); } catch (error) { console.error(error.message); }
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
      "Content-Length": stats.size
    });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(target).pipe(res);
  });
});

server.listen(Number(process.env.PORT) || 3000, "0.0.0.0", () => {
  console.log(`NALERO inasikiliza kwenye port ${server.address().port}`);
});
