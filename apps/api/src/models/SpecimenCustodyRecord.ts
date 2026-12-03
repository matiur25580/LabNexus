import {model,Schema,type InferSchemaType} from "mongoose";

export const SPECIMEN_CUSTODY_RECORD_TYPES=["collection_recorded","handoff_proposed","handoff_accepted","condition_observed","location_observed"] as const;
const schema=new Schema({
 organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},
 sample:{type:Schema.Types.ObjectId,ref:"Sample",required:true,immutable:true},
 sequence:{type:Number,required:true,min:1,immutable:true},
 recordType:{type:String,enum:SPECIMEN_CUSTODY_RECORD_TYPES,required:true,immutable:true},
 idempotencyKey:{type:String,required:true,trim:true,maxlength:100,immutable:true},
 handoffRef:{type:String,trim:true,uppercase:true,maxlength:60,immutable:true},
 handoff:{type:Schema.Types.ObjectId,ref:"SpecimenCustodyHandoff",immutable:true},
 collectionRecord:{type:Schema.Types.ObjectId,ref:"SpecimenCustodyRecord",immutable:true},
 sender:{type:Schema.Types.ObjectId,ref:"User",immutable:true},
 recipient:{type:Schema.Types.ObjectId,ref:"User",immutable:true},
 location:{type:String,trim:true,maxlength:160,immutable:true},
 sealCondition:{type:String,enum:["intact","broken","missing","unknown"],immutable:true},
 containerCondition:{type:String,enum:["intact","damaged","leaking","unknown"],immutable:true},
 temperatureC:{type:Number,min:-200,max:200,immutable:true},
 evidenceRefs:{type:[{type:String,trim:true,maxlength:240}],default:[],immutable:true},
 occurredAt:{type:Date,required:true,immutable:true},
 actor:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true}
},{versionKey:false,timestamps:false});
schema.index({organization:1,sample:1,sequence:1},{unique:true});
schema.index({organization:1,sample:1,idempotencyKey:1},{unique:true});
schema.index({organization:1,sample:1,occurredAt:1});
schema.index({organization:1,sample:1,recordType:1},{unique:true,partialFilterExpression:{recordType:"collection_recorded"}});
schema.pre("save",function(){if(!this.isNew)throw new Error("Specimen custody records are append-only");});
for(const op of ["findOneAndUpdate","updateOne","updateMany","deleteOne","deleteMany","findOneAndDelete","replaceOne"] as const)schema.pre(op,function(){throw new Error("Specimen custody records are append-only");});
export type SpecimenCustodyRecord=InferSchemaType<typeof schema>;
export const SpecimenCustodyRecordModel=model("SpecimenCustodyRecord",schema);
