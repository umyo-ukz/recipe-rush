export const DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export const MEAL_SLOTS = ["Breakfast", "Lunch", "Dinner"] as const;

export type MealSlot = (typeof MEAL_SLOTS)[number];

function toKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function fromKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

export function todayKey(): string {
  return toKey(new Date());
}

export function weekStartKey(date: Date = new Date()): string {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  const weekday = copy.getDay();
  copy.setDate(copy.getDate() + (weekday === 0 ? -6 : 1 - weekday));
  return toKey(copy);
}

export function addDays(key: string, days: number): string {
  const date = fromKey(key);
  date.setDate(date.getDate() + days);
  return toKey(date);
}

export function isWeekKey(value: string | null): value is string {
  if (value === null || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = fromKey(value);
  return toKey(date) === value && date.getDay() === 1;
}

export function weekRangeLabel(key: string): string {
  const start = fromKey(key);
  const end = fromKey(addDays(key, 6));
  const format = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  });
  return `${format.format(start)} – ${format.format(end)}, ${end.getFullYear()}`;
}

export function dayLabel(key: string, index: number): string {
  return new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(
    fromKey(addDays(key, index)),
  );
}

export function dayNumberLabel(key: string, index: number): string {
  return new Intl.DateTimeFormat(undefined, { day: "numeric" }).format(
    fromKey(addDays(key, index)),
  );
}
