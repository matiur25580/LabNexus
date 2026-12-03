import {model,Schema,type InferSchemaType} from "mongoose";
export const SPECIMEN_CUSTODY_EXCEPTION_TYPES=["missing_collection","missing_sequence","incomplete_handoff","unaccepted_handoff","out_of_order_event","duplicate_event","implausible_temperature","seal_or_container_compromise"] as const;
const schema=new Schema({
 organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},
 sample:{type:Schema.Types.ObjectId,ref:"Sample",required:true,immutable:true},
 exceptionType:{type:String,enum:SPECIMEN_CUSTODY_EXCEPTION_TYPES,required:true,immutable:true},
 severity:{type:String,enum:["critical","warning"],required:true,immutable:true},
 sourceKey:{type:String,required:true,trim:true,maxlength:200,immutable:true},
 summary:{type:String,required:true,trim:true,maxlength:500,immutable:true},
 sourceRecordIds:{type:[{type:Schema.Types.ObjectId,ref:"SpecimenCustodyRecord"}],default:[],immutable:true},
 status:{type:String,enum:["open","accepted","rejected"],default:"open",required:true},
 version:{type:Number,default:1,required:true},
 createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true},
 reviewedAt:Date,
 reviewedBy:{type:Schema.Types.ObjectId,ref:"User"}
},{timestamps:true,versionKey:false});
schema.index({organization:1,sample:1,exceptionType:1,sourceKey:1},{unique:true});
schema.index({organization:1,status:1,severity:1,createdAt:-1});
schema.index({organization:1,sample:1,status:1});
export type SpecimenCustodyException=InferSchemaType<typeof schema>;
export const SpecimenCustodyExceptionModel=model("SpecimenCustodyException",schema);
