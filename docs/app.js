(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const $ = s => document.querySelector(s);
  const el = (t, a, p) => { const n = document.createElementNS(NS, t); for (const k in a || {}) n.setAttribute(k, a[k]); if (p) p.appendChild(n); return n; };
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const lab = d => MON[+d.slice(5) - 1] + " " + d.slice(0, 4);
  const longLab = d => MONTH[+d.slice(5) - 1] + " " + d.slice(0, 4);
  const usd = v => "$" + Math.round(v).toLocaleString("en-US");
  const pct = (v, dp = 1) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v * 100).toFixed(dp) + "%";

  // Each budget line and the price index that tracks it
  const CATS = [
    { key: "rent", name: "Rent", hint: "Tracked with rent of a primary residence", s: "rent" },
    { key: "mortgage", name: "Mortgage, fixed rate", hint: "Same payment every month, so 0%", s: null },
    { key: "groceries", name: "Groceries", hint: "Food at home", s: "groceries" },
    { key: "eatout", name: "Eating out and takeout", hint: "Food away from home", s: "eatout" },
    { key: "gas", name: "Gas for the car", hint: "Gasoline, all types", s: "gas" },
    { key: "power", name: "Electricity", hint: "Electricity", s: "power" },
    { key: "transport", name: "Car insurance, repairs, transit", hint: "Broad transportation index", s: "transport" },
    { key: "health", name: "Health care", hint: "Medical care", s: "health" },
    { key: "clothes", name: "Clothes and shoes", hint: "Apparel", s: "clothes" },
    { key: "fun", name: "Fun: streaming, hobbies, pets", hint: "Recreation", s: "fun" },
    { key: "phone", name: "Phone, internet, school", hint: "Education and communication", s: "phone" },
    { key: "other", name: "Everything else", hint: "Headline CPI", s: "all" },
  ];
  const PRESETS = {
    student: { rent: 1100, groceries: 320, eatout: 180, power: 60, transport: 120, health: 60, clothes: 50, fun: 70, phone: 90, other: 150 },
    family: { mortgage: 2200, groceries: 950, eatout: 350, gas: 320, power: 190, transport: 420, health: 520, clothes: 180, fun: 260, phone: 230, other: 600 },
    retired: { groceries: 480, eatout: 140, gas: 120, power: 150, transport: 180, health: 720, clothes: 50, fun: 160, phone: 120, other: 380 },
  };
  const HOUSEHOLDS = {
    you: ["Your budget", null],
    student: ["Student renting", PRESETS.student],
    family: ["Family, fixed mortgage, two cars", PRESETS.family],
    retired: ["Retired homeowner", PRESETS.retired],
    city: ["City renter, no car", { rent: 2400, groceries: 450, eatout: 500, power: 90, transport: 130, health: 150, clothes: 120, fun: 250, phone: 120, other: 300 }],
    commuter: ["Renter with a long drive to work", { rent: 1500, groceries: 600, eatout: 200, gas: 450, power: 140, transport: 380, health: 250, clothes: 100, fun: 150, phone: 150, other: 350 }],
  };
  const SCEN_FIXED = { gas: { gas: 0.30 }, rent: { rent: 0.10 }, calm: null };
  let wi = {}, wiScen = "repeat";
  const CARD_SERIES = ["rent", "groceries", "eatout", "gas", "power", "transport", "usedcar", "health", "clothes", "fun", "phone", "all"];
  const CARD_NAMES = { rent: "Rent", groceries: "Groceries", eatout: "Eating out", gas: "Gasoline", power: "Electricity", transport: "Transportation", usedcar: "Used cars", health: "Health care", clothes: "Clothes", fun: "Recreation", phone: "Phone, internet, school", all: "All items (official CPI)" };

  let D, budget = {}, from = "2020-01", activePreset = "student", expanded = null;
  // Area: "us" uses the national indexes, "ny" swaps in the New York-Newark-Jersey City ones.
  // Where BLS has no area index (used cars, and electricity after 2024) the national one stays, and is flagged.
  let area = "us", NAT = null, NATN = null;
  const AREA_NAME = { us: "the whole US", ny: "the New York area" };
  const fallback = k => area === "ny" && !D.ny.series[k];
  const offName = () => (area === "ny" ? "New York-area CPI" : "Official CPI");
  function setArea(a) {
    area = a === "ny" && D.ny ? "ny" : "us";
    D.series = {}; D.names = {};
    Object.keys(NAT).forEach(k => {
      const useNy = area === "ny" && D.ny.series[k];
      D.series[k] = useNy ? D.ny.series[k] : NAT[k];
      D.names[k] = useNy ? D.ny.names[k] : NATN[k];
    });
  }

  fetch("data/cpi.json").then(r => r.json()).then(d => { D = d; NAT = d.series; NATN = d.names; init(); })
    .catch(() => { $("#sentence").textContent = "The price data didn't load. Open the page through a web server, not straight from disk."; });

  const idx = d => D.dates.indexOf(d);
  const last = () => D.dates.length - 1;
  const val = (s, i) => (s === null ? 1 : D.series[s][i]);
  const ratio = (s, i0, i) => { if (s === null) return 1; const a = D.series[s][i0], b = D.series[s][i]; return a == null || b == null ? null : b / a; };

  function init() {
    const q = new URLSearchParams(location.search);
    const fromQ = q.get("from");
    const hasBudget = CATS.some(c => q.has(c.key));
    if (hasBudget) { CATS.forEach(c => { budget[c.key] = Math.max(0, +q.get(c.key) || 0); }); activePreset = null; }
    else budget = Object.assign({}, PRESETS.student);
    setArea(q.get("area") === "ny" ? "ny" : "us");
    if (fromQ && idx(fromQ) >= 0 && D.series.all[idx(fromQ)] != null && idx(fromQ) < last()) from = fromQ;
    $("#through").textContent = $("#through2").textContent = longLab(D.dates[last()]);
    buildRows(); buildFrom(); buildCards();
    document.querySelectorAll("[data-preset]").forEach(b => b.addEventListener("click", () => {
      const p = b.dataset.preset;
      budget = p === "clear" ? {} : Object.assign({}, PRESETS[p]);
      activePreset = p === "clear" ? null : p;
      syncRows(); update();
    }));
    $("#from").addEventListener("change", e => { from = e.target.value; update(); });
    document.querySelectorAll("[data-area]").forEach(b => b.addEventListener("click", () => {
      setArea(b.dataset.area); wi = {}; buildCards(); movers(); syncRows(); update();
    }));
    $("#share").addEventListener("click", share);
    ["#payThen", "#payNow"].forEach(id => $(id).addEventListener("input", raise));
    const opts = Object.entries(HOUSEHOLDS).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join("");
    $("#cmpA").innerHTML = opts; $("#cmpB").innerHTML = opts;
    $("#cmpA").value = "you"; $("#cmpB").value = "family";
    ["#cmpA", "#cmpB"].forEach(id => $(id).addEventListener("change", compare));
    document.querySelectorAll("[data-scen]").forEach(b => b.addEventListener("click", () => { wiScen = b.dataset.scen; wi = {}; whatIf(); }));
    movers();
    syncRows(); update();
    if ("IntersectionObserver" in window) new IntersectionObserver(es => { $("#mini").classList.toggle("hide", es[0].isIntersecting); }).observe($("#result"));
  }

  /* ---------- inputs ---------- */
  function buildRows() {
    $("#rows").innerHTML = CATS.map(c => `<div class="row" data-k="${c.key}">
      <label class="lab" for="in-${c.key}"><b>${c.name}</b><small>${c.hint}</small></label>
      <input type="range" min="0" max="${c.key === "rent" || c.key === "mortgage" ? 4000 : 1500}" step="10" aria-label="${c.name} slider" id="sl-${c.key}">
      <div class="money"><span>$</span><input type="number" inputmode="numeric" min="0" step="10" id="in-${c.key}"></div>
    </div>`).join("");
    CATS.forEach(c => {
      const sl = $("#sl-" + c.key), inp = $("#in-" + c.key);
      sl.addEventListener("input", () => { budget[c.key] = +sl.value; inp.value = sl.value; activePreset = null; update(); });
      inp.addEventListener("input", () => { budget[c.key] = Math.max(0, +inp.value || 0); sl.value = budget[c.key]; activePreset = null; update(); });
    });
  }
  function syncRows() {
    CATS.forEach(c => {
      const hint = $(`.row[data-k="${c.key}"] .lab small`);
      if (hint) hint.textContent = c.hint + (c.s && fallback(c.s) ? " (national, no area index after 2024)" : "");
    });
    CATS.forEach(c => { const v = budget[c.key] || 0; $("#sl-" + c.key).value = v; $("#in-" + c.key).value = v || ""; $("#in-" + c.key).placeholder = "0"; });
  }
  function buildFrom() {
    const L = D.dates[last()], y = +L.slice(0, 4), m = L.slice(5);
    const ok = d => idx(d) >= 0 && D.series.all[idx(d)] != null && idx(d) < last();
    const near = (d) => { let i = idx(d); while (i > 0 && D.series.all[i] == null) i--; return D.dates[i]; };
    const quick = [
      [near((y - 1) + "-" + m), "a year ago"], [near((y - 2) + "-" + m), "2 years ago"], ["2020-01", "before the pandemic"],
      [near((y - 5) + "-" + m), "5 years ago"], [near((y - 10) + "-" + m), "10 years ago"], ["2000-01", "the year 2000"],
    ].filter(([d]) => ok(d));
    let html = '<optgroup label="Quick picks">' + quick.map(([d, t]) => `<option value="${d}">${lab(d)}, ${t}</option>`).join("") + "</optgroup>";
    html += '<optgroup label="Every January">';
    for (let yy = y; yy >= 2000; yy--) { const d = yy + "-01"; if (ok(d)) html += `<option value="${d}">January ${yy}</option>`; }
    html += "</optgroup>";
    $("#from").innerHTML = html;
    if (![...$("#from").options].some(o => o.value === from)) $("#from").add(new Option(lab(from), from), 0);
    $("#from").value = from;
  }

  /* ---------- the calculation ---------- */
  // Amounts are what you spend now. Work back to what the same things cost at the start,
  // then measure the rise on that start-month basket (a fixed-basket index, like the CPI).
  function compute(i0, i1, b) {
    b = b || budget;
    const total = CATS.reduce((a, c) => a + (b[c.key] || 0), 0);
    if (!total) return null;
    const parts = [];
    let then = 0;
    CATS.forEach(c => {
      const amt = b[c.key] || 0; if (!amt) return;
      const r = ratio(c.s, i0, i1);
      parts.push({ c, amt, r, then: amt / r });
      then += amt / r;
    });
    parts.forEach(p => { p.w = p.then / then; p.contrib = (p.amt - p.then) / then; });
    return { total, then, you: total / then - 1, off: ratio("all", i0, i1) - 1, parts };
  }
  function pathOf(R, i0, i1) {
    const out = [];
    for (let i = i0; i <= i1; i++) {
      let v = 0, bad = false;
      R.parts.forEach(p => { const r = ratio(p.c.s, i0, i); if (r == null) bad = true; else v += p.w * r; });
      out.push(bad ? null : v * 100);
    }
    return out;
  }

  function update() {
    document.querySelectorAll("[data-preset]").forEach(b => b.setAttribute("aria-pressed", b.dataset.preset === activePreset));
    document.querySelectorAll("[data-area]").forEach(b => b.setAttribute("aria-pressed", b.dataset.area === area));
    document.querySelectorAll(".offName").forEach(e => (e.textContent = offName()));
    $("#overLede").textContent = `Both lines start at 100 in the month you picked. When yours is above the dashed line, your costs have risen faster than ${area === "ny" ? "the New York-area average" : "the national average"}.`;
    const total = CATS.reduce((a, c) => a + (budget[c.key] || 0), 0);
    $("#total").textContent = usd(total);
    const i0 = idx(from), i1 = last(), R = compute(i0, i1);
    const months = i1 - i0;
    if (!R) {
      $("#youPct").textContent = "–"; $("#offPct").textContent = pct(ratio("all", i0, i1) - 1);
      $("#vsBars").innerHTML = ""; $("#sentence").textContent = "Add at least one amount on the left to see your number.";
      $("#yearly").textContent = ""; $("#contrib").innerHTML = '<p class="empty">Nothing to show until there is a budget.</p>';
      $("#rLines").innerHTML = ""; ["#rT0", "#rT1", "#rDiff", "#rSub"].forEach(s => $(s).textContent = "");
      drawChart(null); updateCards(); raise(); compare(); whatIf(); return;
    }
    $("#youPct").textContent = pct(R.you);
    $("#mini").innerHTML = `<span>You</span> <b>${pct(R.you)}</b> <span>${area === "ny" ? "NY CPI" : "Official"} ${pct(R.off)}</span> <a href="#result">Details</a>`;
    $("#offPct").textContent = pct(R.off);
    const mx = Math.max(R.you, R.off, 0.01);
    $("#vsBars").innerHTML = `<div class="b you" style="width:${Math.max(0, R.you) / mx * 100}%" title="Your prices"></div><div class="b off" style="width:${Math.max(0, R.off) / mx * 100}%" title="${offName()}"></div>`;
    const gap = R.you - R.off;
    const cmp = Math.abs(gap) < 0.005 ? (area === "ny" ? "almost exactly in line with the area's official number" : "almost exactly in line with the official number")
      : gap > 0 ? `${(gap * 100).toFixed(1)} points <b>more</b> than ${area === "ny" ? "the area's" : "the"} official number` : `${(-gap * 100).toFixed(1)} points <b>less</b> than ${area === "ny" ? "the area's" : "the"} official number`;
    $("#sentence").innerHTML = `Your month costs <b>${usd(R.total)}</b> now. The same things cost about <b>${usd(R.then)}</b> in ${longLab(from)}. That's ${cmp}.`;
    const ann = Math.pow(1 + R.you, 12 / months) - 1;
    $("#yearly").textContent = months >= 12 ? `About ${pct(ann)} a year. To stay even, your pay would need to have gone up ${pct(R.you, 0).replace("+", "")} over the same time.` : "Less than a year, so there's no yearly rate.";
    drawContrib(R); drawReceipt(R); drawChart(R); updateCards(); raise(); compare(); whatIf();
  }

  /* ---------- contributions ---------- */
  function drawContrib(R) {
    const rows = R.parts.slice().sort((a, b) => b.contrib - a.contrib);
    const lo = Math.min(0, ...rows.map(r => r.contrib)), hi = Math.max(0.0001, ...rows.map(r => r.contrib));
    const span = hi - lo, z = (-lo / span) * 64;
    $("#contrib").innerHTML = rows.map(r => {
      const w = Math.abs(r.contrib) / span * 64, left = r.contrib >= 0 ? z : z - w;
      const txt = `${pct(r.contrib).replace("%", "")} pts`;
      const lb = r.contrib >= 0 ? z + w : z;
      return `<div class="cb"><span class="n" title="${r.c.name}">${r.c.name}<small>${usd(r.amt)} a month now, price ${pct(r.r - 1, 0)}</small></span>
        <span class="t"><span class="zero" style="left:${z}%"></span><i class="${r.contrib < 0 ? "neg" : ""}" style="left:${left}%;width:${w}%"></i><b style="left:${lb}%">${txt}</b></span></div>`;
    }).join("");
  }

  /* ---------- receipt ---------- */
  function drawReceipt(R) {
    $("#rSub").textContent = `${longLab(from)} vs ${longLab(D.dates[last()])}`;
    $("#rThen").textContent = MON[+from.slice(5) - 1].toUpperCase() + " '" + from.slice(2, 4);
    const short = { "Eating out and takeout": "Eating out", "Car insurance, repairs, transit": "Car + transit", "Fun: streaming, hobbies, pets": "Fun", "Phone, internet, school": "Phone + net", "Mortgage, fixed rate": "Mortgage", "Clothes and shoes": "Clothes", "Gas for the car": "Gas" };
    $("#rLines").innerHTML = R.parts.map(p => `<div class="rl"><span>${short[p.c.name] || p.c.name}</span><span>${usd(p.then)}</span><span>${usd(p.amt)}</span></div>`).join("");
    $("#rT0").textContent = usd(R.then); $("#rT1").textContent = usd(R.total);
    $("#rDiff").textContent = `${R.total >= R.then ? "EXTRA" : "SAVED"} ${usd(Math.abs(R.total - R.then))} A MONTH`;
  }

  /* ---------- chart ---------- */
  function drawChart(R) {
    const svg = $("#chart"); svg.innerHTML = "";
    const W = 1100, H = 380, P = { l: 52, r: 120, t: 18, b: 34 };
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const i0 = idx(from), i1 = last(), n = i1 - i0;
    const off = [], you = [];
    for (let i = i0; i <= i1; i++) {
      const o = ratio("all", i0, i);
      off.push(o == null ? null : o * 100);
    }
    if (R) you.push(...pathOf(R, i0, i1)); else for (let i = i0; i <= i1; i++) you.push(null);
    const all = off.concat(you).filter(v => v != null);
    let lo = Math.min(100, ...all), hi = Math.max(100, ...all);
    const step = niceStep((hi - lo) / 5); lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
    const x = k => P.l + (n ? (k * (W - P.l - P.r)) / n : 0), y = v => P.t + (1 - (v - lo) / (hi - lo)) * (H - P.t - P.b);
    for (let v = lo; v <= hi + 1e-9; v += step) {
      el("line", { class: "gl", x1: P.l, x2: W - P.r, y1: y(v), y2: y(v) }, svg);
      el("text", { class: "lab", x: P.l - 8, y: y(v) + 4, "text-anchor": "end" }, svg).textContent = Math.round(v);
    }
    const gapI = idx("2025-10");
    if (gapI > i0 && gapI < i1) el("rect", { class: "gapband", x: x(gapI - i0) - 4, y: P.t, width: 8, height: H - P.t - P.b }, svg).appendChild(el("title", {})).textContent = "October 2025: not published (shutdown)";
    const years = new Set(); const every = Math.max(1, Math.ceil(n / 12 / 9));
    for (let i = i0; i <= i1; i++) {
      const d = D.dates[i];
      if (d.slice(5) === "01" && (+d.slice(0, 4)) % every === 0 && i - i0 > n * 0.03 && i1 - i > n * 0.06) {
        el("text", { class: "lab", x: x(i - i0), y: H - 10, "text-anchor": "middle" }, svg).textContent = n > 30 ? d.slice(0, 4) : lab(d);
        years.add(d);
      }
    }
    el("text", { class: "lab", x: x(0), y: H - 10, "text-anchor": "start" }, svg).textContent = lab(D.dates[i0]);
    el("text", { class: "lab", x: x(n), y: H - 10, "text-anchor": "end" }, svg).textContent = lab(D.dates[i1]);
    const path = arr => { let d = "", pen = false; arr.forEach((v, k) => { if (v == null) { pen = false; return; } d += (pen ? "L" : "M") + x(k).toFixed(1) + "," + y(v).toFixed(1); pen = true; }); return d; };
    el("path", { class: "ln off", d: path(off) }, svg);
    if (R) el("path", { class: "ln you", d: path(you) }, svg);
    const endY = (arr) => y(arr[arr.length - 1]);
    let yo = endY(off), yy = R ? endY(you) : null;
    if (R && Math.abs(yo - yy) < 18) { if (yy < yo) { yy -= (18 - (yo - yy)) / 2; yo = yy + 18; } else { yo -= (18 - (yy - yo)) / 2; yy = yo + 18; } }
    el("text", { class: "lab off", x: x(n) + 10, y: yo + 4 }, svg).textContent = (area === "ny" ? "NY CPI " : "Official ") + Math.round(off[off.length - 1]);
    if (R) el("text", { class: "lab you", x: x(n) + 10, y: yy + 4 }, svg).textContent = "You " + Math.round(you[you.length - 1]);
    // hover
    const hl = el("line", { class: "hov", y1: P.t, y2: H - P.b, opacity: 0 }, svg);
    const dot = el("circle", { r: 5, fill: "var(--you)", stroke: "#fff", "stroke-width": 2, opacity: 0 }, svg);
    const hit = el("rect", { x: P.l, y: 0, width: W - P.l - P.r, height: H, fill: "transparent" }, svg);
    const tip = $("#chartTip"), box = svg.parentNode;
    hit.addEventListener("mousemove", ev => {
      const r = svg.getBoundingClientRect(), sx = (ev.clientX - r.left) / r.width * W;
      const k = Math.max(0, Math.min(n, Math.round((sx - P.l) / (W - P.l - P.r) * n)));
      hl.setAttribute("x1", x(k)); hl.setAttribute("x2", x(k)); hl.setAttribute("opacity", 1);
      const d = D.dates[i0 + k];
      if (off[k] == null) { tip.innerHTML = `<b>${longLab(d)}</b><br>Not published (2025 shutdown)`; dot.setAttribute("opacity", 0); }
      else {
        tip.innerHTML = `<b>${longLab(d)}</b><br>` + (R && you[k] != null ? `<i style="background:var(--you)"></i>You ${pct(you[k] / 100 - 1)}<br>` : "") + `<i style="background:var(--off)"></i>${area === "ny" ? "NY-area CPI" : "Official"} ${pct(off[k] / 100 - 1)}`;
        if (R && you[k] != null) { dot.setAttribute("cx", x(k)); dot.setAttribute("cy", y(you[k])); dot.setAttribute("opacity", 1); }
      }
      tip.hidden = false;
      const br = box.getBoundingClientRect(), px = (x(k) / W) * r.width + r.left - br.left, tw = tip.offsetWidth;
      tip.style.left = (px + tw + 20 > br.width ? px - tw - 14 : px + 14) + "px";
      tip.style.top = Math.max(4, ev.clientY - br.top - tip.offsetHeight - 10) + "px";
    });
    hit.addEventListener("mouseleave", () => { tip.hidden = true; hl.setAttribute("opacity", 0); dot.setAttribute("opacity", 0); });
  }
  function niceStep(raw) { const p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }

  /* ---------- did your pay keep up ---------- */
  function raise() {
    document.querySelectorAll(".fromLab").forEach(e => (e.textContent = longLab(from)));
    const a = +$("#payThen").value, b = +$("#payNow").value, R = compute(idx(from), last());
    const box = $("#verdict");
    if (!(a > 0 && b > 0)) { box.innerHTML = '<p class="wait">Put in both numbers and you\'ll see whether your pay kept pace with your own prices, not just the national average.</p>'; return; }
    const payUp = b / a - 1, prices = R ? R.you : R === null ? ratio("all", idx(from), last()) - 1 : 0, off = ratio("all", idx(from), last()) - 1;
    const real = (1 + payUp) / (1 + prices) - 1, need = a * (1 + prices);
    const ahead = real >= 0;
    const mx = Math.max(payUp, prices, off, 0.01);
    const bar = (cls, label, v) => `<div class="vb"><span>${label}</span><i class="${cls}" style="width:${Math.max(0, v) / mx * 100}%"></i><b>${pct(v)}</b></div>`;
    box.innerHTML = `<p class="vk">${R ? "Against your prices" : "Against the " + offName().replace("Official CPI", "official CPI")}</p>
      <p class="vh ${ahead ? "ahead" : "behind"}">${ahead ? "Ahead" : "Behind"} by ${Math.abs(real * 100).toFixed(1)}%</p>
      ${bar("pay", "Your pay", payUp)}${bar("you", R ? "Your prices" : "Prices", prices)}${R ? bar("off", offName(), off) : ""}
      <p class="vs-text">To buy what ${usd(a)} bought in ${longLab(from)}, you'd need about <b>${usd(need)}</b> now. You have ${usd(b)}, so you're ${ahead ? "ahead by" : "short by"} <b>${usd(Math.abs(b - need))}</b>.</p>`;
  }

  /* ---------- compare two households ---------- */
  function hhBudget(k) { return k === "you" ? budget : HOUSEHOLDS[k][1]; }
  function compare() {
    const i0 = idx(from), i1 = last();
    const keys = [$("#cmpA").value, $("#cmpB").value], Rs = keys.map(k => compute(i0, i1, hhBudget(k)));
    ["#hhA", "#hhB"].forEach((id, j) => {
      const R = Rs[j], name = HOUSEHOLDS[keys[j]][0];
      if (!R) { $(id).innerHTML = `<h3>${name}</h3><p class="wait">No budget yet. Fill in the calculator at the top.</p>`; return; }
      const top = R.parts.slice().sort((a, b) => b.contrib - a.contrib).slice(0, 3);
      $(id).innerHTML = `<h3>${name}</h3><p class="hv">${pct(R.you)}</p>
        <p class="hs">${usd(R.total)} a month now, ${usd(R.then)} in ${lab(from)}</p>
        <p class="hk">Biggest pushes</p><ol>${top.map(t => `<li><span>${t.c.name}</span><b>${pct(t.contrib).replace("%", "")} pts</b></li>`).join("")}</ol>`;
    });
    const svg = $("#cmpChart"); svg.innerHTML = "";
    const W = 640, H = 300, P = { l: 40, r: 86, t: 14, b: 28 }, n = i1 - i0;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const lines = Rs.map(R => (R ? pathOf(R, i0, i1) : null));
    const off = []; for (let i = i0; i <= i1; i++) { const o = ratio("all", i0, i); off.push(o == null ? null : o * 100); }
    const vals = off.concat(...lines.filter(Boolean)).filter(v => v != null);
    let lo = Math.min(100, ...vals), hi = Math.max(100, ...vals); const st = niceStep((hi - lo) / 4); lo = Math.floor(lo / st) * st; hi = Math.ceil(hi / st) * st;
    const x = k => P.l + (n ? k * (W - P.l - P.r) / n : 0), y = v => P.t + (1 - (v - lo) / (hi - lo)) * (H - P.t - P.b);
    for (let v = lo; v <= hi + 1e-9; v += st) { el("line", { class: "gl", x1: P.l, x2: W - P.r, y1: y(v), y2: y(v) }, svg); el("text", { class: "lab", x: P.l - 6, y: y(v) + 4, "text-anchor": "end" }, svg).textContent = Math.round(v); }
    el("text", { class: "lab", x: x(0), y: H - 8 }, svg).textContent = lab(D.dates[i0]);
    el("text", { class: "lab", x: x(n), y: H - 8, "text-anchor": "end" }, svg).textContent = lab(D.dates[i1]);
    const path = arr => { let d = "", pen = false; arr.forEach((v, k) => { if (v == null) { pen = false; return; } d += (pen ? "L" : "M") + x(k).toFixed(1) + "," + y(v).toFixed(1); pen = true; }); return d; };
    el("path", { class: "ln off", d: path(off) }, svg);
    const ends = [];
    lines.forEach((L, j) => { if (!L) return; el("path", { class: "ln " + (j ? "hb" : "ha"), d: path(L) }, svg); ends.push([y(L[L.length - 1]), j ? "B" : "A", j ? "lab hb" : "lab ha", Math.round(L[L.length - 1])]); });
    ends.push([y(off[off.length - 1]), area === "ny" ? "NY CPI" : "CPI", "lab off", Math.round(off[off.length - 1])]);
    ends.sort((a, b) => a[0] - b[0]); for (let k = 1; k < ends.length; k++) if (ends[k][0] - ends[k - 1][0] < 16) ends[k][0] = ends[k - 1][0] + 16;
    ends.forEach(([yy, t, c, v]) => (el("text", { class: c, x: x(n) + 8, y: yy + 4 }, svg).textContent = `${t} ${v}`));
  }

  /* ---------- what if ---------- */
  function lastYear(s) { const i1 = last(); return s === null ? 0 : ratio(s, i1 - 12, i1) - 1; }
  function whatIf() {
    document.querySelectorAll("[data-scen]").forEach(b => b.setAttribute("aria-pressed", b.dataset.scen === wiScen));
    const rows = CATS.filter(c => (budget[c.key] || 0) > 0);
    if (!rows.length) { $("#wiRows").innerHTML = ""; $("#wiResult").innerHTML = '<p class="wait">Fill in the calculator first.</p>'; return; }
    const def = c => {
      if (c.s === null) return 0;
      if (wiScen === "repeat") return lastYear(c.s);
      if (wiScen === "calm") return 0.02;
      const fx = SCEN_FIXED[wiScen];
      return fx[c.key] !== undefined ? fx[c.key] : lastYear(c.s);
    };
    rows.forEach(c => { if (wi[c.key] === undefined) wi[c.key] = def(c); });
    const existing = new Set([...document.querySelectorAll("#wiRows [data-k]")].map(e => e.dataset.k));
    if (rows.length !== existing.size || rows.some(c => !existing.has(c.key))) {
      $("#wiRows").innerHTML = rows.map(c => `<div class="wr" data-k="${c.key}"><label for="wi-${c.key}">${c.name}<small>${usd(budget[c.key])} now</small></label>
        <input type="range" id="wi-${c.key}" min="-20" max="40" step="0.5" ${c.s === null ? "disabled" : ""}><output></output><span class="wv"></span></div>`).join("");
      rows.forEach(c => $("#wi-" + c.key).addEventListener("input", e => { wi[c.key] = +e.target.value / 100; wiScen = null; whatIf(); }));
    }
    let next = 0, now = 0;
    rows.forEach(c => {
      const amt = budget[c.key], ch = wi[c.key], row = $(`#wiRows [data-k="${c.key}"]`);
      row.querySelector("input").value = (ch * 100).toFixed(1);
      row.querySelector("output").textContent = c.s === null ? "fixed" : pct(ch);
      row.querySelector(".wv").textContent = usd(amt * (1 + ch));
      next += amt * (1 + ch); now += amt;
    });
    const r = next / now - 1;
    $("#wiResult").innerHTML = `<p class="k">A year from now</p><p class="v">${usd(next)}<span> a month</span></p><p class="s">${pct(r)} on today, about ${usd(Math.abs(next - now) * 12)} ${next >= now ? "more" : "less"} over a full year.</p>`;
  }

  /* ---------- biggest movers ---------- */
  function movers() {
    const i1 = last(), i0 = i1 - 12;
    $("#moversLede").textContent = `How much each price changed ${area === "ny" ? "in the New York area " : ""}from ${longLab(D.dates[i0])} to ${longLab(D.dates[i1])}, the latest twelve months published. For each $100 you spent on it a year ago, the same things now cost the amount on the right.`;
    const names = Object.assign({}, CARD_NAMES, { all: area === "ny" ? "All items (New York-area CPI)" : CARD_NAMES.all }, { food: "Food overall", energy: "Energy overall", shelter: "Shelter (rent and home-owner costs)" });
    const keys = Object.keys(D.series).filter(k => ratio(k, i0, i1) != null);
    const rows = keys.map(k => {
      const ch = ratio(k, i0, i1) - 1; let pk = i0, lo = i0;
      for (let i = i0; i <= i1; i++) { const v = D.series[k][i]; if (v == null) continue; if (v > D.series[k][pk]) pk = i; if (v < D.series[k][lo]) lo = i; }
      const swing = D.series[k][pk] / D.series[k][lo] - 1;
      let note = "";
      if (Math.abs(ch) < 0.015 && swing < 0.04) note = "Barely moved all year.";
      else if (ch < -0.005) note = lo === i1 ? "At its lowest point of the year." : `Lowest in ${longLab(D.dates[lo])}.`;
      else if (pk === i1) note = "At its highest point of the year.";
      else note = `Highest in ${longLab(D.dates[pk])}, ${pct(D.series[k][pk] / D.series[k][i0] - 1, 0)} on a year earlier.`;
      return { k, n: (names[k] || k) + (fallback(k) ? " (national)" : ""), ch, note };
    }).sort((a, b) => b.ch - a.ch);
    const mx = Math.max(...rows.map(r => Math.abs(r.ch)));
    $("#moversList").innerHTML = rows.map(r => `<div class="mv"><div class="mn"><b>${r.n}</b><small>${r.note}</small></div>
      <div class="mt"><span class="mid"></span><i class="${r.ch < 0 ? "neg" : ""}" style="${r.ch < 0 ? "right:50%" : "left:50%"};width:${Math.abs(r.ch) / mx * 50}%"></i></div>
      <div class="mp"><b class="${r.ch > 0 ? "up" : r.ch < 0 ? "down" : ""}">${pct(r.ch)}</b><small>$100 &rarr; ${usd(100 * (1 + r.ch))}</small></div></div>`).join("");
  }

  /* ---------- price cards ---------- */
  function buildCards() {
    $("#cards").innerHTML = CARD_SERIES.map(s => `<button type="button" class="card" data-s="${s}" aria-expanded="false"><div class="top"><b>${s === "all" && area === "ny" ? "All items (New York-area CPI)" : CARD_NAMES[s]}</b><span></span></div><small>${D.names[s][0]}${fallback(s) ? " (national)" : ""}, since <em></em></small><svg></svg></button>`).join("");
    document.querySelectorAll(".card").forEach(c => c.addEventListener("click", () => {
      expanded = expanded === c.dataset.s ? null : c.dataset.s;
      document.querySelectorAll(".card").forEach(x => x.setAttribute("aria-expanded", x.dataset.s === expanded));
      updateCards();
    }));
  }
  function updateCards() {
    const i0 = idx(from), i1 = last();
    document.querySelectorAll(".card").forEach(card => {
      const s = card.dataset.s, big = s === expanded, arr = D.series[s];
      const r = ratio(s, i0, i1) - 1, sp = card.querySelector(".top span");
      sp.textContent = pct(r, 0); sp.className = r > 0.005 ? "up" : r < -0.005 ? "down" : "";
      card.querySelector("em").textContent = lab(from);
      const W = big ? 1100 : 260, H = big ? 260 : 74, P = big ? { l: 44, r: 10, t: 10, b: 24 } : { l: 2, r: 2, t: 4, b: 4 };
      const svg = card.querySelector("svg"); svg.innerHTML = ""; svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      const base = arr[i0]; const vals = arr.map(v => (v == null ? null : (v / base) * 100)).filter(v => v != null);
      const lo = Math.min(...vals), hi = Math.max(...vals), N = arr.length - 1;
      const x = i => P.l + i / N * (W - P.l - P.r), y = v => P.t + (1 - (v - lo) / (hi - lo || 1)) * (H - P.t - P.b);
      el("rect", { class: "per", x: x(i0), y: P.t, width: x(i1) - x(i0), height: H - P.t - P.b }, svg);
      el("line", { class: "base", x1: P.l, x2: W - P.r, y1: y(100), y2: y(100) }, svg);
      let d = "", pen = false;
      arr.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? "L" : "M") + x(i).toFixed(1) + "," + y(v / base * 100).toFixed(1); pen = true; });
      el("path", { class: "sp", d }, svg);
      if (big) {
        [lo, 100, hi].forEach(v => el("text", { class: "lab", x: P.l - 6, y: y(v) + 4, "text-anchor": "end" }, svg).textContent = Math.round(v));
        for (let yy = 2000; yy <= +D.dates[N].slice(0, 4); yy += 5) el("text", { class: "lab", x: x(idx(yy + "-01")), y: H - 6, "text-anchor": "middle" }, svg).textContent = yy;
      }
    });
  }

  /* ---------- share ---------- */
  function share() {
    const q = new URLSearchParams({ from });
    if (area === "ny") q.set("area", "ny");
    CATS.forEach(c => { if (budget[c.key]) q.set(c.key, budget[c.key]); });
    const url = location.origin + location.pathname + "?" + q.toString();
    history.replaceState(null, "", "?" + q.toString());
    const done = () => { $("#share").textContent = "Link copied"; setTimeout(() => ($("#share").textContent = "Copy a link to this budget"), 2000); };
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, done); else done();
  }
})();
