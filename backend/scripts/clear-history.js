// Clears the messages table (production or local, per DATABASE_URL).
// Threats table is untouched. Run: node scripts/clear-history.js
import 'dotenv/config';

const pg = (await import('postgres')).default(process.env.DATABASE_URL, { max: 1 });

await pg`DELETE FROM messages`;
const rows = await pg`SELECT COUNT(*)::int as count FROM messages`;
console.log('messages remaining:', rows[0].count);
await pg.end();
process.exit(0);
