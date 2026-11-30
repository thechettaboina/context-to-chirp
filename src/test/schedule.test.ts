import { describe, expect, it } from "vitest";
import { buildDaySlots, istTimeLabel } from "@/lib/schedule";

describe("buildDaySlots", () => {
  const slots = buildDaySlots("2026-12-01", 4);
  it("makes 48 posts a day", () => expect(slots).toHaveLength(48));
  it("keeps every post between 12 PM and 12 AM IST", () => {
    const start = Date.parse("2026-12-01T12:00:00+05:30");
    const end = Date.parse("2026-12-02T00:00:00+05:30");
    for (const s of slots) {
      expect(s.at.getTime()).toBeGreaterThanOrEqual(start);
      expect(s.at.getTime()).toBeLessThan(end);
    }
  });
  it("posts 4 times in every hour", () => {
    const perHour = new Map<number, number>();
    for (const s of slots) {
      const h = new Date(s.at.getTime() + 330 * 60_000).getUTCHours();
      perHour.set(h, (perHour.get(h) ?? 0) + 1);
    }
    expect([...perHour.values()]).toEqual(Array(12).fill(4));
  });
  it("gives each of the 4 sets 12 posts", () => {
    const counts = [0, 0, 0, 0];
    for (const s of slots) counts[s.categoryIndex]! += 1;
    expect(counts).toEqual([12, 12, 12, 12]);
  });
  it("labels times in IST", () => expect(istTimeLabel("2026-12-01T06:30:00Z")).toBe("12:00 PM"));
});
