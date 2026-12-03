// Layer 2: pattern detectors as evidence signals. Each fired rule yields
// { id, strength, reason }. This layer has escalation power only — it can
// never produce SAFE. Validated by the 25+ message test suite.
//
// Pattern knowledge sources: publicly documented scam modus operandi from
// BNM (#JanganKenaScam), SC Malaysia Investor Alerts, PDRM CCID, MCMC and
// MyCERT advisories. Implementation is our own; validated by tests.

const STRONG = 'strong';
const WEAK = 'weak';

// Trilingual reason strings per signal id — the whole reply stays in ONE
// language (the global product language).
const REASON_I18N = {
  'otp-request': { en: 'asks for a TAC/OTP code', bm: 'minta kod TAC/OTP', cn: '索要验证码（TAC/OTP）' },
  'transfer-request': { en: 'asks to transfer money', bm: 'minta pindahkan wang', cn: '要求转账' },
  'payment-demand': { en: 'demands immediate payment', bm: 'minta bayaran segera', cn: '要求立即付款' },
  'link-verify': { en: 'contains a verification/payment link', bm: 'ada pautan pengesahan/bayaran', cn: '包含验证/付款链接' },
  'account-lend': { en: 'asks to lend your bank account (mule recruitment)', bm: 'minta pinjamkan akaun bank (mule)', cn: '要求出借银行账户（洗钱账户）' },
  'claim-prize': { en: 'pushes to claim a reward immediately', bm: 'suruh tuntut hadiah segera', cn: '催促立即领取奖励' },
  'apk-sideload': { en: 'asks to install an app/file (OTP-stealer tactic)', bm: 'minta pasang aplikasi (curi OTP)', cn: '要求安装应用（盗取验证码手段）' },
  'safe-account-ploy': { en: 'move funds to a "safe account" (Macau scam tactic)', bm: 'suruh pindah ke "akaun selamat" (taktik scam Macau)', cn: '要求转入"安全账户"（澳门骗局手法）' },
  'withdrawal-fee-trap': { en: 'must pay a fee/tax to withdraw funds', bm: 'mesti bayar yuran/cukai untuk keluarkan wang', cn: '必须先付费用/税款才能提款' },
  'account-details': { en: 'asks for bank account or IC details', bm: 'minta maklumat akaun bank atau IC', cn: '索要银行账户或身份证信息' },
  'suspended-account': { en: 'claims your account is suspended/frozen', bm: 'kata akaun anda dibekukan', cn: '声称账户被冻结' },
  'authority-claim': { en: 'claims to be police/bank/government', bm: 'konon polis/bank/kerajaan', cn: '冒充警察/银行/政府' },
  'spoofed-domain': { en: 'website impersonating a gov/bank domain', bm: 'laman web palsu konon kerajaan/bank', cn: '仿冒政府/银行的网站' },
  'fine-threat': { en: 'threatens fines or arrest', bm: 'ugut denda atau tangkap', cn: '以罚款或逮捕相威胁' },
  'urgency': { en: 'creates artificial urgency', bm: 'wujudkan desakan palsu', cn: '制造虚假紧迫感' },
  'prize-bait': { en: 'mentions prizes/winnings/lucky draws', bm: 'sebut hadiah/cabutan bertuah', cn: '提到奖品/中奖/抽奖' },
  'guaranteed-returns': { en: 'promises guaranteed returns', bm: 'janji pulangan terjamin', cn: '承诺保证回报' },
  'easy-money': { en: 'offers easy money / mule recruitment', bm: 'tawar duit mudah / mule', cn: '提供轻松赚钱/招募洗钱账户' },
  'love-flattery': { en: 'stranger using romantic language', bm: 'orang asing guna bahasa mesra', cn: '陌生人使用亲昵语言' },
  'stranger-backstory': { en: 'stranger with an overseas backstory', bm: 'orang asing dengan cerita luar negara', cn: '有海外背景故事的陌生人' },
  'family-emergency': { en: 'family member urgently needs money', bm: 'ahli keluarga "kecemasan" minta wang', cn: '"家人紧急"需要钱' },
  'crypto-mention': { en: 'pushes crypto/trading platform', bm: 'promosi platform kripto/trading', cn: '推销加密货币/交易平台' },
  'aid-ecash-bait': { en: 'fake government cash-aid/e-wallet claim', bm: 'tuntutan bantuan kerajaan/e-dompet palsu', cn: '假冒政府补助/电子钱包申领' },
  'funnel-link': { en: 'invites to a private chat group via short link', bm: 'ajak masuk kumpulan peribadi melalui pautan', cn: '通过短链接邀请加入私密群组' },
};

