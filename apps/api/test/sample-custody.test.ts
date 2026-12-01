import {describe,expect,it} from "vitest";
import {validateCustodyAction} from "../src/services/sample-custody.js";
describe("sample chain-of-custody policy",()=>{
 it("allows first receipt only from registered state",()=>{expect(validateCustodyAction({action:"received",status:"registered"}).valid).toBe(true);expect(validateCustodyAction({action:"received",status:"received"}).reason).toBe("sample_already_received");});
 it("requires destination and custodian for transfer",()=>{expect(validateCustodyAction({action:"transferred",status:"received",toLocation:"Cold room"}).reason).toBe("transfer_requires_destination_and_custodian");expect(validateCustodyAction({action:"transferred",status:"received",toLocation:"Cold room",toCustodian:"u1"}).valid).toBe(true);});
 it("requires destination for check-in and reason for aliquot",()=>{expect(validateCustodyAction({action:"checked_in",status:"received"}).valid).toBe(false);expect(validateCustodyAction({action:"aliquoted",status:"in_processing"}).valid).toBe(false);expect(validateCustodyAction({action:"aliquoted",status:"in_processing",note:"Split into A and B"}).valid).toBe(true);});
 it("does not permit custody events after disposal",()=>{expect(validateCustodyAction({action:"transferred",status:"disposed",toLocation:"x",toCustodian:"u"}).reason).toBe("sample_disposed");});
});
