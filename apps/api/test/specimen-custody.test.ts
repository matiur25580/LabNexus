import {describe,expect,it} from "vitest";
import {detectCustodyExceptions} from "../src/services/specimen-custody.js";
const collection={_id:"c1",sequence:1,recordType:"collection_recorded",occurredAt:"2026-01-01T10:00:00.000Z",idempotencyKey:"collect-1"};
describe("specimen custody exception detection",()=>{
 it("flags a missing collection record",()=>{expect(detectCustodyExceptions([]).map(x=>x.exceptionType)).toContain("missing_collection");});
 it("flags gaps in the custody sequence",()=>{const findings=detectCustodyExceptions([collection,{_id:"h2",sequence:3,recordType:"handoff_proposed",occurredAt:"2026-01-01T11:00:00.000Z",idempotencyKey:"handoff-3"}]);expect(findings.map(x=>x.exceptionType)).toContain("missing_sequence");});
 it("flags out-of-order timestamps without rewriting source events",()=>{const findings=detectCustodyExceptions([collection,{_id:"h1",sequence:2,recordType:"handoff_accepted",occurredAt:"2026-01-01T09:00:00.000Z",idempotencyKey:"accept-1",sender:"u1",recipient:"u2",collectionRecord:"c1"}]);expect(findings.map(x=>x.exceptionType)).toContain("out_of_order_event");});
 it("flags duplicate handoff references and missing handoff parties",()=>{const base={sequence:2,recordType:"handoff_proposed",occurredAt:"2026-01-01T11:00:00.000Z",idempotencyKey:"h1",handoffRef:"H-1"};const findings=detectCustodyExceptions([collection,{...base,_id:"a"},{...base,sequence:3,_id:"b"}]);expect(findings.map(x=>x.exceptionType)).toContain("duplicate_event");expect(findings.map(x=>x.exceptionType)).toContain("incomplete_handoff");});
 it("flags implausible temperature and compromised containers",()=>{const findings=detectCustodyExceptions([collection,{_id:"o1",sequence:2,recordType:"condition_observed",occurredAt:"2026-01-01T11:00:00.000Z",idempotencyKey:"o1",temperatureC:95,sealCondition:"broken"}]);expect(findings.map(x=>x.exceptionType)).toEqual(expect.arrayContaining(["implausible_temperature","seal_or_container_compromise"]));});
 it("flags pending handoffs as critical exceptions",()=>{expect(detectCustodyExceptions([collection],[{handoffRef:"H-2",_id:"pending"}])[0]?.exceptionType).toBe("unaccepted_handoff");});
});
