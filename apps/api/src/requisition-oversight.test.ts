import {describe,expect,it} from "vitest";
import {summarizeRequisitionOversight} from "./requisition-oversight.js";
describe("requisition oversight",()=>{
 it("reports status, stale and urgent approval queues",()=>expect(summarizeRequisitionOversight([{_id:"submitted",count:4},{_id:"approved",count:3},{_id:"rejected",count:1}],2,1,new Date("2026-12-01T00:00:00Z"))).toEqual({asOf:"2026-12-01T00:00:00.000Z",total:8,submitted:4,approved:3,rejected:1,staleSubmitted:2,urgentPending:1}));
 it("bounds pending subsets to submitted records",()=>expect(summarizeRequisitionOversight([{_id:"submitted",count:1}],5,3).urgentPending).toBe(1));
});
