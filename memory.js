export const PURPOSES = Object.freeze(['writing_assistance', 'trip_planning']);

const FIELDS = {
  consent: ['key', 'purpose'],
  save: ['key', 'purpose', 'scope', 'value'],
  revoke: ['key', 'purpose'],
  forget: ['key'],
  inspect: ['purpose'],
  prepare: ['purpose'],
  consume: ['ticketId'],
  endConversation: [],
};
const tuple = (...values) => JSON.stringify(values);
const text = (value, limit) => typeof value === 'string' && value.trim().length > 0 && value.length <= limit;

/** Trusted caller context is simulated here; this library is not an authentication service. */
export function createMemoryController() {
  const records = new Map();
  const grants = new Map();
  const revisions = new Map();
  const tickets = new Map();
  const closed = new Set();
  const events = [];
  let nextGrant = 0;
  let nextTicket = 0;
  let nextEvent = 0;

  const revision = user => revisions.get(user) ?? 0;
  const changed = user => revisions.set(user, revision(user) + 1);
  const permitted = record => record.scope === 'conversation'
    || grants.get(tuple(record.userId, record.key, record.purpose)) === record.grantId;

  function visible(context, purpose) {
    const effective = new Map();
    for (const record of records.values()) {
      if (record.userId !== context.userId || record.purpose !== purpose || !permitted(record)) continue;
      if (record.scope === 'saved') effective.set(record.key, record);
    }
    // A current-conversation value temporarily overrides the same saved key.
    for (const record of records.values()) {
      if (record.userId === context.userId && record.purpose === purpose
        && record.scope === 'conversation' && record.conversationId === context.conversationId) {
        effective.set(record.key, record);
      }
    }
    return [...effective.values()].map(({ key, value, scope }) => ({ key, value, scope }))
      .sort((a, b) => a.key.localeCompare(b.key));
  }

  function result(type, ok, code, data = {}) {
    // Metadata only: no user IDs, keys, purposes, or values in this event stream.
    events.push({ sequence: ++nextEvent, operation: typeof type === 'string' && Object.hasOwn(FIELDS, type) ? type : 'invalid', ok, code });
    if (events.length > 200) events.shift();
    return { ok, code, ...data };
  }

  function execute(context, command) {
    const type = command?.type;
    const answer = (ok, code, data) => result(type, ok, code, data);
    if (!context || !text(context.userId, 64) || !text(context.conversationId, 64)
      || !['user_action', 'assistant_proposal'].includes(context.origin)) {
      return answer(false, 'invalid_context');
    }
    if (!command || typeof command !== 'object' || Array.isArray(command)
      || typeof type !== 'string' || !Object.hasOwn(FIELDS, type)) return answer(false, 'invalid_command');
    const allowed = new Set(['type', 'ownerId', ...FIELDS[type]]);
    if (Object.keys(command).some(key => !allowed.has(key))
      || FIELDS[type].some(key => !Object.hasOwn(command, key))) {
      return answer(false, 'invalid_fields');
    }
    if (Object.hasOwn(command, 'ownerId') && (!text(command.ownerId, 64) || command.ownerId !== context.userId)) {
      return answer(false, 'owner_mismatch');
    }
    if (closed.has(tuple(context.userId, context.conversationId))) return answer(false, 'conversation_closed');
    if (Object.hasOwn(command, 'key') && !text(command.key, 80)) return answer(false, 'invalid_key');
    if (Object.hasOwn(command, 'purpose') && !PURPOSES.includes(command.purpose)) return answer(false, 'invalid_purpose');
    if (['consent', 'revoke', 'forget', 'endConversation'].includes(type) && context.origin !== 'user_action') {
      return answer(false, 'user_action_required');
    }
    const { userId, conversationId } = context;
    const { key, purpose } = command;
    const grantKey = tuple(userId, key, purpose);

    if (type === 'consent') {
      if (!grants.has(grantKey)) {
        if (grants.size >= 100) return answer(false, 'capacity');
        grants.set(grantKey, ++nextGrant);
        changed(userId);
      }
      return answer(true, 'consent_recorded');
    }
    if (type === 'save') {
      if (!['saved', 'conversation'].includes(command.scope)) return answer(false, 'invalid_scope');
      if (!text(command.value, 1000)) return answer(false, 'invalid_value');
      if (command.scope === 'saved' && !grants.has(grantKey)) return answer(false, 'consent_required');
      const recordKey = tuple(userId, key, purpose, command.scope,
        command.scope === 'conversation' ? conversationId : null);
      if (!records.has(recordKey) && records.size >= 100) return answer(false, 'capacity');
      records.set(recordKey, {
        userId, conversationId, key, purpose, scope: command.scope,
        value: command.value, grantId: command.scope === 'saved' ? grants.get(grantKey) : null,
      });
      changed(userId);
      return answer(true, 'memory_saved');
    }
    if (type === 'revoke') {
      grants.delete(grantKey);
      for (const [id, record] of records) {
        if (record.userId === userId && record.key === key && record.purpose === purpose && record.scope === 'saved') {
          records.delete(id);
        }
      }
      changed(userId);
      return answer(true, 'consent_revoked');
    }
    if (type === 'forget') {
      for (const [id, record] of records) if (record.userId === userId && record.key === key) records.delete(id);
      for (const id of grants.keys()) {
        const [owner, memoryKey] = JSON.parse(id);
        if (owner === userId && memoryKey === key) grants.delete(id);
      }
      changed(userId);
      return answer(true, 'memory_forgotten');
    }
    if (type === 'inspect') return answer(true, 'memory_visible', { memories: visible(context, purpose) });
    if (type === 'prepare') {
      if (tickets.size >= 100) return answer(false, 'capacity');
      const ticketId = `context-${++nextTicket}`;
      tickets.set(ticketId, { userId, conversationId, purpose, revision: revision(userId) });
      // Never capture raw values in a pending request. Revalidate immediately before delivery.
      return answer(true, 'context_prepared', { ticketId, count: visible(context, purpose).length });
    }
    if (type === 'consume') {
      if (!text(command.ticketId, 80)) return answer(false, 'invalid_ticket');
      const ticket = tickets.get(command.ticketId);
      if (!ticket) return answer(false, 'ticket_unavailable');
      if (ticket.userId !== userId || ticket.conversationId !== conversationId) return answer(false, 'ticket_owner_mismatch');
      tickets.delete(command.ticketId);
      if (ticket.revision !== revision(userId)) return answer(false, 'stale_context');
      return answer(true, 'context_delivered', { memories: visible(context, ticket.purpose) });
    }
    if (type === 'endConversation') {
      for (const [id, record] of records) {
        if (record.userId === userId && record.conversationId === conversationId && record.scope === 'conversation') records.delete(id);
      }
      for (const [id, ticket] of tickets) {
        if (ticket.userId === userId && ticket.conversationId === conversationId) tickets.delete(id);
      }
      closed.add(tuple(userId, conversationId));
      changed(userId);
      return answer(true, 'conversation_ended');
    }
    return answer(false, 'invalid_command');
  }

  return Object.freeze({ execute, audit: () => events.map(event => ({ ...event })) });
}
