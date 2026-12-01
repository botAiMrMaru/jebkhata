/* Jebkhata v2: faster home, SMS/statement inbox, forecast, recurring detector. */
(function () {
  'use strict';
  const C = window.__jebCore;
  const F = C.F;
  const Ico = C.Ico;
  const Store = C.Store;
  const esc = C.esc;
  const catName = C.catName;
  const catById = C.catById;
  const baseT = C.t;
  const V2T = {
    en: {
      attention: 'Needs your attention', confirmAll: 'Add all', later: 'Later',
      inboxTitle: 'Bank messages to confirm', inboxEmpty: 'Nothing waiting. New bank SMS will show up here on the phone app, after you allow SMS once.',
      scanSms: 'Read bank SMS', scanSmsHint: 'This phone will read bank and UPI SMS only on this device. Nothing is uploaded.',
      allowSms: 'Allow SMS', importStmt: 'Import a statement', importStmtHint: 'Pick a CSV (best), Excel, or paste text from a bank or credit-card statement. Jebkhata reads it here, on this device.',
      pasteHint: 'Paste any bank SMS or email text', gmailTitle: 'Gmail bank alerts',
      gmailBody: 'Jebkhata never keeps your mail in the cloud. Reading Gmail inside this website needs a free one-time Google login setup (a “client ID”). Until that is set, paste a bank email or import a file. The phone app can also read bank SMS on the device.',
      gmailNeedClient: 'To connect Gmail here later: someone technical creates a free Google Cloud “OAuth client” for this site, then you tap once to allow read-only mail. No mail is sent.',
      oneTap: 'Tap to save', today: 'Today', week: 'This week', month: 'This month',
      leftover: 'Left', pace: 'At this pace', forecastTitle: 'Cash flow this month',
      forecastBody: 'If you keep spending like this, you may spend', billsComing: 'Upcoming bills and EMIs',
      unusual: 'Today is higher than usual', overBudget: 'Over budget',
      cardUtil: 'Card used', dueSoon: 'due', pendingN: 'bank messages waiting',
      addedN: 'Added', ignored: 'Ignored', confirm: 'Add', skip: 'Skip',
      detectedBills: 'Looks like subscriptions', addBill: 'Add as a bill',
      netTimeline: 'Net worth over time', dailyAlert: 'Daily spend alert',
      importOk: 'Imported', dupes: 'already in your khata',
      noFile: 'Pick a file first', searchHome: 'Search…',
      insights: 'Your money', last4: 'Account ending', newAcct: 'New account',
      sourceSms: 'SMS', sourceEmail: 'Email', sourceStmt: 'Statement', sourcePaste: 'Pasted',
      pending: 'Waiting', forecastShort: 'Forecast', alertsTitle: 'Spending alerts',
      shareReport: 'Share this month', stmtCols: 'Columns found',
      gmailClientId: 'Google client ID (optional, stays on this device)',
      saveClient: 'Save', connectGmail: 'Connect Gmail (read-only)',
      gmailNotReady: 'Gmail inside the app is ready, but it still needs that one-time Google client ID.',
      firstTap: 'Tap + to add your first expense'
    },
    hi: {
      attention: 'ध्यान दें', confirmAll: 'सब जोड़ें', later: 'बाद में',
      inboxTitle: 'बैंक संदेश — पुष्टि करें', inboxEmpty: 'कुछ इंतज़ार में नहीं है। फोन ऐप में SMS की अनुमति देने के बाद बैंक संदेश यहाँ दिखेंगे।',
      scanSms: 'बैंक SMS पढ़ें', scanSmsHint: 'यह फोन बैंक और यूपीआई SMS सिर्फ इसी डिवाइस पर पढ़ेगा। कुछ अपलोड नहीं होता।',
      allowSms: 'SMS की अनुमति', importStmt: 'स्टेटमेंट डालें', importStmtHint: 'बैंक या कार्ड का CSV (सबसे अच्छा), एक्सेल, या टेक्स्ट यहाँ चुनें। पढ़ाई इसी डिवाइस पर होती है।',
      pasteHint: 'कोई भी बैंक SMS या ईमेल यहाँ चिपकाएँ', gmailTitle: 'जीमेल बैंक अलर्ट',
      gmailBody: 'जेबखाता आपका मेल किसी बादल पर नहीं रखता। इस वेबसाइट में जीमेल पढ़ने के लिए एक बार मुफ्त गूगल सेटअप चाहिए। तब तक ईमेल चिपकाएँ या फाइल डालें।',
      gmailNeedClient: 'बाद में जोड़ने के लिए: एक टेक्निकल व्यक्ति मुफ्त गूगल “OAuth क्लाइंट” बनाएँ, फिर आप एक बार अनुमति दें। कोई मेल नहीं भेजा जाता।',
      oneTap: 'टैप कर सेव करें', today: 'आज', week: 'इस हफ्ते', month: 'इस महीने',
      leftover: 'बचा', pace: 'इस रफ्तार से', forecastTitle: 'इस महीने का कैश फ्लो',
      forecastBody: 'अगर ऐसे ही खर्च चला तो खर्च हो सकता है', billsComing: 'आने वाले बिल और ईएमआई',
      unusual: 'आज सामान्य से ज़्यादा खर्च', overBudget: 'बजट से अधिक',
      cardUtil: 'कार्ड का उपयोग', dueSoon: 'बाकी', pendingN: 'बैंक संदेश इंतज़ार में',
      addedN: 'जुड़ गए', ignored: 'छोड़े', confirm: 'जोड़ें', skip: 'छोड़ें',
      detectedBills: 'लगता है सदस्यता/बिल है', addBill: 'बिल बनाएँ',
      netTimeline: 'नेट वर्थ समय के साथ', dailyAlert: 'रोज़ खर्च चेतावनी',
      importOk: 'आयात हो गया', dupes: 'पहले से खाते में हैं',
      noFile: 'पहले फाइल चुनें', searchHome: 'खोजें…',
      insights: 'आपका पैसा', last4: 'खाता जिसकी समाप्ति', newAcct: 'नया खाता',
      sourceSms: 'SMS', sourceEmail: 'ईमेल', sourceStmt: 'स्टेटमेंट', sourcePaste: 'चिपकाया',
      pending: 'इंतज़ार', forecastShort: 'अनुमान', alertsTitle: 'खर्च चेतावनी',
      shareReport: 'यह महीना साझा करें', stmtCols: 'कॉलम मिले',
      gmailClientId: 'गूगल क्लाइंट आईडी (वैकल्पिक, इसी डिवाइस पर)',
      saveClient: 'सेव', connectGmail: 'जीमेल जोड़ें (केवल पढ़ना)',
      gmailNotReady: 'ऐप में जीमेल तैयार है, पर उस एक बार के गूगल क्लाइंट आईडी की ज़रूरत है।',
      firstTap: 'पहला खर्च जोड़ने के लिए + दबाएँ'
    }
  };
  const t = (k) => (V2T[C.lang] && V2T[C.lang][k]) || V2T.en[k] || baseT(k);

  function pendingInbox() { return (C.D().inbox || []).filter((x) => x.status === 'pending'); }

  function periodRange(period) {
    const today = F.istDateISO();
    if (period === 'day') return { from: today, to: today };
    if (period === 'week') {
      const p = today.split('-').map(Number);
      const dt = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
      const dow = dt.getUTCDay() || 7; /* Mon=1 */
      dt.setUTCDate(dt.getUTCDate() - (dow - 1));
      const from = dt.getUTCFullYear() + '-' + String(dt.getUTCMonth() + 1).padStart(2, '0') + '-' + String(dt.getUTCDate()).padStart(2, '0');
      return { from: from, to: today };
    }
    return { from: today.slice(0, 8) + '01', to: today };
  }
  function periodTotals(period) {
    const r = periodRange(period || C.insightPeriod);
    let spent = 0, income = 0;
    (C.D().transactions || []).forEach((x) => {
      if (!x.date || x.date < r.from || x.date > r.to) return;
      if (x.type === 'expense') spent += Number(x.amount) || 0;
      if (x.type === 'income') income += Number(x.amount) || 0;
    });
    return { spent: F.round2(spent), income: F.round2(income), left: F.round2(income - spent), from: r.from, to: r.to };
  }

  function suggestions() {
    const today = F.istDateISO();
    const from = F.addMonths(today, -2);
    const map = {};
    (C.D().transactions || []).forEach((x) => {
      if (x.type !== 'expense' || !x.amount || !x.date || x.date < from) return;
      const key = (x.categoryId || 'other') + '|' + Number(x.amount);
      if (!map[key]) map[key] = { categoryId: x.categoryId || 'other', amount: Number(x.amount), count: 0, last: x.date, note: x.note || '' };
      map[key].count += 1;
      if (x.date > map[key].last) { map[key].last = x.date; map[key].note = x.note || map[key].note; }
    });
    return Object.keys(map).map((k) => map[k]).sort((a, b) => (b.count - a.count) || b.last.localeCompare(a.last)).slice(0, 6);
  }

  function forecast() {
    const today = F.istDateISO();
    const mk = today.slice(0, 7);
    const monthStart = mk + '-01';
    const next = F.addMonths(monthStart, 1);
    const dim = F.daysBetween(monthStart, next);
    const elapsed = Math.max(1, F.daysBetween(monthStart, today) + 1);
    const tot = C.monthTotals(mk);
    let daily = tot.spent / elapsed;
    if (elapsed <= 3) {
      const week = periodTotals('week').spent;
      const wdays = Math.max(1, F.daysBetween(periodRange('week').from, today) + 1);
      daily = week / wdays;
    }
    const projected = F.round2(elapsed <= 2 ? tot.spent : daily * dim);
    const upcoming = [];
    (C.upcomingEmis ? C.upcomingEmis() : []).forEach((e) => {
      if (e.next && e.next.slice(0, 7) === mk && e.next >= today) upcoming.push({ name: e.loan.person || 'EMI', amount: e.emi, date: e.next });
    });
    (C.upcomingBills ? C.upcomingBills() : []).forEach((b) => {
      if (b.due && b.due.slice(0, 7) === mk && b.due >= today) upcoming.push({ name: b.bill.name, amount: b.bill.amount, date: b.due });
    });
    const upcomingSum = upcoming.reduce((s, u) => s + Number(u.amount || 0), 0);
    return { daily: F.round2(daily), projected: projected, spent: tot.spent, income: tot.income, upcoming: upcoming, upcomingSum: F.round2(upcomingSum), totalIf: F.round2(projected + upcomingSum), daysLeft: Math.max(0, dim - elapsed) };
  }

  function attentionItems() {
    const items = [];
    const n = pendingInbox().length;
    if (n) items.push({ kind: 'inbox', title: n + ' ' + t('pendingN'), act: 'open', sub: 'inbox', tone: 'warn' });
    const today = F.istDateISO();
    const daySpent = periodTotals('day').spent;
    let prior = 0, priorDays = 0;
    const fromPrior = F.addMonths(today, 0);
    (C.D().transactions || []).forEach((x) => {
      if (x.type !== 'expense' || !x.date || x.date >= today) return;
      const daysAgo = F.daysBetween(x.date, today);
      if (daysAgo > 0 && daysAgo <= 14) { prior += Number(x.amount) || 0; }
    });
    /* unique prior days approx 14 */
    priorDays = 14;
    const avg = prior / priorDays;
    if (avg > 0 && daySpent > avg * 2.2 && daySpent >= 300) items.push({ kind: 'unusual', title: t('unusual') + ' · ' + F.inr(daySpent), act: 'nav', v: 'reports', tone: 'warn' });
    (C.D().budgets || []).forEach((b) => {
      let spent = 0;
      C.thisMonthTx().forEach((x) => { if (x.type === 'expense' && x.categoryId === b.categoryId) spent += Number(x.amount); });
      if (spent > b.amount) items.push({ kind: 'budget', title: t('overBudget') + ' · ' + catName(b.categoryId) + ' ' + F.inr(spent), act: 'open', sub: 'budget', tone: 'bad' });
    });
    (C.upcomingEmis ? C.upcomingEmis() : []).forEach((e) => {
      if (e.next && F.daysBetween(today, e.next) <= 3) items.push({ kind: 'emi', title: 'EMI ' + F.inr(e.emi) + ' · ' + e.next, act: 'open', sub: 'loans', tone: 'warn' });
    });
    (C.upcomingBills ? C.upcomingBills() : []).forEach((b) => {
      if (b.due && (b.overdue || F.daysBetween(today, b.due) <= 3)) items.push({ kind: 'bill', title: (b.bill.name || 'Bill') + ' ' + F.inr(b.bill.amount) + ' · ' + (b.due || ''), act: 'open', sub: 'bills', tone: 'warn' });
    });
    (C.D().cards || []).forEach((c) => {
      const due = today.slice(0, 8) + String(c.dueDay).padStart(2, '0');
      const bal = C.accountBalance(c.accountId || 'acc_card');
      const used = Math.abs(Math.min(0, bal)); /* if card account negative */
      const util = c.limit ? Math.round((used / c.limit) * 100) : 0;
      if (c.dueDay && F.daysBetween(today, due) <= 3 && F.daysBetween(today, due) >= -2) items.push({ kind: 'card', title: (c.name || 'Card') + ' ' + t('dueSoon') + ' ' + due, act: 'open', sub: 'cards', tone: 'warn' });
      if (util >= 70) items.push({ kind: 'util', title: t('cardUtil') + ' ' + util + '% · ' + (c.name || ''), act: 'open', sub: 'cards', tone: 'bad' });
    });
    return items.slice(0, 5);
  }

  function matchAccount(parsed) {
    const accs = C.D().accounts || [];
    if (parsed.last4) {
      const hit = accs.find((a) => a.last4 === parsed.last4 || (a.name || '').indexOf(parsed.last4) >= 0);
      if (hit) return hit;
    }
    if (parsed.mode === 'upi') return accs.find((a) => a.id === 'acc_upi' || a.type === 'upi') || accs[0];
    if (parsed.mode === 'card') return accs.find((a) => a.type === 'card') || accs[0];
    if (parsed.mode === 'cash') return accs.find((a) => a.type === 'cash') || accs[0];
    return accs.find((a) => a.id === (C.D().settings.lastAccountId)) || accs[0];
  }

  function ensureAccount(parsed) {
    let acc = matchAccount(parsed);
    if (parsed.last4 && (!acc || acc.last4 !== parsed.last4)) {
      const name = (parsed.bank ? parsed.bank + ' · ' : 'A/c ') + parsed.last4;
      const existing = (C.D().accounts || []).find((a) => a.last4 === parsed.last4);
      if (existing) acc = existing;
      else {
        acc = { id: F.uid('acc'), name: name, nameHi: name, type: parsed.mode === 'card' ? 'card' : 'bank', currency: 'INR', opening: 0, last4: parsed.last4, bankName: parsed.bank || '' };
        C.D().accounts.push(acc);
      }
    }
    return acc;
  }

  function knownFingerprints() {
    const set = {};
    (C.D().transactions || []).forEach((x) => {
      if (x.fingerprint) set[x.fingerprint] = true;
      set[JebParse.fingerprint({ date: x.date, amount: x.amount, type: x.type, last4: x.last4 || '', merchant: x.note, ref: x.ref || '' })] = true;
    });
    (C.D().inbox || []).forEach((x) => { if (x.fingerprint) set[x.fingerprint] = true; });
    return set;
  }

  function enqueueInbox(parsedList, source) {
    const seen = knownFingerprints();
    let added = 0, dups = 0;
    (parsedList || []).forEach((p) => {
      if (!p || !p.ok || !p.amount) return;
      p.fingerprint = p.fingerprint || JebParse.fingerprint(p);
      if (seen[p.fingerprint]) { dups += 1; return; }
      seen[p.fingerprint] = true;
      C.D().inbox.push({
        id: F.uid('in'), status: 'pending', source: source || p.source || 'sms',
        fingerprint: p.fingerprint, parsed: p, createdAt: new Date().toISOString()
      });
      added += 1;
    });
    return { added: added, dups: dups };
  }

  async function acceptInbox(id, all) {
    const rows = all ? pendingInbox() : (C.D().inbox || []).filter((x) => x.id === id);
    let n = 0;
    rows.forEach((row) => {
      const p = row.parsed || {};
      const acc = ensureAccount(p);
      const rec = {
        id: F.uid('tx'), type: p.type || 'expense', amount: F.round2(p.amount), currency: 'INR',
        accountId: acc ? acc.id : C.accountId, categoryId: p.categoryKey || (p.type === 'income' ? 'other-in' : 'other'),
        mode: p.mode || 'upi', note: p.note || p.merchant || '', date: p.date || F.istDateISO(),
        tags: [], createdAt: new Date().toISOString(), fingerprint: row.fingerprint, last4: p.last4 || '',
        ref: p.ref || '', source: row.source, captured: true
      };
      C.D().transactions.push(rec);
      row.status = 'accepted';
      n += 1;
    });
    await C.persist();
    return n;
  }
  async function skipInbox(id) {
    (C.D().inbox || []).forEach((x) => { if (x.id === id) x.status = 'ignored'; });
    await C.persist();
  }

  function saveQuick(catId, amount, note) {
    const rec = {
      id: F.uid('tx'), type: 'expense', amount: F.round2(amount), currency: 'INR',
      accountId: C.accountId || C.D().settings.lastAccountId || 'acc_upi',
      categoryId: catId, mode: C.D().settings.lastMode || 'upi',
      note: note || catName(catId), date: F.istDateISO(), tags: [], createdAt: new Date().toISOString()
    };
    C.D().transactions.push(rec);
    C.persist();
    C.haptic(16);
    if (window.JebApp && window.JebApp.showToast) {
      window.JebApp.showToast(baseT('saved') + ' ' + F.inr(amount), function () {
        C.D().transactions = C.D().transactions.filter((x) => x.id !== rec.id);
        C.persist();
      });
    } else {
      window.JebApp.render();
    }
  }

  function renderHomeV2() {
    const period = C.insightPeriod || 'month';
    const tot = periodTotals(period);
    const fc = forecast();
    const att = attentionItems();
    const sugg = suggestions();
    const tiles = (C.D().settings.quickTiles || []).map((id) =>
      '<button class="qtile" data-act="quick" data-id="' + id + '"><span class="c">' + Ico.iconHtml(id) + '</span>' + esc(catName(id)) + '</button>'
    ).join('');
    const last = (C.D().transactions || []).filter((x) => x.type === 'expense').sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0];
    const recent = (C.D().transactions || []).slice().sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || ''))).slice(0, 10);
    const demo = C.D().meta && C.D().meta.demo;
    const attHtml = att.length ? ('<div class="attn">' +
      '<div class="attn-h">' + t('attention') + '</div>' +
      att.map((a) => '<button class="attn-i ' + a.tone + '" data-act="' + a.act + '" ' + (a.sub ? 'data-sub="' + a.sub + '"' : '') + (a.v ? 'data-v="' + a.v + '"' : '') + '>' + esc(a.title) + '</button>').join('') +
      (pendingInbox().length ? '<div class="attn-actions"><button class="pill-btn" data-act="inbox-accept-all">' + t('confirmAll') + '</button><button class="btn-ghost" data-act="open" data-sub="inbox">' + t('later') + '</button></div>' : '') +
      '</div>') : '';
    const segs = ['day', 'week', 'month'].map((p) =>
      '<button class="' + (period === p ? 'on' : '') + '" data-act="insight-period" data-v="' + p + '">' + t(p === 'day' ? 'today' : p === 'week' ? 'week' : 'month') + '</button>'
    ).join('');
    const suggHtml = sugg.length ? ('<div class="section-h"><h3>' + t('oneTap') + '</h3></div><div class="quickrow">' +
      sugg.map((s) => '<button class="qtile sug" data-act="one-tap" data-cat="' + s.categoryId + '" data-n="' + s.amount + '"><span class="c">' + Ico.iconHtml(s.categoryId) + '</span>' + esc(catName(s.categoryId)) + ' · ' + F.inr(s.amount) + '</button>').join('') +
      '</div>') : '';

    const mk = C.browseMonth || F.istDateISO().slice(0, 7);
    const monthTot = C.monthTotals(mk);
    const [yy, mm] = mk.split('-').map(Number);
    const monthTitle = F.monthName(mm, C.lang) + ' ' + yy;
    const monthBar = '<div class="month-bar"><div class="navs"><button class="when-arr" data-act="month-shift" data-n="-1">‹</button><h3>' + esc(monthTitle) + '</h3><button class="when-arr" data-act="month-shift" data-n="1">›</button></div>' +
      '<div class="home-tools"><button class="tog' + (C.homeView === 'list' ? ' on' : '') + '" data-act="home-view" data-v="list">☰</button>' +
      '<button class="tog' + (C.homeView === 'cal' ? ' on' : '') + '" data-act="home-view" data-v="cal">▦</button>' +
      '<button class="tog" data-act="home-filter-sheet">Filter</button></div></div>' +
      '<div class="month-totals"><div class="pill good"><span>' + baseT('income') + '</span><b>' + F.inr(monthTot.income) + '</b></div>' +
      '<div class="pill bad"><span>' + baseT('spent') + '</span><b>' + F.inr(monthTot.spent) + '</b></div>' +
      '<div class="pill"><span>' + t('leftover') + '</span><b>' + F.inr(monthTot.left) + '</b></div></div>';
    const hf = C.homeFilter || 'all';
    let monthTx = (C.D().transactions || []).filter((x) => (x.date || '').slice(0, 7) === mk);
    if (hf === 'expense' || hf === 'income' || hf === 'transfer') monthTx = monthTx.filter((x) => x.type === hf);
    monthTx.sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || '')));
    const calHtml = (function () {
      const dim = F.daysBetween(mk + '-01', F.addMonths(mk + '-01', 1));
      const first = new Date(Date.UTC(yy, mm - 1, 1));
      const startDow = (first.getUTCDay() + 6) % 7; /* Mon=0 */
      const byDay = {};
      monthTx.forEach((x) => {
        const d = (x.date || '').slice(8, 10);
        if (!byDay[d]) byDay[d] = { spent: 0, income: 0 };
        if (x.type === 'expense') byDay[d].spent += Number(x.amount) || 0;
        if (x.type === 'income') byDay[d].income += Number(x.amount) || 0;
      });
      const dows = (C.lang === 'hi' ? ['सो','मं','बु','गु','शु','शनि','रवि'] : ['Mo','Tu','We','Th','Fr','Sa','Su']);
      let cells = dows.map((d) => '<div class="dow">' + d + '</div>').join('');
      for (let i = 0; i < startDow; i++) cells += '<div class="day muted"></div>';
      const today = F.istDateISO();
      for (let d = 1; d <= dim; d++) {
        const iso = mk + '-' + String(d).padStart(2, '0');
        const rec = byDay[String(d).padStart(2, '0')] || byDay[String(d)] || { spent: 0, income: 0 };
        const amt = rec.spent || rec.income;
        const cls = rec.income > rec.spent ? 'in' : '';
        cells += '<button class="day ' + cls + (iso === today ? ' on' : '') + '" data-act="cal-day" data-v="' + iso + '">' + d + (amt ? '<b>' + F.inr(amt, false).replace(/\.00$/, '') + '</b>' : '') + '</button>';
      }
      return '<div class="cal-grid">' + cells + '</div>';
    })();
    const listBlock = C.searchQ ? filterTx(C.searchQ).slice(0, 30).map(window.__jebUI.txnRow).join('') :
      (C.homeView === 'cal' ? calHtml + monthTx.map(window.__jebUI.txnRow).join('') :
        (monthTx.length ? monthTx.slice(0, 30).map(window.__jebUI.txnRow).join('') : '<div class="empty home-empty">' + Ico.mascotHtml('think') + '<p>' + baseT('nothingYet') + '</p><p class="empty-cta">' + t('firstTap') + '</p></div>'));

    return '<div class="page">' +
      '<div class="hello tight"><div><h1>' + esc(C.greetLine()) + '</h1><p>' + esc(F.istNowLabel()) + (demo ? ' · <span class="badge">' + baseT('demoBadge') + '</span>' : '') + '</p></div>' +
      '<div class="hello-actions"><button class="lockish" data-act="open" data-sub="inbox" title="' + t('inboxTitle') + '">' + Ico.iconHtml('sms') + (pendingInbox().length ? '<i class="dot">' + pendingInbox().length + '</i>' : '') + '</button>' +
      '<button class="lockish" data-act="lock">' + Ico.iconHtml('lock') + '</button></div></div>' +
      '<input class="search" id="search-in" placeholder="' + t('searchHome') + '" value="' + esc(C.searchQ || '') + '">' +
      monthBar +
      attHtml +
      '<div class="summary slim"><div class="seg tight">' + segs + '</div>' +
      '<div class="k">' + t('insights') + '</div>' +
      '<div class="amt">' + F.inr(tot.spent) + '</div>' +
      '<div class="row"><div class="pill bad"><span>' + baseT('spent') + '</span><b>' + F.inr(tot.spent) + '</b></div>' +
      '<div class="pill good"><span>' + baseT('income') + '</span><b>' + F.inr(tot.income) + '</b></div>' +
      '<div class="pill"><span>' + t('leftover') + '</span><b>' + F.inr(tot.left) + '</b></div></div>' +
      '<button class="forecast-line" data-act="open" data-sub="forecast">' + t('pace') + ' ' + F.inr(fc.projected) + ' · ' + t('forecastShort') + ' →</button></div>' +
      suggHtml +
      '<div class="quickrow">' + tiles +
      (last ? '<button class="qtile repeat" data-act="repeat-last">↺ ' + baseT('repeatLast') + '</button>' : '') +
      '<button class="qtile" data-act="voice-home">' + Ico.iconHtml('voice') + ' ' + baseT('speak') + '</button></div>' +
      '<div class="section-h"><h3>' + baseT('recent') + '</h3><button data-act="nav" data-v="reports">' + baseT('seeAll') + '</button></div>' +
      listBlock +
      '</div>';
  }
  function filterTx(q) {
    q = (q || '').toLowerCase();
    return (C.D().transactions || []).filter((x) => (x.note || '').toLowerCase().indexOf(q) >= 0 || (x.categoryId || '').indexOf(q) >= 0 || String(x.amount).indexOf(q) >= 0).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }

  function renderInbox() {
    const rows = pendingInbox();
    const hist = (C.D().inbox || []).filter((x) => x.status !== 'pending').slice(-8).reverse();
    const list = rows.map((row) => {
      const p = row.parsed || {};
      return '<div class="list-card inbox-card"><div class="row-between"><h4>' + esc(p.merchant || p.note || t(row.source === 'sms' ? 'sourceSms' : 'sourcePaste')) + '</h4><b class="' + (p.type === 'income' ? 'in' : 'out') + '">' + (p.type === 'income' ? '+' : '−') + F.inr(p.amount) + '</b></div>' +
        '<p>' + esc(p.date || '') + (p.last4 ? ' · ' + t('last4') + ' ' + p.last4 : '') + (p.bank ? ' · ' + p.bank : '') + (p.categoryKey ? ' · ' + esc(catName(p.categoryKey)) : '') + ' · ' + esc(t(row.source === 'sms' ? 'sourceSms' : row.source === 'statement' ? 'sourceStmt' : row.source === 'email' ? 'sourceEmail' : 'sourcePaste')) + '</p>' +
        '<div class="lang-row"><button class="chip-lg on" data-act="inbox-accept" data-id="' + row.id + '">' + t('confirm') + '</button>' +
        '<button class="chip-lg" data-act="inbox-skip" data-id="' + row.id + '">' + t('skip') + '</button></div></div>';
    }).join('');
    return window.__jebPages.backBar(t('inboxTitle'), rows.length ? '<button class="pill-btn" data-act="inbox-accept-all">' + t('confirmAll') + '</button>' : '') +
      (window.JebNative && window.JebNative.scanSms
        ? ('<p class="hint">' + t('scanSmsHint') + '</p><button class="btn-primary" data-act="scan-sms">' + t('scanSms') + '</button>')
        : ('<p class="hint">' + t('importStmtHint') + '</p>')) +
      (list || '<div class="empty">' + Ico.mascotHtml('think') + '<p>' + ((window.JebNative && window.JebNative.scanSms) ? t('inboxEmpty') : t('importStmtHint')) + '</p></div>') +
      '<button class="btn-ghost" data-act="open" data-sub="stmt">' + t('importStmt') + '</button>';
  }

  function renderImport() {
    return window.__jebPages.backBar(t('importStmt')) +
      '<p class="hint">' + t('importStmtHint') + '</p>' +
      '<input id="stmt-file" type="file" accept=".csv,.txt,.xlsx,.xls,.pdf,text/csv,text/plain">' +
      '<button class="btn-primary" data-act="import-file">' + t('importStmt') + '</button>' +
      '<div class="field" style="margin-top:16px"><label>' + t('pasteHint') + '</label><textarea id="paste-in" rows="7" placeholder="Rs.500 is debited..."></textarea></div>' +
      '<button class="btn-primary" data-act="import-paste">' + baseT('parse') + '</button>';
  }

  function renderGmail() {
    const cid = (C.D().settings && C.D().settings.googleClientId) || '';
    return window.__jebPages.backBar(t('gmailTitle')) +
      '<p class="hint">' + t('gmailBody') + '</p>' +
      '<p class="hint">' + t('gmailNeedClient') + '</p>' +
      '<div class="field"><label>' + t('gmailClientId') + '</label><input id="g-cid" value="' + esc(cid) + '" placeholder="....apps.googleusercontent.com" autocomplete="off"></div>' +
      '<button class="btn-ghost" data-act="save-gcid">' + t('saveClient') + '</button>' +
      '<button class="btn-primary" data-act="connect-gmail">' + t('connectGmail') + '</button>' +
      '<button class="btn-ghost" data-act="open" data-sub="stmt">' + t('pasteHint') + '</button>';
  }

  function renderForecast() {
    const fc = forecast();
    const rec = (window.JebParse && JebParse.detectRecurring(C.D().transactions)) || [];
    return window.__jebPages.backBar(t('forecastTitle')) +
      '<div class="summary"><div class="k">' + t('forecastBody') + '</div><div class="amt">' + F.inr(fc.projected) + '</div>' +
      '<div class="row"><div class="pill"><span>' + baseT('spent') + '</span><b>' + F.inr(fc.spent) + '</b></div>' +
      '<div class="pill"><span>' + t('billsComing') + '</span><b>' + F.inr(fc.upcomingSum) + '</b></div></div></div>' +
      (fc.upcoming.length ? fc.upcoming.map((u) => '<div class="list-card"><div class="row-between"><h4>' + esc(u.name) + '</h4><b>' + F.inr(u.amount) + '</b></div><p>' + esc(u.date) + '</p></div>').join('') : '') +
      (rec.length ? '<div class="section-h"><h3>' + t('detectedBills') + '</h3></div>' + rec.map((b, i) =>
        '<div class="list-card"><div class="row-between"><h4>' + esc(b.name) + '</h4><b>' + F.inr(b.amount) + '</b></div><p>' + b.cycle + ' · ' + b.count + '× · ' + esc(b.nextDue) + '</p>' +
        '<button class="btn-ghost" data-act="add-detected-bill" data-i="' + i + '">' + t('addBill') + '</button></div>'
      ).join('') : '');
  }

  function renderNetTimeline() {
    snapNetWorth(false);
    const hist = C.D().netWorthHistory || [];
    const nw = C.netWorth();
    const rows = hist.slice(-12).map((h) => '<div class="row-between" style="margin:8px 0"><span>' + esc(h.date) + '</span><b>' + F.inr(h.net) + '</b></div>').join('');
    return window.__jebPages.backBar(t('netTimeline')) +
      '<div class="summary"><div class="k">' + baseT('netWorth') + '</div><div class="amt">' + F.inr(nw.net) + '</div></div>' +
      (rows || '<div class="empty">—</div>');
  }

  function snapNetWorth(force) {
    const today = F.istDateISO();
    const mk = today.slice(0, 7);
    const hist = C.D().netWorthHistory || [];
    if (!force && hist.some((h) => (h.date || '').slice(0, 7) === mk)) return;
    const nw = C.netWorth();
    hist.push({ date: today, assets: nw.assets, liabilities: nw.liabilities, net: nw.net });
    C.D().netWorthHistory = hist;
    C.persist();
  }

  /* Override pages map extras by wrapping renderSub via patched page renderers */
  const prevSub = window.__jebPages.renderSub;
  window.__jebPages.renderSub = function () {
    if (C.sub === 'inbox') return '<div class="page sub">' + renderInbox() + '</div>';
    if (C.sub === 'stmt') return '<div class="page sub">' + renderImport() + '</div>';
    if (C.sub === 'gmail') return '<div class="page sub">' + renderGmail() + '</div>';
    if (C.sub === 'forecast') return '<div class="page sub">' + renderForecast() + '</div>';
    if (C.sub === 'networth' || C.sub === 'invest') {
      const base = prevSub();
      /* append timeline shortcut */
      return base;
    }
    if (C.sub === 'timeline') return '<div class="page sub">' + renderNetTimeline() + '</div>';
    return prevSub();
  };
  window.__jebUI.renderHome = renderHomeV2;

  const prevMine = window.__jebPages.renderMine;
  window.__jebPages.renderMine = function () {
    let html = prevMine();
    const extra = '<div class="group-label">' + t('inboxTitle') + '</div><div class="tilecard"><div class="tilegrid">' +
      '<button class="mtile" data-act="open" data-sub="inbox"><div class="c">' + Ico.iconHtml('sms') + '</div><span>' + t('inboxTitle') + '</span></button>' +
      '<button class="mtile" data-act="open" data-sub="stmt"><div class="c">' + Ico.iconHtml('import') + '</div><span>' + t('importStmt') + '</span></button>' +
      '<button class="mtile" data-act="open" data-sub="gmail"><div class="c">' + Ico.iconHtml('sms') + '</div><span>' + t('gmailTitle') + '</span></button>' +
      '<button class="mtile" data-act="open" data-sub="forecast"><div class="c">' + Ico.iconHtml('reports') + '</div><span>' + t('forecastShort') + '</span></button>' +
      '<button class="mtile" data-act="open" data-sub="timeline"><div class="c">' + Ico.iconHtml('invest') + '</div><span>' + t('netTimeline') + '</span></button>' +
      '</div></div>';
    const mark = '<div class="group-label">';
    const at = html.indexOf(mark);
    if (at >= 0) return html.slice(0, at) + extra + html.slice(at);
    return html + extra;
  };

  async function importText(text, source) {
    const items = JebParse.parseText(text, source || 'paste');
    const r = enqueueInbox(items, source || 'paste');
    await C.persist();
    C.sub = 'inbox';
    window.JebApp.showToast(t('importOk') + ' ' + r.added + (r.dups ? ' · ' + r.dups + ' ' + t('dupes') : ''));
    window.JebApp.render();
  }

  async function importFile() {
    const inp = document.getElementById('stmt-file');
    if (!inp || !inp.files || !inp.files[0]) { window.JebApp.showToast(t('noFile')); return; }
    const f = inp.files[0];
    const name = (f.name || '').toLowerCase();
    if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
      /* Best-effort: try reading as text if csv-saved excel; otherwise ask for CSV */
      try {
        const buf = await f.arrayBuffer();
        const text = new TextDecoder('utf-8').decode(buf);
        if (/,|\t/.test(text.slice(0, 400)) && /date|narration|debit|credit/i.test(text.slice(0, 400))) {
          await importText(text, 'statement'); return;
        }
      } catch (e) {}
      window.JebApp.showToast('Please save the Excel file as CSV and import that. It is more reliable.');
      return;
    }
    const text = await f.text();
    await importText(text, 'statement');
  }

  async function scanSms() {
    if (!window.JebNative || !window.JebNative.scanSms) {
      C.sub = 'import'; window.JebApp.render(); return;
    }
    window.__jebOnSms = async function (json, err) {
      if (err === 'denied') { window.JebApp.showToast(t('allowSms')); return; }
      if (err) { window.JebApp.showToast(String(err)); return; }
      let rows = [];
      try { rows = JSON.parse(json || '[]'); } catch (e) { rows = []; }
      const parsed = [];
      rows.forEach((row) => {
        const rec = JebParse.parseSms(row.body || row, { source: 'sms', date: row.date });
        if (rec.ok) parsed.push(rec);
      });
      const r = enqueueInbox(parsed, 'sms');
      await C.persist();
      C.sub = 'inbox';
      window.JebApp.showToast(t('importOk') + ' ' + r.added + (r.dups ? ' · ' + r.dups + ' ' + t('dupes') : ''));
      window.JebApp.render();
    };
    window.JebNative.scanSms(60);
  }

  function handle(act, btn) {
    const id = btn && btn.getAttribute('data-id');
    if (act === 'insight-period') { C.insightPeriod = btn.getAttribute('data-v'); window.JebApp.render(); return; }
    if (act === 'month-shift') {
      const n = parseInt(btn.getAttribute('data-n'), 10) || 0;
      const cur = (C.browseMonth || F.istDateISO().slice(0, 7)) + '-01';
      C.browseMonth = F.addMonths(cur, n).slice(0, 7);
      window.JebApp.render(); return;
    }
    if (act === 'home-view') { C.homeView = btn.getAttribute('data-v') || 'list'; window.JebApp.render(); return; }
    if (act === 'cal-day') { C.searchQ = btn.getAttribute('data-v') || ''; window.JebApp.render(); return; }
    if (act === 'home-filter-sheet') {
      C.sheet = { html: '<h3>Filter</h3><div class="lang-row">' +
        ['all','expense','income','transfer'].map((f) => '<button class="chip-lg' + ((C.homeFilter||'all')===f?' on':'') + '" data-act="home-filter" data-v="' + f + '">' + f + '</button>').join('') + '</div>' };
      window.JebApp.render(); return;
    }
    if (act === 'home-filter') { C.homeFilter = btn.getAttribute('data-v') || 'all'; C.sheet = null; window.JebApp.render(); return; }
    if (act === 'one-tap') {
      saveQuick(btn.getAttribute('data-cat'), parseFloat(btn.getAttribute('data-n')), '');
      return;
    }
    if (act === 'inbox-accept') { acceptInbox(id, false).then(() => { window.JebApp.showToast(t('addedN') + ' 1'); window.JebApp.render(); }); return; }
    if (act === 'inbox-accept-all') { acceptInbox(null, true).then((n) => { window.JebApp.showToast(t('addedN') + ' ' + n); window.JebApp.render(); }); return; }
    if (act === 'inbox-skip') { skipInbox(id).then(() => window.JebApp.render()); return; }
    if (act === 'scan-sms') { scanSms(); return; }
    if (act === 'import-file') { importFile(); return; }
    if (act === 'import-paste') {
      const text = (document.getElementById('paste-in') || {}).value || '';
      importText(text, 'paste'); return;
    }
    if (act === 'save-gcid') {
      const v = ((document.getElementById('g-cid') || {}).value || '').trim();
      C.D().settings.googleClientId = v;
      C.persist();
      window.JebApp.showToast(baseT('saved'));
      return;
    }
    if (act === 'connect-gmail') {
      const cid = C.D().settings.googleClientId;
      if (!cid) { window.JebApp.showToast(t('gmailNotReady')); return; }
      /* PKCE / implicit start — ready path, only if Sohit later adds a client ID */
      try {
        const redir = location.origin + location.pathname;
        const url = 'https://accounts.google.com/o/oauth2/v2/auth?client_id=' + encodeURIComponent(cid) +
          '&redirect_uri=' + encodeURIComponent(redir) +
          '&response_type=token&scope=' + encodeURIComponent('https://www.googleapis.com/auth/gmail.readonly') +
          '&prompt=consent&include_granted_scopes=true';
        location.href = url;
      } catch (e) { window.JebApp.showToast(t('gmailNotReady')); }
      return;
    }
    if (act === 'save-spend-alert') {
      C.D().settings.spendAlertDaily = parseFloat((document.getElementById('spend-alert') || {}).value) || 0;
      C.persist();
      window.JebApp.showToast(baseT('saved'));
      return;
    }
    if (act === 'ask-notify') {
      if ('Notification' in window) Notification.requestPermission().then(() => window.JebApp.showToast(baseT('saved')));
      return;
    }
    if (act === 'add-detected-bill') {
      const recs = JebParse.detectRecurring(C.D().transactions) || [];
      const b = recs[+btn.getAttribute('data-i')];
      if (!b) return;
      C.D().bills.push({ id: F.uid('bl'), name: b.name, amount: b.amount, accountId: C.accountId, categoryId: b.categoryId, cycle: b.cycle, nextDue: b.nextDue, remindDays: 2, detected: true });
      C.persist();
      window.JebApp.showToast(baseT('saved'));
      window.JebApp.render();
    }
  }

  function afterUnlock() {
    snapNetWorth(false);
    /* If URL has Gmail token (after one-tap consent), consume it only in memory, never persist the token. */
    try {
      const hash = location.hash || '';
      const m = hash.match(/access_token=([^&]+)/);
      if (m) {
        const token = decodeURIComponent(m[1]);
        history.replaceState({}, '', location.pathname + location.search);
        fetchGmail(token);
      }
    } catch (e) {}
    /* Daily spend alert in-app */
    const cap = Number(C.D().settings.spendAlertDaily) || 0;
    const todaySpend = periodTotals('day').spent;
    if (cap && todaySpend > cap) {
      setTimeout(() => window.JebApp.showToast(t('dailyAlert') + ' · ' + F.inr(todaySpend)), 800);
    }
  }

  async function fetchGmail(token) {
    /* Read-only, on this device, token not stored. */
    try {
      const q = encodeURIComponent('(debited OR credited OR IMPS OR UPI OR "Rs.") newer_than:18m');
      const r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages?q=' + q + '&maxResults=50', { headers: { Authorization: 'Bearer ' + token } });
      if (!r.ok) { window.JebApp.showToast(t('gmailNotReady')); return; }
      const data = await r.json();
      const ids = (data.messages || []).map((m) => m.id).slice(0, 50);
      const texts = [];
      for (let i = 0; i < ids.length; i++) {
        const m = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/' + ids[i] + '?format=metadata&metadataHeaders=Subject', { headers: { Authorization: 'Bearer ' + token } });
        /* also get snippet via full format=minimal + later format=full snippet is on list; use format=full fields */
      }
      /* Use format=full for snippet+payload text, sequentially but capped */
      for (let i = 0; i < ids.length; i++) {
        const m = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/' + ids[i] + '?format=full', { headers: { Authorization: 'Bearer ' + token } });
        if (!m.ok) continue;
        const j = await m.json();
        let body = j.snippet || '';
        const parts = (j.payload && j.payload.parts) || (j.payload ? [j.payload] : []);
        parts.forEach(function walk(p) {
          if (p.body && p.body.data && /text\//.test(p.mimeType || 'text/plain')) {
            try { body += '\n' + atob(p.body.data.replace(/-/g, '+').replace(/_/g, '/')); } catch (e) {}
          }
          (p.parts || []).forEach(walk);
        });
        texts.push(body);
      }
      const parsed = [];
      texts.forEach((tx) => { JebParse.parseText(tx, 'email').forEach((x) => parsed.push(x)); });
      const res = enqueueInbox(parsed, 'email');
      await C.persist();
      C.sub = 'inbox';
      window.JebApp.showToast(t('importOk') + ' ' + res.added);
      window.JebApp.render();
    } catch (e) {
      window.JebApp.showToast(t('gmailNotReady'));
    }
  }

  window.__jebV2 = { handle: handle, afterUnlock: afterUnlock, renderHomeV2: renderHomeV2, enqueueInbox: enqueueInbox, periodTotals: periodTotals, suggestions: suggestions, forecast: forecast, attentionItems: attentionItems, acceptInbox: acceptInbox };
})();
