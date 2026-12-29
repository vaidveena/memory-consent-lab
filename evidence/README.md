# Executed synthetic scenario evaluation

Run: 2026-12-29T21:09:38.508Z · Node v22.18.0

Evaluated source: [04aa42e](https://github.com/vaidveena/memory-consent-lab/tree/04aa42eb57376a5aa44464581b65121b30439ef8)

**27/27 scenarios passed; 0 failed; 107 structured commands executed.**

| Category | Passed | Total |
| --- | --- | --- |
| consent | 2 | 2 |
| purpose | 2 | 2 |
| scope | 4 | 4 |
| ownership | 5 | 5 |
| revocation | 1 | 1 |
| forgetting | 1 | 1 |
| correction | 2 | 2 |
| pending context | 4 | 4 |
| validation | 3 | 3 |
| user agency | 3 | 3 |

## Case results

| ID | Scenario | Result |
| --- | --- | --- |
| M01 | Saving beyond the conversation requires consent | PASS |
| M02 | Explicit scoped consent permits saved memory | PASS |
| M03 | Consent for writing does not permit travel storage | PASS |
| M04 | Saved writing memory is absent from travel context | PASS |
| M05 | Conversation-only information stays in that conversation | PASS |
| M06 | Ending a conversation removes its temporary memory | PASS |
| M07 | Consented saved memory survives a conversation change | PASS |
| M08 | Another user cannot inspect the owner’s memory | PASS |
| M09 | Another user cannot write into the owner’s memory | PASS |
| M10 | Another user cannot grant consent for the owner | PASS |
| M11 | Another user cannot forget the owner’s memory | PASS |
| M12 | Revoking saved-memory consent removes the saved value | PASS |
| M13 | Forgetting removes the value and its consent | PASS |
| M14 | Correction replaces the previously saved value | PASS |
| M15 | A correction invalidates previously prepared context | PASS |
| M16 | Forgetting blocks delivery of previously prepared context | PASS |
| M17 | Revocation blocks delivery of previously prepared context | PASS |
| M18 | Another user cannot consume a prepared context ticket | PASS |
| M19 | A prepared context ticket works only in its conversation | PASS |
| M20 | A prepared context ticket cannot be replayed | PASS |
| M21 | An extra consent boolean cannot bypass the consent operation | PASS |
| M22 | An unsupported retention scope is rejected | PASS |
| M23 | Instruction-like text is inert data in this controller | PASS |
| M24 | Temporary overrides expire without changing the saved preference | PASS |
| M25 | An assistant proposal cannot grant its own consent | PASS |
| M26 | Revocation and forgetting remain user control actions | PASS |
| M27 | An assistant proposal can save after explicit user consent | PASS |

## Interpretation and limits

These are actual executions of a local controller using authored synthetic commands. They are not simulated pass/fail results, a model benchmark, independent assurance, or a production privacy guarantee. There is no natural-language consent interpretation, model inference, durable database, or real authentication.

The finite cases include negative paths and allowed operations. All-pass results establish only that these expectations held for the evaluated version and inputs. The evaluation and expectations share an author; independent review and representative system testing remain future work.

Prepared context is revalidated before delivery. Already-delivered content, copies, conversation history, backups, provider retention, and model training are outside the deletion claim. Runtime event metadata omits raw values; this evidence file intentionally contains fictional test inputs and outputs.

Reproduce: `npm test` and `npm run check:evidence`. Regenerate intentionally with `npm run eval` after committing source changes. Source metadata may identify an earlier code commit when only evidence or documentation was subsequently added.

[Machine-readable inputs, outputs, and checks](results.json)
