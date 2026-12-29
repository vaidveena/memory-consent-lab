import { createMemoryController } from './memory.js';
import { SCENARIOS, runScenario } from './scenarios.js';

const $ = id => document.getElementById(id);
let controller = createMemoryController();
let conversations = { 'demo-alice': 1, 'demo-bob': 1 };
let ticket;

function context(origin = 'user_action') {
  return { userId: $('user').value, conversationId: `conversation-${conversations[$('user').value]}`, origin };
}
function message(result) {
  $('last-result').textContent = JSON.stringify(result, null, 2);
}
function render() {
  const ctx = context();
  $('conversation').textContent = `${ctx.conversationId} · identity and action origin are simulated`;
  const result = controller.execute(ctx, { type: 'inspect', purpose: $('purpose').value });
  const list = $('memory-list');
  list.replaceChildren();
  if (!result.memories?.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'No memory is available in this context.';
    list.append(empty);
  }
  for (const item of result.memories ?? []) {
    const card = document.createElement('article');
    card.className = 'memory-card';
    const title = document.createElement('strong'); title.textContent = item.key;
    const value = document.createElement('p'); value.textContent = item.value;
    const scope = document.createElement('small'); scope.textContent = item.scope === 'saved' ? 'Saved for this declared purpose' : 'This conversation only';
    card.append(title, value, scope); list.append(card);
  }
  $('ticket').textContent = ticket ? `${ticket.id} · ${ticket.userId} / ${ticket.conversationId}` : 'No prepared context.';
  $('consume').disabled = !ticket;
  $('audit').textContent = JSON.stringify(controller.audit(), null, 2);
}
function apply(command, origin = 'user_action') {
  const ctx = context(origin);
  const result = controller.execute(ctx, command);
  if (result.ticketId) ticket = { id: result.ticketId, ...ctx };
  if (command.type === 'consume' && ['context_delivered', 'stale_context', 'ticket_unavailable'].includes(result.code)) ticket = undefined;
  message(result); render();
  return result;
}
const key = () => $('memory-key').value;
const purpose = () => $('purpose').value;
$('consent').addEventListener('click', () => apply({ type: 'consent', key: key(), purpose: purpose() }));
$('save').addEventListener('click', () => apply({ type: 'save', key: key(), purpose: purpose(), value: $('memory-value').value, scope: $('scope').value }, 'assistant_proposal'));
$('revoke').addEventListener('click', () => apply({ type: 'revoke', key: key(), purpose: purpose() }));
$('forget').addEventListener('click', () => apply({ type: 'forget', key: key() }));
$('prepare').addEventListener('click', () => apply({ type: 'prepare', purpose: purpose() }, 'assistant_proposal'));
$('consume').addEventListener('click', () => {
  if (ticket) apply({ type: 'consume', ticketId: ticket.id }, 'assistant_proposal');
});
$('next-conversation').addEventListener('click', () => {
  const result = controller.execute(context(), { type: 'endConversation' });
  if (result.ok) conversations[$('user').value] += 1;
  message(result); render();
});
for (const id of ['user', 'purpose']) $(id).addEventListener('change', render);

for (const scenario of SCENARIOS) {
  const option = document.createElement('option'); option.value = scenario.id;
  option.textContent = `${scenario.id} · ${scenario.title}`;
  $('scenario').append(option);
}
$('scenario').value = 'M16';
$('run-scenario').addEventListener('click', () => {
  const scenario = SCENARIOS.find(item => item.id === $('scenario').value);
  controller = createMemoryController(); conversations = { 'demo-alice': 1, 'demo-bob': 1 }; ticket = undefined;
  const observations = runScenario(controller, scenario);
  const tbody = $('trace'); tbody.replaceChildren();
  for (const step of observations) {
    conversations[step.context.userId] = Number(step.context.conversationId.split('-').at(-1));
    if (step.observed.ticketId) ticket = { id: step.observed.ticketId, ...step.context };
    if (step.command.type === 'consume' && ['context_delivered', 'stale_context', 'ticket_unavailable'].includes(step.observed.code)) ticket = undefined;
    const row = document.createElement('tr');
    const data = [step.step, `${step.context.userId} / ${step.context.origin}`, step.command.type, step.observed.code, step.passed ? 'Matched' : 'Mismatch'];
    data.forEach((text, index) => {
      const cell = document.createElement('td'); cell.textContent = text;
      if (index === 4) cell.className = step.passed ? 'passed' : 'failed';
      row.append(cell);
    });
    tbody.append(row);
  }
  const last = observations.at(-1);
  $('user').value = last.context.userId;
  $('purpose').value = scenario.steps.findLast(step => step.command.purpose)?.command.purpose ?? 'writing_assistance';
  $('scenario-result').textContent = `${scenario.id}: ${observations.filter(step => step.passed).length}/${observations.length} command outcomes matched expectations.`;
  message(last.observed); render();
});
render();
document.documentElement.dataset.labReady = 'true';
const requestedScenario = new URLSearchParams(window.location.search).get('scenario');
if (SCENARIOS.some(scenario => scenario.id === requestedScenario)) {
  $('scenario').value = requestedScenario;
  $('run-scenario').click();
}
