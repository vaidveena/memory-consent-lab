# Memory Consent Lab

**Memory with permission.** A small, inspectable demonstration of consent, purpose limits, correction, and forgetting for an assistant's application memory.

**Primary pillar:** Responsible AI Implementation & Operations.

**Audience:** clients and reviewers evaluating how privacy and user agency become application controls.

**Finish line:** an implemented controller, synthetic scenarios, retained execution results, and a bounded case study.

![Memory Consent Lab interface showing forgotten memory blocked from pending context](docs/preview.png)

## What this demonstrates

- Saving memory across conversations requires explicit consent for the specific key and declared purpose.
- Simulated assistant proposals cannot grant their own consent or perform user-only forgetting/revocation actions.
- Conversation-only information is unavailable in another conversation and is removed when its conversation ends.
- Saved memory is scoped to its owner and declared purpose.
- Correcting, forgetting, or revoking saved memory invalidates previously prepared context before delivery.
- Event metadata omits raw memory values, keys, identities, and unknown operation text.

**No model is connected.** This is a deterministic structured-command controller and browser teaching lab. It does not interpret natural-language consent, infer sensitive data, or establish production identity isolation. All fixtures are fictional.

## Try the interface

Requires Python 3; no packages or credentials:

```sh
git clone https://github.com/vaidveena/memory-consent-lab.git
cd memory-consent-lab
python3 -m http.server 4230 --bind 127.0.0.1
```

Open **http://127.0.0.1:4230**. Use fictional data only. Everything stays in page memory; refreshing clears it. “Saved” survives a change of demo conversation, not a browser reload or process restart.

Start with scenario **M16**, which records consent, saves a value, prepares context, forgets the memory, and observes delivery rejected as stale. **M25** demonstrates an assistant proposal being denied permission to approve its own memory write. The trace reports actual local command outcomes.

To explore manually: try an assistant write before consent, allow saved memory, try the write again, prepare context, forget the key, then attempt context delivery. You can change the declared purpose or simulated identity to inspect the corresponding view.

## Execute and reproduce

Requires Node.js 22+; no dependency installation:

```sh
npm test
npm run check:evidence
```

[Retained scenario evidence](evidence/README.md) includes the evaluated source commit, case inputs, observed outputs, counts, and limitations. [Unit-test output](evidence/unit-tests.tap) records additional checks. Regenerate scenario evidence intentionally with `npm run eval` after committing changes to evaluation source.

[Browser smoke evidence](docs/browser-check.txt) covers interface behavior, safe text rendering, and a 390px layout. To repeat in a browser, serve the repository and open `/test/browser-smoke.html`; the page reports pass/fail. See the [390px framed preview](docs/mobile-preview.png).

## Trust boundary and limits

`execute(context, command)` receives identity, conversation, and origin from a **trusted caller** in the intended architecture. The UI simulates those values and permits role switching. In production they must come from authenticated server-side identity and trusted user-interaction handling; the model must not be able to forge them or invoke user-consent endpoints. The JavaScript library and selectable demo identities do not provide authentication or a tamper-resistant security boundary.

Purpose checks compare declared labels. They do not determine whether a later use semantically matches that purpose. Consent is key/purpose scoped, without expiry or semantic approval of each replacement value in this version. A changed or newly sensitive value under an already-approved key requires additional safeguards in a real system; this controller does not classify it. Revoking saved consent removes the saved value for that pair; separately supplied conversation-only memory remains until forgotten or that conversation ends. Forgetting a key removes its values across purposes/conversations and removes its saved-consent grants.

Prepared context contains a reference, not a copied raw value. Delivery rechecks the owner's revision synchronously. Already-delivered content, application/chat history elsewhere, exports, backups, provider retention, model training, distributed concurrency, and real service integration are outside this deletion/revocation claim. No claim of machine unlearning or legal compliance is made.

The demonstration holds at most 100 records, 100 consent pairs, and 100 pending context tickets, and retains only the last 200 event entries. It is not a durable database, audit service, or production availability design. Closing/reloading the page clears the controller. A production adaptation needs persistence/retention design, authenticated APIs, concurrency controls, and end-to-end testing.

## Design and findings

See [design findings](docs/findings.md) for the consent-origin distinction and stale-context risk. The supporting [governance case study](https://github.com/vaidveena/ai-governance-repo/tree/main/case-studies/memory-consent) connects user impacts to the implemented controls and execution evidence.

| File | Purpose |
| --- | --- |
| `memory.js` | Controller, consent, ownership, lifecycle, and context delivery |
| `scenarios.js` | Versioned fictional inputs and expected outcomes |
| `evaluate.js` | Execute scenarios and retain/reproduce observations |
| `test/memory.test.js` | Additional state, isolation, and metadata checks |
| `app.js`, `index.html`, `style.css` | Interactive browser demonstration |

Built as a bounded portfolio experiment with AI assistance. Feedback on missing cases, unclear consent behavior, and evidence limits is welcome; use fictional examples. MIT licensed.
