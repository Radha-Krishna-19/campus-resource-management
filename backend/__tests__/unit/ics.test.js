const request = require("supertest");
const express = require("express");
const { buildCalendar, escapeText, fold } = require("../../src/services/ics");

const NOW = new Date("2026-12-03T00:00:00Z");
const booking = {
  _id: "abc123",
  eventTitle: "Tech Fest, Day 1; opening",
  hall: "Main Auditorium",
  facultyName: "Dr. Rao",
  startTime: new Date("2026-12-10T04:30:00Z"),
  endTime: new Date("2026-12-10T07:00:00Z")
};

describe("calendar file", () => {
  test("has the required structure, UTC times and CRLF line ends", () => {
    const text = buildCalendar([booking], { now: NOW });
    expect(text.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(text.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(text).toContain("DTSTART:20261210T043000Z");
    expect(text).toContain("DTEND:20261210T070000Z");
    expect(text).toContain("UID:abc123@campus-resource-manager");
    expect(text).not.toMatch(/[^\r]\n/); // every newline is part of CRLF
  });

  test("escapes commas, semicolons and newlines in text", () => {
    expect(escapeText("a,b;c\nd\\e")).toBe("a\\,b\;c\\nd\\\\e");
    expect(buildCalendar([booking], { now: NOW })).toContain("SUMMARY:Tech Fest\\, Day 1\; opening");
  });

  test("a title cannot inject extra calendar lines", () => {
    const evil = { ...booking, eventTitle: "x\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nSUMMARY:fake" };
    const text = buildCalendar([evil], { now: NOW });
    const starts = text.split("\r\n").filter((l) => l === "BEGIN:VEVENT");
    expect(starts).toHaveLength(1); // the text is escaped onto one line, never a new line
  });

  test("long lines are folded at 75 bytes", () => {
    const long = buildCalendar([{ ...booking, eventTitle: "T".repeat(300) }], { now: NOW });
    for (const line of long.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    expect(fold("A".repeat(80)).split("\r\n")[1].startsWith(" ")).toBe(true);
  });

  test("no bookings still gives a valid, empty calendar", () => {
    const text = buildCalendar([], { now: NOW });
    expect(text).not.toContain("VEVENT");
    expect(text).toContain("END:VCALENDAR");
  });
});

describe("GET /bookings/my/calendar.ics", () => {
  test("returns only the coordinator's approved bookings as a downloadable file", async () => {
    jest.resetModules();
    const find = jest.fn(() => ({ sort: () => ({ lean: async () => [booking] }) }));
    jest.doMock("../../src/models/booking", () => ({ find }));
    jest.doMock("../../src/models/Room", () => ({}));
    jest.doMock("../../src/controllers/auditLogController", () => ({ createLog: jest.fn() }));
    jest.doMock("@google/genai", () => ({ GoogleGenAI: jest.fn() }));
    const { getMyCalendar } = require("../../src/controllers/bookingController");
    const app = express();
    app.get("/cal", (req, res, next) => {
      req.session = { user: { userId: "u1" } };
      next();
    }, getMyCalendar);
    const res = await request(app).get("/cal");
    expect(find).toHaveBeenCalledWith({ coordinator: "u1", status: "approved" });
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch("text/calendar");
    expect(res.headers["content-disposition"]).toContain("my-bookings.ics");
    expect(res.text).toContain("SUMMARY:Tech Fest");
  });
});
