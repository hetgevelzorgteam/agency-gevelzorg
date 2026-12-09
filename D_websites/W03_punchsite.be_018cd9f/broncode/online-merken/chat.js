// Chatassistent van IronDeal. Met AI (als de server dat meldt) of als vaste vragenlijst.
// Er wordt niets verstuurd voordat de bezoeker de samenvatting ziet en op "Send my request" drukt.
(function () {
  var script = document.currentScript;
  var contact = { email: script.dataset.email, phone: script.dataset.phone };
  var EMAIL = /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]{2,}$/;
  // Drie vragen (eigenaar 28 november 2026: "noal veel vraggen").
  var STEPS = [
    ["goods", "What are you looking for, or what do you want to get rid of? Tell us in one message: what, how many, price idea and place."],
    ["company", "Your company name, and VAT or registration number if you have it?"],
    ["email", "Your name, email and phone number?"],
  ];
  var REQUIRED = ["goods", "company", "email"];
  var SHOWN = ["goods", "quantity", "budget", "destination", "timing", "company", "registration", "name", "email", "phone"];
  var data = {}, history = [], ai = false, step = null, busy = false, started = false, sent = false, mode = "";
  // Kiest de bezoeker op de startpagina "zoeken" of "wegdoen", dan past de eerste vraag zich aan.
  var FIRST = {
    buy: "What are you looking for? Tell us in one message: what, how many, price idea and where it should go.",
    sell: "What do you want to get rid of? Tell us in one message: what, how many, condition, price idea and where it is."
  };
  function question(i) { return i === 0 && FIRST[mode] ? FIRST[mode] : STEPS[i][1]; }
  var start = Date.now();
  var id = window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 14);

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  var open = el("button", "chat-open", "Tell us what you need");
  open.type = "button";
  open.setAttribute("aria-expanded", "false");
  var panel = el("section", "chat-panel");
  panel.hidden = true;
  panel.setAttribute("aria-label", "IronDeal assistant");
  var head = el("div", "chat-head");
  var title = el("div");
  title.appendChild(el("strong", "", "IronDeal assistant"));
  title.appendChild(el("span", "", "Automated assistant, not a person"));
  var close = el("button", "chat-close", "Close");
  close.type = "button";
  head.appendChild(title);
  head.appendChild(close);
  var log = el("div", "chat-log");
  log.setAttribute("role", "log");
  log.setAttribute("aria-live", "polite");
  var form = el("form", "chat-input");
  var input = el("textarea");
  input.rows = 2;
  input.maxLength = 800;
  input.setAttribute("aria-label", "Your message");
  input.placeholder = "Type your message";
  var send = el("button", "button", "Send");
  send.type = "submit";
  form.appendChild(input);
  form.appendChild(send);
  var note = el("p", "chat-note");
  note.appendChild(document.createTextNode("Business customers only. No passwords or bank details. "));
  var link = el("a", "", "Privacy");
  link.href = "/privacy";
  note.appendChild(link);
  [head, log, form, note].forEach(function (n) { panel.appendChild(n); });
  document.body.appendChild(open);
  document.body.appendChild(panel);

  function say(who, text) {
    var bubble = el("p", "chat-msg " + who, text);
    log.appendChild(bubble);
    log.scrollTop = log.scrollHeight;
    if (who !== "info") history.push({ role: who === "me" ? "user" : "assistant", text: text.slice(0, who === "me" ? 800 : 1500) });
  }
  function missing() { return REQUIRED.filter(function (k) { return !data[k] || (k === "email" && !EMAIL.test(data[k])); }); }

  function ask() {
    step = null;
    for (var i = 0; i < STEPS.length; i++) {
      if (missing().indexOf(STEPS[i][0]) >= 0) { step = STEPS[i][0]; say("them", question(i)); return; }
    }
    summary();
  }

  function summary() {
    var old = log.querySelector(".chat-summary");
    if (old) old.remove();
    var box = el("div", "chat-summary");
    box.appendChild(el("strong", "", "Please check your request"));
    var list = el("dl");
    SHOWN.forEach(function (key) {
      if (!data[key]) return;
      list.appendChild(el("dt", "", key));
      list.appendChild(el("dd", "", data[key]));
    });
    box.appendChild(list);
    box.appendChild(el("p", "", "A person at IronDeal reviews your request. If we find a suitable offer we contact you. Sending commits you to nothing."));
    var go = el("button", "button", "Send my request");
    go.type = "button";
    var again = el("button", "chat-again", "Start again");
    again.type = "button";
    go.addEventListener("click", function () { submit(go); });
    again.addEventListener("click", function () { data = {}; history = []; log.textContent = ""; greet(); });
    box.appendChild(go);
    box.appendChild(again);
    log.appendChild(box);
    log.scrollTop = log.scrollHeight;
  }

  function request() {
    var talk = history.map(function (m) { return (m.role === "user" ? "Visitor: " : "Assistant: ") + m.text; }).join("\n");
    var text = (mode === "sell" ? "SELL: " : mode === "buy" ? "BUY: " : "") + (data.goods || "") + "\n\nChat:\n" + talk;
    return {
      naam: (data.name || data.company || "").slice(0, 200), email: data.email || "", telefoon: data.phone || "", onderneming: (data.company || "").slice(0, 200),
      ondernemingsnummer: data.registration || "", gemeente: (data.destination || "See request text").slice(0, 200), aantal: (data.quantity || "").slice(0, 200),
      budget: (data.budget || "").slice(0, 200), termijn: (data.timing || "").slice(0, 200), dienst: data.category || "custom-sourcing",
      soort: "Chat request", vraag: text.slice(0, 3900)
    };
  }
  function fallback(text) {
    say("info", text);
    var a = el("a", "button", "Send by email instead");
    var v = request();
    a.href = "mailto:" + contact.email + "?subject=" + encodeURIComponent("IronDeal chat request") + "&body=" + encodeURIComponent(Object.keys(v).map(function (k) { return k + ": " + v[k]; }).join("\n").slice(0, 1800));
    log.appendChild(a);
    if (contact.phone) log.appendChild(el("p", "chat-msg info", "Or call " + contact.phone + "."));
    log.scrollTop = log.scrollHeight;
  }
  function submit(button) {
    if (sent) return;
    button.disabled = true;
    button.textContent = "Sending…";
    fetch("/api/aanvraag", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: id, invultijd: Math.max(Date.now() - start, 0), referentie_intern: "", velden: request() })
    }).then(function (r) { return r.json(); }).then(function (r) {
      if (r.ok) {
        sent = true;
        form.hidden = true;
        button.textContent = "Sent";
        say("info", "Thank you. Your reference is " + r.referentie + ". We contact you if we find a suitable offer.");
        return;
      }
      button.disabled = false;
      button.textContent = "Send my request";
      fallback(r.code === "niet_ingesteld" ? "Online sending is not switched on yet." : "Sending did not work.");
    }).catch(function () {
      button.disabled = false;
      button.textContent = "Send my request";
      fallback("We could not confirm that your request arrived.");
    });
  }

  function guided(text) {
    if (!step) return summary();
    var value = text.trim();
    if (step !== "email") { data[step] = value; return ask(); }
    // Naam, e-mail en telefoon uit één antwoord halen.
    var mail = (value.match(/[^\s,;<>()]+@[^\s,;<>()]+\.[A-Za-z]{2,}/) || [""])[0].replace(/\.+$/, "");
    if (!EMAIL.test(mail)) { say("them", "We need a correct email address to reach you. Please type it."); return; }
    var rest = value.replace(mail, " ");
    var phone = (rest.match(/\+?\d[\d\s().\/-]{5,}\d/) || [""])[0];
    var name = rest.replace(phone, " ").replace(/[,;|]+/g, " ").replace(/\s+/g, " ").trim();
    data.email = mail;
    if (phone) data.phone = phone.trim();
    if (name) data.name = name;
    ask();
  }

  function answer(text) {
    if (!ai) return guided(text);
    busy = true;
    send.disabled = true;
    var waiting = el("p", "chat-msg info", "Typing…");
    log.appendChild(waiting);
    fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: history.slice(-30) }) })
      .then(function (r) { return r.json(); })
      .then(function (r) {
        waiting.remove();
        if (!r.ok) throw new Error(r.code);
        Object.keys(r.fields).forEach(function (k) { if (r.fields[k]) data[k] = r.fields[k]; });
        say("them", r.reply);
        if (r.declined) { form.hidden = true; return; }
        if (r.complete && !missing().length) summary();
      })
      .catch(function () {
        // Zonder AI gaat het gesprek verder als vragenlijst; wat al ingevuld is blijft staan.
        waiting.remove();
        ai = false;
        say("info", "The AI assistant is unavailable. We continue with a few fixed questions.");
        if (!data.goods) data.goods = text;
        ask();
      })
      .finally(function () { busy = false; send.disabled = false; });
  }

  function greet() {
    form.hidden = false;
    sent = false;
    say("them", "Hello, I am IronDeal's automated assistant. I take your request and a person reviews it.");
    if (ai) say("them", question(0));
    else ask();
  }
  function show() {
    panel.hidden = false;
    open.hidden = true;
    open.setAttribute("aria-expanded", "true");
    if (!started) {
      started = true;
      fetch("/api/chat").then(function (r) { return r.json(); }).then(function (r) { ai = r.ai === true; }).catch(function () { ai = false; }).finally(greet);
    }
    input.focus();
  }
  function hide() {
    panel.hidden = true;
    open.hidden = false;
    open.setAttribute("aria-expanded", "false");
    open.focus();
  }
  open.addEventListener("click", show);
  close.addEventListener("click", hide);
  panel.addEventListener("keydown", function (e) { if (e.key === "Escape") hide(); });
  document.querySelectorAll("[data-open-chat]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      e.preventDefault();
      var wanted = a.getAttribute("data-open-chat");
      // Andere keuze dan het lopende gesprek: opnieuw beginnen met de juiste vraag.
      if (started && wanted !== mode) { mode = wanted; data = {}; history = []; log.textContent = ""; greet(); }
      mode = wanted;
      show();
    });
  });
  input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text || busy) return;
    input.value = "";
    say("me", text);
    answer(text);
  });
})();
