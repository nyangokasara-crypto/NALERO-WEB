(() => {
  const $ = id => document.getElementById(id);
  const el = (tag, text) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const requestStatuses = ["Pending Approval", "Approved", "In Progress", "Completed", "Rejected"];
  const statusText = {
    "Pending Approval": ["Inasubiri idhini", "Pending approval"],
    Approved: ["Imeidhinishwa", "Approved"],
    "In Progress": ["Inaendelea", "In progress"],
    Completed: ["Imekamilika", "Completed"],
    Rejected: ["Imekataliwa", "Rejected"],
    Mpya: ["Inasubiri idhini", "Pending approval"],
    Limethibitishwa: ["Imeidhinishwa", "Approved"]
  };
  const serviceNames = [
    ["Usafi wa nyumba", "Home cleaning"],
    ["Usafi wa ofisi", "Office cleaning"],
    ["Kuosha masofa na mazulia", "Sofa and carpet cleaning"],
    ["Usafi baada ya ujenzi", "Post-construction cleaning"]
  ];
  let language = localStorage.getItem("nalero-language") === "en" ? "en" : "sw";
  let projectItems = [];
  let publicProjectItems = [];
  let adminRequestItems = [];
  let editingProject = null;
  let requestNotice = "";

  const tr = (sw, en) => language === "sw" ? sw : en;
  const displayStatus = status => (statusText[status] || [status, status])[language === "sw" ? 0 : 1];
  const normalizeStatus = status => ({
    Mpya: "Pending Approval",
    Limethibitishwa: "Approved"
  }[status] || (requestStatuses.includes(status) ? status : "Pending Approval"));
  const adminCredentials = () => ({ email, siri });
  const formatDay = value => {
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(
      language === "sw" ? "sw-TZ" : "en-GB",
      { weekday: "long", day: "numeric", month: "long", year: "numeric" }
    );
  };

  async function post(url, body) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || tr("Imeshindikana. Jaribu tena.", "Something went wrong. Please try again."));
    return result;
  }

  function applyLanguage() {
    document.documentElement.lang = language;
    document.querySelectorAll("[data-sw][data-en]").forEach(node => {
      node.textContent = node.dataset[language === "sw" ? "sw" : "en"];
    });
    $("languageToggle").textContent = language === "sw" ? "English" : "Kiswahili";
    const select = $("chagua");
    if (select) {
      [...select.options].forEach((option, index) => {
        option.textContent = index === 0
          ? tr("Chagua huduma", "Choose a service")
          : serviceNames[index - 1]?.[language === "sw" ? 0 : 1] || option.value;
      });
    }
    const contacts = $("mawasiliano").querySelectorAll("a");
    ["Piga", "WhatsApp", "Email"].forEach((label, index) => {
      contacts[index]?.replaceChildren(document.createTextNode(
        language === "sw" ? ["📞 Piga", "💬 WhatsApp", "✉️ Email"][index] : ["📞 Call", "💬 WhatsApp", "✉️ Email"][index]
      ));
    });
    $("login").querySelector("h3").textContent = tr("Admin", "Admin");
    $("login").querySelector("button").textContent = tr("Ingia", "Sign in");
    const jobsMessage = $("kazi").textContent.trim();
    if (jobsMessage === "Bado hakuna kazi zilizowekwa.") {
      $("kazi").textContent = tr("Bado hakuna kazi zilizowekwa.", "No past jobs have been added yet.");
    }
    renderProjects();
    if (role) {
      renderRequests();
      renderAdminProjects();
      if (role === "general_admin") window.pakiaWasimamizi();
    }
  }

  $("languageToggle").addEventListener("click", () => {
    language = language === "sw" ? "en" : "sw";
    localStorage.setItem("nalero-language", language);
    applyLanguage();
  });
  applyLanguage();

  async function loadPublicProjects() {
    const box = $("completedProjects");
    box.textContent = tr("Inapakia miradi...", "Loading projects...");
    try {
      const { projects } = await post("/api/projects", { kitendo: "public" });
        publicProjectItems = projects || [];
      renderProjects();
    } catch (error) {
      box.textContent = error.message;
    }
  }

  function renderProjects() {
    const box = $("completedProjects");
    if (!box) return;
    box.textContent = "";
    if (!publicProjectItems.length) {
      box.textContent = tr("Miradi iliyokamilika itaonekana hapa.", "Completed projects will appear here.");
      return;
    }
    publicProjectItems.forEach(project => {
      const card = el("article");
      card.className = "box";
      if (project.beforePhoto) {
        const image = el("img");
        image.src = project.beforePhoto;
        image.alt = tr(`Kabla: ${project.title}`, `Before: ${project.title}`);
        image.loading = "lazy";
        card.append(image);
      }
      if (project.afterPhoto) {
        const image = el("img");
        image.src = project.afterPhoto;
        image.alt = tr(`Baada: ${project.title}`, `After: ${project.title}`);
        image.loading = "lazy";
        card.append(image);
      }
      card.append(
        el("h3", project.title),
        el("p", `${project.serviceType} · ${project.location}\n${tr("Tarehe", "Completed")}: ${project.completionDate}\n${project.description}`),
        el("span", tr("Imekamilika", "Completed"))
      );
      box.append(card);
    });
  }

  $("trackingForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const resultBox = $("trackingResult");
    const values = Object.fromEntries(new FormData(form));
    resultBox.textContent = tr("Inatafuta ombi...", "Looking up your request...");
    try {
      const request = await post("/api/requests", { ...values, kitendo: "fuatilia" });
      resultBox.textContent = "";
      const card = el("div");
      card.className = "box admin-card";
      card.append(
        el("h3", `${tr("Ombi", "Request")} ${request.id}`),
        el("p", `${tr("Jina", "Name")}: ${request.jina}\n${tr("Huduma", "Service")}: ${request.huduma}\n${tr("Tarehe ya ombi", "Request date")}: ${request.requestDate || request.tarehe}\n${tr("Siku uliyoomba", "Requested day")}: ${formatDay(request.tarehe)}`),
        el("p", `${tr("Hali", "Status")}: ${displayStatus(request.hali)}`)
      );
      if (request.sikuUsafi) {
        const day = el("p", `${tr("Siku ya usafi", "Cleaning day")}: ${formatDay(request.sikuUsafi)}`);
        day.className = "cleaning-day";
        card.append(day);
      }
      if (request.adminFeedback) card.append(el("p", `${tr("Maoni ya admin", "Admin feedback")}: ${request.adminFeedback}`));
      if (request.completionInfo) card.append(el("p", `${tr("Taarifa za kukamilika", "Completion details")}: ${request.completionInfo}`));
      resultBox.append(card);
    } catch (error) {
      resultBox.textContent = error.message;
    }
  });

  $("fomu").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = $("tumaOmbi");
    const answer = $("jibu");
    submit.disabled = true;
    answer.textContent = tr("Inatuma ombi...", "Submitting request...");
    try {
      const data = Object.fromEntries(new FormData(form));
      data.kitendo = "tuma";
      const result = await post("/api/requests", data);
      answer.textContent = result.spam
        ? tr("Asante.", "Thank you.")
        : tr(`Ombi limepokelewa na linasubiri idhini ya admin. Request ID yako: ${result.id}. Ihifadhi ili kufuatilia ombi.`, `Your request is pending admin approval. Your Request ID is ${result.id}. Save it to track your request.`);
      if (!result.spam) {
        const contact = el("a", tr("Tuma Request ID kwa WhatsApp", "Send the Request ID on WhatsApp"));
        contact.className = "cta";
        contact.href = "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(
          `NALERO service request ${result.id}\n${data.jina}\n${data.simu}\n${data.eneo}\n${data.huduma}`
        );
        answer.append(el("br"), contact);
      }
      form.reset();
    } catch (error) {
      answer.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  });

  async function loadAdminRequests() {
    const { list } = await post("/api/requests", { ...adminCredentials(), kitendo: "orodha" });
    adminRequestItems = list || [];
    renderRequests();
  }

  function makeField(tag, value, options = {}) {
    const field = el(tag);
    if (tag === "select") {
      requestStatuses.forEach(status => {
        const option = el("option", displayStatus(status));
        option.value = status;
        field.append(option);
      });
      field.value = value;
    } else {
      field.value = value || "";
      if (tag === "textarea") field.rows = 3;
    }
    Object.assign(field, options);
    return field;
  }

  function renderRequests() {
    const box = $("maombi");
    if (!box) return;
    box.textContent = "";
    const isPending = request => normalizeStatus(request.hali) === "Pending Approval";
    const pending = adminRequestItems.filter(isPending).length;
    box.append(el("h3", tr(`Maombi ya huduma (${adminRequestItems.length}) · ${pending} yanasubiri idhini`, `Service requests (${adminRequestItems.length}) · ${pending} awaiting approval`)));
    if (requestNotice) {
      const notice = el("p", requestNotice);
      notice.setAttribute("role", "status");
      box.append(notice);
      requestNotice = "";
    }
    [...adminRequestItems].sort((a, b) => isPending(b) - isPending(a)).forEach(request => {
      const card = el("article");
      card.className = "box admin-card";
      card.append(
        el("h3", `${request.jina} · ${request.id}`),
        el("p", `${tr("Simu", "Phone")}: ${request.simu}\n${tr("Mahali", "Location")}: ${request.eneo}\n${tr("Huduma", "Service")}: ${request.huduma}\n${tr("Tarehe ya ombi", "Request date")}: ${request.requestDate || request.createdAt?.slice(0, 10) || request.tarehe}\n${tr("Tarehe ya huduma", "Service date")}: ${request.tarehe}\n${request.maelezo}`),
        el("p", `${tr("Hali", "Status")}: ${displayStatus(request.hali || "Pending Approval")}`)
      );
      const status = makeField("select", normalizeStatus(request.hali));
      status.setAttribute("aria-label", tr("Hali ya ombi", "Request status"));
      const staff = makeField("input", request.assignedStaff, {
        placeholder: tr("Mkabidhi kwa mfanyakazi", "Assign to staff"),
        maxLength: 120
      });
      const feedback = makeField("textarea", request.adminFeedback, {
        placeholder: tr("Maoni kwa mteja", "Feedback for customer"),
        maxLength: 1000
      });
      const completion = makeField("textarea", request.completionInfo, {
        placeholder: tr("Taarifa za kukamilika (kwa kazi iliyokamilika)", "Completion details (for completed jobs)"),
        maxLength: 1200
      });
      const day = makeField("input", request.sikuUsafi || request.tarehe, { type: "date" });
      const dayLabel = el("label", tr("Siku ya kufanya usafi", "Cleaning day"));
      dayLabel.append(day);
      const phone = String(request.simu || "").replace(/\D/g, "").replace(/^0/, "255");
      const call = el("a", tr("Mpigie mteja", "Call customer"));
      call.href = `tel:+${phone}`;
      call.className = "cta";
      const whatsapp = el("a", tr("Wasiliana kwa WhatsApp", "Contact on WhatsApp"));
      whatsapp.href = `https://wa.me/${phone}?text=${encodeURIComponent(
        request.sikuUsafi && ["Approved", "In Progress"].includes(normalizeStatus(request.hali))
          ? tr(`Habari ${request.jina}, ombi lako la ${request.huduma} limeidhinishwa. Siku ya usafi: ${formatDay(request.sikuUsafi)}. Request ID: ${request.id}`, `Hello ${request.jina}, your ${request.huduma} request is approved. Cleaning day: ${formatDay(request.sikuUsafi)}. Request ID: ${request.id}`)
          : tr(`Habari ${request.jina}, tumepokea ombi lako la ${request.huduma}.`, `Hello ${request.jina}, we received your ${request.huduma} request.`)
      )}`;
      whatsapp.className = "cta";
      const save = el("button", tr("Hifadhi mabadiliko", "Save changes"));
      save.type = "button";
      const problem = el("p");
      problem.setAttribute("role", "alert");
      const submitUpdate = async (button, hali) => {
        button.disabled = true;
        problem.textContent = "";
        try {
          await post("/api/requests", {
            ...adminCredentials(),
            kitendo: "sasisha",
            id: request.id,
            hali,
            sikuUsafi: day.value,
            msimamizi: staff.value,
            maoni: feedback.value,
            maelezoKukamilika: completion.value
          });
          requestNotice = tr(`Ombi la ${request.jina} limesasishwa.`, `${request.jina}'s request was updated.`);
          await loadAdminRequests();
          await loadActivity();
        } catch (error) {
          problem.textContent = error.message;
        } finally {
          button.disabled = false;
        }
      };
      save.addEventListener("click", () => submitUpdate(save, status.value));
      const approve = el("button", tr("Idhinisha ombi", "Approve request"));
      approve.type = "button";
      approve.addEventListener("click", () => submitUpdate(approve, "Approved"));
      const remove = el("button", tr("Futa ombi", "Delete request"));
      remove.type = "button";
      remove.className = "danger";
      remove.addEventListener("click", async () => {
        if (!confirm(tr("Ufute ombi hili kabisa?", "Permanently delete this request?"))) return;
        try {
          await post("/api/requests", { ...adminCredentials(), kitendo: "futa", id: request.id });
          await loadAdminRequests();
          await loadActivity();
        } catch (error) {
          $("ujumbe").textContent = error.message;
        }
      });
      card.append(call, whatsapp, dayLabel, ...(isPending(request) ? [approve] : []), status, staff, feedback, completion, save, remove, problem);
      box.append(card);
    });
  }

  async function compressPhoto(file) {
    if (!file) return "";
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      throw new Error(tr("Tumia picha ya JPG, PNG au WebP.", "Use a JPG, PNG, or WebP image."));
    }
    const bitmap = await createImageBitmap(file);
    const ratio = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * ratio);
    canvas.height = Math.round(bitmap.height * ratio);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.78);
  }

  async function loadAdminProjects() {
    const result = await post("/api/projects", { ...adminCredentials(), kitendo: "orodha" });
    projectItems = result.projects || [];
    renderAdminProjects();
  }

  function resetProjectForm() {
    $("projectForm").reset();
    editingProject = null;
    $("projectForm").elements.id.value = "";
    $("projectForm").querySelector("button[type=submit]").textContent = tr("Hifadhi mradi", "Save project");
  }

  function renderAdminProjects() {
    const box = $("projectList");
    if (!box) return;
    box.textContent = "";
    projectItems.forEach(project => {
      const card = el("article");
      card.className = "box admin-card";
      card.append(
        el("h4", `${project.title} · ${project.published ? tr("Imechapishwa", "Published") : tr("Haijachapishwa", "Unpublished")}`),
        el("p", `${project.serviceType} · ${project.location} · ${project.completionDate}\n${project.description}`)
      );
      [["beforePhoto", tr("Kabla", "Before")], ["afterPhoto", tr("Baada", "After")]].forEach(([key, label]) => {
        if (!project[key]) return;
        const image = el("img");
        image.src = project[key];
        image.alt = `${label}: ${project.title}`;
        image.loading = "lazy";
        card.append(image);
      });
      const edit = el("button", tr("Hariri", "Edit"));
      edit.type = "button";
      edit.className = "secondary";
      edit.addEventListener("click", () => {
        editingProject = project;
        const form = $("projectForm");
        ["title", "serviceType", "location", "completionDate", "description"].forEach(key => {
          form.elements[key].value = project[key] || "";
        });
        form.elements.id.value = project.id;
        form.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      const publish = el("button", project.published ? tr("Ficha kwenye tovuti", "Unpublish") : tr("Chapisha", "Publish"));
      publish.type = "button";
      publish.className = "secondary";
      publish.addEventListener("click", async () => {
        try {
          const result = await post("/api/projects", {
            ...adminCredentials(),
            kitendo: project.published ? "ficha" : "chapisha",
            id: project.id
          });
          projectItems = result.projects || [];
          renderAdminProjects();
          await loadPublicProjects();
          await loadActivity();
        } catch (error) {
          $("ujumbe").textContent = error.message;
        }
      });
      const remove = el("button", tr("Futa mradi", "Delete project"));
      remove.type = "button";
      remove.className = "danger";
      remove.addEventListener("click", async () => {
        if (!confirm(tr("Ufute mradi huu kabisa?", "Permanently delete this project?"))) return;
        try {
          const result = await post("/api/projects", { ...adminCredentials(), kitendo: "futa", id: project.id });
          projectItems = result.projects || [];
          renderAdminProjects();
          await loadPublicProjects();
          await loadActivity();
        } catch (error) {
          $("ujumbe").textContent = error.message;
        }
      });
      card.append(edit, publish, remove);
      box.append(card);
    });
  }

  $("projectForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const save = form.querySelector("button[type=submit]");
    save.disabled = true;
    try {
      const data = Object.fromEntries(new FormData(form));
      const before = await compressPhoto(form.elements.beforePhoto.files[0]);
      const after = await compressPhoto(form.elements.afterPhoto.files[0]);
      const result = await post("/api/projects", {
        ...adminCredentials(),
        ...data,
        beforePhoto: before || editingProject?.beforePhoto || "",
        afterPhoto: after || editingProject?.afterPhoto || "",
        kitendo: editingProject ? "hariri" : "ongeza"
      });
      projectItems = result.projects || [];
      renderAdminProjects();
      await loadPublicProjects();
      await loadActivity();
      resetProjectForm();
      $("ujumbe").textContent = tr("Mradi umehifadhiwa.", "Project saved.");
    } catch (error) {
      $("ujumbe").textContent = error.message;
    } finally {
      save.disabled = false;
    }
  });
  $("cancelProject").addEventListener("click", resetProjectForm);

  window.pakiaWasimamizi = async () => {
    try {
      const { admins } = await post("/api/ombi", {
        ...adminCredentials(),
        kitendo: "orodha_wasimamizi"
      });
      const box = $("orodhaWasimamizi");
      box.textContent = "";
      box.append(el("h3", tr("Wasimamizi", "Administrators")));
      (admins || []).forEach(admin => {
        const card = el("div");
        card.className = "box admin-card";
        card.append(el("p", `${admin.name}\n${admin.email}`));
        const remove = el("button", tr("Futa msimamizi", "Remove admin"));
        remove.type = "button";
        remove.className = "danger";
        remove.addEventListener("click", async () => {
          if (!confirm(tr("Ufute msimamizi huyu?", "Remove this admin?"))) return;
          try {
            await post("/api/ombi", {
              ...adminCredentials(),
              kitendo: "futa_msimamizi",
              jina_barua: admin.email
            });
            await window.pakiaWasimamizi();
            await loadActivity();
          } catch (error) {
            $("ujumbe").textContent = error.message;
          }
        });
        card.append(remove);
        box.append(card);
      });
    } catch (error) {
      $("ujumbe").textContent = error.message;
    }
  };

  $("adminWatu").onsubmit = null;
  $("adminWatu").addEventListener("submit", async event => {
    event.preventDefault();
    try {
      await post("/api/ombi", {
        ...adminCredentials(),
        kitendo: "ongeza_msimamizi",
        jina: $("jinaMsimamizi").value,
        jina_barua: $("baruaMsimamizi").value,
        nenosiri: $("siriMsimamizi").value
      });
      event.currentTarget.reset();
      $("ujumbe").textContent = tr("Msimamizi mpya ameongezwa.", "New admin added.");
      await window.pakiaWasimamizi();
      await loadActivity();
    } catch (error) {
      $("ujumbe").textContent = error.message;
    }
  });

  $("ongeza").onsubmit = null;
  $("ongeza").addEventListener("submit", async event => {
    event.preventDefault();
    try {
      const image = await window.punguza($("picha").files[0]);
      const saved = await window.fanya({
        kitendo: "ongeza",
        kichwa: $("kichwa").value,
        maelezo: $("maelezo").value,
        picha: image
      }, tr("Kazi imehifadhiwa.", "Job saved."));
      if (saved) {
        event.currentTarget.reset();
        await loadActivity();
      }
    } catch (error) {
      $("ujumbe").textContent = tr("Picha haisomeki. Tumia JPG au PNG.", "Image could not be read. Use JPG or PNG.");
    }
  });

  async function loadActivity() {
    try {
      const { activity } = await post("/api/requests", { ...adminCredentials(), kitendo: "shughuli" });
      const box = $("activityList");
      box.textContent = "";
      (activity || []).forEach(item => {
        box.append(el("p", `${item.at} · ${item.admin} · ${item.action} · ${item.recordId}`));
      });
      if (!activity?.length) box.textContent = tr("Bado hakuna shughuli.", "No activity recorded yet.");
    } catch (error) {
      $("activityList").textContent = error.message;
    }
  }

  const saveLegacyJob = window.fanya.bind(window);
  window.fanya = async (...args) => {
    const saved = await saveLegacyJob(...args);
    if (saved && role) await loadActivity();
    return saved;
  };

  $("login").onsubmit = null;
  $("fomu").onsubmit = null;
  $("toka").onclick = null;
  $("login").addEventListener("submit", async event => {
    event.preventDefault();
    siri = $("siri").value;
    email = $("email").value.trim().toLowerCase();
    const result = await window.fanya({}, tr("Umeingia.", "Signed in."));
    if (!result) return;
    $("login").hidden = true;
    $("ongeza").hidden = false;
    $("adminWatu").hidden = role !== "general_admin";
    $("orodhaWasimamizi").hidden = role !== "general_admin";
    $("projectAdmin").hidden = false;
    $("activityAdmin").hidden = false;
    try {
      await Promise.all([loadAdminRequests(), loadAdminProjects(), loadActivity()]);
      if (role === "general_admin") await window.pakiaWasimamizi();
    } catch (error) {
      $("ujumbe").textContent = error.message;
    }
    $("dlg").scrollTop = 0;
  });

  $("toka").addEventListener("click", () => {
    siri = "";
    email = "";
    role = "";
    $("login").hidden = false;
    $("ongeza").hidden = true;
    $("adminWatu").hidden = true;
    $("orodhaWasimamizi").hidden = true;
    $("projectAdmin").hidden = true;
    $("activityAdmin").hidden = true;
    $("projectList").textContent = "";
    $("activityList").textContent = "";
    $("maombi").textContent = "";
    $("orodha").textContent = "";
    projectItems = [];
    adminRequestItems = [];
  });

  $("fomu").querySelector("#tarehe").min = new Date().toLocaleDateString("en-CA");
  $("projectForm").elements.completionDate.min = "2000-01-01";
  loadPublicProjects();
})();
