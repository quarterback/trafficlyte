# Trafficlyte SDK

**Put a decision between an agent's proposed action and its execution.**

Trafficlyte is a TypeScript SDK for delegated authority, evidence checks and human review. An application supplies rules and trusted records. Trafficlyte returns a decision receipt explaining whether the action can proceed, needs evidence, needs a human or specialist, or must be denied. No AI model, API key, network service or runtime dependency required.

## Try it

Node 20+.

```sh
npm install
npm test
npm run demo
```

After merge, install from GitHub: `npm install github:quarterback/trafficlyte`. No npm registry release yet.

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
