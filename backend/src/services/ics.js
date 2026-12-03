// Builds an iCalendar (.ics) file so approved bookings can be added to Google/Outlook/Apple Calendar.
// Rules from RFC 5545: CRLF line ends, text escaping, lines folded at 75 bytes, times in UTC.
const crypto = require("crypto");

const escapeText = (s) =>
  String(s ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");

const stamp = (d) => new Date(d).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

// Lines longer than 75 bytes continue on the next line, which starts with one space.
function fold(line) {
  const out = [];
  let rest = line;
  while (Buffer.byteLength(rest) > 75) {
    let cut = 75;
    while (Buffer.byteLength(rest.slice(0, cut)) > 75) cut -= 1;
    out.push(rest.slice(0, cut));
    rest = ` ${rest.slice(cut)}`;
  }
  out.push(rest);
  return out.join("\r\n");
}

function buildCalendar(bookings, { now = new Date(), name = "Campus bookings" } = {}) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Campus Resource Manager//Bookings//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeText(name)}`
  ];
  for (const b of bookings) {
    const id = String(b._id ?? crypto.createHash("sha1").update(`${b.hall}${b.startTime}`).digest("hex"));
    lines.push(
      "BEGIN:VEVENT",
      `UID:${id}@campus-resource-manager`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${stamp(b.startTime)}`,
      `DTEND:${stamp(b.endTime)}`,
      `SUMMARY:${escapeText(b.eventTitle)}`,
      `LOCATION:${escapeText(b.hall)}`,
      `DESCRIPTION:${escapeText(`Faculty: ${b.facultyName ?? ""}`)}`,
      "STATUS:CONFIRMED",
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

module.exports = { buildCalendar, escapeText, fold };
