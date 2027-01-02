// The front page. Every number here comes from calc.js and centres.js.
(() => {
  const $ = (id) => document.getElementById(id);
  const all = (selector, from = document) => [...from.querySelectorAll(selector)];
  const one = (selector) => document.querySelector(selector);
  const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
  const num = (v) => v.toLocaleString("en-SG");
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;

  // the example stall behind every section, and its rent after a move
  const STALL = { price: 5, ingredient: 2.5, rent: 1250, staff: 1800, other: 900, pay: 3000, days: 26 }, NEW_RENT = 1900;
  const perDay = (change) => window.StallCalc.breakEven({ ...STALL, ...change }).perDay;
  const here = perDay({}), there = perDay({ rent: NEW_RENT }), branch = perDay({ rent: NEW_RENT, pay: 0 });

  // ---- 1. the sign, the plates and the eyes follow the price ----
  const stall = $("stall"), price = $("price"), sign = $("n"), stack = $("stack");
  const PLATES = ["--chilli", "--pink", "--ink", "--green", "--sign"];
  stack.innerHTML = Array.from({ length: 18 }, (_, i) => `<i class="off" style="--i:${i};--c:var(${PLATES[i % 5]})"></i>`).join("");
  function look(x, y) {
    stall.style.setProperty("--ex", clamp(x, -1, 1));
    stall.style.setProperty("--ey", clamp(y, -1, 1));
  }
  function showPrice() {
    const v = +price.value, dishes = perDay({ price: v }), at = (v - price.min) / (price.max - price.min);
    if (sign.textContent !== String(dishes)) {
      sign.textContent = dishes;
      sign.classList.remove("bump"); void sign.offsetWidth; sign.classList.add("bump"); // starts the little jump again
      look(at * 2 - 1, 1);
    }
    $("priceText").textContent = "S$" + v.toFixed(2);
    price.style.setProperty("--at", at * 100 + "%");
    price.setAttribute("aria-valuetext", `S$${v.toFixed(2)}, ${dishes} dishes a day`);
    [...stack.children].forEach((plate, i) => plate.classList.toggle("off", i >= Math.ceil(dishes / 10)));
  }
  price.value = STALL.price;
  price.oninput = showPrice;
  setTimeout(showPrice, calm ? 0 : 700); // the plates arrive after the sign
  if (!calm && matchMedia("(hover:hover)").matches) {
    addEventListener("pointermove", (e) => {
      const r = stall.getBoundingClientRect();
      if (r.bottom > 0) look((e.clientX - r.left - r.width * 0.6) / 320, (e.clientY - r.top - r.height * 0.45) / 260);
    }, { passive: true });
  }

  // ---- 2. the S$5, cut by cost at the break-even number ----
  const sold = here * STALL.days;
  const PARTS = [
    ["Ingredients", STALL.ingredient, "--ink"],
    ["Your own pay", STALL.pay / sold, "--pink"],
    ["Helpers' pay", STALL.staff / sold, "--chilli"],
    ["Stall rent", STALL.rent / sold, "--ice"],
    ["Gas, water, cleaning, other", STALL.other / sold, "--green"],
  ];
  const sum = PARTS.reduce((total, part) => total + part[1], 0);
  let angle = -Math.PI / 2;
  const cuts = PARTS.map(([, value, colour], i) => {
    const a = angle, b = (angle += (value / sum) * 2 * Math.PI), middle = (a + b) / 2;
    const edge = (t) => `${(96 * Math.cos(t)).toFixed(2)} ${(96 * Math.sin(t)).toFixed(2)}`;
    const out = `--dx:${(15 * Math.cos(middle)).toFixed(1)}px;--dy:${(15 * Math.sin(middle)).toFixed(1)}px;--d:${i * 110}ms`;
    return `<path d="M0 0L${edge(a)}A96 96 0 ${b - a > Math.PI ? 1 : 0} 1 ${edge(b)}Z" stroke="#fff" stroke-width="3" stroke-linejoin="round" style="fill:var(${colour});${out}"/>`;
  });
  $("pie").innerHTML = '<circle r="124" fill="#fff" stroke="var(--ink)" stroke-width="4"/><circle r="104" fill="none" stroke="var(--ink)" stroke-opacity=".18" stroke-width="2"/>' + cuts.join("");
  $("slices").innerHTML = PARTS.map(([name, value, colour]) => `<li><button type="button" aria-pressed="false"><i style="background:var(${colour})"></i>${name}<b>S$${value.toFixed(2)}</b></button></li>`).join("");
  const slices = all("path", $("pie")), lines = all("button", $("slices"));
  const pull = (k) => slices.forEach((slice, i) => slice.classList.toggle("on", i === k));
  const pressed = () => lines.findIndex((b) => b.getAttribute("aria-pressed") === "true");
  lines.forEach((line, i) => {
    line.onclick = () => {
      const on = pressed() !== i;
      lines.forEach((b, j) => b.setAttribute("aria-pressed", on && j === i));
      pull(on ? i : -1);
    };
    line.onpointerenter = (e) => e.pointerType === "mouse" && pull(i);
    line.onpointerleave = () => pull(pressed());
  });

  // ---- 3. the stall walks, and the plate turns, as you scroll ----
  const FLATS = [58, 84, 66, 97, 50, 76, 90, 62, 80, 54, 72];
  for (const row of all(".blocks")) row.innerHTML = FLATS.map((h) => `<i style="--h:${h}%"></i>`).join("");
  const move = one(".move"), scene = one(".scene"), plate = one(".plate"), walkerSign = one("#walker text");
  function follow() {
    const box = move.getBoundingClientRect(), pinned = move.offsetHeight > innerHeight * 1.5;
    const far = pinned ? (60 - box.top) / (box.height - innerHeight + 60) : (innerHeight - box.bottom + 40) / (innerHeight * 0.55);
    const p = calm ? 1 : clamp(far * 1.2 - 0.06, 0, 1), step = p > 0 && p < 1 ? Math.sin(p * 48) : 0;
    const dishes = Math.round(here + (there - here) * p);
    scene.style.setProperty("--p", p);
    scene.style.setProperty("--s", step);
    scene.style.setProperty("--hop", Math.abs(step));
    walkerSign.textContent = dishes;
    $("plus").textContent = dishes - here;
    if (!calm) plate.style.setProperty("--turn", ((plate.getBoundingClientRect().top - 60) / innerHeight) * 24);
  }
  let waiting = 0;
  addEventListener("scroll", () => { waiting ||= requestAnimationFrame(() => { waiting = 0; follow(); }); }, { passive: true });
  addEventListener("resize", () => { follow(); label(); });

  // ---- 4. every centre in its real place ----
  const centres = window.CENTRES, { W, N, S, d: outline } = window.SG;
  const X = (c) => (c.lng - W) * S, Y = (c) => (N - c.lat) * S, short = (c) => c.name.replace(/ \(.+\)$/, "");
  const SHOW = {
    homes: ["Most homes within 500 m", ""],
    workersKm2: ["Most workers per km²", "Workers are averaged over a whole planning area, so neighbours share one number."],
    rivals: ["Most stalls in other centres within 1 km", "More stalls nearby means more competition."],
  };
  const map = $("dots"), side = one(".map-side"), WIDE = 1240;
  map.setAttribute("viewBox", `0 0 ${WIDE} 790`);
  map.innerHTML = `<path class="land" d="${outline}"/>`
    + centres.map((c) => `<circle cx="${X(c).toFixed(1)}" cy="${Y(c).toFixed(1)}" style="--d:${Math.round(X(c) / 2.4)}ms;r:0px"/>`).join("")
    + '<g class="flag"><circle/><path/><rect/><text text-anchor="middle"></text></g>';
  const flag = one("#dots .flag"), [ring, pole, board, tag] = flag.children, dots = all("#dots > circle");
  let key = "homes", started = false, chosen;
  const size = (c) => 5 + 23 * Math.sqrt(c[key] / Math.max(...centres.map((o) => o[key])));
  const set = (node, values) => { for (const name in values) node.setAttribute(name, values[name]); };
  // The label keeps the same size on screen however small the map is, and stays clear of the heading.
  function label() {
    const box = map.getBoundingClientRect(), k = box.width / WIDE || 1, left = side.getBoundingClientRect();
    const x = X(chosen), y = Y(chosen), r = size(chosen) + 3, text = 17 / k, h = 32 / k;
    tag.setAttribute("font-size", text);
    tag.textContent = `${short(chosen)}: ${num(chosen[key])}`;
    const w = (tag.getComputedTextLength?.() || 0) + 24 / k, top = y - r - 20 / k - h;
    const min = (left.width ? left.right - box.left + 12 : 34) / k, max = WIDE - (left.width ? 30 : 46) / k;
    const middle = Math.max(min + w / 2, Math.min(max - w / 2, x));
    set(ring, { cx: x, cy: y, r });
    set(pole, { d: `M${x} ${y - r}V${top + h}`, "stroke-width": 4 / k });
    set(board, { x: middle - w / 2, y: top, width: w, height: h, rx: 5 / k, "stroke-width": 3 / k });
    set(tag, { x: middle, y: top + h / 2 + text * 0.35 });
  }
  function choose(c) { chosen = c; label(); }
  function paint() {
    const top = [...centres].sort((a, b) => b[key] - a[key] || a.name.localeCompare(b.name)).slice(0, 3);
    centres.forEach((c, i) => { dots[i].style.r = started ? size(c) + "px" : "0px"; });
    choose(top[0]);
    flag.style.opacity = started ? 1 : 0;
    $("topTitle").textContent = SHOW[key][0];
    $("top3").innerHTML = top.map((c) => `<li><span>${short(c)}</span><b>${num(c[key])}</b></li>`).join("");
    $("mapNote").textContent = SHOW[key][1];
  }
  map.onpointermove = map.onpointerdown = (e) => {
    const r = map.getBoundingClientRect(), k = WIDE / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
    let best, far = 46 * k; // a finger's reach
    for (const c of centres) { const away = Math.hypot(X(c) - x, Y(c) - y); if (away < far) { far = away; best = c; } }
    if (best && best !== chosen) choose(best);
  };
  const choices = all(".switch button");
  for (const b of choices) b.onclick = () => { key = b.dataset.k; for (const o of choices) o.setAttribute("aria-pressed", o === b); paint(); };

  // ---- 5. one plate for every dish ----
  const serve = (row, count, colour, first) => { one(row).innerHTML = Array.from({ length: count }, (_, i) => `<i style="--i:${first + i};--c:var(${colour})"></i>`).join(""); };
  serve(".p1", here, "--chilli", 0); serve(".p2", branch, "--ink", here);

  // ---- parts that start when they come into view ----
  const seen = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      seen.unobserve(target);
      if (target === map) { started = true; paint(); } else target.classList.add("in");
      if (target === plate) setTimeout(() => plate.classList.add("ready"), 1100); // from then on a slice moves at once
    }
  }, { threshold: 0.2 });

  paint(); follow();
  document.fonts?.ready.then(label);
  for (const part of [...all("[data-in]"), map]) seen.observe(part);
})();
