// Turns a coordinator's booking list into the numbers shown on the dashboard.
// Pure function so it can be tested without a browser or an API.
export function summarizeBookings(bookings = [], now = new Date()) {
  const counts = { pending: 0, approved: 0, rejected: 0, cancelled: 0 };
  for (const b of bookings) {
    if (b && counts[b.status] !== undefined) counts[b.status] += 1;
  }
  const upcoming = bookings
    .filter((b) => b && b.status === "approved" && new Date(b.startTime) > now)
    .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
  return { ...counts, total: bookings.length, next: upcoming[0] || null };
}
