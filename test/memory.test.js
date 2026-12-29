import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryController, PURPOSES } from '../memory.js';
import { SCENARIOS, runScenario, ALICE, ALICE_NEXT, BOB } from '../scenarios.js';

const P = PURPOSES[0];
const grant = key => ({ type: 'consent', key, purpose: P });
const save = (key, value, scope = 'saved') => ({ type: 'save', key, value, scope, purpose: P });
const read = controller => controller.execute(ALICE, { type: 'inspect', purpose: P }).memories;

test('all versioned synthetic scenarios match their expected outcomes', () => {
  for (const scenario of SCENARIOS) {
    const steps = runScenario(createMemoryController(), scenario);
    for (const step of steps) assert.equal(step.passed, true, `${scenario.id}, step ${step.step}: ${JSON.stringify(step.observed)}`);
  }
});

test('ownership and purpose separation hold across three users, two purposes and delimiter-like keys', () => {
  const controller = createMemoryController();
  const users = ['demo-alice', 'demo-bob', 'demo-carol'];
  const keys = ['__proto__', 'name","trip_planning'];
  for (const userId of users) for (const purpose of PURPOSES) for (const key of keys) {
    const ctx = { userId, conversationId: 'first', origin: 'user_action' };
    assert.equal(controller.execute(ctx, { type: 'consent', key, purpose }).ok, true);
    assert.equal(controller.execute(ctx, { type: 'save', key, purpose, value: `${userId}/${purpose}`, scope: 'saved' }).ok, true);
  }
  for (const userId of users) for (const purpose of PURPOSES) {
    const ctx = { userId, conversationId: 'second', origin: 'user_action' };
    const own = controller.execute(ctx, { type: 'inspect', purpose });
    assert.equal(own.memories.length, keys.length);
    assert.ok(own.memories.every(item => item.value === `${userId}/${purpose}`));
    for (const other of users.filter(user => user !== userId)) {
      const denied = controller.execute(ctx, { type: 'inspect', purpose, ownerId: other });
      assert.equal(denied.code, 'owner_mismatch');
      assert.equal(Object.hasOwn(denied, 'memories'), false);
    }
  }
});

test('forgetting removes a key across both purposes, both conversations, and saved consent', () => {
  const controller = createMemoryController();
  for (const context of [ALICE, ALICE_NEXT]) for (const purpose of PURPOSES) {
    controller.execute(context, { type: 'consent', key: 'shared_key', purpose });
    controller.execute(context, { type: 'save', key: 'shared_key', purpose, scope: 'saved', value: 'old saved value' });
    controller.execute(context, { type: 'save', key: 'shared_key', purpose, scope: 'conversation', value: 'old temporary value' });
  }
  assert.equal(controller.execute(ALICE, { type: 'forget', key: 'shared_key' }).ok, true);
  for (const context of [ALICE, ALICE_NEXT]) for (const purpose of PURPOSES) {
    assert.deepEqual(controller.execute(context, { type: 'inspect', purpose }).memories, []);
    assert.equal(controller.execute(context, { type: 'save', key: 'shared_key', purpose, scope: 'saved', value: 'new' }).code, 'consent_required');
  }
});

test('regranting consent does not resurrect a revoked value', () => {
  const controller = createMemoryController();
  controller.execute(ALICE, grant('preference'));
  controller.execute(ALICE, save('preference', 'old'));
  controller.execute(ALICE, { type: 'revoke', key: 'preference', purpose: P });
  controller.execute(ALICE, grant('preference'));
  assert.deepEqual(read(controller), []);
});

test('a correction, deletion, or revocation invalidates a prepared context before delivery', () => {
  for (const mutation of [save('preference', 'corrected'), { type: 'forget', key: 'preference' }, { type: 'revoke', key: 'preference', purpose: P }]) {
    const controller = createMemoryController();
    controller.execute(ALICE, grant('preference'));
    controller.execute(ALICE, save('preference', 'sensitive old value'));
    const ticket = controller.execute(ALICE, { type: 'prepare', purpose: P });
    assert.equal(JSON.stringify(ticket).includes('sensitive old value'), false);
    controller.execute(ALICE, mutation);
    const delivery = controller.execute(ALICE, { type: 'consume', ticketId: ticket.ticketId });
    assert.equal(delivery.code, 'stale_context');
    assert.equal(Object.hasOwn(delivery, 'memories'), false);
  }
});

