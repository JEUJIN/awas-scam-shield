// CLI runner for the AWAS test suite: node tests/run-tests.js
import { runSuite } from '../src/tests/suite.js';

const report = await runSuite();

for (const r of report.results) {
  console.log(`${r.ok ? '✅' : '❌'} [${r.category}] expect=${r.expect} got=${r.got} (${r.verdict})`);
}

console.log(`\n${report.passed}/${report.total} passed (AI: ${report.ai})`);
const fails = report.results.filter((r) => !r.ok);
if (fails.length) {
  console.log('\nFailures:');
  fails.forEach((f) => console.log(`  [${f.category}] "${f.text.slice(0, 60)}..." → ${f.got}`));
  process.exit(1);
}
