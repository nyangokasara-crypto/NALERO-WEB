const crypto = require("node:crypto");
const { authenticate } = require("../lib/admin-auth");
const { logAdminAction, readJson, writeJson } = require("../lib/order-storage");

const clean = (value, limit = 500) => String(value || "").trim().slice(0, limit);
const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const validId = value => /^[\da-f-]{36}$/.test(String(value || ""));

function cleanPhoto(value) {
  if (!value) return "";
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(value));
  if (!match) throw new Error("Picha lazima iwe JPG, PNG au WebP");
  const bytes = Buffer.from(match[2], "base64");
  if (!bytes.length || bytes.length > 1500000 || bytes.toString("base64") !== match[2])
    throw new Error("Picha imezidi ukubwa unaoruhusiwa au haijasomeka");
  return value;
}

function validateProject(body, existing = {}) {
  const project = {
    ...existing,
    title: clean(body.title, 120),
    serviceType: clean(body.serviceType, 120),
    location: clean(body.location, 240),
    completionDate: clean(body.completionDate, 10),
    description: clean(body.description, 2000),
    beforePhoto: body.beforePhoto === undefined ? existing.beforePhoto || "" : cleanPhoto(body.beforePhoto),
    afterPhoto: body.afterPhoto === undefined ? existing.afterPhoto || "" : cleanPhoto(body.afterPhoto),
    status: "Completed"
  };
  if (!project.title || !project.serviceType || !project.location ||
      !project.description || !validDate(project.completionDate)) {
    return null;
  }
  return project;
}

function loadProjects() {
  const { data } = readJson("projects.json", []);
  if (!Array.isArray(data)) throw new Error("Orodha ya miradi si sahihi");
  return data;
}

function saveProjects(projects) {
  writeJson("projects.json", projects);
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const body = req.body || {};
  try {
    if (body.kitendo === "public") {
      const projects = loadProjects().filter(project => project.published === true);
      return res.status(200).json({ projects });
    }

    const admin = await authenticate(body);
    if (!admin) return res.status(401).json({ error: "Barua pepe au neno la siri si sahihi" });
    const projects = loadProjects();

    if (body.kitendo === "orodha") return res.status(200).json({ projects });
    if (body.kitendo === "ongeza") {
      let project;
      try { project = validateProject(body); }
      catch (error) { return res.status(400).json({ error: error.message }); }
      if (!project) return res.status(400).json({ error: "Jaza taarifa zote za mradi kwa usahihi" });
      project.id = crypto.randomUUID();
      project.published = false;
      project.createdAt = new Date().toISOString();
      project.updatedAt = project.createdAt;
      projects.unshift(project);
      saveProjects(projects);
      logAdminAction(admin, "create_project", project.id);
      return res.status(200).json({ projects });
    }
    if (body.kitendo === "hariri") {
      if (!validId(body.id)) return res.status(400).json({ error: "Project ID si sahihi" });
      const index = projects.findIndex(project => project.id === body.id);
      if (index < 0) return res.status(404).json({ error: "Mradi haujapatikana" });
      let updated;
      try { updated = validateProject(body, projects[index]); }
      catch (error) { return res.status(400).json({ error: error.message }); }
      if (!updated) return res.status(400).json({ error: "Jaza taarifa zote za mradi kwa usahihi" });
      updated.updatedAt = new Date().toISOString();
      projects[index] = updated;
      saveProjects(projects);
      logAdminAction(admin, "edit_project", body.id);
      return res.status(200).json({ projects });
    }
    if (body.kitendo === "chapisha" || body.kitendo === "ficha") {
      if (!validId(body.id)) return res.status(400).json({ error: "Project ID si sahihi" });
      const project = projects.find(item => item.id === body.id);
      if (!project) return res.status(404).json({ error: "Mradi haujapatikana" });
      project.published = body.kitendo === "chapisha";
      project.updatedAt = new Date().toISOString();
      saveProjects(projects);
      logAdminAction(admin, project.published ? "publish_project" : "unpublish_project", body.id);
      return res.status(200).json({ projects });
    }
    if (body.kitendo === "futa") {
      if (!validId(body.id)) return res.status(400).json({ error: "Project ID si sahihi" });
      const remaining = projects.filter(project => project.id !== body.id);
      if (remaining.length === projects.length) return res.status(404).json({ error: "Mradi haujapatikana" });
      saveProjects(remaining);
      logAdminAction(admin, "delete_project", body.id);
      return res.status(200).json({ projects: remaining });
    }
    return res.status(400).json({ error: "Kitendo hakitambuliki" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Imeshindikana kusoma au kuhifadhi miradi" });
  }
};
