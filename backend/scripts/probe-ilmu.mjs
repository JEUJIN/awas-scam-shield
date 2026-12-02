// Direct ILMU API probe — one call, diagnostic only.
import 'dotenv/config';

const body = JSON.stringify({
  model: process.env.ILMU_MODEL ?? 'ilmu-glm-5.3',
  temperature: 0.1,
  response_format: { type: 'json_object' },
  messages: [
    { role: 'user', content: 'Reply with JSON {"ok":true} only.' },
  ],
});

console.log('URL:', `${process.env.ILMU_API_URL}/chat/completions`);
console.log('Model:', process.env.ILMU_MODEL);
console.log('Key set:', process.env.ILMU_API_KEY ? `${process.env.ILMU_API_KEY.slice(0, 8)}...` : 'MISSING');

try {
  const res = await fetch(`${process.env.ILMU_API_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.ILMU_API_KEY}`,
    },
    body,
  });
  console.log('HTTP status:', res.status);
  const text = await res.text();
  console.log('Response:', text.slice(0, 500));
} catch (e) {
  console.error('Fetch failed:', e.message);
  console.error('Cause:', e.cause?.message ?? e.cause ?? 'none');
}
process.exit(0);
