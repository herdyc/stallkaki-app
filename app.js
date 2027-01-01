(() => {
  const $ = (id) => document.getElementById(id);
  const centres = window.CENTRES, { breakEven, payback } = window.StallCalc;
  const building = (c) => c.status === "Under Construction";
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
  const num = (n) => n.toLocaleString("en-SG"), cash = (n) => "S$" + n.toLocaleString("en-SG", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const short = (c) => c.name.replace(/ \(.+\)$/, "");
  const title = (s) => s.toLowerCase().replace(/\b\w/g, (x) => x.toUpperCase());

  const RANK = {
    homes: { unit: (c) => `${num(c.homes)} homes`, legend: "HDB homes within 500 m" },
    workersKm2: { unit: (c) => `${num(c.workersKm2)} per km²`, legend: "Workers per km² in the planning area" },
    rivals: { unit: (c) => `${num(c.rivals)} stalls`, legend: "Food stalls in other hawker centres within 1 km" },
  };
  const COLOURS = ["#e3f0e9", "#9ccbb5", "#3f8f6f", "#0a4433"];
  const state = { mode: "one", slot: "A", A: null, B: null, rank: "homes" };
  const slotsInUse = () => (state.mode === "one" ? ["A"] : ["A", "B"]);
  const label = (s) => (s === "A" ? (state.mode === "one" ? "Your stall" : "Your stall now") : state.mode === "move" ? "Move to" : "New branch");

  // ---- map ----
  const map = L.map("map", { minZoom: 10, maxBounds: [[1.1, 103.4], [1.6, 104.25]], zoomControl: false, zoomSnap: innerWidth < 600 ? 0.5 : 1 })
    .fitBounds(L.latLngBounds(centres.map((c) => [c.lat, c.lng])), { padding: [14, 14] });
  L.control.zoom({ position: "topright" }).addTo(map);
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>').setPosition("topleft");
  L.tileLayer("https://www.onemap.gov.sg/maps/tiles/Grey/{z}/{x}/{y}.png", {
    maxZoom: 19, minZoom: 10,
    attribution: '<img src="onemap-logo.png" alt="" width="16" height="16"> <a href="https://www.onemap.gov.sg/" target="_blank" rel="noopener">OneMap</a> &copy; contributors | <a href="https://www.sla.gov.sg/" target="_blank" rel="noopener">Singapore Land Authority</a>',
  }).addTo(map);
  for (const c of centres) c.marker = L.circleMarker([c.lat, c.lng], { radius: 8 }).bindTooltip(short(c)).on("click", () => choose(c, false)).addTo(map);
  const pins = {};
  function drawPins() {
    for (const s of ["A", "B"]) {
      pins[s]?.remove(); pins[s] = null;
      const c = slotsInUse().includes(s) && state[s];
      if (c) pins[s] = L.marker([c.lat, c.lng], { icon: L.divIcon({ className: "pin pin" + s, html: s, iconSize: [30, 30] }), keyboard: false, interactive: false, zIndexOffset: 1000 }).addTo(map);
    }
  }

  let cuts = [];
  function colourMap() {
    const k = state.rank, v = centres.map((c) => c[k]).sort((a, b) => a - b);
    cuts = [0.25, 0.5, 0.75].map((q) => v[Math.floor(q * v.length)]);
    for (const c of centres) {
      const bin = cuts.filter((x) => c[k] >= x && c[k] > 0).length;
      c.marker.setStyle({ color: building(c) ? "#a04a00" : "#07402f", weight: 1.5, dashArray: building(c) ? "3 3" : null, fillColor: COLOURS[bin], fillOpacity: 0.95 });
    }
    const box = $("legend"); box.replaceChildren(el("strong", RANK[k].legend));
    const lows = [0, ...cuts.map((x) => x || 1)]; // a centre with none is always the lightest colour
    COLOURS.forEach((col, i) => {
      const next = lows[i + 1]; if (next === lows[i]) return; // nothing falls in this band
      const s = el("span"), d = el("i"); d.style.background = col; s.append(d, i ? `${num(lows[i])}+` : next === 1 ? "none" : `under ${num(next)}`); box.append(s);
    });
    const b = el("span"); b.append(el("i", null, "building"), "being built"); box.append(b);
  }

  // ---- choosing centres ----
  function choose(c, fly) {
    state[state.slot] = c;
    if (state.mode !== "one") { const empty = ["A", "B"].find((s) => !state[s]); if (empty) state.slot = empty; }
    const picked = slotsInUse().map((s) => state[s]).filter(Boolean);
    if (picked.length === 2 && picked[0] !== picked[1]) map.fitBounds(picked.map((x) => [x.lat, x.lng]), { padding: [50, 90], maxZoom: 15, animate: false });
    else if (fly) map.setView([c.lat, c.lng], Math.max(map.getZoom(), 14), { animate: false });
    render();
  }
  function renderSlots() {
    $("slots").replaceChildren(...slotsInUse().map((s) => {
      const b = el("button", null, "slot"); b.type = "button"; b.dataset.slot = s;
      const on = state.slot === s; b.setAttribute("aria-pressed", on);
      const t = el("span"); t.append(el("small", label(s)), el("b", state[s] ? short(state[s]) : "Choose a centre"));
      b.append(el("i", s, "tag tag" + s), t);
      b.onclick = () => { state.slot = s; render(); $("slots").querySelector(`[data-slot=${s}]`).focus(); };
      return b;
    }));
    $("hint").textContent = `Tap the map or the list to ${state[state.slot] ? "change" : "set"} ${state.mode === "one" ? "your stall" : state.slot}.`
      + (state.mode === "branch" ? " NEA lets one person hold up to two cooked food stalls, and you must run both yourself." : "");
  }
  for (const c of centres) {
    const li = el("li"), b = el("button"); b.type = "button"; c.place = el("span"); c.value = el("span");
    b.append(c.place, c.value); b.onclick = () => choose(c, true); li.append(b); c.li = li; c.button = b;
  }
  function renderList() {
    const k = state.rank, q = $("q").value.trim().toLowerCase();
    const sorted = [...centres].sort((a, b) => b[k] - a[k] || a.name.localeCompare(b.name));
    let n = 0;
    sorted.forEach((c, i) => {
      const ok = !q || c.name.toLowerCase().includes(q) || c.postal.includes(q);
      c.li.hidden = !ok; if (ok) { n++; c.marker.addTo(map); } else c.marker.remove();
      c.place.textContent = `${i + 1}. ${short(c)}${building(c) ? " (being built)" : ""}`; c.value.textContent = RANK[k].unit(c);
    });
    $("list").replaceChildren(...sorted.map((c) => c.li));
    $("count").textContent = n ? `${n} of ${centres.length} centres, highest first` : "No centre matches. Try a shorter name.";
  }

  // ---- area facts ----
  function renderFacts() {
    const used = slotsInUse().filter((s) => state[s]); $("areaBox").hidden = !used.length; if (!used.length) return;
    const t = $("facts"), head = el("tr"); head.append(el("td"), ...used.map((s) => { const h = el("th", `${s}. ${short(state[s])}`); h.scope = "col"; return h; }));
    const beats = (c, k) => { const p = pct(c, k); return p ? `more than ${p}% of centres` : "among the fewest"; };
    const pct = (c, k) => Math.round((100 * centres.filter((o) => o !== c && o[k] < c[k]).length) / (centres.length - 1));
    const rows = [
      ["HDB homes within 500 m", (c) => [num(c.homes), beats(c, "homes")]],
      ["Workers per km²", (c) => [num(c.workersKm2), `${title(c.area)} area, ${beats(c, "workersKm2")}`]],
      ["Food stalls in this centre", (c) => [building(c) && !c.cooked ? "Not stated" : num(c.cooked), building(c) ? "being built" : ""]],
      ["Food stalls in other hawker centres within 1 km", (c) => [num(c.rivals), `in ${c.rivalCentres} ${c.rivalCentres === 1 ? "centre" : "centres"}`]],
      ["Coffee shops and food courts within 500 m", (c) => [c.shops ? `At least ${num(c.shops)}` : "None mapped", "many are not on the map"]],
    ].map(([name, f]) => { const r = el("tr"), h = el("th", name); h.scope = "row"; r.append(h, ...used.map((s) => { const [v, sub] = f(state[s]); const d = el("td"); d.append(el("b", v)); if (sub) d.append(el("small", sub)); return d; })); return r; });
    t.replaceChildren(head, ...rows);
  }

  // ---- numbers ----
  const FIELDS = [["rent", "Rent a month"], ["staff", "Helpers' pay a month"], ["other", "Other costs a month"], ["pay", "Your own pay a month"], ["days", "Days open a month"]];
  const PLACES = $("places");
  function buildForm() {
    const keep = Object.fromEntries([...PLACES.querySelectorAll("input")].map((i) => [i.name, i.value]));
    const t = el("table"), head = el("tr"), use = slotsInUse();
    head.append(el("td", "S$"), ...use.map((s) => { const h = el("th", use.length > 1 ? `${s}. ${label(s)}` : label(s)); h.scope = "col"; return h; }));
    t.append(head, ...FIELDS.map(([k, name]) => { const r = el("tr"), h = el("th", name); h.scope = "row"; r.append(h, ...use.map((s) => { const d = el("td"), i = el("input"); i.name = k + s; i.inputMode = "decimal"; i.setAttribute("aria-label", `${name}, ${label(s)}`); i.value = keep[i.name] ?? ""; d.append(i); return d; })); return r; }));
    PLACES.replaceChildren(t); $("oneoff").hidden = state.mode === "one";
  }
  const val = (name) => { const i = $("form").elements[name]; const raw = i?.value.trim().replace(/[$,]/g, ""); const n = raw ? Number(raw) : NaN; i?.toggleAttribute("aria-invalid", !!raw && !(n >= 0)); return n; };
  let madeUp = false; // true while the boxes hold the example figures
  function renderResult() {
    const box = $("result"), h = el("h2", "What you need to sell"); h.id = "rh";
    const shared = { price: val("price"), ingredient: val("ingredient") };
    const res = slotsInUse().map((s) => [s, breakEven({ ...shared, ...Object.fromEntries(FIELDS.map(([k]) => [k, val(k + s)])) }), val("days" + s)]);
    if (res.some(([, r]) => r.error === "loss")) { box.replaceChildren(h, el("p", "Each dish costs at least as much as it sells for, so no number of sales will cover your rent. Raise the price or cut the ingredient cost.", "bad")); return; }
    if (res.some(([, r]) => r.error)) { box.replaceChildren(h, el("p", "Fill in every box above to see the answer. Type 0 for a cost you don't have.")); return; }
    const row = el("div", null, "answers");
    for (const [s, r] of res) { const d = el("div"); d.append(el("small", res.length > 1 ? `${s}. ${label(s)}` : state.A ? short(state.A) : label(s)), el("b", num(r.perDay)), el("span", "dishes a day")); row.append(d); }
    const out = madeUp ? [h, el("p", "These are made-up example figures. Type your own above.", "say"), row] : [h, row];
    const [a, b] = res.map((x) => x[1]), name = (s) => (state[s] ? short(state[s]) : label(s).toLowerCase());
    if (state.mode === "move") {
      const d = b.perDay - a.perDay;
      out.push(el("p", d ? `Moving to ${name("B")} means selling ${num(Math.abs(d))} ${d > 0 ? "more" : "fewer"} dishes a day to break even.` : `You would need to sell the same number each day at ${name("B")}.`, "say"));
    } else if (state.mode === "branch") out.push(el("p", `To keep both stalls going you need ${num(a.perDay)} dishes a day at ${name("A")} and ${num(b.perDay)} at ${name("B")}.`, "say"));
    if (state.mode !== "one") {
      const once = val("once"), months = val("months");
      if (once > 0 && months >= 1) out.push(el("p", `Add ${num(payback(once, b.margin, res[1][2], months))} a day at ${name("B")} to earn back ${cash(once)} in ${num(months)} months.`));
      const [A, B] = [state.A, state.B];
      if (A && B && A !== B) {
        const cmp = (k, what) => A[k] === B[k] ? null : `${B[k] > A[k] ? "more" : "fewer"} ${what}`;
        const bits = [cmp("homes", "HDB homes nearby"), cmp("workersKm2", "workers in the area"), cmp("rivals", "hawker stalls to compete with")].filter(Boolean);
        if (bits.length) out.push(el("p", `${short(B)} has ${bits.join(", ").replace(/, ([^,]*)$/, " and $1")} than ${short(A)}.`));
      }
    }
    out.push(el("p", `Each dish leaves ${cash(Math.round(a.margin * 100) / 100)} after ingredients. This covers costs and your own pay, with nothing left over.`, "note"));
    box.replaceChildren(...out);
  }
  $("example").onclick = () => {
    const ex = { price: 5, ingredient: 2.5, rentA: 1250, staffA: 1800, otherA: 900, payA: 3000, daysA: 26, rentB: 1900, staffB: 1800, otherB: 900, payB: state.mode === "branch" ? 0 : 3000, daysB: 26, once: 12000, months: 12 };
    for (const [k, v] of Object.entries(ex)) if ($("form").elements[k]) $("form").elements[k].value = v;
    madeUp = true; renderResult();
  };

  function render() {
    renderSlots(); drawPins(); renderFacts(); renderResult();
    for (const c of centres) c.button.setAttribute("aria-pressed", slotsInUse().some((s) => state[s] === c));
  }
  for (const r of document.querySelectorAll("[name=mode]")) r.onchange = () => { state.mode = r.value; state.slot = state.mode === "one" || !state.A ? "A" : "B"; buildForm(); render(); };
  $("form").onsubmit = (e) => e.preventDefault(); $("form").oninput = () => { madeUp = false; renderResult(); };
  $("q").oninput = renderList; $("rank").onchange = (e) => { state.rank = e.target.value; colourMap(); renderList(); };
  document.querySelector("[name=mode][value=one]").checked = true;
  colourMap(); renderList(); buildForm(); render();
})();
