const DAY_MS = 86_400_000;

export const addDays = (date, n) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

export const weekday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();

export function localParts(instant, timeZone) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(instant).map((x) => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

export function toInstant(date, time, timeZone) {
  const wanted = Date.parse(`${date}T${time}:00Z`);
  let guess = wanted;
  // The second pass corrects the offset on days when the clocks change.
  for (let i = 0; i < 2; i++) {
    const seen = localParts(new Date(guess), timeZone);
    guess += wanted - Date.parse(`${seen.date}T${seen.time}:00Z`);
  }
  return new Date(guess);
}

export function latestSlot(now, times, timeZone) {
  const { date, time } = localParts(now, timeZone);
  const passed = times.filter((t) => t <= time);
  return passed.length
    ? { date, time: passed.at(-1) }
    : { date: addDays(date, -1), time: times.at(-1) };
}

export function nextSlot({ date, time }, times) {
  const later = times.find((t) => t > time);
  return later ? { date, time: later } : { date: addDays(date, 1), time: times[0] };
}
