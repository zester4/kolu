import type { DashboardRange } from "@/lib/dashboard/types";
import { addDays, startOfDay, wallClock } from "@/lib/dashboard/zone";

// The periods are days in the owner's time zone, so "today" starts at their midnight, not UTC's.
// Pure, so it is tested. "today" is one bucket per hour; "week" and "month" are one per day.
const DAYS: Record<Exclude<DashboardRange, "today">, number> = {
  month: 30,
  week: 7,
};

export function rangeStart(
  range: DashboardRange,
  now: Date,
  zone = "UTC"
): Date {
  const today = wallClock(now, zone).day;
  const day = range === "today" ? today : addDays(today, -(DAYS[range] - 1));
  return startOfDay(day, zone);
}

export function bucketLabels(
  range: DashboardRange,
  now: Date,
  zone = "UTC"
): { key: string; label: string }[] {
  const clock = wallClock(now, zone);
  if (range === "today") {
    return Array.from({ length: clock.hour + 1 }, (_, hour) => ({
      key: `${String(hour).padStart(2, "0")}`,
      label: `${String(hour).padStart(2, "0")}:00`,
    }));
  }
  const days = DAYS[range];
  return Array.from({ length: days }, (_, index) => {
    const iso = addDays(clock.day, index - (days - 1));
    return { key: iso, label: iso.slice(5) };
  });
}

// The period before the current one, of the same length. Used for the change figures.
export function previousWindow(
  range: DashboardRange,
  now: Date,
  zone = "UTC"
): { end: Date; start: Date } {
  const start = rangeStart(range, now, zone);
  const length = now.getTime() - start.getTime();
  return { end: new Date(start), start: new Date(start.getTime() - length) };
}
