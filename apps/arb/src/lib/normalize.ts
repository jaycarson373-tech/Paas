/**
 * Funding normalization. Venues settle on different clocks (1h, 4h, 8h...). A raw rate is "per settlement".
 * Everything in this app is compared PER HOUR: hourly = raw / intervalHours.
 */
export const HOURS_PER_YEAR = 24 * 365;

export function toHourly(rawRate: number, intervalHours: number): number {
  if (!Number.isFinite(rawRate)) return NaN;
  if (!Number.isFinite(intervalHours) || intervalHours <= 0) throw new Error(`invalid funding interval: ${intervalHours}`);
  return rawRate / intervalHours;
}

export const fromHourly = (hourly: number, intervalHours: number) => hourly * intervalHours;
export const hourlyToApr = (hourly: number) => hourly * HOURS_PER_YEAR;
export const aprToHourly = (apr: number) => apr / HOURS_PER_YEAR;

/**
 * What a naive scanner reports: the difference of RAW rates across venues with different clocks.
 * Kept only so the UI and tests can show how wrong it is.
 */
export const naiveRawSpread = (a: { raw: number }, b: { raw: number }) => a.raw - b.raw;
