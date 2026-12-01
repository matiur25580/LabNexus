import { beforeAll, afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { app } from "../src/app.js";
import { UserModel } from "../src/models/User.js";
import { OrganizationModel } from "../src/models/Organization.js";
import { MembershipModel } from "../src/models/Membership.js";
import { RefreshSessionModel } from "../src/models/RefreshSession.js";

const origin = "http://localhost:5173";
let firstUserToken = "";
let firstUserCookie = "";
let firstOrganizationId = "";
let ownerMembershipId = "";
let secondUserToken = "";

describe("identity and laboratory tenant access", () => {
  beforeAll(async () => {
    await mongoose.connect(process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/labnexus_test");
    await mongoose.connection.dropDatabase();
    await Promise.all([UserModel.init(), OrganizationModel.init(), MembershipModel.init(), RefreshSessionModel.init()]);
  });
  afterAll(async () => { await mongoose.disconnect(); });

  it("registers an individual and issues a safe profile plus HttpOnly refresh cookie", async () => {
    const response = await request(app).post("/api/v1/auth/register").send({
      name: "Avery Researcher", email: "avery@example.test", password: "A-strong-test-password-2026"
    });
    expect(response.status).toBe(201);
    expect(response.body.accessToken).toBeTypeOf("string");
    expect(response.body.user.email).toBe("avery@example.test");
    expect(response.body.user.passwordHash).toBeUndefined();
    const setCookie = response.headers["set-cookie"]?.[0] ?? "";
    expect(setCookie).toContain("HttpOnly");
    firstUserToken = response.body.accessToken;
    firstUserCookie = setCookie.split(";")[0] ?? "";
  });

  it("rejects duplicate normalized emails and weak passwords", async () => {
    const duplicate = await request(app).post("/api/v1/auth/register").send({
      name: "Avery Duplicate", email: "AVERY@example.test", password: "A-strong-test-password-2026"
    });
    expect(duplicate.status).toBe(409);
    const weak = await request(app).post("/api/v1/auth/register").send({
      name: "Weak Password", email: "weak@example.test", password: "short"
    });
    expect(weak.status).toBe(400);
  });

  it("creates an owner workspace and enforces tenant membership", async () => {
    const created = await request(app).post("/api/v1/organizations")
      .set("Authorization", `Bearer ${firstUserToken}`)
      .send({ name: "Northstar Research Labs", slug: "northstar-research" });
    expect(created.status).toBe(201);
    firstOrganizationId = created.body.organization.id;
    const members = await request(app).get(`/api/v1/organizations/${firstOrganizationId}/members`)
      .set("Authorization", `Bearer ${firstUserToken}`);
    expect(members.status).toBe(200);
    expect(members.body.members[0].role).toBe("owner");
    ownerMembershipId = members.body.members[0].id;

    const second = await request(app).post("/api/v1/auth/register").send({
      name: "Morgan Analyst", email: "morgan@example.test", password: "Another-strong-password-2026"
    });
    secondUserToken = second.body.accessToken;
    const forbidden = await request(app).get(`/api/v1/organizations/${firstOrganizationId}`)
      .set("Authorization", `Bearer ${secondUserToken}`);
    expect(forbidden.status).toBe(404);
    const invalidId = await request(app).get("/api/v1/organizations/not-an-object-id")
      .set("Authorization", `Bearer ${firstUserToken}`);
    expect(invalidId.status).toBe(404);
    const selfSuspend = await request(app).patch(`/api/v1/organizations/${firstOrganizationId}/members/${ownerMembershipId}/suspend`)
      .set("Authorization", `Bearer ${firstUserToken}`);
    expect(selfSuspend.status).toBe(409);
    expect(selfSuspend.body.error.code).toBe("SELF_SUSPENSION_NOT_ALLOWED");

    const addOwner = await request(app).post(`/api/v1/organizations/${firstOrganizationId}/members`)
      .set("Authorization", `Bearer ${firstUserToken}`)
      .send({ email: "morgan@example.test", role: "owner" });
    expect(addOwner.status).toBe(201);
    const otherOwnerId = addOwner.body.membership.id;
    const suspendOwner = await request(app).patch(`/api/v1/organizations/${firstOrganizationId}/members/${otherOwnerId}/suspend`)
      .set("Authorization", `Bearer ${firstUserToken}`);
    expect(suspendOwner.status).toBe(409);
    expect(suspendOwner.body.error.code).toBe("OWNER_TRANSFER_REQUIRED");
  });

  it("allows an owner to add an existing account and prevents duplicate memberships", async () => {
    const third = await request(app).post("/api/v1/auth/register").send({
      name: "Casey Technician", email: "casey@example.test", password: "A-third-strong-password-2026"
    });
    const add = () => request(app).post(`/api/v1/organizations/${firstOrganizationId}/members`)
      .set("Authorization", `Bearer ${firstUserToken}`)
      .send({ email: "casey@example.test", role: "technician" });
    const created = await add();
    expect(created.status).toBe(201);
    const duplicate = await add();
    expect(duplicate.status).toBe(409);
    const memberAccess = await request(app).get(`/api/v1/organizations/${firstOrganizationId}`)
      .set("Authorization", `Bearer ${secondUserToken}`);
    expect(memberAccess.status).toBe(200);
    expect(third.body.user.email).toBe("casey@example.test");
  });

  it("rotates refresh tokens and revokes the family on reuse", async () => {
    const rotated = await request(app).post("/api/v1/auth/refresh")
      .set("Origin", origin).set("Cookie", firstUserCookie);
    expect(rotated.status).toBe(200);
    const newCookie = (rotated.headers["set-cookie"]?.[0] ?? "").split(";")[0] ?? "";
    const replay = await request(app).post("/api/v1/auth/refresh")
      .set("Origin", origin).set("Cookie", firstUserCookie);
    expect(replay.status).toBe(401);
    const afterReuse = await request(app).post("/api/v1/auth/refresh")
      .set("Origin", origin).set("Cookie", newCookie);
    expect(afterReuse.status).toBe(401);
  });

  it("requires authentication and rejects untrusted cookie origins", async () => {
    const anonymous = await request(app).get(`/api/v1/organizations/${firstOrganizationId}`);
    expect(anonymous.status).toBe(401);
    const untrusted = await request(app).post("/api/v1/auth/logout").set("Origin", "https://attacker.example");
    expect(untrusted.status).toBe(403);
  });
});
