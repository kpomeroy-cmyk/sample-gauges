const median = (values) => {
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// Median and median deviation, so one unusual week does not widen the range.
export function rangeFromHistory(history, settings, decimals = 0) {
  if (history.length < 4) throw new Error("At least 4 past readings are needed to set a range");
  const mid = median(history);
  const deviation = 1.4826 * median(history.map((v) => Math.abs(v - mid)));
  const unit = Math.max(deviation, (mid * settings.minimumSpreadPercent) / 100, decimals ? 0.1 : 0.5);
  const at = (n) => Math.max(0, Number((mid + n * unit).toFixed(decimals)));
  return {
    low: at(-settings.expectedSpread),
    high: at(settings.expectedSpread),
    warnLow: at(-settings.warningSpread),
    warnHigh: at(settings.warningSpread),
  };
}

export function statusOf(value, r) {
  if (value < r.warnLow) return "low";
  if (value > r.warnHigh) return "high";
  if (value < r.low) return "near-low";
  if (value > r.high) return "near-high";
  return "ok";
}
