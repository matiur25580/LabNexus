import {Router} from "express";
import mongoose from "mongoose";
import {z} from "zod";
import {asyncHandler,HttpError} from "../lib/http.js";
import {authenticate,requireOrganizationMembership,requirePermission} from "../middleware/auth.js";
import {LabSiteModel} from "../models/LabSite.js";
import {SampleModel} from "../models/Sample.js";
import {SampleCustodyEventModel} from "../models/SampleCustodyEvent.js";
import {MembershipModel} from "../models/Membership.js";
import {UserModel} from "../models/User.js";
import {validateCustodyAction,type CustodyAction} from "../services/sample-custody.js";

export const laboratoryRouter=Router();
laboratoryRouter.use(authenticate);
laboratoryRouter.use('/:organizationId',requireOrganizationMembership);
const siteSchema=z.object({name:z.string().trim().min(2).max(120),code:z.string().trim().min(2).max(24).regex(/^[A-Za-z0-9_-]+$/),address:z.string().trim().max(300).optional(),timezone:z.string().trim().min(1).max(64).default("UTC")});
const sampleSchema=z.object({siteId:z.string().refine(mongoose.isValidObjectId),accessionNumber:z.string().trim().min(3).max(48).regex(/^[A-Za-z0-9._/-]+$/),name:z.string().trim().min(2).max(160),sampleType:z.string().trim().min(2).max(80),source:z.string().trim().max(160).optional(),collectedAt:z.string().datetime().optional(),condition:z.enum(["acceptable","damaged","temperature_excursion","unknown"]).default("unknown"),currentLocation:z.string().trim().max(160).optional(),notes:z.string().trim().max(2000).optional()});
const custodySchema=z.object({action:z.enum(["received","transferred","checked_in","aliquoted","disposed"]),toLocation:z.string().trim().max(160).optional(),toCustodianId:z.string().refine(mongoose.isValidObjectId).optional(),note:z.string().trim().max(500).optional()});
const pageSchema=z.object({page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(20),search:z.string().trim().max(120).optional(),status:z.enum(["registered","received","in_processing","on_hold","completed","disposed"]).optional(),siteId:z.string().refine(mongoose.isValidObjectId).optional()});
function organizationId(req:import("express").Request){return req.membership!.organization;}
function assertOrganizationPath(req:import("express").Request){if(String(organizationId(req))!==req.params.organizationId)throw new HttpError(404,"ORGANIZATION_NOT_FOUND","The requested organization was not found.");}
const safeRegex=(value:string)=>value.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");

laboratoryRouter.get("/:organizationId/lab-sites",requirePermission("sites:read"),asyncHandler(async(req,res)=>{
 assertOrganizationPath(req);
 const sites=await LabSiteModel.find({organization:organizationId(req)}).sort({name:1}).lean();
 res.json({sites});
}));
laboratoryRouter.post("/:organizationId/lab-sites",requirePermission("sites:manage"),asyncHandler(async(req,res)=>{
 assertOrganizationPath(req);
 const input=siteSchema.parse(req.body);
 const site=await LabSiteModel.create({...input,code:input.code.toUpperCase(),organization:organizationId(req),createdBy:req.authUser!._id});
 res.status(201).json({site});
}));


laboratoryRouter.get("/:organizationId/lab-members",requirePermission("samples:read"),asyncHandler(async(req,res)=>{
 assertOrganizationPath(req);
 const members=await MembershipModel.find({organization:organizationId(req),status:"active"}).populate("user","name email status").sort({createdAt:1}).lean();
 res.json({members:members.filter(m=>m.user&&typeof m.user==="object"&&"status" in m.user&&m.user.status==="active").map(m=>{const user=m.user as unknown as {_id:mongoose.Types.ObjectId;name:string;email:string};return {userId:String(user._id),name:user.name,email:user.email,role:m.role};})});
}));

