import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { rangeFromHistory, statusOf } from "./ranges.mjs";
import { isSampleData, read } from "./source.mjs";
import { addDays, latestSlot, nextSlot, toInstant, weekday } from "./time.mjs";

const root = new URL("../", import.meta.url);
const DECIMALS = { processingTime: 1 };

async function reading(metric, slot, settings) {
  const weeks = Array.from({ length: settings.historyWeeks }, (_, i) => settings.historyWeeks - i);
  const history = await Promise.all(
    weeks.map((w) => read(metric, { ...slot, date: addDays(slot.date, -7 * w) }, settings)),
  );
  const value = await read(metric, slot, settings);
  const range = rangeFromHistory(history, settings, DECIMALS[metric] ?? 0);
  return { ...slot, weekday: weekday(slot.date), value, ...range, status: statusOf(value, range) };
}

async function weekFor(metric, latest, settings) {
  const times = settings.updateTimes[metric];
  const week = [latest];
  for (let back = 1; back < 7; back++) {
    week.push(await reading(metric, { date: addDays(latest.date, -back), time: times.at(-1) }, settings));
  }
  const mondayFirst = (d) => (d.weekday + 6) % 7;
  return week.sort((a, b) => mondayFirst(a) - mondayFirst(b));
}

export async function buildData(now, settings) {
  const tz = settings.timezone;
  const gauges = {};
  for (const [metric, times] of Object.entries(settings.updateTimes)) {
    const slot = latestSlot(now, times, tz);
    const next = nextSlot(slot, times);
    gauges[metric] = {
      ...(await reading(metric, slot, settings)),
      nextUpdateAt: toInstant(next.date, next.time, tz).toISOString(),
    };
  }

  const week = {
    samplesCompleted: await weekFor("samplesCompleted", gauges.samplesCompleted, settings),
    processingTime: await weekFor("processingTime", gauges.processingTime, settings),
  };

  return {
    sample: isSampleData,
    generatedAt: now.toISOString(),
    timezone: tz,
    historyWeeks: settings.historyWeeks,
    gauges,
    week,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const settings = JSON.parse(await readFile(new URL("settings.json", root), "utf8"));
  const now = process.env.NOW ? new Date(process.env.NOW) : new Date();
  await writeFile(new URL("site/data.json", root), JSON.stringify(await buildData(now, settings), null, 2));
}
