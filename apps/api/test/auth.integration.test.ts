import { beforeAll, afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { app } from "../src/app.js";
import { UserModel } from "../src/models/User.js";
import { OrganizationModel } from "../src/models/Organization.js";
import { MembershipModel } from "../src/models/Membership.js";
import { RefreshSessionModel } from "../src/models/RefreshSession.js";
import { LabSiteModel } from "../src/models/LabSite.js";
import { SampleModel } from "../src/models/Sample.js";
import { TestMethodVersionModel } from "../src/models/TestMethodVersion.js";
import { TestMethodReleaseModel } from "../src/models/TestMethodRelease.js";
import { TestOrderModel } from "../src/models/TestOrder.js";
import { TestResultModel } from "../src/models/TestResult.js";
import { TestResultReviewModel } from "../src/models/TestResultReview.js";
import { TestWorkflowEventModel } from "../src/models/TestWorkflowEvent.js";
import { LabEquipmentModel } from "../src/models/LabEquipment.js";
import { EquipmentEventModel } from "../src/models/EquipmentEvent.js";
import { QCControlLotModel } from "../src/models/QCControlLot.js";
import { QCRunModel } from "../src/models/QCRun.js";
import { QCReviewModel } from "../src/models/QCReview.js";
import { LabQualityEventModel } from "../src/models/LabQualityEvent.js";
import { SpecimenCustodyRecordModel } from "../src/models/SpecimenCustodyRecord.js";
import { SpecimenCustodyHandoffModel } from "../src/models/SpecimenCustodyHandoff.js";
import { SpecimenCustodyExceptionModel } from "../src/models/SpecimenCustodyException.js";
import { SpecimenCustodyExceptionDecisionModel } from "../src/models/SpecimenCustodyExceptionDecision.js";

const origin = "http://localhost:5173";
let firstUserToken = "";
let firstUserCookie = "";
let firstOrganizationId = "";
let ownerMembershipId = "";
let secondUserToken = "";
let thirdUserToken = "";

describe("identity and laboratory tenant access", () => {
  beforeAll(async () => {
    await mongoose.connect(process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/labnexus_test");
    await mongoose.connection.dropDatabase();
    await Promise.all([UserModel.init(), OrganizationModel.init(), MembershipModel.init(), RefreshSessionModel.init(), LabSiteModel.init(), SampleModel.init(), TestMethodVersionModel.init(), TestMethodReleaseModel.init(), TestOrderModel.init(), TestResultModel.init(), TestResultReviewModel.init(), TestWorkflowEventModel.init(), LabEquipmentModel.init(), EquipmentEventModel.init(), QCControlLotModel.init(), QCRunModel.init(), QCReviewModel.init(), LabQualityEventModel.init(), SpecimenCustodyRecordModel.init(), SpecimenCustodyHandoffModel.init(), SpecimenCustodyExceptionModel.init(), SpecimenCustodyExceptionDecisionModel.init()]);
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
    thirdUserToken = third.body.accessToken;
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

  it("enforces controlled method publication and independent result approval", async () => {
    const root = `/api/v1/organizations/${firstOrganizationId}`;
    const ownerAuth = { Authorization: `Bearer ${firstUserToken}` };
    const site = await request(app).post(root + "/lab-sites").set(ownerAuth).send({name:"M4 Test Lab",code:"M4-LAB"});
    expect(site.status).toBe(201);
    const sample = await request(app).post(root + "/samples").set(ownerAuth).send({
      siteId:site.body.site._id,accessionNumber:"M4-ACC-001",name:"Water sample M4",sampleType:"Water",condition:"acceptable"
    });
    expect(sample.status).toBe(201);
    const method = await request(app).post(root + "/test-methods").set(ownerAuth).send({
      methodCode:"PH-ELECTRODE",name:"pH by electrode",analyte:"pH",sampleTypes:["Water"],resultType:"numeric",
      unit:"pH",referenceRange:{min:6.5,max:8.5},procedureSummary:"Calibrate electrode and measure the sample at controlled temperature."
    });
    expect(method.status).toBe(201);
    const methodId = method.body.method._id as string;
    const selfPublish = await request(app).post(root + `/test-methods/${methodId}/publish`).set(ownerAuth).send({});
    expect(selfPublish.status).toBe(409);
    expect(selfPublish.body.error.code).toBe("MAKER_CHECKER_REQUIRED");
    const published = await request(app).post(root + `/test-methods/${methodId}/publish`).set("Authorization",`Bearer ${secondUserToken}`).send({});
    expect(published.status).toBe(201);
    const order = await request(app).post(root + "/test-orders").set(ownerAuth).send({
      siteId:site.body.site._id,sampleId:sample.body.sample._id,methodVersionId:methodId,orderNumber:"M4-ORDER-001",priority:"routine"
    });
    expect(order.status).toBe(201);
    const orderId = order.body.order._id as string;
    const started = await request(app).patch(root + `/test-orders/${orderId}/status`).set("Authorization",`Bearer ${thirdUserToken}`).send({status:"in_progress"});
    expect(started.status).toBe(200);
    const result = await request(app).post(root + `/test-orders/${orderId}/results`).set(ownerAuth).send({value:7.2,unit:"pH",notes:"Fictional quality-control result"});
    expect(result.status).toBe(201);
    const resultId = result.body.result._id as string;
    const selfReview = await request(app).post(root + `/test-results/${resultId}/review`).set(ownerAuth).send({decision:"approved"});
    expect(selfReview.status).toBe(409);
    expect(selfReview.body.error.code).toBe("MAKER_CHECKER_REQUIRED");
    const technicianReview = await request(app).post(root + `/test-results/${resultId}/review`).set("Authorization",`Bearer ${thirdUserToken}`).send({decision:"approved"});
    expect(technicianReview.status).toBe(403);
    const approved = await request(app).post(root + `/test-results/${resultId}/review`).set("Authorization",`Bearer ${secondUserToken}`).send({decision:"approved"});
    expect(approved.status).toBe(201);
    const results = await request(app).get(root + `/test-orders/${orderId}/results`).set(ownerAuth);
    expect(results.status).toBe(200);
    expect(results.body.results[0].review.decision).toBe("approved");
    const events = await request(app).get(root + `/test-orders/${orderId}/events`).set(ownerAuth);
    expect(events.status).toBe(200);
    expect(events.body.events.map((item:{eventType:string})=>item.eventType)).toEqual(expect.arrayContaining(["test_order_created","test_order_started","result_submitted","result_approved"]));
    const completed = await request(app).get(root + `/test-orders?status=completed`).set(ownerAuth);
    expect(completed.status).toBe(200);
    expect(completed.body.orders.some((item:{_id:string})=>item._id===orderId)).toBe(true);
    const sampleAfter = await request(app).get(root + `/samples/${sample.body.sample._id}`).set(ownerAuth);
    expect(sampleAfter.body.sample.status).toBe("completed");
  });

  it("registers tenant equipment and enforces calibration hold and retirement lifecycle", async () => {
    const root = `/api/v1/organizations/${firstOrganizationId}`;
    const ownerAuth = { Authorization: `Bearer ${firstUserToken}` };
    const site = await request(app).post(root + "/lab-sites").set(ownerAuth).send({name:"Equipment Test Site",code:"EQ-TEST"});
    expect(site.status).toBe(201);
    const registered = await request(app).post(root + "/equipment").set(ownerAuth).send({
      siteId:site.body.site._id,assetCode:"BAL-TEST-001",name:"Analytical balance",category:"Balance",
      manufacturer:"Example Instruments",modelNumber:"AX-200",serialNumber:"SN-TEST-001",criticality:"high",
      nextCalibrationDueAt:new Date(Date.now()+86400000*30).toISOString()
    });
    expect(registered.status).toBe(201);
    const equipmentId = registered.body.equipment._id as string;
    const technicianRead = await request(app).get(root + "/equipment").set("Authorization",`Bearer ${thirdUserToken}`);
    expect(technicianRead.status).toBe(200);
    const technicianCreate = await request(app).post(root + "/equipment").set("Authorization",`Bearer ${thirdUserToken}`).send({
      siteId:site.body.site._id,assetCode:"BAL-TEST-002",name:"Restricted balance",category:"Balance"
    });
    expect(technicianCreate.status).toBe(403);
    const failedCalibration = await request(app).post(root + `/equipment/${equipmentId}/events`).set(ownerAuth).send({
      eventType:"calibration",outcome:"failed",performedAt:new Date().toISOString(),
      notes:"Calibration failed against the reference standard."
    });
    expect(failedCalibration.status).toBe(201);
    expect(failedCalibration.body.equipment.status).toBe("out_of_service");
    expect(failedCalibration.body.equipment.nextCalibrationDueAt).toBeUndefined();
    const history = await request(app).get(root + `/equipment/${equipmentId}/events`).set(ownerAuth);
    expect(history.status).toBe(200);
    expect(history.body.events).toHaveLength(1);
    expect(history.body.events[0].outcome).toBe("failed");
    const retired = await request(app).post(root + `/equipment/${equipmentId}/events`).set(ownerAuth).send({
      eventType:"retirement",outcome:"not_applicable",performedAt:new Date().toISOString(),
      notes:"Asset retired after failed calibration and review."
    });
    expect(retired.status).toBe(201);
    expect(retired.body.equipment.status).toBe("retired");
    const afterRetirement = await request(app).post(root + `/equipment/${equipmentId}/events`).set(ownerAuth).send({
      eventType:"calibration",outcome:"failed",performedAt:new Date().toISOString(),
      notes:"Attempted event after retirement."
    });
    expect(afterRetirement.status).toBe(409);
    expect(afterRetirement.body.error.code).toBe("EQUIPMENT_RETIRED");
  });

  it("quarantines equipment after out-of-control QC and requires independent requalification", async () => {
    const root = `/api/v1/organizations/${firstOrganizationId}`;
    const ownerAuth = { Authorization: `Bearer ${firstUserToken}` };
    const secondOwnerAuth = { Authorization: `Bearer ${secondUserToken}` };
    const site = await request(app).post(root + "/lab-sites").set(ownerAuth).send({name:"QC Requalification Site",code:"QC-REQUAL"});
    expect(site.status).toBe(201);
    const method = await request(app).post(root + "/test-methods").set(ownerAuth).send({
      methodCode:"QC-PH-CONTROL",name:"QC pH control",analyte:"pH",sampleTypes:["Water"],resultType:"numeric",
      unit:"pH",referenceRange:{min:6,max:9},procedureSummary:"Measure a traceable pH control material with a calibrated electrode."
    });
    expect(method.status).toBe(201);
    const methodId = method.body.method._id as string;
    const published = await request(app).post(root + `/test-methods/${methodId}/publish`).set(secondOwnerAuth).send({});
    expect(published.status).toBe(201);
    const equipment = await request(app).post(root + "/equipment").set(ownerAuth).send({
      siteId:site.body.site._id,assetCode:"QC-BAL-001",name:"QC analytical balance",category:"Balance",
      manufacturer:"Example Instruments",modelNumber:"QC-100",serialNumber:"QC-SN-001",criticality:"high",
      nextCalibrationDueAt:new Date(Date.now()+86400000*30).toISOString()
    });
    expect(equipment.status).toBe(201);
    const equipmentId = equipment.body.equipment._id as string;
    const controlLot = await request(app).post(root + "/qc-control-lots").set(ownerAuth).send({
      siteId:site.body.site._id,methodVersionId:methodId,controlName:"pH normal control",lotNumber:"QC-PH-LOT-001",
      unit:"pH",targetMean:7.2,standardDeviation:0.1,expiresAt:new Date(Date.now()+86400000*60).toISOString()
    });
    expect(controlLot.status).toBe(201);
    const failedRun = await request(app).post(root + "/qc-runs").set(ownerAuth).send({
      siteId:site.body.site._id,equipmentId,methodVersionId:methodId,controlLotId:controlLot.body.controlLot._id,observedValue:7.8
    });
    expect(failedRun.status).toBe(201);
    expect(failedRun.body.qcRun.decision).toBe("out_of_control");
    expect(failedRun.body.equipmentStatus).toBe("out_of_service");
    expect(failedRun.body.qualityHold).toBe(true);
    const selfReview = await request(app).post(root + `/qc-runs/${failedRun.body.qcRun._id}/review`).set(ownerAuth).send({decision:"accepted",notes:"Self-review should be rejected."});
    expect(selfReview.status).toBe(409);
    const acceptedFailure = await request(app).post(root + `/qc-runs/${failedRun.body.qcRun._id}/review`).set(secondOwnerAuth).send({decision:"accepted",notes:"Reviewed out-of-control result; hold remains in place."});
    expect(acceptedFailure.status).toBe(201);
    expect(acceptedFailure.body.equipmentStatus).toBe("out_of_service");
    const blockedOrder = await request(app).post(root + "/samples").set(ownerAuth).send({
      siteId:site.body.site._id,accessionNumber:"QC-BLOCKED-001",name:"QC test sample",sampleType:"Water",condition:"acceptable"
    });
    const blockedTestOrder = await request(app).post(root + "/test-orders").set(ownerAuth).send({
      siteId:site.body.site._id,sampleId:blockedOrder.body.sample._id,methodVersionId:methodId,orderNumber:"QC-BLOCKED-ORDER",
      equipmentId
    });
    expect(blockedTestOrder.status).toBe(409);
    expect(blockedTestOrder.body.error.code).toBe("EQUIPMENT_NOT_AVAILABLE");
    const calibration = await request(app).post(root + `/equipment/${equipmentId}/events`).set(ownerAuth).send({
      eventType:"calibration",outcome:"passed",performedAt:new Date().toISOString(),nextDueAt:new Date(Date.now()+86400000*30).toISOString(),
      notes:"Calibration completed after QC investigation."
    });
    expect(calibration.status).toBe(201);
    expect(calibration.body.equipment.status).toBe("out_of_service");
    expect(calibration.body.equipment.qualityHold).toBe(true);
    const goodRun = await request(app).post(root + "/qc-runs").set(ownerAuth).send({
      siteId:site.body.site._id,equipmentId,methodVersionId:methodId,controlLotId:controlLot.body.controlLot._id,observedValue:7.2
    });
    expect(goodRun.status).toBe(201);
    expect(goodRun.body.qcRun.decision).toBe("in_control");
    const reviewedGoodRun = await request(app).post(root + `/qc-runs/${goodRun.body.qcRun._id}/review`).set(secondOwnerAuth).send({
      decision:"accepted",notes:"Independent review confirms subsequent QC result is in control."
    });
    expect(reviewedGoodRun.status).toBe(201);
    expect(reviewedGoodRun.body.equipmentReleased).toBe(true);
    expect(reviewedGoodRun.body.equipmentStatus).toBe("active");
    expect(reviewedGoodRun.body.qualityHold).toBe(false);
    const afterRelease = await request(app).post(root + "/test-orders").set(ownerAuth).send({
      siteId:site.body.site._id,sampleId:blockedOrder.body.sample._id,methodVersionId:methodId,orderNumber:"QC-RELEASED-ORDER",equipmentId
    });
    expect(afterRelease.status).toBe(201);
    expect(String(afterRelease.body.order.equipment)).toBe(equipmentId);
    const events = await request(app).get(root + "/quality/events").set(ownerAuth);
    expect(events.status).toBe(200);
    expect(events.body.events.map((e:{eventType:string})=>e.eventType)).toEqual(expect.arrayContaining(["qc.run_recorded","qc.run_reviewed"]));
  });


  it("enforces specimen custody handoff, exception review, tenant isolation and critical processing gates", async () => {
    const root = `/api/v1/organizations/${firstOrganizationId}`;
    const ownerAuth = { Authorization: `Bearer ${firstUserToken}` };
    const secondOwnerAuth = { Authorization: `Bearer ${secondUserToken}` };
    const technicianAuth = { Authorization: `Bearer ${thirdUserToken}` };
    const site = await request(app).post(root + "/lab-sites").set(ownerAuth).send({name:"M13 Custody Site",code:"M13-CUSTODY"});
    expect(site.status).toBe(201);
    const recipient = await UserModel.findOne({email:"casey@example.test"}).select("_id");
    expect(recipient).toBeTruthy();
    const sample = await request(app).post(root + "/samples").set(ownerAuth).send({
      siteId:site.body.site._id,accessionNumber:"M13-CUSTODY-001",name:"Custody verification specimen",sampleType:"Water"
    });
    expect(sample.status).toBe(201);
    const sampleId = sample.body.sample._id as string;
    const collectionPayload = {idempotencyKey:"m13-collection-001",occurredAt:new Date().toISOString(),location:"Collection station",sealCondition:"intact",containerCondition:"intact"};
    const collection = await request(app).post(root + `/samples/${sampleId}/specimen-custody/collection`).set(ownerAuth).send(collectionPayload);
    expect(collection.status).toBe(201);
    const duplicateCollection = await request(app).post(root + `/samples/${sampleId}/specimen-custody/collection`).set(ownerAuth).send(collectionPayload);
    expect(duplicateCollection.status).toBe(409);
    const handoff = await request(app).post(root + `/samples/${sampleId}/specimen-custody/handoffs`).set(ownerAuth).send({
      idempotencyKey:"m13-handoff-001",handoffRef:"M13-HANDOFF-001",collectionRecordId:collection.body.record._id,
      recipientId:String(recipient!._id),occurredAt:new Date(Date.now()+1000).toISOString(),location:"Cold room",
      sealCondition:"intact",containerCondition:"intact"
    });
    expect(handoff.status).toBe(201);
    const unauthorizedAccept = await request(app).post(root + `/specimen-custody/handoffs/${handoff.body.handoff._id}/accept`).set(secondOwnerAuth).send({});
    expect(unauthorizedAccept.status).toBe(403);
    const concurrentAccept = await Promise.all([
      request(app).post(root + `/specimen-custody/handoffs/${handoff.body.handoff._id}/accept`).set(technicianAuth).send({}),
      request(app).post(root + `/specimen-custody/handoffs/${handoff.body.handoff._id}/accept`).set(technicianAuth).send({})
    ]);
    expect(concurrentAccept.map(x=>x.status).sort()).toEqual([201,409]);
    const timeline = await request(app).get(root + `/samples/${sampleId}/specimen-custody/timeline`).set(ownerAuth);
    expect(timeline.status).toBe(200);
    expect(timeline.body.records.map((x:{recordType:string})=>x.recordType)).toEqual(["collection_recorded","handoff_proposed","handoff_accepted"]);
    const evaluated = await request(app).post(root + `/samples/${sampleId}/specimen-custody/evaluate`).set(secondOwnerAuth).send({});
    expect(evaluated.status).toBe(200);
    expect(evaluated.body.detected).toBe(0);
    const technicianEvaluate = await request(app).post(root + `/samples/${sampleId}/specimen-custody/evaluate`).set(technicianAuth).send({});
    expect(technicianEvaluate.status).toBe(403);

    const incompleteSample = await request(app).post(root + "/samples").set(ownerAuth).send({
      siteId:site.body.site._id,accessionNumber:"M13-CUSTODY-002",name:"Missing collection specimen",sampleType:"Water"
    });
    expect(incompleteSample.status).toBe(201);
    const incompleteId = incompleteSample.body.sample._id as string;
    const missingCollection = await request(app).post(root + `/samples/${incompleteId}/specimen-custody/evaluate`).set(ownerAuth).send({});
    expect(missingCollection.status).toBe(200);
    expect(missingCollection.body.findings[0].exceptionType).toBe("missing_collection");
    const exception = await SpecimenCustodyExceptionModel.findOne({sample:incompleteId,organization:firstOrganizationId});
    expect(exception).toBeTruthy();
    const method = await request(app).post(root + "/test-methods").set(ownerAuth).send({
      methodCode:"M13-CUSTODY-METHOD",name:"Custody gate method",analyte:"Conductivity",sampleTypes:["Water"],
      resultType:"numeric",unit:"uS/cm",procedureSummary:"Measure conductivity using a calibrated bench meter and approved method."
    });
    expect(method.status).toBe(201);
    const published = await request(app).post(root + `/test-methods/${method.body.method._id}/publish`).set(secondOwnerAuth).send({});
    expect(published.status).toBe(201);
    const blocked = await request(app).post(root + "/test-orders").set(ownerAuth).send({
      siteId:site.body.site._id,sampleId:incompleteId,methodVersionId:method.body.method._id,orderNumber:"M13-CUSTODY-BLOCKED"
    });
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe("CRITICAL_CUSTODY_EXCEPTION_OPEN");
    const selfReview = await request(app).post(root + `/specimen-custody/exceptions/${exception!._id}/review`).set(ownerAuth).send({
      decision:"accepted",rationale:"The evaluator cannot independently review this exception."
    });
    expect(selfReview.status).toBe(409);
    const reviewed = await request(app).post(root + `/specimen-custody/exceptions/${exception!._id}/review`).set(secondOwnerAuth).send({
      decision:"accepted",rationale:"Reviewed the specimen collection source and accepted the documented exception resolution."
    });
    expect(reviewed.status).toBe(201);
    const allowed = await request(app).post(root + "/test-orders").set(ownerAuth).send({
      siteId:site.body.site._id,sampleId:incompleteId,methodVersionId:method.body.method._id,orderNumber:"M13-CUSTODY-ALLOWED"
    });
    expect(allowed.status).toBe(201);

    const otherOrg = await request(app).post("/api/v1/organizations").set(secondOwnerAuth).send({name:"Separate Custody Tenant",slug:"separate-custody-tenant"});
    expect(otherOrg.status).toBe(201);
    const crossTenant = await request(app).get(`/api/v1/organizations/${otherOrg.body.organization.id}/samples/${sampleId}/specimen-custody/timeline`).set(secondOwnerAuth);
    expect(crossTenant.status).toBe(404);
  });
});
