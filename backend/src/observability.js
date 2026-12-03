// Health check and Prometheus metrics. Numbers describe the system, never people:
// routes are labelled by TEMPLATE (/api/bookings/:id), never by the real id.
const crypto = require("crypto");
const express = require("express");
const mongoose = require("mongoose");
const client = require("prom-client");

function createObservability({
  token = process.env.METRICS_TOKEN,
  countBookings,
  databaseUp = () => mongoose.connection.readyState === 1
} = {}) {
  const registry = new client.Registry();
  const requests = new client.Counter({
    name: "crm_http_requests_total",
    help: "Answers sent, by method, route template and status",
    labelNames: ["method", "route", "status"],
    registers: [registry]
  });
  const seconds = new client.Histogram({
    name: "crm_http_request_duration_seconds",
    help: "How long requests took",
    labelNames: ["route"],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
    registers: [registry]
  });
  new client.Gauge({
    name: "crm_bookings",
    help: "Bookings by status right now",
    labelNames: ["status"],
    registers: [registry],
    async collect() {
      if (!countBookings) return;
      this.reset();
      for (const [status, n] of Object.entries(await countBookings())) this.set({ status }, n);
    }
  });

  function routeLabel(req) {
    if (req.route) return `${req.baseUrl || ""}${req.route.path}`;
    return req.originalUrl.startsWith("/api") ? "unmatched" : "other"; // keeps labels few
  }

  function measure(req, res, next) {
    const stop = seconds.startTimer();
    res.on("finish", () => {
      const route = routeLabel(req);
      if (route === "/api/health" || route === "/api/metrics") return;
      requests.inc({ method: req.method, route, status: String(res.statusCode) });
      stop({ route });
    });
    next();
  }

  function allowed(header) {
    if (!token || token.length < 24) return false; // no token set = nobody gets in
    const given = Buffer.from((header || "").replace(/^Bearer /, ""));
    const want = Buffer.from(token);
    return given.length === want.length && crypto.timingSafeEqual(given, want);
  }

  const router = express.Router();
  router.get("/health", (req, res) => {
    const up = databaseUp();
    res.status(up ? 200 : 503).json({ status: up ? "ok" : "database unavailable" });
  });
  router.get("/metrics", async (req, res) => {
    if (!allowed(req.get("authorization"))) return res.status(401).json({ message: "Unauthorized" });
    res.set("Content-Type", registry.contentType).send(await registry.metrics());
  });

  return { measure, router, registry };
}

module.exports = { createObservability };
