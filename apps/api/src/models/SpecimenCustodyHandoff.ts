import {model,Schema,type InferSchemaType} from "mongoose";
const schema=new Schema({
 organization:{type:Schema.Types.ObjectId,ref:"Organization",required:true,immutable:true},
 sample:{type:Schema.Types.ObjectId,ref:"Sample",required:true,immutable:true},
 collectionRecord:{type:Schema.Types.ObjectId,ref:"SpecimenCustodyRecord",required:true,immutable:true},
 handoffRef:{type:String,required:true,trim:true,uppercase:true,maxlength:60,immutable:true},
 sender:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true},
 recipient:{type:Schema.Types.ObjectId,ref:"User",required:true,immutable:true},
 location:{type:String,required:true,trim:true,maxlength:160,immutable:true},
 sealCondition:{type:String,enum:["intact","broken","missing","unknown"],required:true,immutable:true},
 containerCondition:{type:String,enum:["intact","damaged","leaking","unknown"],required:true,immutable:true},
 temperatureC:{type:Number,min:-200,max:200},
 evidenceRefs:{type:[{type:String,trim:true,maxlength:240}],default:[]},
 status:{type:String,enum:["pending","accepted","cancelled"],default:"pending",required:true},
 version:{type:Number,default:1,required:true},
 proposedAt:{type:Date,required:true,immutable:true},
 acceptedAt:Date,
 acceptedBy:{type:Schema.Types.ObjectId,ref:"User"}
},{timestamps:true,versionKey:false});
schema.index({organization:1,handoffRef:1},{unique:true});
schema.index({organization:1,sample:1,status:1,proposedAt:-1});
schema.index({organization:1,recipient:1,status:1});
export type SpecimenCustodyHandoff=InferSchemaType<typeof schema>;
export const SpecimenCustodyHandoffModel=model("SpecimenCustodyHandoff",schema);
