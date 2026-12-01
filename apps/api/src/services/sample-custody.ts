export type CustodyAction="received"|"transferred"|"checked_in"|"aliquoted"|"disposed";
export function validateCustodyAction(input:{action:CustodyAction;status:string;fromLocation?:string;toLocation?:string;toCustodian?:string;note?:string}):{valid:boolean;reason?:string}{
 if(input.status==="disposed")return {valid:false,reason:"sample_disposed"};
 if(input.action==="received"&&input.status!=="registered")return {valid:false,reason:"sample_already_received"};
 if(input.action==="transferred"&&(!input.toLocation||!input.toCustodian))return {valid:false,reason:"transfer_requires_destination_and_custodian"};
 if(input.action==="checked_in"&&!input.toLocation)return {valid:false,reason:"check_in_requires_location"};
 if(input.action==="aliquoted"&&!input.note)return {valid:false,reason:"aliquot_requires_note"};
 if(input.action==="disposed"&&input.status==="registered")return {valid:false,reason:"unreceived_sample_cannot_be_disposed"};
 return {valid:true};
}