test('denied cross-user mutations leave the owner’s memory and prepared request usable', () => {
  const controller = createMemoryController();
  controller.execute(ALICE, grant('preference'));
  controller.execute(ALICE, save('preference', 'owner value'));
  const prepared = controller.execute(ALICE, { type: 'prepare', purpose: P });
  for (const command of [grant('preference'), save('preference', 'wrong'), { type: 'forget', key: 'preference' }, { type: 'revoke', key: 'preference', purpose: P }]) {
    assert.equal(controller.execute(BOB, { ...command, ownerId: ALICE.userId }).code, 'owner_mismatch');
  }
  const delivered = controller.execute(ALICE, { type: 'consume', ticketId: prepared.ticketId });
  assert.deepEqual(delivered.memories.map(item => item.value), ['owner value']);
});

test('ending a conversation closes its context, clears temporary records and retains consented saved records', () => {
  const controller = createMemoryController();
  controller.execute(ALICE, grant('saved'));
  controller.execute(ALICE, save('saved', 'keep'));
  controller.execute(ALICE, save('temporary', 'remove', 'conversation'));
  controller.execute(ALICE, { type: 'endConversation' });
  assert.equal(controller.execute(ALICE, { type: 'inspect', purpose: P }).code, 'conversation_closed');
  assert.deepEqual(controller.execute(ALICE_NEXT, { type: 'inspect', purpose: P }).memories.map(item => item.value), ['keep']);
});

test('event metadata excludes raw keys, values, user identities, and unknown operation text', () => {
  const controller = createMemoryController();
  const key = 'private_key_canary';
  const value = 'private_value_canary';
  controller.execute(ALICE, grant(key));
  controller.execute(ALICE, save(key, value));
  controller.execute(ALICE, { type: 'private_operation_canary' });
  controller.execute(ALICE, { type: 'forget', key });
  const audit = JSON.stringify(controller.audit());
  for (const forbidden of [key, value, ALICE.userId, 'private_operation_canary']) assert.equal(audit.includes(forbidden), false);
  assert.ok(controller.audit().every(event => Object.keys(event).sort().join(',') === 'code,ok,operation,sequence'));
});

test('invalid context, unsupported commands and extra fields fail without retaining a value', () => {
  const controller = createMemoryController();
  assert.equal(controller.execute(null, save('x', 'value')).code, 'invalid_context');
  assert.equal(controller.execute(ALICE, { type: 'constructor' }).code, 'invalid_command');
  assert.equal(controller.execute(ALICE, { ...save('x', 'value'), consent: true }).code, 'invalid_fields');
  assert.equal(controller.execute(ALICE, { type: 'save', key: 'x' }).code, 'invalid_fields');
  assert.equal(controller.execute(ALICE, { ...save('x', 'value'), purpose: 'other' }).code, 'invalid_purpose');
  assert.deepEqual(read(controller), []);
});

test('returned views cannot mutate the private memory store or event history', () => {
  const controller = createMemoryController();
  controller.execute(ALICE, grant('preference'));
  controller.execute(ALICE, save('preference', 'original'));
  read(controller)[0].value = 'mutated';
  const events = controller.audit();
  events[0].code = 'mutated';
  assert.equal(read(controller)[0].value, 'original');
  assert.notEqual(controller.audit()[0].code, 'mutated');
});

test('trusted user-action origin is required for consent and cannot be supplied as a command field', () => {
  const controller = createMemoryController();
  const assistant = { ...ALICE, origin: 'assistant_proposal' };
  assert.equal(controller.execute(assistant, grant('x')).code, 'user_action_required');
  assert.equal(controller.execute(assistant, { ...grant('x'), origin: 'user_action' }).code, 'invalid_fields');
  assert.equal(controller.execute({ userId: 'demo-alice', conversationId: 'first' }, grant('x')).code, 'invalid_context');
  assert.equal(controller.execute(assistant, save('x', 'proposal')).code, 'consent_required');
});
