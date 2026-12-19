# Trafficlyte SDK

**Trafficlyte checks whether an AI agent can take an action on someone’s behalf.**

A customer asks for a $750 refund. The store has proof of purchase, but the support agent can issue only $500 on its own. Under the store’s [refund policy](#refund-example), a manager has to approve the request. A $1,250 refund would exceed the store’s limit even with a manager’s approval.

You supply the rules and the records for each request. Trafficlyte explains whether the agent can proceed, needs more evidence, must ask a person to review the request or has to stop. Your application decides how to enforce the answer and handles the refund.

Trafficlyte is a TypeScript library. It runs without an AI model, API key, network connection or runtime dependencies.

## Try it

Install [Trafficlyte from npm](https://www.npmjs.com/package/trafficlyte) with Node.js 20 or later.

```sh
npm install trafficlyte
```

From a local copy of this repository, run the tests and demo.

```sh
npm install
npm test
npm run demo
```

```typescript
import { Trafficlyte } from 'trafficlyte';
const router = new Trafficlyte();
const receipt = router.evaluate(input);
if (receipt.route === 'escalate') {
  // Store the receipt and send the proposal to an authorized reviewer.
}
```

See [refund.mjs](examples/refund.mjs) for the complete input model and [refund.json](examples/refund.json) for the CLI.

```sh
node bin/trafficlyte.mjs evaluate examples/refund.json
# 0: execute; 1: other decision; 2: invalid input / CLI failure
```

## Refund example

The policy permits refunds up to $1,000 and requires verified purchase evidence. An agent can refund up to $500 on a specific order; a manager may approve higher amounts within policy. Monetary amounts are in integer minor currency units.

| Proposed action | Route |
|---|---|
| $25, purchase confirmed | execute |
| $25, missing evidence | verify |
| $750, purchase confirmed | escalate |
| $750, authorized manager approves exact proposal | execute |
| Specialist needed | specialist |
| $1,250, even with manager approval | deny |

The receipt records the route, reasons, outstanding evidence, reviewer roles, references to grants, evidence and review records, policy revision and proposal binding. A later call can re-evaluate with fresh records. The host stores the sequence.

## Data model

| Record | Contents |
|---|---|
| Proposal | Stable ID, principal, agent, action, resource, amount, currency |
| Policy | ID, immutable revision, one rule per action, absolute limit, mandatory review threshold, evidence, reviewer roles, risk thresholds |
| Grant | Principal, agent, action, resource, currency, direct limit, expiry, revocation, permission to request review |
| Assessment | Uncertainty, stakes, novelty (0–5), domain match; trusted host input |
| Evidence | ID, type, exact proposal binding, expiry, verification state |
| Review | ID, binding, reviewer identity, role, outcome, expiry, human or specialist |
| Receipt | Schema version, policy revision, time, route, reasons, record IDs, required roles and evidence |

Deny unknown actions, limit breaches and missing delegation; honor valid rejection; verify missing evidence or uncertainty; refer specialist cases; require human approval for authority or stakes gaps; otherwise permit execution. Both approval gates apply if needed. Approval cannot waive required evidence or the absolute limit.

## Application boundary and limits

The host authenticates the requester, loads trusted policy and grants, verifies evidence, independently determines assessments, authenticates reviewers and checks their current roles. Do not let an agent supply its own grant, assessment, approval or verification record. This SDK is not authentication or a replacement for IAM.

The proposal schema models one resource and one amount. Unknown proposal fields are rejected. Extend schema and binding together for additional action parameters. Use a new proposal ID for changed requests and new policy revision for changed policy. The binding is deterministic serialization, not a signature; it contains potentially sensitive fields. Reviews are trusted records, not signed credentials.

At execution load fresh state and call `router.requireAuthorization(input)`. The host must enforce atomicity where needed, one-time use, idempotency, and exact correspondence between execution and proposal. The SDK does not execute actions, manage queues, persist state, send notifications, authenticate reviewers, verify signatures or prevent bypass from other code paths. It does not implement Cedar, OPA, ODRL or an external standard. This is a reference implementation, not a production security certification.

## Development

```sh
npm run build
npm test
npm run demo
npm pack
```

Derived from [Judgment Routing](https://github.com/quarterback/judgment-routing): four routing paths, uncertainty/stakes/authority/novelty signals and decision receipts. Trafficlyte adds explicit denial, scoped grants, bound reviews, expiry and testable policy limits. The 0.1 data model is subject to change.

MIT license.
