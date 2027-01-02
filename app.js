(() => {
  const $ = (id) => document.getElementById(id);
  const centres = window.CENTRES, { breakEven, payback } = window.StallCalc;
  const building = (c) => c.status === "Under Construction";
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
  const add = (n, ...kids) => { n.append(...kids.filter(Boolean)); return n; };
  const button = (text, cls, onclick) => { const b = el("button", text, cls); b.type = "button"; b.onclick = onclick; return b; };
  const num = (n) => n.toLocaleString("en-SG"), cents = (n) => Math.round(n * 100) / 100;
  const cash = (n) => "S$" + n.toLocaleString("en-SG", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const short = (c) => c.name.replace(/ \(.+\)$/, "");
  const title = (s) => s.toLowerCase().replace(/\b\w/g, (x) => x.toUpperCase());
  const count = (n, one, many) => `${num(n)} ${n === 1 ? one : many}`;
  const phone = matchMedia("(max-width:999px)");
  const DEMAND = "This shows likely demand, not real footfall.";

  const RANK = {
    homes: { unit: (c) => `${num(c.homes)} homes`, dark: "more HDB homes nearby", note: DEMAND },
    workersKm2: { unit: (c) => `${num(c.workersKm2)} per km²`, dark: "more workers in the area", note: DEMAND },
    rivals: { unit: (c) => `${num(c.rivals)} stalls`, dark: "more stalls to compete with", note: "More stalls nearby means more competition. It is not real footfall." },
  };
  const COLOURS = ["#e3f0e9", "#9ccbb5", "#3f8f6f", "#0a4433"];
  const FIELDS = [["rent", "Stall rent"], ["staff", "Helpers' pay"], ["other", "Gas, water, cleaning, other", "Other costs"], ["pay", "Your own pay"], ["days", "Days open a month", "Days open"]];
  const state = { mode: "one", slot: "A", A: null, B: null, rank: "homes", view: "start", vals: { months: "12" }, example: new Set(), left: new Set() };
  const two = () => state.mode !== "one";
  const slots = () => (two() ? ["A", "B"] : ["A"]);
  const label = (s) => (s === "A" ? (two() ? "Your stall now" : "Your stall") : state.mode === "move" ? "Move to" : "New branch");
  const place = (s) => (state[s] ? short(state[s]) : label(s));

  // ---- map ----
  const map = L.map("map", { minZoom: 10, maxBounds: [[1.1, 103.4], [1.6, 104.25]], zoomControl: false, zoomSnap: innerWidth < 600 ? 0.5 : 1 }).setView([1.352, 103.82], 11);
  L.control.zoom({ position: "topright" }).addTo(map);
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>').setPosition("bottomleft");
  const tiles = L.tileLayer("https://www.onemap.gov.sg/maps/tiles/Grey/{z}/{x}/{y}.png", {
    maxZoom: 19, minZoom: 10,
    attribution: '<img src="onemap-logo.png" alt="" width="16" height="16"> <a href="https://www.onemap.gov.sg/" target="_blank" rel="noopener">OneMap</a> &copy; contributors | <a href="https://www.sla.gov.sg/" target="_blank" rel="noopener">Singapore Land Authority</a>',
  });
  let seen = 0; // pictures that arrived since the last try; some outside Singapore never do
  tiles.on("tileload", () => { seen++; $("offline").hidden = true; }).on("load", () => { $("offline").hidden = seen > 0; }).addTo(map);
  $("retry").onclick = () => { seen = 0; tiles.remove(); tiles.addTo(map); }; // redraw() asks for half zoom levels
  for (const c of centres) c.marker = L.circleMarker([c.lat, c.lng], { radius: 8 }).bindTooltip(short(c)).on("click", () => peek(c)).on("add", (e) => e.target.getElement()?.setAttribute("tabindex", "-1")).addTo(map);
  const pins = {};
  function drawPins() {
    for (const s of ["A", "B"]) {
      pins[s]?.remove(); pins[s] = null;
      const c = slots().includes(s) && state[s];
      if (c) pins[s] = L.marker([c.lat, c.lng], { icon: L.divIcon({ className: "pin pin" + s, html: s, iconSize: [30, 30] }), keyboard: false, interactive: false, zIndexOffset: 1000 }).addTo(map);
    }
  }
  function fitMap() {
    const limit = map.options.maxBounds; map.options.maxBounds = L.latLngBounds([-90, -180], [90, 180]); // its own slide would push the view off centre
    map.invalidateSize({ animate: false }); if (map.getSize().x) fitTo(); map.options.maxBounds = limit;
  }
  function fitTo() {
    const at = [...new Set(slots().map((s) => state[s]).filter(Boolean))].map((c) => [c.lat, c.lng]);
    if (at.length === 2) map.fitBounds(at, { padding: [50, 50], maxZoom: 15, animate: false });
    else if (at.length && state.view !== "choose") map.setView(at[0], 14, { animate: false });
    else map.fitBounds(centres.map((c) => [c.lat, c.lng]), { padding: [14, 14], animate: false });
  }
  function colourMap() {
    const k = state.rank, v = centres.map((c) => c[k]).sort((a, b) => a - b), cuts = [0.25, 0.5, 0.75].map((q) => v[Math.floor(q * v.length)]);
    for (const c of centres) {
      const bin = cuts.filter((x) => c[k] >= x && c[k] > 0).length;
      c.marker.setStyle({ color: building(c) ? "#a04a00" : "#07402f", weight: 1.5, dashArray: building(c) ? "3 3" : null, fillColor: COLOURS[bin], fillOpacity: 0.95 });
    }
    $("key").textContent = `Darker dot: ${RANK[k].dark}. Dashed dot: being built.`;
    $("demand").textContent = RANK[k].note;
  }
  // A dot is easy to hit by mistake, so a tap shows its name first.
  function peek(c) {
    const box = $("peek"); box.replaceChildren(); if (!c) return;
    add(box, add(el("p"), el("b", short(c)), el("span", RANK[state.rank].unit(c).replace("homes", "HDB homes within 500 m") + (building(c) ? ", being built" : ""))),
      add(el("div"), ...slots().map((s) => button(two() ? `Use as ${s}` : "Use this centre", "btn", () => choose(s, c)))));
  }

  // ---- choosing centres ----
  function choose(s, c) {
    state[s] = c; state.slot = s; peek(null); render();
    if (state.view === "choose") closePicker(); else fitMap();
  }
  function renderSlots() {
    $("slots").replaceChildren(...slots().map((s) => {
      const b = button(null, "slot", () => openPicker(s)); b.dataset.slot = s;
      return add(b, el("i", s, "tag tag" + s), add(el("span"), el("small", label(s)), el("b", state[s] ? short(state[s]) : "Any centre")), el("u", state[s] ? "Change" : "Choose"));
    }));
    $("nea").hidden = state.mode !== "branch";
  }
  function openPicker(s) {
    state.slot = s; $("q").value = ""; renderList();
    $("lh").textContent = s === "A" ? "Where is your stall?" : state.mode === "move" ? "Where do you want to move?" : "Where is the new branch?";
    setView("choose");
  }
  const closePicker = () => history.back();
  for (const c of centres) {
    c.li = el("li"); c.button = button(null, null, () => choose(state.slot, c)); c.pos = el("i"); c.value = el("span");
    c.li.append(add(c.button, c.pos, el("b", short(c) + (building(c) ? " (being built)" : "")), c.value));
  }
  function renderList() {
    const k = state.rank, typed = $("q").value.trim(), q = typed.toLowerCase();
    const sorted = [...centres].sort((a, b) => b[k] - a[k] || a.name.localeCompare(b.name));
    let n = 0;
    sorted.forEach((c, i) => {
      const ok = !q || c.name.toLowerCase().includes(q) || c.postal.includes(q);
      c.li.hidden = !ok; if (ok) { n++; if (!map.hasLayer(c.marker)) c.marker.addTo(map); } else c.marker.remove();
      c.pos.textContent = i + 1; c.value.textContent = RANK[k].unit(c);
      c.button.setAttribute("aria-pressed", state[state.slot] === c);
    });
    $("list").replaceChildren(...sorted.map((c) => c.li));
    $("found").hidden = !n; $("none").hidden = !!n; $("noneTitle").textContent = `No centre called “${typed}”`;
    if (state.view === "choose") say(n ? count(n, "centre", "centres") : "No centre found");
  }

  // ---- who is nearby ----
  const pct = (c, k) => Math.round((100 * centres.filter((o) => o !== c && o[k] < c[k]).length) / (centres.length - 1));
  const beats = (c, k) => { const p = pct(c, k); return p ? `more than ${p}% of centres` : "among the fewest"; };
  const FACTS = [
    ["HDB homes within 500 m", (c) => [num(c.homes), beats(c, "homes")]],
    ["Workers per km²", (c) => [num(c.workersKm2), `${title(c.area)} area, ${beats(c, "workersKm2")}`]],
    ["Food stalls in this centre", (c) => [building(c) && !c.cooked ? "Not stated" : num(c.cooked), building(c) ? "being built" : ""]],
    ["Food stalls in other hawker centres within 1 km", (c) => [num(c.rivals), `in ${count(c.rivalCentres, "centre", "centres")}`]],
    ["Coffee shops and food courts within 500 m", (c) => [c.shops ? `At least ${num(c.shops)}` : "None mapped", "many are not on the map"]],
  ];
  function compare() { const had = state.A; setMode("move"); if (had) openPicker("B"); else setView("numbers"); }
  function renderPlace() {
    const box = $("place"), used = slots().filter((s) => state[s]); document.body.toggleAttribute("data-placed", used.length > 0);
    const h = el("h2", used.length ? (two() ? "Who is nearby" : `Near ${short(state.A)}`) : "129 hawker centres"); h.id = "ah";
    if (!used.length) return box.replaceChildren(h, el("p", `Choosing one is optional. ${DEMAND}`, "soft"));
    const t = el("table", null, two() ? "pair" : "");
    if (two()) t.append(add(el("tr"), ...used.map((s) => { const th = el("th", `${s}. ${short(state[s])}`); th.scope = "col"; return th; })));
    for (const [name, f] of FACTS) {
      const th = el("th", name); th.scope = two() ? "colgroup" : "row"; if (two()) th.colSpan = used.length;
      const cells = used.map((s) => { const [v, sub] = f(state[s]); return add(el("td"), el("b", v), sub && el("small", sub)); });
      if (two()) t.append(add(el("tr", null, "name"), th), add(el("tr"), ...cells)); else t.append(add(el("tr"), th, ...cells));
    }
    const next = !two() && button("Compare with another centre", "btn", compare);
    box.replaceChildren(...[h, t, el("p", DEMAND + (two() ? " More stalls nearby means more competition." : ""), "soft"), next].filter(Boolean));
  }

  // ---- numbers ----
  const needed = () => ["price", "ingredient", ...slots().flatMap((s) => FIELDS.map(([k]) => k + s))];
  const shown = () => (two() ? [...needed(), "once", "months"] : needed());
  const val = (k) => { const raw = (state.vals[k] ?? "").trim().replace(/^s?\$|[,\s]/gi, ""); return raw === "" ? null : /^(\d+\.?\d*|\.\d+)$/.test(raw) ? Number(raw) : NaN; };
  function problem(k) {
    const v = val(k); if (v === null) return "";
    if (k.startsWith("days")) return v >= 1 && v <= 31 ? "" : "Type 1 to 31 days";
    if (k === "months") return v >= 1 ? "" : "Type 1 month or more";
    if (Number.isNaN(v)) return k === "price" || k === "ingredient" ? "Type a number, like 4.50" : "Type a number, like 1250";
    return k === "price" && v === 0 ? "Type a price above 0" : "";
  }
  function input(k, name, unit, small) {
    const box = el("span", null, "in" + (small ? " small" : "")), i = el("input"), l = el(small ? "span" : "label", small ? null : name);
    i.id = "f-" + k; i.name = k; i.inputMode = "decimal"; i.value = state.vals[k] ?? ""; i.setAttribute("aria-describedby", "e-" + k); i.enterKeyHint = "next";
    if (small) i.setAttribute("aria-label", `${name}, ${k.at(-1)}, ${label(k.at(-1))}`); else l.htmlFor = i.id;
    add(box, el("i", unit), i); box.onclick = () => i.focus();
    const e = el("p", null, "err"); e.id = "e-" + k;
    return { l, box, e };
  }
  function buildForm() {
    const rows = [], single = (k, name, unit = "S$") => { const { l, box, e } = input(k, name, unit); rows.push(add(el("div", null, "row"), l, box), e); };
    rows.push(el("h3", "Each dish")); single("price", "Selling price"); single("ingredient", "Ingredients");
    rows.push(el("h3", "Every month"));
    if (!two()) for (const [k, name] of FIELDS) single(k + "A", name, k === "days" ? "days" : "S$");
    else {
      rows.push(add(el("div", null, "row heads"), el("span"), el("i", "A", "tag tagA"), el("i", "B", "tag tagB")));
      for (const [k, long, brief] of FIELDS) {
        const c = slots().map((s) => input(k + s, long, k === "days" ? "" : "S$", true));
        rows.push(add(el("div", null, "row"), el("span", brief || long), ...c.map((x) => x.box)), ...c.map((x) => x.e));
      }
      rows.push(el("h3", "One time")); single("once", state.mode === "move" ? "Moving cost" : "Set-up cost"); single("months", "Earn it back in", "months");
    }
    $("fields").replaceChildren(...rows); renderErrors();
  }
  function renderErrors() {
    for (const k of shown()) {
      const bad = state.left.has(k) ? problem(k) : ""; $("e-" + k).textContent = bad && two() && /[AB]$/.test(k) ? `${k.at(-1)}: ${bad}` : bad;
      $("f-" + k).toggleAttribute("aria-invalid", !!bad); if (bad) $("f-" + k).setAttribute("aria-invalid", "true");
    }
  }
  const EXAMPLE = { price: 5, ingredient: 2.5, rentA: 1250, staffA: 1800, otherA: 900, payA: 3000, daysA: 26, rentB: 1900, staffB: 1800, otherB: 900, payB: 3000, daysB: 26, once: 12000, months: 12 };
  function fillExample() {
    for (const k of state.example) state.vals[k] = String(k === "payB" && state.mode === "branch" ? 0 : EXAMPLE[k]);
  }
  function showExample() { state.example = new Set(Object.keys(EXAMPLE)); fillExample(); state.left.clear(); buildForm(); renderBoard(); if (phone.matches) setView("numbers"); else $("board").focus(); }
  function clearExample() {
    for (const k of state.example) state.vals[k] = k === "months" ? "12" : ""; state.example.clear(); state.left.clear();
    buildForm(); renderBoard(); if (phone.matches) setView("numbers"); $("f-price").focus();
  }

  // ---- the answer board ----
  function work() {
    const keys = needed(), bad = shown().filter((k) => problem(k) && (state.left.has(k) || val(k) !== null && document.activeElement?.name !== k)), price = val("price"), ingredient = val("ingredient");
    if (bad.length) return { bad };
    if (price > 0 && ingredient !== null && price <= ingredient) return { loss: cents(ingredient - price), price, ingredient };
    const empty = keys.filter((k) => val(k) === null || problem(k)); if (empty.length) return { empty, keys };
    const res = {}; for (const s of slots()) res[s] = breakEven({ price, ingredient, ...Object.fromEntries(FIELDS.map(([k]) => [k, val(k + s)])) });
    return { res };
  }
  const big = (text) => { const b = el("strong", text, "big"); b.dataset.len = text.length; return b; };
  function renderBoard() {
    const box = $("board"), w = work(), h = (text, cls) => { const n = el("h2", text, cls); n.id = "bh"; return n; }, kids = [];
    const ex = shown().filter((k) => state.example.has(k)).length;
    if (ex) kids.push(add(el("p", null, "example"), el("span", ex === shown().length ? "Example numbers, not yours. " : `${count(ex, "number is", "numbers are")} still from the example. `), button("Clear and type mine", "link", clearExample)));
    const words = el("div", null, "words"); let spoken;
    if (w.bad) { add(words, h(`Fix ${count(w.bad.length, "number", "numbers")} to see your answer`), el("p", "The box to fix has a red edge.", "more")); kids.push(add(el("div", null, "ans"), big("?"), words)); }
    else if (w.loss !== undefined) {
      add(words, h(w.loss ? `You lose ${cash(w.loss)} on every dish` : "You make nothing on each dish", "lose"), el("p", `Selling more will not help. Charge more than ${cash(w.ingredient)}, or spend less than ${cash(w.price)} on ingredients.`));
      kids.push(add(el("div", null, "ans"), words));
    } else if (w.empty) {
      const fresh = w.empty.length === w.keys.length;
      if (fresh) {
        add(words, h("How many dishes a day must you sell?"), el("p", `Fill in ${w.keys.length} numbers. Your answer shows here as you type.`, "more"), button("Show me an example", "btn wide", showExample));
      } else {
        const p = val("price"), i = val("ingredient");
        add(words, h(`${count(w.empty.length, "more number", "more numbers")} to go`), p > i && i !== null && el("p", `Each dish leaves ${cash(cents(p - i))} after ingredients.`, "more"));
      }
      kids.push(add(el("div", null, "ans" + (fresh ? " fresh" : "")), big("?"), words));
    } else if (!two()) {
      const r = w.res.A;
      add(words, h("dishes a day to break even"), el("p", `${state.A ? `At ${short(state.A)}. ` : ""}Your own pay is included, with nothing left over.`, "more"));
      const sum = el("dl"); for (const [a, b] of [["Costs and your pay each month", cash(cents(r.fixed))], ["÷ left from each dish", cash(cents(r.margin))], ["÷ days open, rounded up", num(val("daysA"))]]) add(sum, add(el("div"), el("dt", a), el("dd", b)));
      kids.push(add(el("div", null, "ans"), el("p", "You must sell", "lead"), big(num(r.perDay)), words, sum));
    } else {
      const { A, B } = w.res, d = B.perDay - A.perDay, once = val("once"), months = val("months");
      const pair = add(el("div", null, "two"), ...slots().map((s) => add(el("div"), add(el("p", null, "who"), el("i", s, "tag tag" + s), el("span", label(s))), big(num(w.res[s].perDay)), el("p", state[s] ? short(state[s]) : "dishes a day", "where"))));
      add(words, h(state.mode === "branch" ? `The branch must sell ${num(B.perDay)} dishes a day, on top of ${num(A.perDay)} at your stall now` : d ? `Moving means ${num(Math.abs(d))} ${d > 0 ? "more" : "fewer"} dishes a day` : "Moving means the same number of dishes a day"),
        once > 0 && months >= 1 && el("p", `Plus ${num(payback(once, B.margin, val("daysB"), months))} a day for ${count(months, "month", "months")} to earn back ${cash(once)}.`, "more"),
        el("p", "Your own pay is included, with nothing left over.", "more"));
      kids.push(add(el("div", null, "ans pairs"), pair, words));
    }
    const done = !!w.res;
    if (done) kids.push(add(el("div", null, "board-actions"), !two() && button("Compare with another centre", "btn", compare), button("Change my numbers", "btn line", () => setView("numbers"))));
    box.replaceChildren(...kids); box.toggleAttribute("data-done", done);
    $("see").textContent = done ? "See my answer" : "Next empty box";
    spoken = done ? slots().map((s) => `${two() ? place(s) + ": " : ""}${num(w.res[s].perDay)} dishes a day to break even`).join(". ") : $("bh").textContent;
    say(spoken);
    $("enter").textContent = w.empty?.length === w.keys?.length && w.empty ? "Enter my numbers" : "Continue with my numbers";
    document.querySelector(".start-actions [data-example]").hidden = needed().some((k) => val(k) !== null);
    return w;
  }
  let timer; const say = (text) => { clearTimeout(timer); timer = setTimeout(() => { if ($("live").textContent !== text) $("live").textContent = text; }, 900); };

  // ---- moving between screens; the phone's Back button works too ----
  function showView(v) {
    if (v === "result" && !work().res) v = "numbers"; // a second stall was just added
    const was = state.view; state.view = v; document.body.dataset.view = v;
    $("pickTop").hidden = $("pickList").hidden = v !== "choose"; peek(null); fitMap();
    if (v === "choose") { if (phone.matches) scrollTo(0, 0); $("pickList").scrollTop = 0; (phone.matches ? $("lh") : $("q")).focus({ preventScroll: true }); }
    else if (was === "choose") { if (phone.matches) scrollTo(0, 0); document.querySelector(`[data-slot=${state.slot}]`)?.focus({ preventScroll: true }); }
    else if (phone.matches && was !== v) { scrollTo(0, 0); $("board").focus({ preventScroll: true }); }
  }
  function setView(v) { if (v === state.view) return; history.pushState({ v }, ""); showView(v); }
  history.replaceState({ v: "start" }, "");
  addEventListener("popstate", (e) => showView(e.state?.v || "start"));
  function setMode(m) {
    state.mode = m; document.querySelector(`[name=mode][value=${m}]`).checked = true; fillExample(); buildForm(); render(); fitMap();
  }
  function render() { renderSlots(); drawPins(); renderPlace(); renderBoard(); }

  for (const r of document.querySelectorAll("[name=mode]")) r.onchange = () => setMode(r.value);
  for (const r of document.querySelectorAll("[name=rank]")) r.onchange = () => { state.rank = r.value; colourMap(); renderList(); peek(null); };
  for (const b of document.querySelectorAll("[data-about]")) b.onclick = () => { $("about").scrollIntoView(); $("about").focus({ preventScroll: true }); };
  for (const b of document.querySelectorAll(".start-actions [data-example]")) b.onclick = showExample;
  for (const id of ["closeTop", "closePick", "skip"]) $(id).onclick = closePicker;
  $("showAll").onclick = () => { $("q").value = ""; renderList(); $("q").focus(); };
  $("enter").onclick = () => setView("numbers");
  $("q").oninput = () => { renderList(); peek(null); };
  addEventListener("keydown", (e) => { if (e.key === "Escape" && state.view === "choose") closePicker(); });
  $("form").oninput = (e) => { const k = e.target.name; state.vals[k] = e.target.value; state.example.delete(k); if (!problem(k)) state.left.delete(k); renderErrors(); renderBoard(); };
  $("form").addEventListener("focusout", (e) => { const k = e.target.name; if (k && problem(k)) { state.left.add(k); renderErrors(); renderBoard(); } });
  $("form").onsubmit = (e) => {
    e.preventDefault(); for (const k of shown()) if (problem(k)) state.left.add(k);
    renderErrors(); const w = renderBoard(), go = w.bad?.[0] || (w.loss !== undefined ? "price" : w.empty?.[0]);
    if (go) $("f-" + go).focus(); else if (phone.matches) setView("result");
  };
  phone.addEventListener("change", fitMap);
  for (const r of document.querySelectorAll("[value=one],[value=homes]")) r.checked = true;
  colourMap(); renderList(); buildForm(); render(); fitMap();
})();
