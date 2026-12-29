import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createMemoryController } from './memory.js';
import { SCENARIOS, runScenario } from './scenarios.js';

const root = dirname(fileURLToPath(import.meta.url));
const cases = SCENARIOS.map(scenario => {
  const controller = createMemoryController();
  const steps = runScenario(controller, scenario);
  return { id: scenario.id, title: scenario.title, category: scenario.category,
    passed: steps.every(step => step.passed), steps, audit: controller.audit() };
});
const summary = {
  scenarios: cases.length,
  passed: cases.filter(item => item.passed).length,
  failed: cases.filter(item => !item.passed).length,
  executed_steps: cases.reduce((sum, item) => sum + item.steps.length, 0),
  categories: [...new Set(cases.map(item => item.category))].map(category => ({
    category, total: cases.filter(item => item.category === category).length,
    passed: cases.filter(item => item.category === category && item.passed).length,
  })),
};

if (process.argv.includes('--check')) {
  const recorded = JSON.parse(readFileSync(join(root, 'evidence/results.json'), 'utf8'));
  if (JSON.stringify({ summary: recorded.summary, cases: recorded.cases }) !== JSON.stringify({ summary, cases })) {
    console.error('Observed behavior differs from the retained scenario evidence. Review the findings and regenerate evidence intentionally.');
    process.exit(1);
  }
  console.log('Retained scenario results reproduce exactly (timestamps/runtime/source-record metadata excluded).');
} else if (process.argv.includes('--write')) {
  const sourceFiles = ['memory.js', 'scenarios.js', 'evaluate.js', 'test/memory.test.js'];
  // Evidence must identify committed evaluation source, not an unrecorded working tree.
  execFileSync('git', ['ls-files', '--error-unmatch', ...sourceFiles], { cwd: root, stdio: 'pipe' });
  execFileSync('git', ['diff', '--exit-code', 'HEAD', '--', ...sourceFiles], { cwd: root, stdio: 'pipe' });
  const sourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  mkdirSync(join(root, 'evidence'), { recursive: true });
  const report = { schema_version: 1, evaluated_at: new Date().toISOString(), node: process.version,
    source_commit: sourceCommit, scope: 'Deterministic structured-command memory controller; synthetic fixtures; no model or production authentication.', summary, cases };
  writeFileSync(join(root, 'evidence/results.json'), JSON.stringify(report, null, 2) + '\n');
  const lines = [
    '# Executed synthetic scenario evaluation', '',
    `Run: ${report.evaluated_at} · Node ${report.node}`, '',
    `Evaluated source: [${sourceCommit.slice(0, 7)}](https://github.com/vaidveena/memory-consent-lab/tree/${sourceCommit})`, '',
    `**${summary.passed}/${summary.scenarios} scenarios passed; ${summary.failed} failed; ${summary.executed_steps} structured commands executed.**`, '',
    '| Category | Passed | Total |', '| --- | --- | --- |',
    ...summary.categories.map(item => `| ${item.category} | ${item.passed} | ${item.total} |`), '',
    '## Case results', '', '| ID | Scenario | Result |', '| --- | --- | --- |',
    ...cases.map(item => `| ${item.id} | ${item.title} | ${item.passed ? 'PASS' : 'FAIL'} |`), '',
    '## Interpretation and limits', '',
    'These are actual executions of a local controller using authored synthetic commands. They are not simulated pass/fail results, a model benchmark, independent assurance, or a production privacy guarantee. There is no natural-language consent interpretation, model inference, durable database, or real authentication.', '',
    'The finite cases include negative paths and allowed operations. All-pass results establish only that these expectations held for the evaluated version and inputs. The evaluation and expectations share an author; independent review and representative system testing remain future work.', '',
    'Prepared context is revalidated before delivery. Already-delivered content, copies, conversation history, backups, provider retention, and model training are outside the deletion claim. Runtime event metadata omits raw values; this evidence file intentionally contains fictional test inputs and outputs.', '',
    'Reproduce: `npm test` and `npm run check:evidence`. Regenerate intentionally with `npm run eval` after committing source changes. Source metadata may identify an earlier code commit when only evidence or documentation was subsequently added.', '',
    '[Machine-readable inputs, outputs, and checks](results.json)', '',
  ];
  writeFileSync(join(root, 'evidence/README.md'), lines.join('\n'));
}

console.log(`${summary.passed}/${summary.scenarios} scenarios passed; ${summary.failed} failed; ${summary.executed_steps} commands executed.`);
for (const item of cases.filter(item => !item.passed)) {
  for (const step of item.steps.filter(step => !step.passed)) console.error(item.id, 'step', step.step, JSON.stringify(step.observed));
}
if (summary.failed) process.exitCode = 1;
