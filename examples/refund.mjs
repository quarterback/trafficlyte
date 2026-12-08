import { bindProposal } from '../dist/index.js';
export const now=1700000000000;
export function scenario(amountMinor=75000){
 const proposal={id:'refund-001',principal:'merchant-01',agent:'support-agent',action:'refund',resource:'order-01',amountMinor,currency:'USD'};
 const policy={id:'refunds',version:'1',rules:[{action:'refund',currency:'USD',absoluteMaxAmountMinor:100000,reviewAboveMinor:50000,requiredEvidence:['purchase-confirmed'],reviewerRoles:['manager'],specialistRoles:['fraud-specialist'],maxUncertainty:2,maxStakes:2,maxNovelty:2}]};
 const binding=bindProposal(proposal,policy);
 return {proposal,policy,now,assessment:{uncertainty:0,stakes:1,novelty:0,domainMatch:true},grants:[{id:'grant-01',principal:proposal.principal,agent:proposal.agent,action:proposal.action,resource:proposal.resource,currency:'USD',maxAmountMinor:50000,expiresAt:now+60000,revoked:false,canRequestReview:true}],evidence:[{id:'purchase-01',kind:'purchase-confirmed',binding,expiresAt:now+60000,verified:true}],reviews:[]};
}
export function approve(input,kind='human') {return {...input,reviews:[...input.reviews,{id:kind+'-approval',binding:bindProposal(input.proposal,input.policy),reviewer:kind+'-01',role:kind==='human'?'manager':'fraud-specialist',kind,outcome:'approve',expiresAt:now+60000}]};}
