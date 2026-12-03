import {Router,type Request} from "express";
import mongoose from "mongoose";
import {z} from "zod";
import {authenticate,requireOrganizationMembership,requirePermission} from "../middleware/auth.js";
import {asyncHandler,HttpError} from "../lib/http.js";
import {SampleModel} from "../models/Sample.js";
import {MembershipModel} from "../models/Membership.js";
import {UserModel} from "../models/User.js";
import {SpecimenCustodyRecordModel} from "../models/SpecimenCustodyRecord.js";
import {SpecimenCustodyHandoffModel} from "../models/SpecimenCustodyHandoff.js";
import {SpecimenCustodyExceptionModel} from "../models/SpecimenCustodyException.js";
import {SpecimenCustodyExceptionDecisionModel} from "../models/SpecimenCustodyExceptionDecision.js";
import {detectCustodyExceptions} from "../services/specimen-custody.js";

export const specimenCustodyRouter=Router();
specimenCustodyRouter.use(authenticate);
const org=(req:Request)=>req.membership!.organization;
const validId=(v:unknown):v is string=>typeof v==="string"&&mongoose.isValidObjectId(v);
function assertOrg(req:Request){if(String(org(req))!==req.params.organizationId)throw new HttpError(404,"ORGANIZATION_NOT_FOUND","The requested organization was not found.");}
async function sampleFor(req:Request){if(!validId(req.params.sampleId))throw new HttpError(404,"SAMPLE_NOT_FOUND","The specimen was not found.");const sample=await SampleModel.findOne({_id:req.params.sampleId,organization:org(req)});if(!sample)throw new HttpError(404,"SAMPLE_NOT_FOUND","The specimen was not found.");return sample;}
async function appendRecord(req:Request,sample:mongoose.Types.ObjectId,input:{recordType:"collection_recorded"|"handoff_proposed"|"handoff_accepted"|"condition_observed"|"location_observed";idempotencyKey:string;handoffRef?:string;handoff?:mongoose.Types.ObjectId;collectionRecord?:mongoose.Types.ObjectId;sender?:mongoose.Types.ObjectId;recipient?:mongoose.Types.ObjectId;location?:string;sealCondition?:"intact"|"broken"|"missing"|"unknown";containerCondition?:"intact"|"damaged"|"leaking"|"unknown";temperatureC?:number;evidenceRefs?:string[];occurredAt:Date}){
 const updatedSample=await SampleModel.findOneAndUpdate({_id:sample,organization:org(req)},{$inc:{specimenCustodySequence:1}},{new:true}).select("specimenCustodySequence");
 if(!updatedSample)throw new HttpError(404,"SAMPLE_NOT_FOUND","The specimen was not found.");
 try{return await SpecimenCustodyRecordModel.create({organization:org(req),sample,sequence:updatedSample.specimenCustodySequence,...input,actor:req.authUser!._id});}
 catch(error){if(typeof error==="object"&&error!==null&&"code"in error&&error.code===11000)throw new HttpError(409,"CUSTODY_SEQUENCE_OR_REFERENCE_CONFLICT","A duplicate custody reference or concurrent sequence update was detected. Reload the timeline and retry.");throw error;}
}
const evidence=z.array(z.string().trim().min(8).max(240).regex(/^storage:\/\/[A-Za-z0-9/_-]+$/)).max(10).default([]);
const conditions=z.object({sealCondition:z.enum(["intact","broken","missing","unknown"]).default("unknown"),containerCondition:z.enum(["intact","damaged","leaking","unknown"]).default("unknown"),temperatureC:z.number().finite().min(-200).max(200).optional(),evidenceRefs:evidence});
const collectionInput=conditions.extend({idempotencyKey:z.string().trim().min(8).max(100),occurredAt:z.coerce.date(),location:z.string().trim().min(2).max(160)});
const handoffInput=conditions.extend({idempotencyKey:z.string().trim().min(8).max(100),handoffRef:z.string().trim().min(3).max(60).regex(/^[A-Za-z0-9_-]+$/),collectionRecordId:z.string().refine(mongoose.isValidObjectId),recipientId:z.string().refine(mongoose.isValidObjectId),occurredAt:z.coerce.date(),location:z.string().trim().min(2).max(160)});
const observationInput=conditions.extend({idempotencyKey:z.string().trim().min(8).max(100),collectionRecordId:z.string().refine(mongoose.isValidObjectId),recordType:z.enum(["condition_observed","location_observed"]),occurredAt:z.coerce.date(),location:z.string().trim().max(160).optional()});
specimenCustodyRouter.post("/:organizationId/samples/:sampleId/specimen-custody/collection",requireOrganizationMembership,requirePermission("samples:custody"),asyncHandler(async(req,res)=>{
 assertOrg(req);const sample=await sampleFor(req);const input=collectionInput.parse(req.body);
 if(sample.collectedAt&&input.occurredAt.getTime()<sample.collectedAt.getTime())throw new HttpError(400,"COLLECTION_TIME_PRECEDES_SAMPLE","The collection custody record cannot precede the specimen collection timestamp.");
 if(await SpecimenCustodyRecordModel.exists({organization:org(req),sample:sample._id,recordType:"collection_recorded"}))throw new HttpError(409,"COLLECTION_ALREADY_RECORDED","A collection custody record already exists for this specimen.");
 const record=await appendRecord(req,sample._id,{recordType:"collection_recorded",idempotencyKey:input.idempotencyKey,location:input.location,sealCondition:input.sealCondition,containerCondition:input.containerCondition,temperatureC:input.temperatureC,evidenceRefs:input.evidenceRefs,occurredAt:input.occurredAt});
 res.status(201).json({record});
}));
specimenCustodyRouter.post("/:organizationId/samples/:sampleId/specimen-custody/handoffs",requireOrganizationMembership,requirePermission("samples:custody"),asyncHandler(async(req,res)=>{
 assertOrg(req);const sample=await sampleFor(req);const input=handoffInput.parse(req.body);
 const [collection,member,user]=await Promise.all([SpecimenCustodyRecordModel.findOne({_id:input.collectionRecordId,organization:org(req),sample:sample._id,recordType:"collection_recorded"}).select("_id actor"),MembershipModel.findOne({organization:org(req),user:input.recipientId,status:"active"}).select("_id"),UserModel.findOne({_id:input.recipientId,status:"active"}).select("_id")]);
 if(!collection)throw new HttpError(404,"COLLECTION_RECORD_NOT_FOUND","The linked collection record was not found.");
 if(!member||!user)throw new HttpError(404,"RECIPIENT_NOT_FOUND","The handoff recipient must be an active member of this organization.");
 if(String(input.recipientId)===String(req.authUser!._id))throw new HttpError(400,"INVALID_RECIPIENT","The sender and recipient must be different members.");
 const latestAccepted=await SpecimenCustodyRecordModel.findOne({organization:org(req),sample:sample._id,recordType:"handoff_accepted"}).sort({sequence:-1}).select("recipient");
 const currentCustodian=latestAccepted?.recipient??sample.receivedBy??collection.actor;
 if(currentCustodian&&String(currentCustodian)!==String(req.authUser!._id))throw new HttpError(403,"CURRENT_CUSTODIAN_REQUIRED","Only the current recorded custodian may propose the next handoff.");
 if(await SpecimenCustodyHandoffModel.exists({organization:org(req),handoffRef:input.handoffRef.toUpperCase()}))throw new HttpError(409,"HANDOFF_REFERENCE_EXISTS","The handoff reference already exists in this organization.");
 const handoff=await SpecimenCustodyHandoffModel.create({organization:org(req),sample:sample._id,collectionRecord:collection._id,handoffRef:input.handoffRef.toUpperCase(),sender:req.authUser!._id,recipient:input.recipientId,location:input.location,sealCondition:input.sealCondition,containerCondition:input.containerCondition,temperatureC:input.temperatureC,evidenceRefs:input.evidenceRefs,status:"pending",version:1,proposedAt:input.occurredAt});
 const record=await appendRecord(req,sample._id,{recordType:"handoff_proposed",idempotencyKey:input.idempotencyKey,handoffRef:handoff.handoffRef,handoff:handoff._id,collectionRecord:collection._id,sender:req.authUser!._id,recipient:new mongoose.Types.ObjectId(input.recipientId),location:input.location,sealCondition:input.sealCondition,containerCondition:input.containerCondition,temperatureC:input.temperatureC,evidenceRefs:input.evidenceRefs,occurredAt:input.occurredAt});
 res.status(201).json({handoff,record});
}));
specimenCustodyRouter.post("/:organizationId/specimen-custody/handoffs/:handoffId/accept",requireOrganizationMembership,requirePermission("samples:custody"),asyncHandler(async(req,res)=>{
 assertOrg(req);if(!validId(req.params.handoffId))throw new HttpError(404,"HANDOFF_NOT_FOUND","The handoff was not found.");
 const handoff=await SpecimenCustodyHandoffModel.findOne({_id:req.params.handoffId,organization:org(req)});
 if(!handoff)throw new HttpError(404,"HANDOFF_NOT_FOUND","The handoff was not found.");
 if(String(handoff.recipient)!==String(req.authUser!._id))throw new HttpError(403,"RECIPIENT_ACCEPTANCE_REQUIRED","Only the intended recipient may accept this handoff.");
 const updated=await SpecimenCustodyHandoffModel.findOneAndUpdate({_id:handoff._id,organization:org(req),status:"pending",version:handoff.version},{$set:{status:"accepted",acceptedAt:new Date(),acceptedBy:req.authUser!._id},$inc:{version:1}},{new:true});
 if(!updated)throw new HttpError(409,"HANDOFF_ALREADY_PROCESSED","This handoff was already accepted or changed. Refresh the custody timeline.");
 const record=await appendRecord(req,handoff.sample,{recordType:"handoff_accepted",idempotencyKey:`accept-${handoff.handoffRef}`,handoffRef:handoff.handoffRef,handoff:handoff._id,collectionRecord:handoff.collectionRecord,sender:handoff.sender,recipient:handoff.recipient,location:handoff.location,sealCondition:handoff.sealCondition,containerCondition:handoff.containerCondition,temperatureC:handoff.temperatureC??undefined,evidenceRefs:handoff.evidenceRefs,occurredAt:new Date()});
 res.status(201).json({handoff:updated,record});
}));
specimenCustodyRouter.post("/:organizationId/samples/:sampleId/specimen-custody/observations",requireOrganizationMembership,requirePermission("samples:custody"),asyncHandler(async(req,res)=>{
 assertOrg(req);const sample=await sampleFor(req);const input=observationInput.parse(req.body);
 const collection=await SpecimenCustodyRecordModel.findOne({_id:input.collectionRecordId,organization:org(req),sample:sample._id,recordType:"collection_recorded"}).select("_id");
 if(!collection)throw new HttpError(404,"COLLECTION_RECORD_NOT_FOUND","The linked collection record was not found.");
 const record=await appendRecord(req,sample._id,{recordType:input.recordType,idempotencyKey:input.idempotencyKey,collectionRecord:collection._id,location:input.location,sealCondition:input.sealCondition,containerCondition:input.containerCondition,temperatureC:input.temperatureC,evidenceRefs:input.evidenceRefs,occurredAt:input.occurredAt});
 res.status(201).json({record});
}));
specimenCustodyRouter.get("/:organizationId/samples/:sampleId/specimen-custody/timeline",requireOrganizationMembership,requirePermission("samples:read"),asyncHandler(async(req,res)=>{
 assertOrg(req);const sample=await sampleFor(req);
 const [records,handoffs,exceptions]=await Promise.all([SpecimenCustodyRecordModel.find({organization:org(req),sample:sample._id}).populate("actor","name email").populate("sender","name email").populate("recipient","name email").sort({sequence:1}).limit(300).lean(),SpecimenCustodyHandoffModel.find({organization:org(req),sample:sample._id}).populate("sender","name email").populate("recipient","name email").sort({proposedAt:-1}).limit(100).lean(),SpecimenCustodyExceptionModel.find({organization:org(req),sample:sample._id}).sort({createdAt:-1}).limit(100).lean()]);
 res.json({records,handoffs,exceptions});
}));
specimenCustodyRouter.get("/:organizationId/specimen-custody/exceptions",requireOrganizationMembership,requirePermission("quality:read"),asyncHandler(async(req,res)=>{
 assertOrg(req);const q=z.object({page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(25),status:z.enum(["open","accepted","rejected"]).optional(),severity:z.enum(["critical","warning"]).optional()}).parse(req.query);
 const filter:Record<string,unknown>={organization:org(req)};if(q.status)filter.status=q.status;if(q.severity)filter.severity=q.severity;
 const [exceptions,total]=await Promise.all([SpecimenCustodyExceptionModel.find(filter).populate("sample","accessionNumber name status").sort({createdAt:-1}).skip((q.page-1)*q.limit).limit(q.limit).lean(),SpecimenCustodyExceptionModel.countDocuments(filter)]);
 res.json({exceptions,page:q.page,limit:q.limit,total,pages:Math.ceil(total/q.limit)});
}));
specimenCustodyRouter.post("/:organizationId/samples/:sampleId/specimen-custody/evaluate",requireOrganizationMembership,requirePermission("quality:review"),asyncHandler(async(req,res)=>{
 assertOrg(req);const sample=await sampleFor(req);
 const [records,pending]=await Promise.all([SpecimenCustodyRecordModel.find({organization:org(req),sample:sample._id}).sort({sequence:1}).lean(),SpecimenCustodyHandoffModel.find({organization:org(req),sample:sample._id,status:"pending"}).select("_id handoffRef").lean()]);
 const pendingRecords=pending.length?await SpecimenCustodyRecordModel.find({organization:org(req),sample:sample._id,recordType:"handoff_proposed",handoff:{$in:pending.map(h=>h._id)}}).select("_id handoffRef handoff").lean():[];
 const recordByHandoff=new Map<string,typeof pendingRecords[number]>();
 for(const record of pendingRecords)recordByHandoff.set(String(record.handoff),record);
 const findings=detectCustodyExceptions(records.map(r=>({_id:String(r._id),sequence:r.sequence,recordType:r.recordType,occurredAt:r.occurredAt,idempotencyKey:r.idempotencyKey,handoffRef:r.handoffRef??undefined,sender:r.sender?String(r.sender):undefined,recipient:r.recipient?String(r.recipient):undefined,collectionRecord:r.collectionRecord?String(r.collectionRecord):undefined,temperatureC:r.temperatureC??undefined,sealCondition:r.sealCondition??undefined,containerCondition:r.containerCondition??undefined})),pending.map(h=>({_id:String(recordByHandoff.get(String(h._id))?._id??""),handoffRef:h.handoffRef})));
 const created=[];
 for(const finding of findings){
  const result=await SpecimenCustodyExceptionModel.updateOne({organization:org(req),sample:sample._id,exceptionType:finding.exceptionType,sourceKey:finding.sourceKey},{$setOnInsert:{organization:org(req),sample:sample._id,exceptionType:finding.exceptionType,severity:finding.severity,sourceKey:finding.sourceKey,summary:finding.summary,sourceRecordIds:finding.sourceRecordIds,createdBy:req.authUser!._id,status:"open",version:1}},{upsert:true});
  if(result.upsertedCount)created.push(finding);
 }
 res.status(200).json({detected:findings.length,created:created.length,findings});
}));
specimenCustodyRouter.post("/:organizationId/specimen-custody/exceptions/:exceptionId/review",requireOrganizationMembership,requirePermission("quality:review"),asyncHandler(async(req,res)=>{
 assertOrg(req);if(!validId(req.params.exceptionId))throw new HttpError(404,"CUSTODY_EXCEPTION_NOT_FOUND","The custody exception was not found.");
 const input=z.object({decision:z.enum(["accepted","rejected","investigation_required"]),rationale:z.string().trim().min(8).max(1200)}).parse(req.body);
 const exception=await SpecimenCustodyExceptionModel.findOne({_id:req.params.exceptionId,organization:org(req)});
 if(!exception)throw new HttpError(404,"CUSTODY_EXCEPTION_NOT_FOUND","The custody exception was not found.");
 if(String(exception.createdBy)===String(req.authUser!._id))throw new HttpError(409,"INDEPENDENT_REVIEW_REQUIRED","The person who raised the exception cannot review it.");
 if(await SpecimenCustodyExceptionDecisionModel.exists({organization:org(req),exception:exception._id,reviewer:req.authUser!._id}))throw new HttpError(409,"REVIEWER_ALREADY_ACTED","A reviewer may record only one decision per custody exception.");
 const status=input.decision==="investigation_required"?"open":input.decision;
 const updated=await SpecimenCustodyExceptionModel.findOneAndUpdate({_id:exception._id,organization:org(req),status:"open",version:exception.version},{$set:{status,reviewedAt:new Date(),reviewedBy:req.authUser!._id},$inc:{version:1}},{new:true});
 if(!updated)throw new HttpError(409,"STALE_EXCEPTION_REVIEW","The exception was already reviewed or changed. Reload and retry.");
 const decision=await SpecimenCustodyExceptionDecisionModel.create({organization:org(req),exception:exception._id,revision:exception.version,decision:input.decision,rationale:input.rationale,reviewer:req.authUser!._id,decidedAt:new Date()});
 res.status(201).json({exception:updated,decision});
}));
specimenCustodyRouter.get("/:organizationId/specimen-custody/exceptions/:exceptionId/decisions",requireOrganizationMembership,requirePermission("quality:read"),asyncHandler(async(req,res)=>{
 assertOrg(req);if(!validId(req.params.exceptionId))throw new HttpError(404,"CUSTODY_EXCEPTION_NOT_FOUND","The custody exception was not found.");
 const exception=await SpecimenCustodyExceptionModel.findOne({_id:req.params.exceptionId,organization:org(req)}).select("_id");
 if(!exception)throw new HttpError(404,"CUSTODY_EXCEPTION_NOT_FOUND","The custody exception was not found.");
 const decisions=await SpecimenCustodyExceptionDecisionModel.find({organization:org(req),exception:exception._id}).populate("reviewer","name email").sort({revision:1}).lean();res.json({decisions});
}));
