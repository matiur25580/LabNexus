export type CustodyObservation={
 sequence:number;recordType:string;occurredAt:Date|string;idempotencyKey:string;handoffRef?:string;
 sender?:string;recipient?:string;collectionRecord?:string;temperatureC?:number;
 sealCondition?:string;containerCondition?:string;_id?:string;
};
export type CustodyExceptionFinding={exceptionType:"missing_collection"|"missing_sequence"|"incomplete_handoff"|"unaccepted_handoff"|"out_of_order_event"|"duplicate_event"|"implausible_temperature"|"seal_or_container_compromise";severity:"critical"|"warning";sourceKey:string;summary:string;sourceRecordIds:string[]};
export function detectCustodyExceptions(records:CustodyObservation[],pendingHandoffs:{handoffRef:string;_id?:string}[]=[]):CustodyExceptionFinding[]{
 const findings:CustodyExceptionFinding[]=[];
 const ordered=[...records].sort((a,b)=>a.sequence-b.sequence);
 const collection=ordered.find(r=>r.recordType==="collection_recorded");
 if(!collection)findings.push({exceptionType:"missing_collection",severity:"critical",sourceKey:"collection",summary:"No collection custody record is linked to this specimen.",sourceRecordIds:[]});
 const seen=new Map<string,CustodyObservation>();
 let prior:CustodyObservation|undefined;
 for(const record of ordered){
  if(prior&&record.sequence>prior.sequence+1)findings.push({exceptionType:"missing_sequence",severity:"critical",sourceKey:`sequence-gap:${prior.sequence}-${record.sequence}`,summary:"One or more custody sequence numbers are missing from the append-only timeline.",sourceRecordIds:[prior._id,record._id].filter((v):v is string=>Boolean(v))});
  if(prior&&new Date(record.occurredAt).getTime()<new Date(prior.occurredAt).getTime()){
   findings.push({exceptionType:"out_of_order_event",severity:"critical",sourceKey:`sequence:${record.sequence}`,summary:"A later custody sequence has an earlier recorded occurrence time.",sourceRecordIds:[prior._id,record._id].filter((v):v is string=>Boolean(v))});
  }
  const duplicateKey=record.recordType==="handoff_proposed"&&record.handoffRef?record.handoffRef:record.idempotencyKey;
  const previous=seen.get(duplicateKey);
  if(previous)findings.push({exceptionType:"duplicate_event",severity:"critical",sourceKey:`duplicate:${duplicateKey}`,summary:"A duplicate custody handoff or idempotency reference was detected.",sourceRecordIds:[previous._id,record._id].filter((v):v is string=>Boolean(v))});
  else seen.set(duplicateKey,record);
  if(record.recordType.startsWith("handoff_")&&(!record.sender||!record.recipient||!record.collectionRecord)){
   findings.push({exceptionType:"incomplete_handoff",severity:"critical",sourceKey:`incomplete:${record.sequence}`,summary:"A handoff record is missing its collection link, sender, or recipient.",sourceRecordIds:[record._id].filter((v):v is string=>Boolean(v))});
  }
  if(record.temperatureC!==undefined&&(!Number.isFinite(record.temperatureC)||record.temperatureC < -80||record.temperatureC > 80)){
   findings.push({exceptionType:"implausible_temperature",severity:"warning",sourceKey:`temperature:${record.sequence}`,summary:"The recorded temperature is outside the configured plausibility envelope (-80°C to 80°C).",sourceRecordIds:[record._id].filter((v):v is string=>Boolean(v))});
  }
  if(record.sealCondition==="broken"||record.sealCondition==="missing"||record.containerCondition==="damaged"||record.containerCondition==="leaking"){
   findings.push({exceptionType:"seal_or_container_compromise",severity:"critical",sourceKey:`condition:${record.sequence}`,summary:"A custody observation records a compromised seal or container.",sourceRecordIds:[record._id].filter((v):v is string=>Boolean(v))});
  }
  prior=record;
 }
 for(const handoff of pendingHandoffs)findings.push({exceptionType:"unaccepted_handoff",severity:"critical",sourceKey:`handoff:${handoff.handoffRef}`,summary:"A proposed custody handoff has not been accepted by its intended recipient.",sourceRecordIds:[handoff._id].filter((v):v is string=>Boolean(v))});
 return findings;
}
