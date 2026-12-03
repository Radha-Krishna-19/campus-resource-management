const request = require("supertest");
const express = require("express");

jest.mock("../../src/models/user");
jest.mock("../../src/controllers/auditLogController", () => ({ createLog: jest.fn(), getAuditLogs: jest.fn() }));
jest.mock("bcrypt", () => ({ hash: jest.fn().mockResolvedValue("hashed"), compare: jest.fn() }));

const User = require("../../src/models/user");
const { MAX_PENDING_ADMIN_REQUESTS } = require("../../src/controllers/authController");
const authRoutes = require("../../src/routes/auth");

const app = express();
app.use(express.json());
app.use("/api/auth", authRoutes);

const body = { username: "newperson", password: "secret123", role: "admin" };

describe("POST /api/auth/admin/request", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    User.countDocuments = jest.fn().mockResolvedValue(0);
    User.findOne = jest.fn().mockResolvedValue(null);
    User.create = jest.fn().mockImplementation(async (u) => ({ _id: "u1", ...u }));
  });

  it("creates a disabled admin that must be approved", async () => {
    const res = await request(app).post("/api/auth/admin/request").send(body);
    expect(res.status).toBe(201);
    expect(User.create).toHaveBeenCalledWith(expect.objectContaining({ role: "admin", status: "disabled" }));
  });

  it("never creates an active coordinator, even if the body asks for one", async () => {
    const res = await request(app).post("/api/auth/admin/request").send({ ...body, role: "coordinator" });
    expect(res.status).toBe(201);
    const created = User.create.mock.calls[0][0];
    expect(created.role).toBe("admin");
    expect(created.status).toBe("disabled");
  });

  it("refuses new requests once the pending queue is full", async () => {
    User.countDocuments.mockResolvedValue(MAX_PENDING_ADMIN_REQUESTS);
    const res = await request(app).post("/api/auth/admin/request").send(body);
    expect(res.status).toBe(429);
    expect(User.create).not.toHaveBeenCalled();
  });

  it("counts only pending admin accounts against the cap", async () => {
    await request(app).post("/api/auth/admin/request").send(body);
    expect(User.countDocuments).toHaveBeenCalledWith({ role: "admin", status: "disabled" });
  });
});