laboratoryRouter.get("/:organizationId/samples",requirePermission("samples:read"),asyncHandler(async(req,res)=>{
 assertOrganizationPath(req);
 const q=pageSchema.parse(req.query);
 const filter:Record<string,unknown>={organization:organizationId(req)};
 if(q.status)filter.status=q.status;if(q.siteId)filter.site=q.siteId;
 if(q.search){const rx=new RegExp(safeRegex(q.search),"i");filter.$or=[{accessionNumber:rx},{name:rx},{sampleType:rx},{source:rx}];}
 const [samples,total]=await Promise.all([SampleModel.find(filter).populate("site","name code").sort({createdAt:-1}).skip((q.page-1)*q.limit).limit(q.limit).lean(),SampleModel.countDocuments(filter)]);
 res.json({samples,page:q.page,limit:q.limit,total,pages:Math.ceil(total/q.limit)});
}));
laboratoryRouter.post("/:organizationId/samples",requirePermission("samples:manage"),asyncHandler(async(req,res)=>{
 assertOrganizationPath(req);
 const input=sampleSchema.parse(req.body);
 const site=await LabSiteModel.findOne({_id:input.siteId,organization:organizationId(req),status:"active"}).select("_id");
 if(!site)throw new HttpError(404,"LAB_SITE_NOT_FOUND","An active laboratory site was not found.");
 const sample=await SampleModel.create({organization:organizationId(req),site:site._id,accessionNumber:input.accessionNumber.toUpperCase(),name:input.name,sampleType:input.sampleType,source:input.source,collectedAt:input.collectedAt?new Date(input.collectedAt):undefined,condition:input.condition,currentLocation:input.currentLocation,notes:input.notes,status:"registered",createdBy:req.authUser!._id});
 res.status(201).json({sample});
}));
laboratoryRouter.get("/:organizationId/samples/:sampleId",requirePermission("samples:read"),asyncHandler(async(req,res)=>{
 assertOrganizationPath(req);
 if(!mongoose.isValidObjectId(req.params.sampleId))throw new HttpError(404,"SAMPLE_NOT_FOUND","The sample was not found.");
 const sample=await SampleModel.findOne({_id:req.params.sampleId,organization:organizationId(req)}).populate("site","name code").lean();
 if(!sample)throw new HttpError(404,"SAMPLE_NOT_FOUND","The sample was not found.");
 res.json({sample});
}));
laboratoryRouter.get("/:organizationId/samples/:sampleId/custody",requirePermission("samples:read"),asyncHandler(async(req,res)=>{
 assertOrganizationPath(req);
 if(!mongoose.isValidObjectId(req.params.sampleId))throw new HttpError(404,"SAMPLE_NOT_FOUND","The sample was not found.");
 const sample=await SampleModel.findOne({_id:req.params.sampleId,organization:organizationId(req)}).select("_id");
 if(!sample)throw new HttpError(404,"SAMPLE_NOT_FOUND","The sample was not found.");
 const events=await SampleCustodyEventModel.find({organization:organizationId(req),sample:sample._id}).populate("actor","name email").populate("fromCustodian","name email").populate("toCustodian","name email").sort({sequence:1}).lean();
 res.json({events});
}));
laboratoryRouter.post("/:organizationId/samples/:sampleId/custody",requirePermission("samples:custody"),asyncHandler(async(req,res)=>{
 assertOrganizationPath(req);
 if(!mongoose.isValidObjectId(req.params.sampleId))throw new HttpError(404,"SAMPLE_NOT_FOUND","The sample was not found.");
 const input=custodySchema.parse(req.body);
 const sample=await SampleModel.findOne({_id:req.params.sampleId,organization:organizationId(req)});
 if(!sample)throw new HttpError(404,"SAMPLE_NOT_FOUND","The sample was not found.");
 let targetCustodian:mongoose.Types.ObjectId|undefined;
 if(input.toCustodianId){
  const member=await MembershipModel.findOne({organization:organizationId(req),user:input.toCustodianId,status:"active"}).select("_id");
  const user=await UserModel.findOne({_id:input.toCustodianId,status:"active"}).select("_id");
  if(!member||!user)throw new HttpError(404,"CUSTODIAN_NOT_FOUND","An active organization member was not found.");
  targetCustodian=new mongoose.Types.ObjectId(input.toCustodianId);
 }
 const latest=await SampleCustodyEventModel.findOne({organization:organizationId(req),sample:sample._id}).sort({sequence:-1}).lean();
 const currentCustodian=latest?.toCustodian??sample.receivedBy;
 const policy=validateCustodyAction({action:input.action as CustodyAction,status:sample.status,fromLocation:sample.currentLocation??undefined,toLocation:input.toLocation,toCustodian:targetCustodian?String(targetCustodian):undefined,note:input.note});
 if(!policy.valid)throw new HttpError(409,"INVALID_CUSTODY_TRANSITION",policy.reason??"The custody action is not valid.");
 if(input.action==="transferred"&&currentCustodian&&String(currentCustodian)!==String(req.authUser!._id))throw new HttpError(403,"CURRENT_CUSTODIAN_REQUIRED","Only the current custodian may transfer this sample.");
 if(input.action==="received"&&sample.status!=="registered")throw new HttpError(409,"SAMPLE_ALREADY_RECEIVED","The sample has already been received.");
 const event=await SampleCustodyEventModel.create({organization:organizationId(req),sample:sample._id,sequence:(latest?.sequence??0)+1,action:input.action,fromLocation:sample.currentLocation, toLocation:input.toLocation,fromCustodian:currentCustodian,toCustodian:targetCustodian??(input.action==="received"?req.authUser!._id:currentCustodian),note:input.note,actor:req.authUser!._id,occurredAt:new Date()});
 if(input.action==="received"){sample.status="received";sample.receivedAt=new Date();sample.receivedBy=req.authUser!._id;}
 if(input.action==="aliquoted")sample.status="in_processing";
 if(input.action==="disposed")sample.status="disposed";
 if(input.toLocation)sample.currentLocation=input.toLocation;
 await sample.save();
 res.status(201).json({event,sample});
}));
