export type RequisitionStatusCount={_id:string;count:number};
export function summarizeRequisitionOversight(groups:RequisitionStatusCount[],staleSubmitted:number,urgentPending:number,asOf=new Date()){
 const counts=Object.fromEntries(groups.map(({_id,count})=>[_id,Math.max(0,Math.trunc(count))]));
 const submitted=counts.submitted||0,approved=counts.approved||0,rejected=counts.rejected||0;
 return {asOf:asOf.toISOString(),total:submitted+approved+rejected,submitted,approved,rejected,staleSubmitted:Math.min(submitted,Math.max(0,Math.trunc(staleSubmitted))),urgentPending:Math.min(submitted,Math.max(0,Math.trunc(urgentPending)))};
}
