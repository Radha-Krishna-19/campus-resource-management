const request = require("supertest");
const express = require("express");
const { createObservability } = require("../../src/observability");

const TOKEN = "a-metrics-token-of-24-chars-or-more";

function build(options = {}) {
  const observe = createObservability({ token: TOKEN, ...options });
  const app = express();
  app.use(observe.measure);
  app.use("/api", observe.router);
  const bookings = express.Router();
  bookings.get("/:id", (req, res) => res.json({ id: req.params.id }));
  bookings.get("/", (req, res) => res.status(500).json({ message: "boom" }));
  app.use("/api/bookings", bookings);
  return app;
}
const scrape = (app, auth = `Bearer ${TOKEN}`) =>
  request(app).get("/api/metrics").set("Authorization", auth);

describe("metrics endpoint", () => {
  test("refuses without the right token", async () => {
    const app = build();
    expect((await request(app).get("/api/metrics")).status).toBe(401);
    expect((await scrape(app, "Bearer wrong")).status).toBe(401);
  });

  test("refuses everybody when no token is configured", async () => {
    const app = build({ token: "" });
    expect((await request(app).get("/api/metrics").set("Authorization", "Bearer ")).status).toBe(401);
  });

  test("a too-short token is not accepted", async () => {
    const app = build({ token: "short" });
    expect((await scrape(app, "Bearer short")).status).toBe(401);
  });

  test("counts by route TEMPLATE, never by the real id", async () => {
    const app = build();
    await request(app).get("/api/bookings/6650f1c2a1b2c3d4e5f60718");
    await request(app).get("/api/bookings/6650f1c2a1b2c3d4e5f60719");
    const text = (await scrape(app)).text;
    expect(text).toContain('crm_http_requests_total{method="GET",route="/api/bookings/:id",status="200"} 2');
    expect(text).not.toContain("6650f1c2");
  });

  test("records server errors and unknown paths with few labels", async () => {
    const app = build();
    await request(app).get("/api/bookings");
    await request(app).get("/api/nothing-here-123");
    const text = (await scrape(app)).text;
    expect(text).toMatch(/route="\/api\/bookings\/",status="500"\} 1/);
    expect(text).toContain('route="unmatched",status="404"');
    expect(text).not.toContain("nothing-here");
  });

  test("monitoring calls are not counted", async () => {
    const app = build();
    await scrape(app);
    const text = (await scrape(app)).text;
    expect(text).not.toContain('route="/api/metrics"');
  });

  test("bookings gauge shows counts per status", async () => {
    const app = build({ countBookings: async () => ({ pending: 3, approved: 5 }) });
    const text = (await scrape(app)).text;
    expect(text).toContain('crm_bookings{status="pending"} 3');
    expect(text).toContain('crm_bookings{status="approved"} 5');
  });
});

describe("health endpoint", () => {
  test("503 while the database is down, 200 when it is up", async () => {
    let up = false;
    const app = build({ databaseUp: () => up });
    expect((await request(app).get("/api/health")).status).toBe(503);
    up = true;
    const ok = await request(app).get("/api/health");
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ status: "ok" });
  });
});
