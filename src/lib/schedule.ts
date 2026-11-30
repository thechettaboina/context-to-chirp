// Pure scheduling helpers. Posting window: 12:00–23:59 IST, 4 posts per hour.
export const IST_OFFSET_MIN = 330;
export const WINDOW_START_HOUR = 12;
export const WINDOW_END_HOUR = 24; // exclusive
export const POSTS_PER_HOUR = 4;
export const POSTS_PER_DAY = (WINDOW_END_HOUR - WINDOW_START_HOUR) * POSTS_PER_HOUR; // 48

export function istToday(now: Date = new Date()): string {
  const ist = new Date(now.getTime() + IST_OFFSET_MIN * 60_000);
  return ist.toISOString().slice(0, 10);
}

export function istTimeLabel(iso: string): string {
  const d = new Date(new Date(iso).getTime() + IST_OFFSET_MIN * 60_000);
  let h = d.getUTCHours();
  const m = String(d.getUTCMinutes()).padStart(2, "0");
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${m} ${ampm}`;
}

export type Slot = { at: Date; categoryIndex: number };

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = a[i]!;
    a[i] = a[j]!;
    a[j] = t;
  }
  return a;
}

/** Builds 48 slots for an IST day: each hour 12–23 gets 4 posts, one in each quarter hour at a random minute. */
export function buildDaySlots(day: string, categoryCount: number, rand: () => number = Math.random): Slot[] {
  if (categoryCount < 1) return [];
  const [y, mo, d] = day.split("-").map(Number) as [number, number, number];
  const assignments = Array.from({ length: POSTS_PER_DAY }, (_, i) => i % categoryCount);
  const slots: Slot[] = [];
  for (let h = WINDOW_START_HOUR; h < WINDOW_END_HOUR; h++) {
    const hourIdx = h - WINDOW_START_HOUR;
    const cats = shuffle(assignments.slice(hourIdx * POSTS_PER_HOUR, (hourIdx + 1) * POSTS_PER_HOUR), rand);
    cats.forEach((c, q) => {
      const minute = q * 15 + Math.floor(rand() * 15);
      const utc = Date.UTC(y, mo - 1, d, h, minute) - IST_OFFSET_MIN * 60_000;
      slots.push({ at: new Date(utc), categoryIndex: c });
    });
  }
  return slots;
}
