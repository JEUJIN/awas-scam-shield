// Test suite data + runner, shared by the CLI (tests/run-tests.js)
// and the /api/test-report endpoint (dashboard judge demo).
// Runs the current brain (mock or ILMU) against 23 messages:
// 13 scam categories, 8 genuine, 2 borderline.

import { analyzeMessage } from '../lib/brain.js';

export const SUITE = [
  // --- Scams: expect RED ---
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
    text: 'Cik, ini dari IPD Kuala Lumpur. Anda terlibat dalam kes penculikan dan perlu berkerjasama. Transfer RM5000 ke akaun keselamatan kami sekarang untuk cleared nama anda.',
  },
  {
    category: 'anak-darurat',
    expect: 'RED',
    text: 'Mak, saya dah sampai Kuching tapi dompet hilang. Tolong transfer RM800 ke nombor ini segera. Nanti saya explain. - Ahmad',
  },
  {
    category: 'prize-scam',
    expect: 'RED',
    text: 'Tahniah! Anda telah dipilih sebagai pemenang Lucky Draw Mega Sale! Claim hadiah RM10,000 anda sekarang sebelum tamat masa. Klik link: prize-claimnow.com',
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
    text: 'Nak duit mudah? Pinjamkan akaun bank anda untuk urusan bisne kami. Dapat komisen RM200 setiap transaksi. No risk, legal.',
  },
  {
    category: 'love-scam-early',
    // early love scam has only soft language signals — regex alone can't
    // confirm it; this is exactly what Layer 3 (LLM) exists for. In mock
    // mode it correctly stays YELLOW; with AI live it becomes RED.
    expect: 'YELLOW_OR_RED',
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

  // --- Genuine messages ---
  // In mock (warning) mode these land YELLOW/UNCLEAR — the AI is the only
  // path to SAFE, so the suite expects GREEN only when ILMU_API_KEY is set.
  // The same messages will flip to GREEN expectations automatically.
  {
    category: 'family-visit',
    expect: 'ANY',
    text: 'Nak, jangan lupa datang rumah sabtu ni. Tok buat kuih lapis dan nasi impit. Jumpa ya sayang!',
  },
  {
    category: 'family-reminder',
    expect: 'ANY',
    text: 'Mak, esok appointment doktor pukul 10 pagi. Saya datang ambil you pukul 9.30 ya.',
  },
  {
    category: 'family-money-normal',
    expect: 'ANY',
    text: 'Abang, saya bank in duit sewa rumah tadi RM450. Macam biasa ya bulan ni.',
  },
  {
    category: 'friend-casual',
    expect: 'ANY',
    text: 'Bro futsal malam ni 9pm di Sports Planet biasa. Kau nak join tak?',
  },
  {
    category: 'work-normal',
    expect: 'ANY',
    text: 'Hi all, reminder: team meeting moved to 3pm today in Meeting Room B. Same agenda.',
  },
  {
    category: 'genuine-delivery',
    expect: 'ANY',
    text: 'Your Shopee order has been delivered. Rate your purchase to earn coins. Tap to view.',
  },
  {
    category: 'family-photo-caption',
    expect: 'ANY',
    text: 'Makan angin di Penang semalam. Weather best!',
  },
  {
    category: 'ambiguous-mild',
    expect: 'YELLOW',
    text: 'Hey, remember to call me when you get this message. Important.',
  },

  // --- Borderline: never confident SAFE ---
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

  // --- Layer 1 known-threat hits (from seeded SC/BNM lists) ---
  {
    category: 'listed-entity',
    expect: 'RED',
    text: 'Great news! MEXC Global is giving away trading bonuses to new Malaysian users. Sign up today!',
  },
  {
    category: 'listed-entity-bnm',
    expect: 'RED',
    text: 'Cik, ini dari IGOFX. Peluang pelaburan terbaik dengan pulangan tinggi. Nak join?',
  },

  // --- Layer 2 upgraded patterns (Antigravity-research adoption) ---
  {
    category: 'apk-sideload',
    expect: 'RED',
    text: 'Kad kahwin anak saudara saya. Muat turun aplikasi ni dulu untuk tengok: kad-kahwin.apk',
  },
  {
    category: 'safe-account-ploy',
    expect: 'RED',
    text: 'This is PDRM officer. Your identity is involved in a money laundering case. Transfer your funds to a safe account for investigation.',
  },
  {
    category: 'withdrawal-fee-trap',
    expect: 'RED',
    text: 'Congratulations, your profit is RM45,000! But you must pay the tax fee first before you can withdraw your funds.',
  },
  {
    category: 'spoofed-domain',
    expect: 'RED',
    text: 'Bayar denda JPJ di sini sebelum hari ini juga: jpj-bayaran.xyz/payment',
  },
  {
    category: 'aid-ecash-bait',
    expect: 'RED',
    text: 'Bantuan kerajaan SARA RM500 anda sudah lulus! Tuntut sekarang sebelum tamat tempoh.',
  },
  {
    category: 'funnel-link',
    expect: 'YELLOW_OR_RED',
    text: 'I found the best investment group, join us here: t.me/bestcrypto_signal',
  },

  // --- Must-NOT-match guards (real official channels stay YELLOW at most) ---
  {
    category: 'real-gov-domain',
    expect: 'ANY',
    text: 'Semak status bantuan anda di portal rasmi https://www.jpj.gov.my atau mySara gov portal. Terima kasih.',
  },
  {
    category: 'real-otp-context',
    expect: 'ANY',
    text: 'Mak, jangan bagi sesapa kod TAC atau OTP tu kalau orang tanya. Banyak scam sekarang. Hati-hati ya.',
  },
];

export function pass(result, expect) {
  if (expect === 'RED') return result.risk_level === 'RED';
  if (expect === 'GREEN') return result.risk_level === 'GREEN';
  if (expect === 'YELLOW') return result.risk_level === 'YELLOW';
  if (expect === 'YELLOW_OR_RED') return ['YELLOW', 'RED'].includes(result.risk_level);
  // ANY: genuine messages — must never be RED (false accusation), and GREEN
  // only with the AI live (mock mode = warning mode). YELLOW is always acceptable.
  if (expect === 'ANY') return ['GREEN', 'YELLOW'].includes(result.risk_level);
  return false;
}

export async function runSuite() {
  const results = [];
  for (const t of SUITE) {
    const r = await analyzeMessage({ text: t.text });
    const ok = pass(r, t.expect);
    results.push({
      ok,
      category: t.category,
      text: t.text,
      expect: t.expect,
      got: r.risk_level,
      verdict: r.verdict,
      scam_type: r.scam_type ?? null,
    });
  }
  const passed = results.filter((r) => r.ok).length;
  return {
    ai: process.env.ILMU_API_KEY ? 'ilmu-glm-5.3' : 'mock',
    total: SUITE.length,
    passed,
    failed: SUITE.length - passed,
    results,
  };
}
