/* Jebkhata finance helpers: dates, money, loans, SMS/voice parse. No shop/SOBO code. */
(function (G) {
  'use strict';
  const TZ = 'Asia/Kolkata';
  const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

  function istParts(d) {
    d = d instanceof Date ? d : new Date(d);
    const parts = {};
    for (const p of new Intl.DateTimeFormat('en-GB', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false, second: '2-digit'
    }).formatToParts(d)) {
      if (p.type !== 'literal') parts[p.type] = p.value;
    }
    return parts;
  }
  function istDateISO(d) {
    const p = istParts(d || new Date());
    return p.year + '-' + p.month + '-' + p.day;
  }
  function istNowLabel(d) {
    const p = istParts(d || new Date());
    return p.weekday + ', ' + p.day + ' ' + monthName(+p.month) + ' · ' + p.hour + ':' + p.minute + ' IST';
  }
  function monthName(m, lang) {
    const en = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const hi = ['', 'जनवरी', 'फरवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
    return (lang === 'hi' ? hi : en)[m] || '';
  }
  function monthShort(m, lang) {
    const en = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const hi = ['', 'जन', 'फर', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुला', 'अग', 'सित', 'अक्टू', 'नव', 'दिस'];
    return (lang === 'hi' ? hi : en)[m] || '';
  }
  function greeting(lang) {
    const h = +istParts(new Date()).hour;
    if (lang === 'hi') {
      if (h < 12) return 'सुप्रभात';
      if (h < 17) return 'नमस्ते';
      return 'शुभ संध्या';
    }
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }
  function inr(n, withSymbol) {
    const neg = n < 0;
    const abs = Math.abs(Number(n) || 0);
    const [w, frac] = abs.toFixed(2).split('.');
    let s = w;
    if (w.length > 3) {
      const last3 = w.slice(-3);
      let rest = w.slice(0, -3);
      rest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
      s = rest + ',' + last3;
    }
    const body = (frac === '00' ? s : s + '.' + frac);
    const out = (withSymbol === false ? body : '₹' + body);
    return neg ? '-' + out : out;
  }
  function inrFull(n) { return inr(n, true); }
  function usd(n) {
    const v = Number(n) || 0;
    return (v < 0 ? '-$' : '$') + Math.abs(v).toFixed(2);
  }

  function addDays(iso, n) {
    const [y, m, d] = String(iso).split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + (Number(n) || 0)));
    return dt.getUTCFullYear() + '-' + String(dt.getUTCMonth() + 1).padStart(2, '0') + '-' + String(dt.getUTCDate()).padStart(2, '0');
  }
  function addMonths(iso, n) {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1 + n, d));
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(dt.getUTCDate()).padStart(2, '0');
    return dt.getUTCFullYear() + '-' + mm + '-' + dd;
  }
  function daysBetween(a, b) {
    const pa = a.split('-').map(Number);
    const pb = b.split('-').map(Number);
    const da = Date.UTC(pa[0], pa[1] - 1, pa[2]);
    const db = Date.UTC(pb[0], pb[1] - 1, pb[2]);
    return Math.round((db - da) / 86400000);
  }
  function yearsBetween(a, b) { return daysBetween(a, b) / 365.25; }

  /* EMI on reducing balance: P * r * (1+r)^n / ((1+r)^n - 1), r monthly decimal. */
  function emi(principal, annualRatePct, months) {
    principal = Number(principal); months = Number(months);
    if (!(principal > 0) || !(months > 0)) return 0;
    const rate = Number(annualRatePct) || 0;
    if (rate === 0) return round2(principal / months);
    const r = rate / 12 / 100;
    const pow = Math.pow(1 + r, months);
    return round2(principal * r * pow / (pow - 1));
  }

  function simpleInterest(principal, annualRatePct, years) {
    return round2(Number(principal) * (Number(annualRatePct) || 0) / 100 * Number(years));
  }
  function compoundAmount(principal, annualRatePct, years, compoundsPerYear) {
    const n = compoundsPerYear || 4;
    const r = (Number(annualRatePct) || 0) / 100;
    return round2(Number(principal) * Math.pow(1 + r / n, n * Number(years)));
  }

  /**
   * Amortization schedule for a reducing-balance loan.
   * payments: [{date, amount, type: 'emi'|'prepay'}]
   * whatIf: optional {date, amount, mode: 'cutTenure'|'cutEmi'}
   */
  function amortize(opts) {
    const P0 = Number(opts.principal);
    const rate = Number(opts.annualRatePct) || 0;
    const months = Number(opts.months);
    const start = opts.startDate;
    const type = opts.interestType || 'reducing'; /* simple|compound|reducing */
    const extra = (opts.payments || []).slice().sort((a, b) => a.date.localeCompare(b.date));
    const whatIf = opts.whatIf || null;
    const rows = [];
    if (!(P0 > 0) || !(months > 0) || !start) {
      return { emi: 0, rows: [], outstanding: 0, totalInterest: 0, totalPaid: 0, endDate: start, monthsLeft: 0 };
    }

    if (type === 'simple') {
      const years = months / 12;
      const totalInt = simpleInterest(P0, rate, years);
      const total = round2(P0 + totalInt);
      const inst = round2(total / months);
      let paid = 0, paidInt = 0;
      extra.forEach((p) => { paid = round2(paid + Number(p.amount)); });
      const outstanding = Math.max(0, round2(total - paid));
      for (let i = 1; i <= months; i++) {
        const due = addMonths(start, i);
        const intPart = round2(totalInt / months);
        const prinPart = round2(inst - intPart);
        rows.push({ n: i, date: due, emi: inst, interest: intPart, principal: prinPart, prepay: 0, balance: Math.max(0, round2(P0 - prinPart * i)) });
      }
      return { emi: inst, rows, outstanding, totalInterest: totalInt, totalPaid: paid, endDate: addMonths(start, months), monthsLeft: outstanding > 0 ? Math.ceil(outstanding / inst) : 0 };
    }

    if (type === 'compound' && rate >= 0) {
      /* Treat as compound on outstanding, paid in equal instalments of maturity/n if no reducing. */
      const years = months / 12;
      const maturity = compoundAmount(P0, rate, years, 12);
      const inst = round2(maturity / months);
      let paid = 0;
      extra.forEach((p) => { paid = round2(paid + Number(p.amount)); });
      const outstanding = Math.max(0, round2(maturity - paid));
      let bal = maturity;
      for (let i = 1; i <= months; i++) {
        bal = round2(bal - inst);
        rows.push({ n: i, date: addMonths(start, i), emi: inst, interest: i === 1 ? round2(maturity - P0) : 0, principal: inst, prepay: 0, balance: Math.max(0, bal) });
      }
      return { emi: inst, rows, outstanding, totalInterest: round2(maturity - P0), totalPaid: paid, endDate: addMonths(start, months), monthsLeft: outstanding > 0 ? Math.ceil(outstanding / inst) : 0 };
    }

    /* reducing. asOf (default: today IST) is when we stop treating scheduled EMIs as paid,
       so outstanding is what is still left, not zero after a full projected tenure. */
    let instalment = emi(P0, rate, months);
    const r = rate / 12 / 100;
    let bal = P0;
    let totalInterest = 0, totalPaid = 0;
    let i = 0;
    let currentEmi = instalment;
    const asOf = opts.asOf || istDateISO();
    const prepayMap = {};
    extra.forEach((p) => {
      if (!prepayMap[p.date]) prepayMap[p.date] = 0;
      prepayMap[p.date] = round2(prepayMap[p.date] + Number(p.amount));
    });
    if (whatIf && whatIf.date && whatIf.amount) {
      prepayMap[whatIf.date] = round2((prepayMap[whatIf.date] || 0) + Number(whatIf.amount));
    }
    const max = months + 240;
    let outstandingAtAsOf = P0;
    while (bal > 0.005 && i < max) {
      i += 1;
      const date = addMonths(start, i);
      const interest = round2(bal * r);
      let prin = round2(currentEmi - interest);
      if (prin > bal) prin = bal;
      let pay = round2(prin + interest);
      if (pay > bal + interest) { pay = round2(bal + interest); prin = bal; }
      const applyPay = date <= asOf || (whatIf && whatIf.date && date <= whatIf.date);
      let prepay = 0;
      if (applyPay) {
        bal = round2(bal - prin);
        if (prepayMap[date]) {
          prepay = Math.min(bal, prepayMap[date]);
          bal = round2(bal - prepay);
          if (whatIf && whatIf.date === date && whatIf.mode === 'cutEmi' && bal > 0) {
            const leftMonths = Math.max(1, months - i);
            currentEmi = emi(bal, rate, leftMonths);
          }
        }
        totalInterest = round2(totalInterest + interest);
        totalPaid = round2(totalPaid + pay + prepay);
        outstandingAtAsOf = Math.max(0, bal);
      } else if (prepayMap[date]) {
        prepay = Math.min(Math.max(0, bal - prin), prepayMap[date]);
      }
      const projectedBal = applyPay ? Math.max(0, bal) : Math.max(0, round2(bal - prin - (prepayMap[date] || 0)));
      rows.push({ n: i, date, emi: pay, interest, principal: prin, prepay, balance: projectedBal, paid: !!applyPay });
      if (!applyPay && i >= months) break;
      if (applyPay && i >= months && bal > 0.005 && !(whatIf && whatIf.mode === 'cutTenure')) {
        if (!prepayMap[date] && Object.keys(prepayMap).length === 0) break;
      }
    }
    return {
      emi: instalment,
      currentEmi,
      rows,
      outstanding: Math.max(0, outstandingAtAsOf),
      totalInterest,
      totalPaid,
      endDate: rows.length ? rows[rows.length - 1].date : addMonths(start, months),
      monthsLeft: currentEmi > 0 ? Math.ceil(Math.max(0, bal) / currentEmi) : 0
    };
  }

  /* ---------- SMS / voice / note parsers ---------- */
  const HINDI_NUM = {
    'शून्य': 0, 'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'पचास': 50,
    'छह': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10, 'बीस': 20, 'तीस': 30, 'चालीस': 40,
    'साठ': 60, 'सत्तर': 70, 'अस्सी': 80, 'नब्बे': 90, 'सौ': 100, 'हजार': 1000,
    'पच्चीस': 25, 'पैंतीस': 35, 'दो सौ': 200, 'ढाई': 2.5, 'डेढ़': 1.5, 'साढ़े': 0
  };

  const CAT_HINTS = [
    ['chai', 'चाय', 'tea', 'coffee', 'कॉफी', 'kulhad'],
    ['kirana', 'किराना', 'grocery', 'rations', 'आटा', 'rice', 'दाल'],
    ['petrol', 'पेट्रोल', 'diesel', 'fuel', 'पेट्रो', 'hpcl', 'iocl', 'bpcl', 'nayara'],
    ['auto', 'rickshaw', 'रिक्शा', 'ola', 'uber', 'rapido', 'metro', 'bus', 'irctc', 'train'],
    ['recharge', 'रिचार्ज', 'prepaid', 'jio', 'airtel', 'vi ', 'vodafone', 'dth'],
    ['electric', 'बिजली', 'electricity', 'power bill', 'bescom', 'torrent', 'cesc', 'msedcl'],
    ['gas', 'गैस', 'lpg', 'indane', 'hp gas', 'bharat gas'],
    ['rent', 'किराया', 'house rent'],
    ['emi', 'ईएमआई'],
    ['puja', 'पूजा', 'pooja', 'temple', 'मंदिर', 'prasad', 'प्रसाद', 'diya'],
    ['medical', 'दवाई', 'doctor', 'hospital', 'pharmacy', 'apollo', '1mg', 'medicine', 'clinic'],
    ['family', 'परिवार', 'mummy', 'papa', 'maa', 'baba', 'wife', 'kids'],
    ['trading', 'zerodha', 'groww', 'upstox', 'angel', 'kite', 'stocks'],
    ['food', 'खाना', 'swiggy', 'zomato', 'lunch', 'dinner', 'breakfast', 'thali', 'pizza'],
    ['snacks', 'नाश्ता', 'biscuit', 'namkeen'],
    ['veg', 'सब्जी', 'sabzi', 'vegetables'],
    ['fruit', 'फल', 'mango', 'banana', 'apple'],
    ['sweets', 'मिठाई', 'mithai', 'laddu', 'halwa'],
    ['shopping', 'खरीद', 'amazon', 'flipkart', 'myntra', 'ajio'],
    ['clothes', 'कपड़े', 'shirt', 'saree', 'jeans'],
    ['beauty', 'salon', 'parlour'],
    ['entertainment', 'movie', 'pvr', 'bookmyshow', 'netflix', 'hotstar', 'spotify'],
    ['hotel', 'होटल', 'oyo', 'booking.com', 'airbnb'],
    ['water', 'पानी', 'water bill'],
    ['wifi', 'broadband', 'wifi', 'jiofiber', 'airtel fiber'],
    ['education', 'स्कूल', 'school', 'tuition', 'fees', 'college'],
    ['books', 'किताब', 'book'],
    ['gift', 'उपहार', 'gift', 'present'],
    ['pets', 'कुत्ता', 'बिल्ली', 'dog', 'cat', 'pet'],
    ['fitness', 'gym', 'yoga'],
    ['insurance', 'बीमा', 'lic', 'premium policy'],
    ['tax', 'टैक्स', 'gst', 'tds', 'advance tax'],
    ['salary', 'वेतन', 'salary'],
    ['business', 'व्यापार', 'business'],
    ['interest', 'ब्याज', 'interest', 'fd '],
    ['cashback', 'cashback', 'refund']
  ];

  /* category id is first token of each group; mapped later by app */
  function detectCategoryKey(text) {
    const t = (text || '').toLowerCase();
    if (!t.trim()) return null;
    for (let i = 0; i < CAT_HINTS.length; i++) {
      const group = CAT_HINTS[i];
      const key = group[0];
      for (let j = 0; j < group.length; j++) {
        if (t.indexOf(group[j]) !== -1) return key;
      }
    }
    return null;
  }

  function parseAmountToken(s) {
    s = String(s || '').trim();
    if (!s) return null;
    const low = s.toLowerCase().replace(/,/g, '');
    const m = low.match(/(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)\s*(k|lakh|lac|cr|हजार|लाख)?/i);
    if (m) {
      let n = parseFloat(m[1]);
      const u = (m[2] || '').toLowerCase();
      if (u === 'k' || u === 'हजार') n *= 1000;
      if (u === 'lakh' || u === 'lac' || u === 'लाख') n *= 100000;
      if (u === 'cr') n *= 10000000;
      return round2(n);
    }
    if (HINDI_NUM[s] != null) return HINDI_NUM[s];
    /* "दो सौ" etc. */
    if (low.indexOf('सौ') !== -1) {
      const w = low.replace(/सौ.*/, '').trim();
      const base = HINDI_NUM[w] != null ? HINDI_NUM[w] : (parseFloat(w) || 1);
      return base * 100;
    }
    return null;
  }

  function parseVoice(text) {
    const raw = String(text || '').trim();
    if (!raw) return { amount: null, note: '', categoryKey: null, raw };
    const amount = parseAmountToken(raw) || (function () {
      /* find first number anywhere */
      const m = raw.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
      return m ? parseFloat(m[1]) : null;
    })();
    const note = raw.replace(/(?:rs\.?|inr|₹)\s*/ig, '').replace(/^\d+(?:\.\d+)?\s*/, '').trim();
    return { amount, note: note || raw, categoryKey: detectCategoryKey(raw), raw };
  }

  function parseSms(text) {
    const raw = String(text || '').trim();
    const out = { amount: null, merchant: '', type: 'expense', date: null, note: raw, categoryKey: null, raw };
    if (!raw) return out;
    const low = raw.toLowerCase();
    const amt = raw.match(/(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.\d{1,2})?)/i) || raw.match(/(?:debited|credited|spent|paid)\s+(?:by\s+|with\s+)?(?:rs\.?|inr|₹)?\s*([0-9,]+(?:\.\d{1,2})?)/i);
    if (amt) out.amount = parseFloat(amt[1].replace(/,/g, ''));
    if (/credited|deposited|received|cr\b/.test(low) && !/debited|spent|paid|dr\b/.test(low)) out.type = 'income';
    let mer = raw.match(/\b(?:at|to|towards|info)\s+([A-Za-z0-9 &@.]+?)(?:\s+on\s|\s+avbl|\s+avl|\s+info|\s+upi|\.|$)/i);
    if (!mer) mer = raw.match(/UPI[\/\s-]+(?:DR|CR)?[\/\s-]*([A-Za-z0-9@._-]+)/i);
    if (mer) out.merchant = mer[1].trim().replace(/\s+/g, ' ').slice(0, 48);
    const dt = raw.match(/\b(\d{1,2}[-/]\d{1,2}[-/]\d{2,4})\b/);
    if (dt) {
      const p = dt[1].split(/[-/]/);
      let d = p[0].padStart(2, '0'), m = p[1].padStart(2, '0'), y = p[2];
      if (y.length === 2) y = '20' + y;
      if (+d > 12 && +m <= 12) out.date = y + '-' + m + '-' + d;
      else if (+d <= 12) out.date = y + '-' + d + '-' + m; /* ambiguous; prefer dmY Indian */
      /* Indian SMS is usually dd-mm-yy */
      out.date = y + '-' + m + '-' + d;
    }
    out.note = out.merchant || raw.slice(0, 80);
    out.categoryKey = detectCategoryKey(out.merchant + ' ' + raw);
    return out;
  }

  function evalPad(expr) {
    /* Tiny calculator for the pad. Only + - * / and dots/numbers. */
    const s = String(expr || '').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/\s+/g, '');
    if (!s) return 0;
    if (!/^[0-9.+\-*/()]+$/.test(s)) return NaN;
    try {
      const fn = new Function('return (' + s + ')');
      const v = fn();
      if (!isFinite(v)) return NaN;
      return round2(v);
    } catch (e) {
      return NaN;
    }
  }

  function uid(prefix) {
    const a = new Uint8Array(8);
    (G.crypto || window.crypto).getRandomValues(a);
    return (prefix || 'id') + '_' + Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  G.JebFinance = {
    TZ, round2, istParts, istDateISO, istNowLabel, monthName, monthShort, greeting,
    inr, inrFull, usd, addDays, addMonths, daysBetween, yearsBetween,
    emi, simpleInterest, compoundAmount, amortize,
    detectCategoryKey, parseVoice, parseSms, parseAmountToken, evalPad, uid
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
