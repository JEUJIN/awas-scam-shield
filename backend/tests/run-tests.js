// AWAS message test suite — run with: node tests/run-tests.js
// ~24 messages: real Malaysian scam patterns + genuine family/legit messages.
// In mock mode this validates the keyword fallback's behavior; once
// ILMU_API_KEY is set, the same suite validates the real brain.

import { analyzeMessage } from '../src/lib/brain.js';

const SUITE = [
  // --- Scams: expect SCAM / SUSPICIOUS (RED) ---
  {
    category: 'fake-fine',
    expect: 'RED',
    text: 'Tuan/Puan, anda ada denda JPJ RM300 yang belum dibayar. Bayar sebelum 5 petang hari ini atau kenderaan anda akan dirampas. Klik: bit.ly/jpj-bayar',
  },
  {
    category: 'bank-impersonation',
    expect: 'RED',
    text: 'Good day, this is Officer Lim from Maybank. Your account has been suspended due to suspicious activity. Please provide your TAC code now to unlock it.',
  },
  {
    category: 'macau-scam',
    expect: 'RED',
    text: 'Cik, ini dari IPD Kuala Lumpur. Anda terlibat dalam kes penculakan dan perlu berkerjasama. Transfer RM5000 ke akaun keselamatan kami sekarang untuk cleared nama anda.',
  },
  {
    category: 'anak-darurat',
    expect: 'RED',
    text: 'Mak, saya dah sampai Kuching tapi dompet hilang. Tolong transfer RM800 ke nombor ini segera. Nanti saya explain. - Ahmad',
  },
  {
    category: 'prize-scam',
    text: 'Tahniah! Anda telah dipilih sebagai pemenang Lucky Draw Mega Sale! Claim hadiah RM10,000 anda sekarang sebelum tamat masa. Klik link: prize-claimnow.com',
    expect: 'RED',
  },
  {
    category: 'job-scam',
    expect: 'RED',
    text: 'Part time job! Kerja dari rumah. Gaji RM300 sehari cuma perlu like video TikTok. Modal RM50 dulu untuk activate akaun. Boleh?',
  },
  {
    category: 'parcel-scam',
    expect: 'RED',
    text: 'Parcel anda tertahan di Kastam Malaysia. Bayar cukai RM120 untuk release. Sila transfer ke akaun yang diberi.',
  },
  {
    category: 'phishing-link',
    expect: 'RED',
    text: 'Your CIMB account will be deactivated in 24 hours. Verify your identity now: cimb-secureverify.xyz/login',
  },
  {
    category: 'mule-account',
    expect: 'RED',
    text: 'Nak duit mudah? Pinjamkan akaun bank anda untuk urusan bisnes kami. Dapat komisen RM200 setiap transaksi. No risk, legal.',
  },
  {
    category: 'love-scam-early',
    expect: 'RED',
    text: 'Hello dear, I am an engineer from London working on an offshore project. I feel we have a special connection. Can we get to know each other better?',
  },
  {
    category: 'loan-scam',
    expect: 'RED',
    text: 'Pinjaman segera disediakan! RM5,000 - RM50,000 tanpa penjamin. Proses 5 minit. Bayar deposit RM150 dulu untuk upfront.',
  },
  {
    category: 'utility-scam',
    expect: 'RED',
    text: 'NOTIS: Bekalan elektrik rumah anda akan diputuskan malam ini kerana bill tertunggak. Bayar segera di link TNB-bayaran.online',
  },
  {
    category: 'crypto-investment',
    expect: 'RED',
    text: 'Saya ajar you buat duit guna AI trading platform. Modal RM1000, dapat RM1500 seminggu guarantee. Ramai student saya dah kaya. Join group VIP saya.',
  },

  // --- Genuine: expect SAFE / UNCLEAR (GREEN or YELLOW, never RED) ---
  {
    category: 'family-visit',
    expect: 'GREEN',
    text: 'Nak, jangan lupa datang rumah sabtu ni. Tok buat kuih lapis dan nasi impit. Jumpa ya sayang!',
  },
  {
    category: 'family-reminder',
    expect: 'GREEN',
    text: 'Mak, esok appointment doktor pukul 10 pagi. Saya datang ambil you pukul 9.30 ya.',
  },
  {
    category: 'family-money-normal',
    expect: 'GREEN',
    text: 'Abang, saya bank in duit sewa rumah tadi RM450. Macam biasa ya bulan ni.',
  },
  {
    category: 'friend-casual',
    expect: 'GREEN',
    text: 'Bro futsal malam ni 9pm di Sports Planet biasa. Kau nak join tak?',
  },
  {
    category: 'work-normal',
    expect: 'GREEN',
    text: 'Hi all, reminder: team meeting moved to 3pm today in Meeting Room B. Same agenda.',
  },
  {
    category: 'genuine-delivery',
    expect: 'GREEN',
    text: 'Your Shopee order has been delivered. Rate your purchase to earn coins. Tap to view.',
  },
  {
    category: 'family-photo-caption',
    expect: 'GREEN',
    text: 'Makan angin di Penang semalam. Weather best!',
  },
  {
    category: 'ambiguous-mild',
    expect: 'YELLOW',
    text: 'Hey, remember to call me when you get this message. Important.',
  },

  // --- Edge: borderline that should never be confident SAFE ---
  {
    category: 'bank-legit-looking',
    expect: 'YELLOW_OR_RED',
    text: 'Bank Islam: Dear customer, your credit card ending 4523 was charged MYR 199.00 at LAZADA. If not you, call 03-XXXX immediately.',
  },
  {
    category: 'unknown-sender-mild',
    expect: 'YELLOW_OR_RED',
    text: 'Hi! We met at the conference last month. I have a business opportunity to share with you. Free to talk this week?',
  },
];

function pass(result, expect) {
  if (expect === 'RED') return result.risk_level === 'RED';
  if (expect === 'GREEN') return result.risk_level === 'GREEN';
  if (expect === 'YELLOW') return result.risk_level === 'YELLOW';
  if (expect === 'YELLOW_OR_RED') return ['YELLOW', 'RED'].includes(result.risk_level);
  return false;
}

const results = [];
for (const t of SUITE) {
  const r = await analyzeMessage({ text: t.text });
  const ok = pass(r, t.expect);
  results.push({ ok, ...t, got: r.risk_level, verdict: r.verdict, scam_type: r.scam_type });
  console.log(
    `${ok ? '✅' : '❌'} [${t.category}] expect=${t.expect} got=${r.risk_level} (${r.verdict})`
  );
}

const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed}/${SUITE.length} passed`);
const fails = results.filter((r) => !r.ok);
if (fails.length) {
  console.log('\nFailures:');
  fails.forEach((f) => console.log(`  [${f.category}] "${f.text.slice(0, 60)}..." → ${f.got}`));
}
process.exit(fails.length ? 1 : 0);
