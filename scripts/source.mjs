// SAMPLE DATA. To connect the real source, replace the body of `read` and keep
// its inputs and return value. `date` is YYYY-MM-DD and `time` is HH:MM, both in
// the lab's timezone. Return a number: the reading as of that moment.
import { weekday } from "./time.mjs";

const TYPICAL_DAY = [120, 480, 455, 440, 430, 405, 185]; // Sunday first
const TYPICAL_DAYS_TO_PROCESS = [2.6, 2.2, 2.0, 1.9, 2.0, 2.1, 2.5]; // Sunday first
const SHARE_BY_TIME = { "08:00": 0.22, "13:00": 0.64, "18:00": 1 };

function random(seed) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const wobble = (seed, size) => 1 + (random(`${seed}a`) + random(`${seed}b`) - 1) * size;

const expected = (date) => TYPICAL_DAY[weekday(date)] * wobble(`${date}expected`, 0.12);

function received(date, time) {
  const unusual = random(`${date}unusual`) < 0.12 ? 0.68 : 1;
  const share = SHARE_BY_TIME[time] ?? 1;
  return expected(date) * share * unusual * wobble(`${date}${time}received`, 0.12);
}

export async function read(metric, { date, time }) {
  switch (metric) {
    case "samplesExpected":
      return Math.round(expected(date));
    case "samplesReceived":
      return Math.round(received(date, time));
    case "samplesCompleted":
      return Math.round(received(date, time) * 0.94 * wobble(`${date}${time}completed`, 0.1));
    case "processingTime": {
      const slow = random(`${date}slow`) < 0.12 ? 1.38 : 1;
      return Number(
        (TYPICAL_DAYS_TO_PROCESS[weekday(date)] * slow * wobble(`${date}${time}days`, 0.14)).toFixed(1),
      );
    }
    default:
      throw new Error(`Unknown metric: ${metric}`);
  }
}

export const isSampleData = true;
