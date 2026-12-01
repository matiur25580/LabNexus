import {describe,expect,it} from "vitest";
import mongoose from "mongoose";
import {LabSiteModel} from "../src/models/LabSite.js";
import {SampleModel} from "../src/models/Sample.js";
import {SampleCustodyEventModel} from "../src/models/SampleCustodyEvent.js";
describe("laboratory site and sample models",()=>{
 it("enforces organization-scoped site codes and accession numbers",()=>{
  const site=LabSiteModel.schema.indexes(),sample=SampleModel.schema.indexes();
  expect(site.some(([keys,opts])=>keys.organization===1&&keys.code===1&&opts.unique===true)).toBe(true);
  expect(sample.some(([keys,opts])=>keys.organization===1&&keys.accessionNumber===1&&opts.unique===true)).toBe(true);
 });
 it("requires tenant, site and creator for a sample",()=>{
  const sample=new SampleModel({accessionNumber:"LN-001",name:"Water sample",sampleType:"Water"});
  const error=sample.validateSync();
  expect(error?.errors.organization).toBeDefined();expect(error?.errors.site).toBeDefined();expect(error?.errors.createdBy).toBeDefined();
 });
 it("defines a unique ordered custody sequence per sample",()=>{
  const indexes=SampleCustodyEventModel.schema.indexes();
  expect(indexes.some(([keys,opts])=>keys.sample===1&&keys.sequence===1&&opts.unique===true)).toBe(true);
  expect(SampleCustodyEventModel.schema.path("actor")).toBeDefined();
  expect(SampleCustodyEventModel.schema.path("occurredAt")).toBeDefined();
 });
 it("binds site and sample documents to organization references",()=>{
  expect(LabSiteModel.schema.path("organization")).toBeDefined();
  expect(SampleModel.schema.path("organization")).toBeDefined();
  expect(SampleModel.schema.path("site")).toBeDefined();
  expect(new mongoose.Types.ObjectId().toString()).toHaveLength(24);
 });
});
