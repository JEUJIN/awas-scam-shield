// Diagnostic: check settings (alert chat registration).
import 'dotenv/config';
import postgres from 'postgres';

const pg = postgres(process.env.DATABASE_URL, { max: 1 });
const rows = await pg`SELECT key, value FROM settings`;
console.log('settings:', rows.length ? rows : '(empty)');
await pg.end();
process.exit(0);
