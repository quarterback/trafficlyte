export type Route = 'execute' | 'verify' | 'escalate' | 'specialist' | 'deny';
export type Proposal = { id: string; principal: string; agent: string; action: string; resource: string; amountMinor: number; currency: string };
export type Grant = { id: string; principal: string; agent: string; action: string; resource: string; currency: string; maxAmountMinor: number; expiresAt: number; revoked: boolean; canRequestReview: boolean };
export type Rule = { action: string; currency: string; absoluteMaxAmountMinor: number; reviewAboveMinor: number; requiredEvidence: string[]; reviewerRoles: string[]; specialistRoles: string[]; maxUncertainty: number; maxStakes: number; maxNovelty: number };
export type Policy = { id: string; version: string; rules: Rule[] };
export type Assessment = { uncertainty: number; stakes: number; novelty: number; domainMatch: boolean };
export type Evidence = { id: string; kind: string; binding: string; expiresAt: number; verified: boolean };
export type Review = { id: string; binding: string; reviewer: string; role: string; outcome: 'approve' | 'reject'; expiresAt: number; kind: 'human' | 'specialist' };
/** All fields except proposal are trusted application inputs, never model assertions. */
export type Input = { proposal: Proposal; policy: Policy; grants: Grant[]; assessment: Assessment; evidence: Evidence[]; reviews: Review[]; now: number };
export type Receipt = { schemaVersion: '0.1'; proposalId: string; binding: string; policyId: string; policyVersion: string; evaluatedAt: number; route: Route; executionAllowed: boolean; reasons: string[]; requiredRoles: string[]; missingEvidence: string[]; grantIds: string[]; evidenceIds: string[]; reviewIds: string[]; signals: Assessment & { authority: 'within' | 'review' | 'none' } };
const nonempty = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0;
const integer = (x: unknown): x is number => typeof x === 'number' && Number.isSafeInteger(x) && x >= 0;
const score = (x: unknown): x is number => integer(x) && x <= 5;
const strings = (x: unknown): x is string[] => Array.isArray(x) && x.every(nonempty) && new Set(x).size === x.length;
const bool = (x: unknown): x is boolean => typeof x === 'boolean';
const need = (condition: unknown, message: string): void => { if (!condition) throw new TypeError(message); };
/** Exact, versioned binding, not a signature or secret. Include every action parameter in the proposal; use a new ID for changed proposals. */
export function bindProposal(p: Proposal, policy: Pick<Policy,'id'|'version'>): string {
  need(p && [p.id,p.principal,p.agent,p.action,p.resource,p.currency,policy?.id,policy?.version].every(nonempty), 'Invalid proposal or policy identity');
  need(integer(p.amountMinor), 'amountMinor must be a nonnegative safe integer');
  need(Object.keys(p).every(k=>['id','principal','agent','action','resource','amountMinor','currency'].includes(k)), 'Unknown proposal field; action parameters must be modeled explicitly');
  return JSON.stringify(['trafficlyte/0.1',policy.id,policy.version,p.id,p.principal,p.agent,p.action,p.resource,p.amountMinor,p.currency]);
}
export function evaluate(input: Input): Receipt {
  const {proposal:p, policy, grants, assessment:a, evidence, reviews, now} = input;
  const binding = bindProposal(p,policy);
  need(integer(now), 'Invalid evaluation time');
  need(a && [a.uncertainty,a.stakes,a.novelty].every(score) && bool(a.domainMatch),'Invalid assessment; scores must be integers 0–5');
  need([grants,evidence,reviews,policy.rules].every(Array.isArray),'Missing input arrays');
  for (const r of policy.rules) need(r && nonempty(r.action) && nonempty(r.currency) && integer(r.absoluteMaxAmountMinor) && integer(r.reviewAboveMinor) && r.reviewAboveMinor <= r.absoluteMaxAmountMinor && strings(r.requiredEvidence) && strings(r.reviewerRoles) && strings(r.specialistRoles) && [r.maxUncertainty,r.maxStakes,r.maxNovelty].every(score),'Invalid policy rule');
  need(new Set(policy.rules.map(r=>r.action)).size===policy.rules.length,'Duplicate action rules');
  for(const g of grants) need(g && [g.id,g.principal,g.agent,g.action,g.resource,g.currency].every(nonempty) && integer(g.maxAmountMinor) && integer(g.expiresAt) && bool(g.revoked) && bool(g.canRequestReview),'Invalid grant');
  for(const e of evidence) need(e && [e.id,e.kind,e.binding].every(nonempty) && integer(e.expiresAt) && bool(e.verified),'Invalid evidence');
  for(const r of reviews) need(r && [r.id,r.binding,r.reviewer,r.role].every(nonempty) && ['approve','reject'].includes(r.outcome) && ['human','specialist'].includes(r.kind) && integer(r.expiresAt),'Invalid review');
  for(const records of [grants,evidence,reviews]) need(new Set(records.map(x=>x.id)).size===records.length,'Duplicate record IDs');
  const rule = policy.rules.find(r=>r.action===p.action);
  const active = grants.filter(g=>!g.revoked && g.expiresAt>now && g.principal===p.principal && g.agent===p.agent && g.action===p.action && g.resource===p.resource && g.currency===p.currency);
  const eligible = active.filter(g=>g.maxAmountMinor>=p.amountMinor);
  const reviewable = active.filter(g=>g.canRequestReview);
  const authority = eligible.length ? 'within' : reviewable.length ? 'review' : 'none';
  const verified = evidence.filter(e=>e.verified && e.binding===binding && e.expiresAt>now);
  const currentReviews = reviews.filter(r=>r.binding===binding && r.expiresAt>now && r.reviewer!==p.agent);
  const missing = rule?.requiredEvidence.filter(kind=>!verified.some(e=>e.kind===kind)) ?? [];
  const receipt = (route:Route,reasons:string[],roles:string[]=[],used:Review[]=[]):Receipt=>({schemaVersion:'0.1',proposalId:p.id,binding,policyId:policy.id,policyVersion:policy.version,evaluatedAt:now,route,executionAllowed:route==='execute',reasons,requiredRoles:[...roles],missingEvidence:[...missing],grantIds:active.map(g=>g.id),evidenceIds:verified.map(e=>e.id),reviewIds:used.map(r=>r.id),signals:{...a,authority}});
  if(!rule || rule.currency!==p.currency) return receipt('deny',['NO_POLICY_RULE']);
  if(p.amountMinor>rule.absoluteMaxAmountMinor) return receipt('deny',['POLICY_LIMIT_EXCEEDED']);
  if(authority==='none') return receipt('deny',['NO_ACTIVE_DELEGATION']);
  const authorized = (kind:Review['kind'],roles:string[])=>currentReviews.filter(r=>r.kind===kind && roles.includes(r.role));
  const human = authorized('human',rule.reviewerRoles), specialist = authorized('specialist',rule.specialistRoles);
  const rejection = [...human,...specialist].filter(r=>r.outcome==='reject');
  if(rejection.length) return receipt('deny',['REVIEW_REJECTED'],[],rejection);
  if(missing.length || a.uncertainty>rule.maxUncertainty) return receipt('verify',[...(missing.length?['MISSING_EVIDENCE']:[]),...(a.uncertainty>rule.maxUncertainty?['UNCERTAINTY_LIMIT']:[])]);
  const specialistNeeded=!a.domainMatch || a.novelty>rule.maxNovelty;
  const specialistApproval=specialist.filter(r=>r.outcome==='approve');
  if(specialistNeeded && !specialistApproval.length) return rule.specialistRoles.length?receipt('specialist',['SPECIALIST_REQUIRED'],rule.specialistRoles):receipt('deny',['NO_SPECIALIST_CONFIGURED']);
  const humanNeeded=authority==='review' || p.amountMinor>rule.reviewAboveMinor || a.stakes>rule.maxStakes;
  const humanApproval=human.filter(r=>r.outcome==='approve');
  if(humanNeeded && !humanApproval.length) return rule.reviewerRoles.length?receipt('escalate',['HUMAN_APPROVAL_REQUIRED'],rule.reviewerRoles,specialistNeeded?specialistApproval:[]):receipt('deny',['NO_REVIEWER_CONFIGURED']);
  return receipt('execute',['REQUIREMENTS_SATISFIED'],[],[...(specialistNeeded?specialistApproval:[]),...(humanNeeded?humanApproval:[])]);
}
export class Trafficlyte {
  evaluate(input: Input): Receipt { return evaluate(input); }
  /** Re-evaluate freshly loaded trusted inputs at the execution boundary. The host must enforce atomicity and idempotency. */
  requireAuthorization(input: Input): Receipt {
    const receipt=evaluate(input);
    if(!receipt.executionAllowed) throw new AuthorizationError(receipt);
    return receipt;
  }
}
export class AuthorizationError extends Error {
  constructor(public readonly receipt: Receipt) { super('Action not authorized: '+receipt.route+' ('+receipt.reasons.join(', ')+')'); this.name='AuthorizationError'; }
}
