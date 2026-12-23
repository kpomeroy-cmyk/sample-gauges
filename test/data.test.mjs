import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { buildData } from "../scripts/build-data.mjs";
import { rangeFromHistory, statusOf } from "../scripts/ranges.mjs";
import { latestSlot, nextSlot, toInstant } from "../scripts/time.mjs";

const settings = JSON.parse(await readFile(new URL("../settings.json", import.meta.url), "utf8"));
const tz = "America/Chicago";
const three = ["08:00", "13:00", "18:00"];

test("range follows history and ignores one unusual week", () => {
  const usual = [100, 104, 96, 102, 98, 101, 99, 103];
  const a = rangeFromHistory(usual, settings);
  const b = rangeFromHistory([...usual, 20], settings);
  assert.ok(a.low < 96 && a.high > 104);
  assert.ok(Math.abs(a.low - b.low) <= 3);
});

test("identical history still gives a usable range", () => {
  const r = rangeFromHistory([100, 100, 100, 100], settings);
  assert.ok(r.warnLow < r.low && r.low < 100 && r.high > 100 && r.warnHigh > r.high);
});

test("too little history is an error", () => {
  assert.throws(() => rangeFromHistory([1, 2, 3], settings));
});

test("status at each boundary", () => {
  const r = { warnLow: 70, low: 80, high: 120, warnHigh: 130 };
  const seen = [69, 70, 79, 80, 120, 121, 130, 131].map((v) => statusOf(v, r));
  assert.deepEqual(seen, ["low", "near-low", "near-low", "ok", "ok", "near-high", "near-high", "high"]);
});

test("slots roll over midnight in the lab's timezone", () => {
  assert.deepEqual(latestSlot(new Date("2026-12-23T20:00:00Z"), three, tz), { date: "2026-12-23", time: "13:00" });
  assert.deepEqual(latestSlot(new Date("2026-12-23T11:00:00Z"), three, tz), { date: "2026-12-22", time: "18:00" });
  assert.deepEqual(nextSlot({ date: "2026-12-31", time: "18:00" }, three), { date: "2027-01-01", time: "08:00" });
});

test("slot times respect daylight saving", () => {
  assert.equal(toInstant("2026-07-01", "08:00", tz).toISOString(), "2026-07-01T13:00:00.000Z");
  assert.equal(toInstant("2026-12-01", "08:00", tz).toISOString(), "2026-12-01T14:00:00.000Z");
  assert.equal(toInstant("2026-03-08", "08:00", tz).toISOString(), "2026-03-08T13:00:00.000Z");
});

test("decimal ranges work for processing time in days", () => {
  const r = rangeFromHistory([2.0, 2.1, 1.9, 2.0, 2.2, 1.8], settings, 1);
  assert.ok(r.warnLow < r.low && r.low < 2.0 && r.high > 2.0 && r.warnHigh > r.high);
});

test("three readings a day for three gauges, one for expected", async () => {
  const seen = {
    samplesExpected: new Set(),
    samplesReceived: new Set(),
    samplesCompleted: new Set(),
    processingTime: new Set(),
  };
  for (let h = 12; h < 30; h++) {
    const { gauges } = await buildData(new Date(Date.UTC(2026, 11, 23, h, 30)), settings);
    for (const k in seen) if (gauges[k].date === "2026-12-23") seen[k].add(gauges[k].time);
  }
  assert.deepEqual(Object.values(seen).map((s) => s.size), [1, 3, 3, 3]);
});

test("both weekday rows have each weekday once, Monday first", async () => {
  const { week } = await buildData(new Date("2026-12-23T20:00:00Z"), settings);
  assert.deepEqual(week.samplesCompleted.map((d) => d.weekday), [1, 2, 3, 4, 5, 6, 0]);
  assert.deepEqual(week.processingTime.map((d) => d.weekday), [1, 2, 3, 4, 5, 6, 0]);
});