export function reasonFor(id, lang) {
  const entry = REASON_I18N[id];
  if (!entry) return id;
  return entry[lang] ?? entry.en;
}

// Pre-normalize text before matching — zero-trust against obfuscation:
// lowercase, strip WhatsApp formatting markers (*bold*, _italic_, ~strike~),
// collapse single-character dot/dash spacing (t.a.c / o-t-p -> tac / otp).
// Only single-char groups are collapsed so domains like cimb-secureverify.xyz
// and www.jpj.gov.my survive intact.
export function normalizeText(text) {
  let t = (text ?? '').toLowerCase();
  t = t.replace(/[*_~`]/g, '');
  t = t.replace(/\b(?:[a-z0-9][.\-_]){2,}[a-z0-9]\b/g, (m) => m.replace(/[.\-_]/g, ''));
  return t;
}

// All regexes run against the normalized text.
const RULES = [
  // --- STRONG signals (core scam mechanics) ---
  { id: 'otp-request', strength: STRONG, reason: 'asks for a TAC/OTP code',
    re: /(?<!jangan (bagi|beri|share) )(?<!dont share )(?<!do not share )\b(tacs?\b|\botp\b|kod pengesahan|one[- ]?time password|securit(y|as) code|验证码)/ },
  { id: 'transfer-request', strength: STRONG, reason: 'asks to transfer money',
    re: /transfer(wang)?\s*(sekarang|ke|now|rm)|hantar\s*(wang|duit)|kirim duit|send money|wire (money|transfer)|转账/ },
  { id: 'payment-demand', strength: STRONG, reason: 'demands immediate payment',
    re: /bayar(an)?\s*(segera|sekarang|now|before)|pay (now|immediately|within|before)|deposit (rm|dulu|of)|cukai|fee dulu|modal rm|upfront/ },
  { id: 'link-verify', strength: STRONG, reason: 'contains a verification/payment link',
    re: /https?:\/\/|bit\.ly|tinyurl|\.xyz\b|\.cyou\b|\.top\b|\.vip\b|\.icu\b|\.online\/|[a-z0-9-]+\.(com|net|info|club)\/(login|verify|secure|bayar|pay)|\b(t\.me|wa\.me|cutt\.ly|rb\.gy|shorturl\.at)\/\S+/ },
  { id: 'account-lend', strength: STRONG, reason: 'asks to lend your bank account (mule recruitment)',
    re: /pinjam(kan)? (akaun|bank)|lend (your|us|me) (your )?account|akaun (anda|bank) untuk (urusan|bisnes|transaction)/ },
  { id: 'claim-prize', strength: WEAK, reason: 'pushes to claim a reward immediately',
    re: /claim (now|your|hadiah|prize|reward)|tuntut (sekarang|sebelum|dulu)|klik (link|pautan|here)|click (here|the link) (now|to)/ },
  { id: 'apk-sideload', strength: STRONG, reason: 'asks to install an app/file (OTP-stealer tactic)',
    re: /\.apk\b|muat turun (aplikasi|app)|download (the )?(app|file|apk)|install (this|the)? ?(app|file)/ },
  { id: 'safe-account-ploy', strength: STRONG, reason: 'move funds to a "safe account" (Macau scam tactic)',
    re: /akaun (selamat|sementara|audit|keselamatan)|safe account|temporary account|for investigation (purposes)?/ },
  { id: 'withdrawal-fee-trap', strength: STRONG, reason: 'must pay a fee/tax to withdraw funds',
    re: /bayar (cukai|yuran|fee)[\w\s]*(keluar|withdraw)|tax[\w\s]*withdraw|withdraw[\w\s]*(tax|fee|cukai)|release (fund|profit|duit)|unfreeze[\w\s]*pay|yuran pengeluaran|withdrawal fee/ },
  { id: 'account-details', strength: STRONG, reason: 'asks for bank account or IC details',
    re: /nombor akaun|no\.?\s?akaun|account number|kad pengenalan|ic number|mykad|full name.*ic/ },
  { id: 'suspended-account', strength: STRONG, reason: 'claims your account is suspended/frozen',
    re: /akaun.*(dibekukan|disekat|suspend)|account (has been )?(suspended|frozen|deactivat)|bank (account)?.*(blocked|restricted)/ },

  // --- WEAK signals (supporting scam-style language) ---
  { id: 'authority-claim', strength: WEAK, reason: 'claims to be police/bank/government',
    re: /pdrm|polis diraja|pegawai (bank|polis)|\bofficer\b|bank (negara|islam|rakyat|simpanan|maybank|cimb|ambank|hsbc|ocbc|public bank)|jpj|lhdn|jkr\b|kastam|tbnb?|ipd\b|immigration|mcmc|skmm|suruhanjaya sekuriti|sprm|macc|mahkamah|mybayar|bnmlink/ },
  { id: 'spoofed-domain', strength: WEAK, reason: 'website impersonating a gov/bank domain',
    // handled specially below: impersonation keyword + suspicious TLD
    re: null },
  { id: 'fine-threat', strength: WEAK, reason: 'threatens fines or arrest',
    re: /denda|saman|warrant|tangkap|dirampas|seized|arrest|blacklist/ },
  { id: 'urgency', strength: WEAK, reason: 'creates artificial urgency',
    re: /segera|sekarang juga|sebelum (tamat|habis|tutup)|before (5|petang|malam|midnight|tamat)|dalam \d+ (jam|hari)|within \d+ (hours|days)|last chance|terakhir|hari ini juga/ },  { id: 'prize-bait', strength: WEAK, reason: 'mentions prizes/winnings/lucky draws',
    re: /menang|hadiah|lucky draw|prize|tahniah|congratulations.*(win|select)|jackpot|bonus/ },
  { id: 'guaranteed-returns', strength: WEAK, reason: 'promises guaranteed returns',
    re: /guarantee|pulangan|roi\b|profit pasti|untung (mudah|besar)|dapat rm\d+.*(sehari|seminggu|sebulan)|earn (rm)?\d+ (a )?(day|week|month)|稳赚|保证回酬/ },
  { id: 'easy-money', strength: WEAK, reason: 'offers easy money / mule recruitment',
    re: /duit (mudah|cepat)|pinjam(kan)? (akaun|bank)|komisen|mule|no risk|side income|kerja sambilan|part[- ]?time job|like video|gaji.*sehari/ },
  { id: 'love-flattery', strength: WEAK, reason: 'stranger using romantic language',
    re: /\bdear\b|my (love|dear)|special connection/ },
  { id: 'stranger-backstory', strength: WEAK, reason: 'stranger with an overseas backstory',
    re: /engineer from|offshore project|widow(er)?\b|never met|working (in|abroad) (london|uk|us|overseas)/ },
  { id: 'family-emergency', strength: WEAK, reason: 'family member urgently needs money',
    re: /dompet hilang|kena ragut|accident.*(bayar|hospital)|anak.*duit|tolong.*transfer|stranded/ },
  { id: 'crypto-mention', strength: WEAK, reason: 'pushes crypto/trading platform',
    re: /crypto|bitcoin|usdt|trading platform|platform (ai|auto)|forex|binary option/ },
  { id: 'aid-ecash-bait', strength: STRONG, reason: 'fake government cash-aid/e-wallet claim',
    re: /\b(str|mykasih|emadani|bkm|sara|bantuan tunai|bantuan kerajaan)\b[\w\s,!.]{0,40}(tuntut|claim|semak|link|daftar|apply)/ },
  { id: 'funnel-link', strength: WEAK, reason: 'invites to a private chat group via short link',
    re: /\b(t\.me|wa\.me|cutt\.ly|rb\.gy|shorturl\.at)\/\S+/ },
];

// Spoofed gov/bank domain check: an impersonation keyword appears directly
// attached to a non-official TLD (two-step instead of a fragile lookahead).
const IMPERSONATION_STEMS = /jpj|pdrm|lhdn|bnm|mybayar|maybank|cimb|rhb|tng|maybank2u/;
const SUSPICIOUS_TLD = /\.(xyz|online|cyou|top|vip|club|info|site|click|icu)\b/;

function spoofedDomainHit(normalizedText) {
  // find words like "jpj-payment.xyz" — an official-sounding stem on a
  // suspicious TLD; official domains end in .gov.my or the bank's own domain
  const tokens = normalizedText.match(/[\w-]+\.[\w.-]+/g) ?? [];
  return tokens.some(
    (tok) => IMPERSONATION_STEMS.test(tok) && SUSPICIOUS_TLD.test(tok) && !/\.gov\.my\b/.test(tok)
  );
}

// Advice-context suppression: scam-awareness warnings ABOUT scam keywords
// ("jangan bagi OTP", "banyak scam sekarang") should not themselves count
// as signals. Applied per-signal to the family-advice strong rules.
function inAdviceContext(normalizedText, id) {
  if (id !== 'otp-request' && id !== 'transfer-request' && id !== 'account-details') return false;
  // find every match position and check for advice markers nearby before it
  const adviceMarkers = /(?:jangan|jgn|dont|do not|hati-hati|awas|waspadai|elak)[\w\s]{0,25}$/;
  const keywords = { 'otp-request': /\b(tacs?\b|\botp\b|kod pengesahan|one[- ]?time password|securit(y|as) code)/g };
  const re = keywords[id];
  if (!re) {
    // generic: check whole-message advice framing
    return /jangan|jgn|dont|do not/.test(normalizedText) && /scam|penipu|hati-hati|awas/.test(normalizedText);
  }
  let m;
  while ((m = re.exec(normalizedText)) !== null) {
    const before = normalizedText.slice(Math.max(0, m.index - 40), m.index);
    if (adviceMarkers.test(before)) return true;
  }
  return false;
}

// Official-domain exemption: links to real government domains (.gov.my)
// are not evidence of phishing by themselves.
function officialLinkOnly(normalizedText) {
  const links = normalizedText.match(/https?:\/\/[^\s]+/g) ?? [];
  return (
    links.length > 0 &&
    links.every((l) => /\.gov\.my\b|\.bnm\.gov\.my/.test(l)) &&
    !/\b(t\.me|wa\.me|cutt\.ly|rb\.gy|shorturl\.at|bit\.ly|tinyurl)/.test(normalizedText)
  );
}

/**
 * Layer 2 detector: returns { signals, benign }.
 * signals: [{ id, strength, reason }]
 * benign:  true only when zero signals and the text looks personal
 *          (context that steers the AI proposal — never a verdict).
 */
// lang: 'bm' | 'en' | 'cn' — reasons are emitted in that language.
export function detectSignals(text, lang = 'en') {
  const raw = text ?? '';
  const t = normalizeText(raw);
  const signals = [];

  for (const { id, strength, re } of RULES) {
    if (id === 'spoofed-domain') {
      if (spoofedDomainHit(t)) signals.push({ id, strength, reason: reasonFor(id, lang) });
      continue;
    }
    // skip link evidence entirely when every link is an official .gov.my one
    if (id === 'link-verify' && officialLinkOnly(t)) continue;
    if (re.test(t) && !inAdviceContext(t, id)) signals.push({ id, strength, reason: reasonFor(id, lang) });
  }

  const benign =
    signals.length === 0 &&
    (/mak|ayah|tok|wan|nenek|cucu|salam|assalam/i.test(raw) ||
      /meeting|appointment|team|class|assignment|schedule|reservation|office/i.test(raw) ||
      /shopee|lazada|delivered|order.*ready|tracking/i.test(raw) ||
      /futsal|badminton|makan|penang|sabtu|jumpa|solat|jumaat/i.test(raw));

  return { signals, benign };
}
