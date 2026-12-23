const CHECK_EVERY_MS = 5 * 60_000;
const OVERDUE_AFTER_MS = 2 * 3_600_000;
const START = -135;
const SWEEP = 270;
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const STATES = {
  ok: ["ok", "In usual range"],
  "near-low": ["near", "Slightly low"],
  "near-high": ["near", "Slightly high"],
  low: ["out", "Too low"],
  high: ["out", "Too high"],
};
const GAUGES = [
  { key: "samplesExpected", title: "Samples expected", unit: "samples", decimals: 0 },
  { key: "samplesReceived", title: "Samples received", unit: "samples", decimals: 0 },
  { key: "samplesCompleted", title: "Samples completed", unit: "samples / day", decimals: 0 },
  { key: "processingTime", title: "Average processing time", unit: "days", decimals: 1 },
];

const $ = (id) => document.getElementById(id);
const shown = new Map();
let data;

const point = (r, deg) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${(100 + r * Math.cos(a)).toFixed(2)} ${(100 + r * Math.sin(a)).toFixed(2)}`;
};
const arc = (r, from, to) => `M${point(r, from)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${point(r, to)}`;

const fmt = (v, decimals = 0) => (decimals ? Number(v).toFixed(decimals) : String(v));

function scaleFor(g, decimals = 0) {
  const top = Math.max(g.value, g.warnHigh, decimals ? 1 : 5) * 1.12;
  const magnitude = 10 ** Math.floor(Math.log10(top / 6));
  const step = [1, 2, 2.5, 5, 10]
    .map((n) => Number((n * magnitude).toFixed(4)))
    .find((s) => (decimals ? s >= 0.5 : s >= 1 && Number.isInteger(s)) && top / s <= 8) ?? (decimals ? 0.5 : 1);
  const max = Number((Math.ceil(top / step) * step).toFixed(4));
  return { step, max, angle: (v) => START + (Math.min(Math.max(v, 0), max) / max) * SWEEP };
}

function odometer(value, small, decimals = 0) {
  const raw = decimals ? Number(value).toFixed(decimals) : String(value).padStart(small ? 2 : 3, "0");
  const chars = [...raw];
  const w = small && chars.length < 3 + (decimals ? 1 : 0) ? 17 : 14;
  const h = small ? 25 : 20;
  const dotW = small ? 8 : 7;
  const widths = chars.map((c) => (c === "." ? dotW : w));
  const total = widths.reduce((a, b) => a + b, 0);
  let x = 100 - total / 2;
  const y = small ? 134 : 138;
  return `<rect x="${x - 2}" y="${y - 2}" width="${total + 4}" height="${h + 4}" rx="2" fill="#8d9391"/>` +
    chars.map((d, i) => {
      const cw = widths[i];
      const cx = x;
      x += cw;
      return `<rect x="${cx + 0.5}" y="${y}" width="${cw - 1}" height="${h}" fill="#1b1d1c"/>` +
        `<text x="${cx + cw / 2}" y="${y + h / 2 + 0.5}" font-size="${h * 0.86}" fill="#f7f1df">${d}</text>`;
    }).join("");
}

function dial(g, { id, label, unit, small, decimals = 0 }) {
  const { step, max, angle } = scaleFor(g, decimals);
  const bands = [
    [0, g.warnLow, "--out"], [g.warnLow, g.low, "--near"], [g.low, g.high, "--ok"],
    [g.high, g.warnHigh, "--near"], [g.warnHigh, max, "--out"],
  ].filter(([a, b]) => b > a).map(([a, b, c]) =>
    `<path d="${arc(80, angle(a), angle(b))}" fill="none" stroke="var(${c})" stroke-width="${(small ? 9 : 8) * (c === "--out" ? 0.35 : 1)}"/>`).join("");
  let ticks = "";
  const minor = small ? 2 : 5;
  const count = Math.round(max / step) * minor;
  for (let i = 0; i <= count; i++) {
    const v = Number(((i * step) / minor).toFixed(4));
    const major = i % minor === 0;
    ticks += `<path d="M${point(75, angle(v))}L${point(major ? 66 : 71, angle(v))}" stroke="#1b1d1c" stroke-width="${major ? 1.8 : 0.8}"/>`;
    if (major && (!small || (i / minor) % 2 === 0)) {
      const [x, y] = point(small ? 52 : 55, angle(v)).split(" ");
      ticks += `<text x="${x}" y="${y}" font-size="${small ? 17 : 12.5}" fill="#1b1d1c">${v}</text>`;
    }
  }
  return `<svg class="dial" viewBox="0 0 200 200" role="img" aria-label="${label}">
    <defs>
      <linearGradient id="c${id}" x1="0" y1="0" x2="0.35" y2="1">
        <stop offset="0" stop-color="#fbfcfb"/><stop offset=".3" stop-color="#aab1af"/>
        <stop offset=".48" stop-color="#5b6361"/><stop offset=".56" stop-color="#d9dddb"/>
        <stop offset=".8" stop-color="#8b9290"/><stop offset="1" stop-color="#eef0ef"/>
      </linearGradient>
      <radialGradient id="f${id}"><stop offset=".6" stop-color="#f1e8d0"/><stop offset="1" stop-color="#dccfae"/></radialGradient>
    </defs>
    <circle cx="100" cy="100" r="99" fill="url(#c${id})"/>
    <circle cx="100" cy="100" r="90" fill="#2a2f2d"/>
    <circle cx="100" cy="100" r="87.5" fill="url(#f${id})"/>
    ${bands}${ticks}
    ${small ? "" : `<text x="100" y="125" font-size="9.5" fill="#1b1d1c">${unit}</text>`}
    ${odometer(g.value, small, decimals)}
    <g class="needle" data-id="${id}" data-to="${angle(g.value)}" style="transform:rotate(${shown.get(id) ?? START}deg)">
      <path d="M97.6 118 99 30 100 24 101 30 102.4 118Z" fill="#b3261e"/>
    </g>
    <circle cx="100" cy="100" r="9" fill="#1b1d1c"/><circle cx="100" cy="100" r="5" fill="url(#c${id})"/>
  </svg>`;
}

const clock = (time) => {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
};
const shortDate = (date) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const isOverdue = (g) => Date.now() > Date.parse(g.nextUpdateAt) + OVERDUE_AFTER_MS;

function largeGauge(def) {
  const g = data.gauges[def.key];
  const [tone, words] = isOverdue(g) ? ["overdue", "Update overdue"] : STATES[g.status];
  const rangeText = `${fmt(g.low, def.decimals)}–${fmt(g.high, def.decimals)}`;
  const label = `${def.title}: ${fmt(g.value, def.decimals)} ${def.unit}. ${words}. Usual range ${fmt(g.low, def.decimals)} to ${fmt(g.high, def.decimals)}.`;
  return `<article class="gauge">
    ${dial(g, { id: def.key, label, unit: def.unit, decimals: def.decimals })}
    <h3>${def.title}</h3>
    <p class="state"><span class="lamp ${tone}"></span>${words}</p>
    <p class="detail">Usual for ${DAYS[g.weekday]}: <span class="range">${rangeText}</span></p>
    <p class="detail">${shortDate(g.date)}, as of ${clock(g.time)}</p>
  </article>`;
}

function weekdayGauge(g, { prefix, unit, decimals = 0 }) {
  const [tone, words] = STATES[g.status];
  const name = DAYS[g.weekday];
  const rangeText = `${fmt(g.low, decimals)}–${fmt(g.high, decimals)}`;
  const label = `${name}, ${shortDate(g.date)}: ${fmt(g.value, decimals)} ${unit}. ${words}. Usual range ${fmt(g.low, decimals)} to ${fmt(g.high, decimals)}.`;
  return `<article class="gauge">
    ${dial(g, { id: `${prefix}${g.weekday}`, label, small: true, decimals })}
    <h3>${name}</h3>
    <p class="state"><span class="lamp ${tone}"></span>${tone === "ok" ? "In range" : words}</p>
    <p class="detail">Usual <span class="range">${rangeText}</span></p>
    <p class="detail">${shortDate(g.date)}</p>
  </article>`;
}

function summary() {
  const today = GAUGES.map((d) => data.gauges[d.key]);
  const n = today.length;
  const overdue = today.filter(isOverdue).length;
  if (overdue) return `${overdue} of ${n} readings overdue`;
  const off = today.filter((g) => g.status !== "ok").length;
  return off ? `${off} of ${n} gauges outside the usual range` : `All ${n} main gauges in the usual range`;
}

function render() {
  $("summary").textContent = summary();
  $("cluster").innerHTML = GAUGES.map(largeGauge).join("");
  $("week-completed").innerHTML = data.week.samplesCompleted
    .map((g) => weekdayGauge(g, { prefix: "comp", unit: "samples per day", decimals: 0 }))
    .join("");
  $("week-time").innerHTML = data.week.processingTime
    .map((g) => weekdayGauge(g, { prefix: "time", unit: "days", decimals: 1 }))
    .join("");
  $("note").textContent =
    `${data.sample ? "Sample data, not real lab results. " : ""}` +
    `Usual ranges come from the same weekday and time over the past ${data.historyWeeks} weeks. ` +
    `Times are ${data.timezone.replaceAll("_", " ")}.`;
  $("weekdays-completed").hidden = $("weekdays-time").hidden = $("footer").hidden = false;
  document.body.getBoundingClientRect();
  for (const n of document.querySelectorAll(".needle")) {
    n.style.transform = `rotate(${n.dataset.to}deg)`;
    shown.set(n.dataset.id, n.dataset.to);
  }
}

async function load() {
  try {
    const response = await fetch(`data.json?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    data = await response.json();
    render();
  } catch (error) {
    console.error(error);
    $("summary").textContent = data
      ? "Can't reach the latest readings. Showing the last ones loaded."
      : "Can't load the readings. Trying again in 5 minutes.";
  }
}

load();
setInterval(load, CHECK_EVERY_MS);
