# Design findings and assessment limits

## F-01 — Distinguish consent actions from assistant proposals

**Observed through:** code/design review during development, before source publication. The first controller iteration distinguished the owner but had no user-versus-assistant origin in its command context. Its original finite scenarios did not cover an assistant invoking the consent operation.

**Why it matters:** an owner identity alone does not establish that the person explicitly consented to a proposed write. A model-facing tool must not be able to approve its own persistence.

**Change:** require `user_action` or `assistant_proposal` origin in trusted context. Consent, revocation, forgetting, and conversation closure require a user action. Origin supplied inside a command is rejected. The intended server integration must establish this context; the browser demo itself does not authenticate it.

**Verification:** M25–M27 exercise denied self-consent, protected user controls, and allowed assistant saving after user consent. An additional unit test checks missing origin and attempted command-level origin injection. Consult the retained evidence for observed outcomes.

**Limit:** this does not evaluate whether a natural-language interaction genuinely expresses informed consent, whether a UI creates consent fatigue, or whether a production server authenticates origin correctly.

## F-02 — Forgetting must account for pending context

**Type:** design risk addressed and evaluated, not an observed incident or a demonstrated production vulnerability.

**Why it matters:** deleting a record would be insufficient if an earlier queued request retained an independent raw copy and delivered it later.

**Implementation:** preparation retains a context reference and revision without raw memory values. Corrections, forgetting, consent changes, and conversation ending invalidate previously prepared context. Delivery checks the current revision before retrieving values. Context tickets are owner/conversation bound and one use.

**Verification:** M15–M20 exercise correction/deletion/revocation after preparation, cross-owner and cross-conversation consumption, and replay. Additional unit checks verify that prepared responses contain no raw memory value and that mutations yield no delivered memories from the old ticket.

**Limit:** the check is synchronous in a single-process controller. It does not retract data already delivered or establish correctness across distributed queues, caches, replicas, model requests, or chat histories.

## What the results support

The retained results support the listed control expectations for the committed controller and synthetic cases. They are actual code executions, authored and reviewed within this project. The fixtures and evaluation expectations are not an independent benchmark. No statistical reliability, fairness, comprehensive privacy assurance, natural-language consent understanding, or production readiness conclusion follows from an all-pass result.
