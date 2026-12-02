// Quick helper: sample real entries from the seeded threats table.
// Run: node scripts/list-threats.js [count]
import { db, threatCounts } from '../src/lib/db.js';

const count = Number(process.argv[2] ?? 15);

const entities = db
  .prepare("SELECT display_name, source, date_added FROM threats WHERE type='entity' AND length(value) > 6 ORDER BY RANDOM() LIMIT ?")
  .all(count);
const domains = db
  .prepare("SELECT value, display_name, source FROM threats WHERE type='domain' LIMIT 10")
  .all();
const phones = db
  .prepare("SELECT value, display_name, source FROM threats WHERE type='phone' LIMIT 5")
  .all();

console.log('=== REAL ENTITY NAMES (exact matches trigger RED) ===');
entities.forEach((r) => console.log(`- ${r.display_name}  [${r.source.includes('SC') ? 'SC' : 'BNM'} list, ${r.date_added ?? 'n/a'}]`));

console.log('\n=== REAL FLAGGED DOMAINS ===');
domains.forEach((r) => console.log(`- ${r.value}  (${r.display_name})`));

console.log('\n=== REAL FLAGGED PHONES ===');
phones.forEach((r) => console.log(`- ${r.value}  (${r.display_name})`));

console.log('\n=== TOTALS ===');
console.table(threatCounts());
db.close();
