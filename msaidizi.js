// Dirisha la mazungumzo la msaidizi wa AI. Linatumia email/siri/role za admin aliyeingia.
(() => {
  const $ = id => document.getElementById(id);
  const logo = document.querySelector("header .logo").src;
  const tr = (sw, en) => localStorage.getItem("nalero-language") === "en" ? en : sw;
  const make = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };
  const avatar = () => make("img", { src: logo, alt: "" });

  document.head.append(make("style", { textContent: `
#aiFungua{position:fixed;right:14px;bottom:92px;z-index:6;width:64px;height:64px;padding:4px;border-radius:50%;background:#fff;border:3px solid var(--blue);box-shadow:0 6px 18px #0004;cursor:pointer}
#aiFungua img{width:100%;height:100%;object-fit:contain;border-radius:50%}
#ai{width:min(420px,calc(100vw - 20px));height:min(620px,calc(100dvh - 30px));padding:0;border:0;border-radius:18px;overflow:hidden;box-shadow:0 12px 40px #0006}
#ai[open]{display:flex;flex-direction:column}
.ai-head{display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--blue);color:#fff}
.ai-head img{width:42px;height:42px;object-fit:contain;background:#fff;border-radius:50%;padding:2px}
.ai-head b{flex:1;line-height:1.2}.ai-head small{display:block;font-weight:400}
#ai .ai-head button{width:auto;margin:0;padding:6px 12px;background:#ffffff26;color:#fff}
#aiLog{flex:1;overflow-y:auto;padding:12px;background:var(--bg);display:flex;flex-direction:column;gap:8px}
.ai-msg{display:flex;gap:8px;align-items:flex-end;max-width:88%}
.ai-msg img{width:28px;height:28px;object-fit:contain;background:#fff;border-radius:50%;flex:none}
.ai-msg span{background:#fff;border-radius:14px;padding:8px 12px;white-space:pre-wrap;overflow-wrap:anywhere;box-shadow:0 2px 6px #0001}
.ai-msg.me{align-self:flex-end}.ai-msg.me span{background:var(--sun)}
#aiForm{display:flex;gap:8px;padding:10px;margin:0;background:#fff}
#ai #aiInput{flex:1;min-width:0;margin:0}
#ai #aiSend{width:auto;margin:0;padding:8px 16px}
#aiAdmin{margin-bottom:10px;display:flex;align-items:center;justify-content:center;gap:8px}#aiAdmin[hidden]{display:none}#aiAdmin img{width:28px;height:28px;object-fit:contain;background:#fff;border-radius:50%}
` }));

  const log = make("div", { id: "aiLog" });
  log.setAttribute("aria-live", "polite");
  const input = make("input", { id: "aiInput", maxLength: 1000, required: true, autocomplete: "off" });
  const send = make("button", { id: "aiSend" });
  const form = make("form", { id: "aiForm" }, input, send);
  const subtitle = make("small");
  const close = make("button", { type: "button" }, "✕");
  const panel = make("dialog", { id: "ai" },
    make("div", { className: "ai-head" }, avatar(), make("b", {}, "NALERO CLEANERS", subtitle), close),
    log, form);
  const open = make("button", { id: "aiFungua", type: "button" }, avatar());
  document.body.append(open, panel);

  let history = [];
  let owner = null;
  let session = 0;

  function bubble(role, text) {
    const content = make("span", {}, text);
    const row = make("div", { className: role === "user" ? "ai-msg me" : "ai-msg" },
      ...(role === "user" ? [content] : [avatar(), content]));
    log.append(row);
    log.scrollTop = log.scrollHeight;
    return content;
  }

  // Mazungumzo ya admin yanafutwa mtumiaji akiingia au kutoka.
  function reset() {
    owner = role ? email : "";
    session++;
    history = [];
    log.textContent = "";
    send.disabled = false;
    bubble("assistant", owner
      ? tr("Habari admin. Niulize kuhusu maombi, siku za usafi, miradi au shughuli za karibuni.", "Hello admin. Ask me about requests, cleaning days, projects or recent activity.")
      : tr("Habari! Mimi ni msaidizi wa NALERO CLEANERS. Uliza kuhusu huduma zetu, au nipe tracking namba (Request ID) na namba ya simu nihakiki ombi lako.", "Hello! I am the NALERO CLEANERS assistant. Ask about our services, or give me your tracking number (Request ID) and phone number to check your request."));
  }

  function show() {
    if (owner !== (role ? email : "")) reset();
    subtitle.textContent = tr("Msaidizi wa AI", "AI assistant");
    input.placeholder = tr("Andika swali lako...", "Type your question...");
    send.textContent = tr("Tuma", "Send");
    close.setAttribute("aria-label", tr("Funga", "Close"));
    panel.showModal();
    input.focus();
  }

  open.setAttribute("aria-label", "Msaidizi wa AI / AI assistant");
  open.addEventListener("click", show);
  close.addEventListener("click", () => panel.close());
  $("toka").addEventListener("click", reset);

  // Kitufe ndani ya paneli ya admin, maana dialog hiyo hufunika kitufe cha kawaida.
  const adminButton = make("button", { id: "aiAdmin", type: "button", hidden: true }, avatar(), "Msaidizi wa AI");
  adminButton.addEventListener("click", show);
  $("dlg").prepend(adminButton);
  new MutationObserver(() => { adminButton.hidden = !$("login").hidden; })
    .observe($("login"), { attributes: true, attributeFilter: ["hidden"] });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question || send.disabled) return;
    const current = session;
    input.value = "";
    send.disabled = true;
    bubble("user", question);
    const waiting = bubble("assistant", "…");
    const messages = [...history, { role: "user", content: question }];
    try {
      const response = await fetch("/api/msaidizi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages, ...(role ? { email, siri } : {}) })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || tr("Imeshindikana. Jaribu tena.", "Something went wrong. Try again."));
      if (current !== session) return;
      history = [...messages, { role: "assistant", content: result.answer }];
      waiting.textContent = result.answer;
    } catch (error) {
      if (current !== session) return;
      waiting.textContent = error.message;
    }
    send.disabled = false;
    log.scrollTop = log.scrollHeight;
  });
})();
