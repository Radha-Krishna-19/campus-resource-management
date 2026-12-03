import { summarizeBookings } from "../src/lib/bookingSummary";

const at = (d) => new Date(d).toISOString();
const now = new Date("2026-12-03T10:00:00Z");

describe("summarizeBookings", () => {
  test("empty list gives zeros and no next event", () => {
    expect(summarizeBookings([], now)).toEqual({ pending: 0, approved: 0, rejected: 0, cancelled: 0, total: 0, next: null });
  });

  test("counts each status and ignores unknown ones", () => {
    const r = summarizeBookings([
      { status: "pending", startTime: at("2026-12-05") },
      { status: "approved", startTime: at("2026-12-06") },
      { status: "rejected", startTime: at("2026-12-07") },
      { status: "weird", startTime: at("2026-12-08") },
    ], now);
    expect([r.pending, r.approved, r.rejected, r.total]).toEqual([1, 1, 1, 4]);
  });

  test("next is the earliest approved event that has not started", () => {
    const r = summarizeBookings([
      { _id: "past", status: "approved", startTime: at("2026-12-01") },
      { _id: "later", status: "approved", startTime: at("2026-12-09") },
      { _id: "soon", status: "approved", startTime: at("2026-12-04") },
      { _id: "pend", status: "pending", startTime: at("2026-12-03T11:00:00Z") },
    ], now);
    expect(r.next._id).toBe("soon");
  });
});
