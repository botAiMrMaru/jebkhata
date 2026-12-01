/* Jebkhata v2 parsers: Indian bank/UPI/card SMS, emails, CSV/XLSX/PDF-text.
   Everything runs on the device. No network calls. */
(function (G) {
  'use strict';
  const F = G.JebFinance;
  const MONTHS = { jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12,
    january:1,february:2,march:3,april:4,june:6,july:7,august:8,september:9,october:10,november:11,december:12 };

  function clean(s) {
    return String(s || '').replace(/[\u00a0\u2000-\u200d\u202f\u2060,‌]/g, function (ch) {
      if (ch === ',') return ',';
      return ' ';
    }).replace(/,/g, function (m, off, str) {
      /* keep Indian/US thousand commas inside numbers; later we strip for parse */
      return m;
    }).replace(/\s+/g, ' ').trim();
  }

  function parseAmt(s) {
    if (s == null) return null;
    const t = String(s).replace(/[\u200B-\u200D\uFEFF\u00A0\u202A-\u202E]/g, '').replace(/₹/g, '').replace(/(?:rs\.?|inr)/ig, '').replace(/,/g, '').replace(/[^\d.]/g, '');
    if (!t) return null;
    const n = parseFloat(t);
    return isFinite(n) ? F.round2(n) : null;
  }

  function parseIndianDate(raw, fallbackISO) {
    const s = String(raw || '');
    let m = s.match(/\b(\d{1,2})[-\/\s]([A-Za-z]{3,9})[-\/\s](\d{2,4})\b/);
    if (m) {
      const mon = MONTHS[m[2].toLowerCase()];
      if (mon) return iso(m[3], mon, m[1]);
    }
    m = s.match(/\b(\d{1,2})[-\/](\d{1,2})[-\/](\d{2,4})\b/);
    if (m) {
      const a = +m[1], b = +m[2], y = m[3].length === 2 ? '20' + m[3] : m[3];
      if (b > 12 && a <= 12) return iso(y, a, b); /* mm-dd-yyyy rare */
      return iso(y, b, a); /* dd-mm-yyyy */
    }
    m = s.match(/\b(\d{1,2})([A-Za-z]{3})(\d{2,4})\b/);
    if (m && MONTHS[m[2].toLowerCase()]) return iso(m[3], MONTHS[m[2].toLowerCase()], m[1]);
    m = s.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
    if (m) return m[0];
    return fallbackISO || null;
  }
  function iso(y, m, d) {
    y = String(y);
    if (y.length === 2) y = '20' + y;
    return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  }

  function last4(raw) {
    const s = String(raw || '');
    const m = s.match(/(?:a\/?c|acc(?:ount)?|acct|card|xx|x{2,}|ending|no\.?)\s*(?:no\.?|number)?\s*[:#]?\s*[xX*]{0,8}(\d{3,6})\b/) ||
              s.match(/\b(?:xx|XX|XXXX)?[xX*]{0,6}(\d{4})\b/);
    if (!m) return '';
    const n = m[1].replace(/\D/g, '');
    return n.slice(-4);
  }

  function balanceOf(raw) {
    const s = String(raw || '');
    const m = s.match(/(?:avl(?:ailable)?\.?\s*bal(?:ance)?|avail\.?\s*bal|bal(?:ance)?)\s*(?:is|:|-)?\s*(?:inr|rs\.?|₹)?\s*([0-9,]+\.?\d{0,2})/i);
    return m ? parseAmt(m[1]) : null;
  }

  function bankOf(raw) {
    const s = String(raw || '').toLowerCase();
    const map = [
      ['slice', 'Slice'], ['hdfc', 'HDFC'], ['sbi', 'SBI'], ['icici', 'ICICI'], ['axis', 'Axis'],
      ['kotak', 'Kotak'], ['pnb', 'PNB'], ['baroda', 'Bank of Baroda'], ['bob ', 'Bank of Baroda'],
      ['paytm', 'Paytm'], ['phonepe', 'PhonePe'], ['google pay', 'Google Pay'], ['gpay', 'Google Pay'],
      ['idbi', 'IDBI'], ['dcb', 'DCB'], ['yes bank', 'Yes Bank'], ['indusind', 'IndusInd'],
      ['federal', 'Federal'], ['union bank', 'Union Bank'], ['canara', 'Canara'], ['boi', 'Bank of India']
    ];
    for (let i = 0; i < map.length; i++) if (s.indexOf(map[i][0]) !== -1) return map[i][1];
    return '';
  }

  function merchantOf(raw) {
    const s = String(raw || '').replace(/\s+/g, ' ');
    const pats = [
      /(?:beneficiary name|sender name|paid to|payee|merchant)\s*[:\-]?\s*([A-Za-z0-9@._&*\/\- ]{2,48}?)(?=\s+(?:on\s|avl|avail|ref|rrn|imps|upi|txn|best,|not you|sender |beneficiary |please|call|imps|rrn)|\s*$)/i,
      /(?:\bat|\btowards)\s+([A-Za-z0-9@._&*\/\- ]{2,40}?)(?=\s+(?:on\s|avl|avail|ref|rrn|not you|\.|$))/i,
      /(?:\bto)\s+([A-Z][A-Za-z0-9@._&*\/\- ]{1,40}?)(?=\s+(?:on\s|avl|rrn|ref|upi|via|best,|transaction|\.|$))/i,
      /UPI[\/\-]([A-Za-z0-9@._\-]+)/i,
      /(?:VPA|UPI ID)\s*[:\-]?\s*([A-Za-z0-9@._\-]+)/i,
      /(?:\bfrom)\s+([A-Z][A-Za-z0-9@._&*\/\- ]{1,40}?)(?=\s+(?:rrn|ref|avl|best,|transaction|\.|$))/i
    ];
    for (let i = 0; i < pats.length; i++) {
      const m = s.match(pats[i]);
      if (m) {
        let mer = m[1].replace(/\s+/g, ' ').replace(/[.,;]+$/, '').trim();
        mer = mer.replace(/\b(via|using|through|your|the)\b.*$/i, '').trim();
        if (mer.length >= 2 && !/^(inr|rs|upi|imps|neft|rtgs|inform you that|safeguard|your account|the details)$/i.test(mer)) return mer.slice(0, 48);
      }
    }
    return '';
  }

  function direction(raw) {
    const s = String(raw || '').toLowerCase();
    if (/transaction-failure|could not be processed|failed|unsuccessful|otp\b|one time password|do not share/.test(s) && !/debited|credited|spent|paid|received/.test(s)) return 'ignore';
    if (/could not be processed|transaction-failure|imps debit transaction-failure/.test(s)) return 'ignore';
    if (/\botp\b|one[-\s]?time password|verification code/.test(s) && !/debited|credited|spent/.test(s)) return 'ignore';
    const credit = /credited|deposited|received|you have received|refund|cashback|\bcr\b|has been credited/.test(s);
    const debit = /debited|withdrawn|spent|paid\b|purchase|you paid|sent ₹|sent rs|debit transaction-success|from your .{0,20}a\/c/.test(s);
    if (credit && !debit) return 'income';
    if (debit && !credit) return 'expense';
    if (credit && debit) {
      /* "debited" in a credit message is rare; prefer first occurrence */
      const ci = s.search(/credited|received|deposited/);
      const di = s.search(/debited|spent|paid\b|withdrawn/);
      if (ci >= 0 && (di < 0 || ci < di)) return 'income';
      return 'expense';
    }
    return null;
  }

  function isLikelyTxn(raw) {
    const s = String(raw || '').toLowerCase();
    if (direction(raw) === 'ignore') return false;
    if (!/(rs\.?|inr|₹)\s*[0-9]/.test(s) && !/[0-9].*(debited|credited|spent|paid|received)/.test(s)) return false;
    if (/\botp\b|one[-\s]?time password/.test(s) && !/debited|credited/.test(s)) return false;
    return true;
  }

  function parseSms(text, extras) {
    extras = extras || {};
    const raw = clean(text);
    const out = {
      amount: null, merchant: '', type: 'expense', date: null, note: '',
      categoryKey: null, raw: raw, last4: '', bank: '', balance: null,
      mode: '', ref: '', source: extras.source || 'sms', ok: false
    };
    if (!raw) return out;
    if (!isLikelyTxn(raw)) return out;
    const dir = direction(raw);
    if (dir === 'ignore') return out;
    if (dir) out.type = dir;

    /* amount: prefer phrase tied to debit/credit */
    let am = raw.match(/(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.\d{1,2})?)\s*(?:is\s+)?(?:debited|credited|paid|spent|withdrawn|received)/i) ||
             raw.match(/(?:debited|credited|paid|spent|withdrawn|received|deposit(?:ed)?)\s+(?:with\s+|for\s+|by\s+|of\s+)?(?:rs\.?|inr|₹)?\s*([0-9,]+(?:\.\d{1,2})?)/i) ||
             raw.match(/(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.\d{1,2})?)/i);
    if (am) out.amount = parseAmt(am[1]);
    out.date = parseIndianDate(raw, extras.date || F.istDateISO());
    out.last4 = last4(raw);
    out.bank = bankOf(raw) || extras.bank || '';
    out.balance = balanceOf(raw);
    out.merchant = merchantOf(raw);
    out.mode = /upi/i.test(raw) ? 'upi' : (/imps|neft|rtgs/i.test(raw) ? 'bank' : (/card|visa|mastercard/i.test(raw) ? 'card' : (/wallet|paytm/i.test(raw) ? 'upi' : (out.type === 'income' ? 'bank' : 'upi'))));
    const ref = raw.match(/\b(?:ref(?:erence)?(?:\s*(?:no|num|number))?|rrn|utr|txn(?:\s*id)?)\s*[:.\-#]?\s*([A-Za-z0-9]{6,22})/i);
    if (ref) out.ref = ref[1];
    out.note = (out.merchant || out.bank || raw.slice(0, 80)).trim();
    out.categoryKey = F.detectCategoryKey((out.merchant || '') + ' ' + raw);
    if (!out.categoryKey && out.type === 'income') out.categoryKey = /interest/i.test(raw) ? 'interest' : (out.merchant ? 'other-in' : 'other-in');
    out.ok = !!(out.amount && out.amount > 0);
    return out;
  }

  function fingerprint(p) {
    const d = p.date || '';
    const a = String(p.amount || '');
    const t = p.type || '';
    const l = p.last4 || '';
    const r = (p.ref || '').toLowerCase();
    const mer = (p.merchant || p.note || '').toLowerCase().replace(/[^a-z0-9@]/g, '').slice(0, 24);
    return [d, a, t, l, r || mer].join('|');
  }

  /* ---------- CSV / tabular statements ---------- */
  function splitCsvLine(line) {
    const out = [];
    let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') q = false;
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',' || ch === '\t' || ch === '|') { out.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    out.push(cur.trim());
    return out;
  }

  function scoreHeader(h) {
    const s = h.toLowerCase().replace(/[^a-z]/g, '');
    const map = {
      date: ['date', 'txndate', 'trandate', 'transactiondate', 'valuedate', 'posteddate'],
      desc: ['description', 'narration', 'particulars', 'details', 'remarks', 'merchant', 'descriptionnarration'],
      debit: ['debit', 'withdrawal', 'withdrawalamt', 'dr', 'debitamount', 'withdrawalamount'],
      credit: ['credit', 'deposit', 'depositamt', 'cr', 'creditamount', 'depositamount'],
      amount: ['amount', 'txnamount', 'transactionamount', 'amt'],
      balance: ['balance', 'closingbalance', 'availablebalance', 'runningbalance', 'bal'],
      type: ['type', 'drcr', 'transactiontype']
    };
    for (const k of Object.keys(map)) {
      if (map[k].indexOf(s) >= 0) return k;
    }
    return null;
  }

  function parseCsv(text) {
    const lines = String(text || '').replace(/^\ufeff/, '').split(/\r?\n/).filter((l) => l.trim());
    const items = [];
    if (!lines.length) return { items: items, columns: null };
    /* find header row in first 12 lines */
    let headerIdx = 0, cols = null, best = 0;
    for (let i = 0; i < Math.min(12, lines.length); i++) {
      const parts = splitCsvLine(lines[i]);
      let score = 0, mapping = [];
      parts.forEach((p) => {
        const k = scoreHeader(p);
        mapping.push(k);
        if (k) score++;
      });
      if (score > best) { best = score; headerIdx = i; cols = mapping; }
    }
    if (!cols || best < 2) {
      /* try whitespace-separated dump */
      return parseLooseTable(text);
    }
    for (let i = headerIdx + 1; i < lines.length; i++) {
      const parts = splitCsvLine(lines[i]);
      const row = {};
      cols.forEach((k, idx) => { if (k) row[k] = parts[idx] || ''; });
      const rec = rowToItem(row, lines[i]);
      if (rec && rec.ok) items.push(rec);
    }
    return { items: items, columns: cols };
  }

  function rowToItem(row, raw) {
    let amount = null, type = null;
    if (row.debit && parseAmt(row.debit)) { amount = parseAmt(row.debit); type = 'expense'; }
    else if (row.credit && parseAmt(row.credit)) { amount = parseAmt(row.credit); type = 'income'; }
    else if (row.amount) {
      const t = String(row.amount);
      const signed = /^-|^\(|dr\b/i.test(t.trim());
      amount = parseAmt(t.replace(/[()]/g, ''));
      if (row.type) {
        const ty = row.type.toLowerCase();
        if (/cr|credit|deposit/.test(ty)) type = 'income';
        else if (/dr|debit|withdraw/.test(ty)) type = 'expense';
      }
      if (!type) type = signed ? 'expense' : 'income';
    }
    const desc = row.desc || '';
    const rec = parseSms((type === 'income' ? 'credited ' : 'debited ') + (amount != null ? 'Rs.' + amount + ' ' : '') + desc, { source: 'statement', date: parseIndianDate(row.date) });
    if (amount) rec.amount = amount;
    if (type) rec.type = type;
    rec.date = parseIndianDate(row.date, rec.date);
    rec.merchant = rec.merchant || desc.slice(0, 48);
    rec.note = desc.slice(0, 80) || rec.note;
    rec.balance = row.balance ? parseAmt(row.balance) : rec.balance;
    rec.raw = raw || desc;
    rec.source = 'statement';
    rec.ok = !!(rec.amount && rec.amount > 0 && rec.date);
    rec.categoryKey = F.detectCategoryKey(desc) || rec.categoryKey;
    rec.fingerprint = fingerprint(rec);
    return rec;
  }

  function parseLooseTable(text) {
    const items = [];
    String(text || '').split(/\r?\n/).forEach((line) => {
      if (!isLikelyTxn(line) && !/\d{1,2}[\/\-]\d{1,2}/.test(line)) return;
      const rec = parseSms(line, { source: 'statement' });
      if (rec.ok) { rec.fingerprint = fingerprint(rec); items.push(rec); }
    });
    return { items: items, columns: null };
  }

  function parseText(text, source) {
    const raw = String(text || '');
    /* If it looks like CSV, use csv */
    const first = raw.split(/\r?\n/).slice(0, 8).join('\n');
    if ((first.match(/,/g) || []).length >= 4 && /date|narration|debit|credit|amount/i.test(first)) {
      const r = parseCsv(raw);
      r.items.forEach((it) => { it.source = source || it.source; });
      return r.items;
    }
    /* Multi-SMS dump (blank-line separated) */
    const chunks = raw.split(/\n\s*\n/).map((c) => c.trim()).filter(Boolean);
    const items = [];
    (chunks.length > 1 ? chunks : raw.split(/\r?\n/)).forEach((chunk) => {
      const rec = parseSms(chunk, { source: source || 'paste' });
      if (rec.ok) { rec.fingerprint = fingerprint(rec); items.push(rec); }
    });
    return items;
  }

  function detectRecurring(transactions) {
    const groups = {};
    (transactions || []).forEach((tx) => {
      if (tx.type !== 'expense' || !tx.amount) return;
      const mer = (tx.note || tx.categoryId || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 24);
      if (!mer) return;
      const bucket = mer + '|' + Math.round(Number(tx.amount));
      (groups[bucket] = groups[bucket] || []).push(tx);
    });
    const found = [];
    Object.keys(groups).forEach((k) => {
      const arr = groups[k].slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''));
      if (arr.length < 3) return;
      const gaps = [];
      for (let i = 1; i < arr.length; i++) {
        const g = F.daysBetween(arr[i - 1].date, arr[i].date);
        if (g > 0) gaps.push(g);
      }
      if (!gaps.length) return;
      const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
      const monthly = avg >= 25 && avg <= 40;
      const weekly = avg >= 6 && avg <= 9;
      if (!monthly && !weekly) return;
      const last = arr[arr.length - 1];
      const cycle = monthly ? 'monthly' : 'weekly';
      const next = monthly ? F.addMonths(last.date, 1) : (function () {
        const p = last.date.split('-').map(Number);
        const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + 7));
        return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
      })();
      found.push({
        name: last.note || last.categoryId, amount: last.amount, categoryId: last.categoryId,
        cycle: cycle, nextDue: next, count: arr.length, sample: false, detected: true
      });
    });
    return found;
  }

  G.JebParse = {
    parseSms: parseSms, parseCsv: parseCsv, parseText: parseText, parseIndianDate: parseIndianDate,
    fingerprint: fingerprint, isLikelyTxn: isLikelyTxn, detectRecurring: detectRecurring,
    last4: last4, bankOf: bankOf, parseAmt: parseAmt
  };
  /* Back-compat: improved parseSms on JebFinance */
  F.parseSms = function (text) { return parseSms(text, { source: 'sms' }); };
})(typeof globalThis !== 'undefined' ? globalThis : this);
