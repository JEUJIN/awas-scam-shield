// Layer 2: pattern detectors as evidence signals. Each fired rule yields
// { id, strength, reason }. This layer has escalation power only — it can
// never produce SAFE. Validated by the 23-message test suite.

export function detectSignals(text) {
  const t = (text ?? '').toLowerCase();
  const signals = [];

  const rule = (id, strength, reason, re) => {
    if (re.test(t)) signals.push({ id, strength, reason });
  };

  // --- Strong signals (core scam mechanics) ---
  rule('otp-request', 'strong', 'asks for a TAC/OTP code', /tacs?\b|otp|kod pengesahan|one[- ]time password|securit(y|as) code/);
  rule('transfer-request', 'strong', 'asks to transfer money', /transfer(wang)?\s*(sekarang|ke|now|rm)|hantar\s* wang|kirim duit|send money|wire (money|transfer)/);
  rule('payment-demand', 'strong', 'demands immediate payment', /bayar(an)?\s*(segera|sekarang|now|before)|pay (now|immediately|within|before)|deposit (rm|dulu|of)|cukai|fee dulu|modal rm|upfront/);
  rule('link-verify', 'strong', 'contains a verification/payment link', /https?:\/\/|bit\.ly|tinyurl|\.xyz\b|\.online\/|[a-z0-9-]+\.(com|net|info|club)\/(login|verify|secure|bayar|pay)/);
  rule('account-details', 'strong', 'asks for bank account or IC details', /nombor akaun|no\.?\s?akaun|account number|kad pengenalan|ic number|mykad|full name.*ic|details of your account/);
  rule('suspended-account', 'strong', 'claims your account is suspended/frozen', /akaun.*(dibekukan|disekat|suspend)|account (has been )?(suspended|frozen|deactivat)|bank (account)?.*(blocked|restricted)/);

  // --- Weak signals (supporting scam-style language) ---
  rule('authority-claim', 'weak', 'claims to be police/bank/government', /pdrm|polis diraja|pegawai (bank|polis|tbh)|officer|bank (officer|negara|islam|rakyat|simpanan|maybank|cimb|ambank|hsbc|ocbc|public bank)|jpj|lhdn|jkr\b|kastam|tbnb?|ipd|immigration|tnb\b/);
  rule('fine-threat', 'weak', 'threatens fines or arrest', /denda|saman|warrant|tangkap|dirampas|seized|arrest|blacklist/);
  rule('urgency', 'weak', 'creates artificial urgency', /segera|sekarang juga|before (5|petang|malam|midnight|tamat)|dalam \d+ (jam|hari)|within \d+ (hours|days)|last chance|terakhir/);
  rule('prize-bait', 'weak', 'mentions prizes/winnings/lucky draws', /menang|hadiah|lucky draw|prize|tahniah|congratulations.*(win|select)|jackpot|bonus/);
  rule('guaranteed-returns', 'weak', 'promises guaranteed returns', /guarantee|pulangan|roi|profit pasti|untung (mudah|besar)|dapat rm\d+.*(sehari|seminggu|sebulan)|earn (rm)?\d+ (a )?(day|week|month)/);
  rule('easy-money', 'weak', 'offers easy money / mule recruitment', /duit (mudah|cepat)|pinjam(kan)? (akaun|bank)|komisen|mule|no risk|side income|kerja sambilan|part[- ]?time job|like video|gaji.*sehari/);
  rule('love-scam-opener', 'weak', 'stranger building romantic trust', /\bdear\b|my (love|dear)|special connection|engineer from|offshore project|widow|handsome stranger|never met/);
  rule('family-emergency', 'weak', 'family member urgently needs money', /dompet hilang|kena ragut|accident.*(bayar|hospital)|anak.*duit|tolong.*transfer|stranded/);
  rule('crypto-mention', 'weak', 'pushes crypto/trading platform', /crypto|bitcoin|usdt|trading platform|platform (ai|auto)|forex|binary option/);

  // --- Benign signals (context that steers the AI proposal, not a verdict) ---
  const benign =
    /mak|ayah|tok|wan|nenek|cucu|salam|assalam/i.test(text ?? '') ||
    /meeting|appointment|team|class|assignment|schedule|reservation|office/i.test(text ?? '') ||
    /shopee|lazadi|lazada|delivered|order.*ready|tracking/i.test(text ?? '') ||
    /futsal|badminton|makan|penang|sabtu|jumpa|solat|jumaat/i.test(text ?? '');

  return { signals, benign: benign && signals.length === 0 };
}
