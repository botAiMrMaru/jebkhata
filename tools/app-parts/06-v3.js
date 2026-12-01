/* Jebkhata v3: 40+ tools, what's new, themes, insights, trackers. */
(function () {
  'use strict';
  const C = window.__jebCore;
  const F = C.F;
  const Ico = C.Ico;
  const Store = C.Store;
  const esc = C.esc;
  const catName = C.catName;
  const baseT = C.t;

  const FEATURES = [
    'Natural language add — type or say “chai 20 yesterday”',
    'Calculator keypad with ÷ × − +, +/−, copy and a big tick',
    'Date and time row with previous/next arrows on every entry',
    'Account chips for cash, every bank (savings/current), cards, UPI/wallets',
    'Udhar given and Udhar taken as accounts, with a person picker',
    'Udhar entries go straight into the udhaar ledger',
    'Loan chips on the entry sheet (pay EMI or record a draw)',
    'Add or rename an account from the + chip, in place',
    'Horizontal category chips, plus your own categories',
    'Home month navigator with income, expense and leftover totals',
    'Calendar / list toggle and filters on Home',
    'Expense templates you can reuse in one tap',
    'Recurring bills posted automatically when due (you can undo)',
    'Merchant rules — Jebkhata remembers the category for a name',
    'Budget leftover rolls into next month',
    'Envelope budgeting — split income into named envelopes',
    'No-spend streak counter',
    'Badges for streaks, first entry, budget kept, and more',
    'Monthly spending challenges',
    'Daily and weekly digest on Home',
    'Top merchants, biggest day, and this month vs last month',
    'Savings rate and a financial health score',
    'Spending heatmap on the calendar',
    'Reports by account, tag and person',
    'Extra currencies (USD, EUR, GBP, AED) with your rate',
    'Trip / event wallets with a trip budget',
    'Shared groups with settle-up and a WhatsApp link you send',
    'Warranty tracker with reminder dates',
    'Encrypted document vault (photos/PDFs stay in your locked khata)',
    'Money notes',
    'Fingerprint or face unlock after the app auto-locks (PIN after a force-close)',
    'Hide amounts on the screen — a privacy peek',
    'Panic PIN that opens a separate empty khata, never the real one',
    'Accent colours (yellow, mint, peach, lavender, blue)',
    'Duplicate finder and bulk edit',
    'Undo history of your last changes',
    'Search with type and month filters',
    'Tax helper for 80C, 80D and similar buckets',
    'Salary-cycle view (payday to payday)',
    'Goals can take a slice of leftover money',
    'Emergency fund meter',
    'What-if: “if I cut this category by half…”',
    'FD / RD tracker',
    'SIP tracker with a manual return',
    'Gold and silver holdings (you type the rate)',
    'Credit score notes',
    'Subscription cancel reminders',
    'In-app What’s new list',
    'Safe layout on tall and foldable screens (status bar and + button no longer overlap)'
  ];

  function applyChrome() {
    if (!C.D() || !C.D().settings) return;
    const s = C.D().settings;
    document.documentElement.setAttribute('data-theme', s.theme || 'dark');
    document.documentElement.setAttribute('data-accent', s.accent || 'yellow');
    document.documentElement.setAttribute('data-hide-amt', s.hideAmounts ? '1' : '0');
  }

  function monthTx(mk) {
    mk = mk || C.browseMonth || F.istDateISO().slice(0, 7);
    return (C.D().transactions || []).filter((x) => (x.date || '').slice(0, 7) === mk);
  }
  function healthScore() {
    const mk = F.istDateISO().slice(0, 7);
    const t0 = C.monthTotals(mk);
    const prev = C.monthTotals(F.addMonths(mk + '-01', -1).slice(0, 7));
    let score = 50;
    if (t0.income > 0) {
      const rate = (t0.income - t0.spent) / t0.income;
      score += Math.max(-25, Math.min(25, Math.round(rate * 50)));
    }
    if (prev.spent > 0 && t0.spent < prev.spent) score += 8;
    if (t0.spent > t0.income && t0.income > 0) score -= 10;
    const ef = (C.D().emergencyFund && C.D().emergencyFund.target) || 0;
    if (ef) {
      const cash = (C.D().accounts || []).filter((a) => a.type === 'cash' || a.type === 'savings' || a.type === 'bank')
        .reduce((s, a) => s + C.accountBalance(a.id), 0);
      score += Math.max(0, Math.min(15, Math.round((cash / ef) * 15)));
    }
    return Math.max(0, Math.min(100, score));
  }
  function savingsRate(mk) {
    const t0 = C.monthTotals(mk || F.istDateISO().slice(0, 7));
    if (t0.income <= 0) return 0;
    return F.round2(((t0.income - t0.spent) / t0.income) * 100);
  }
  function noSpendStreak() {
    const today = F.istDateISO();
    const exp = (C.D().transactions || []).filter((x) => x.type === 'expense' && !x.sample).map((x) => x.date).sort();
    if (!exp.length) return 0;
    const last = exp[exp.length - 1];
    return Math.max(0, F.daysBetween(last, today));
  }
  function topMerchants(mk, n) {
    const map = {};
    monthTx(mk).forEach((x) => {
      if (x.type !== 'expense') return;
      const k = (x.note || x.person || catName(x.categoryId) || 'Other').trim() || 'Other';
      map[k] = (map[k] || 0) + Number(x.amount);
    });
    return Object.keys(map).map((k) => ({ name: k, amount: F.round2(map[k]) })).sort((a, b) => b.amount - a.amount).slice(0, n || 5);
  }
  function biggestDay(mk) {
    const map = {};
    monthTx(mk).forEach((x) => {
      if (x.type !== 'expense') return;
      map[x.date] = (map[x.date] || 0) + Number(x.amount);
    });
    let best = null;
    Object.keys(map).forEach((d) => { if (!best || map[d] > best.amount) best = { date: d, amount: F.round2(map[d]) }; });
    return best;
  }
  function computeBadges() {
    const earned = {};
    (C.D().badgesEarned || []).forEach((b) => { earned[b] = true; });
    const txs = (C.D().transactions || []).filter((x) => !x.sample);
    const add = (id) => { if (!earned[id]) { earned[id] = true; C.D().badgesEarned.push(id); } };
    if (txs.length >= 1) add('first');
    if (txs.length >= 25) add('steady');
    if (noSpendStreak() >= 3) add('streak3');
    if (noSpendStreak() >= 7) add('streak7');
    if (savingsRate() >= 20) add('saver');
    if (healthScore() >= 80) add('healthy');
    return ['first', 'steady', 'streak3', 'streak7', 'saver', 'healthy'];
  }
  const BADGE_L = { first: 'First entry', steady: '25 entries', streak3: '3-day pause', streak7: '7-day pause', saver: '20% saved', healthy: 'Health 80+' };

  function learnMerchant(note, categoryId) {
    const key = String(note || '').trim().toLowerCase();
    if (!key || !categoryId) return;
    C.D().merchantRules = C.D().merchantRules || [];
    const hit = C.D().merchantRules.find((r) => r.key === key);
    if (hit) hit.categoryId = categoryId;
    else C.D().merchantRules.push({ key: key, categoryId: categoryId });
  }
  function applyMerchantRule(note) {
    const key = String(note || '').trim().toLowerCase();
    const hit = (C.D().merchantRules || []).find((r) => key === r.key || key.indexOf(r.key) >= 0);
    return hit && hit.categoryId;
  }

  function autoPostRecurring() {
    const today = F.istDateISO();
    let n = 0;
    (C.D().bills || []).forEach((b) => {
      if (!b.nextDue || b.nextDue > today) return;
      const fp = 'bill:' + b.id + ':' + b.nextDue;
      if ((C.D().transactions || []).some((x) => x.fingerprint === fp)) {
        /* already posted; roll the date */
      } else {
        C.D().transactions.push({
          id: F.uid('tx'), type: 'expense', amount: F.round2(b.amount), currency: 'INR',
          accountId: b.accountId || C.accountId || 'acc_upi', categoryId: b.categoryId || 'electric',
          mode: 'upi', note: (b.name || 'Bill') + ' (auto)', date: b.nextDue, tags: ['recurring'],
          createdAt: new Date().toISOString(), fingerprint: fp, auto: true
        });
        n += 1;
      }
      const cyc = b.cycle || 'monthly';
      if (cyc === 'weekly') b.nextDue = F.addDays(b.nextDue, 7);
      else if (cyc === 'yearly') b.nextDue = F.addMonths(b.nextDue, 12);
      else b.nextDue = F.addMonths(b.nextDue, 1);
    });
    return n;
  }

  function parseQuick(text) {
    const p = (window.JebParse && JebParse.parseSms) ? null : null;
    const v = F.parseVoice(text || '');
    const low = String(text || '').toLowerCase();
    let date = F.istDateISO();
    if (/\byesterday\b|कल/.test(low)) date = C.yesterdayISO();
    if (/\btoday\b|आज/.test(low)) date = F.istDateISO();
    if (/\btomorrow\b|कल सुबह|आने वाला/.test(low) && !/\byesterday\b/.test(low)) date = F.addDays(F.istDateISO(), 1);
    const rule = applyMerchantRule(v.note || text);
    if (rule) v.categoryKey = rule;
    v.date = date;
    v.ok = !!v.amount;
    return v;
  }

  function backBar(title, extra) { return window.__jebPages.backBar(title, extra || ''); }
  function card(h, b) { return '<div class="list-card"><div class="row-between"><h4>' + h + '</h4><b>' + (b || '') + '</b></div></div>'; }

  function renderWhatsNew() {
    return backBar("What's new in v3") +
      '<p class="hint">Forty-nine working tools, on this device only.</p>' +
      '<ol class="feat-ol">' + FEATURES.map((f) => '<li>' + esc(f) + '</li>').join('') + '</ol>' +
      '<button class="btn-primary" data-act="dismiss-whatsnew">Got it</button>';
  }
  function renderInsights() {
    const mk = C.browseMonth || F.istDateISO().slice(0, 7);
    const prev = F.addMonths(mk + '-01', -1).slice(0, 7);
    const a = C.monthTotals(mk), b = C.monthTotals(prev);
    const mer = topMerchants(mk, 6);
    const big = biggestDay(mk);
    const hs = healthScore();
    return backBar('Insights') +
      '<div class="summary"><div class="k">Financial health</div><div class="amt">' + hs + '</div>' +
      '<div class="row"><div class="pill"><span>Savings rate</span><b>' + savingsRate(mk) + '%</b></div>' +
      '<div class="pill"><span>No-spend streak</span><b>' + noSpendStreak() + 'd</b></div></div></div>' +
      '<div class="list-card"><h4>This month vs last</h4><p>Spent ' + F.inr(a.spent) + ' vs ' + F.inr(b.spent) + ' · Income ' + F.inr(a.income) + ' vs ' + F.inr(b.income) + '</p></div>' +
      (big ? '<div class="list-card"><h4>Biggest day</h4><p>' + esc(big.date) + ' · ' + F.inr(big.amount) + '</p></div>' : '') +
      '<div class="section-h"><h3>Top merchants</h3></div>' +
      mer.map((m) => '<div class="list-card"><div class="row-between"><h4>' + esc(m.name) + '</h4><b>' + F.inr(m.amount) + '</b></div></div>').join('');
  }
  function renderTemplates() {
    const rows = (C.D().templates || []).map((tp) =>
      '<div class="list-card"><div class="row-between"><h4>' + esc(tp.name || catName(tp.categoryId)) + '</h4><b>' + F.inr(tp.amount) + '</b></div>' +
      '<button class="btn-ghost" data-act="use-template" data-id="' + tp.id + '">Use</button></div>'
    ).join('');
    return backBar('Templates', '<button class="icon-btn" data-act="new-template">+</button>') + (rows || '<div class="empty">Save a frequent expense as a template.</div>');
  }
  function renderEnvelopes() {
    const rows = (C.D().envelopes || []).map((e) => {
      const spent = monthTx().filter((x) => x.envelopeId === e.id && x.type === 'expense').reduce((s, x) => s + Number(x.amount), 0);
      return '<div class="list-card"><div class="row-between"><h4>' + esc(e.name) + '</h4><b>' + F.inr(spent) + ' / ' + F.inr(e.amount) + '</b></div></div>';
    }).join('');
    return backBar('Envelopes', '<button class="icon-btn" data-act="new-envelope">+</button>') + (rows || '<div class="empty">Split your income into named envelopes.</div>');
  }
  function renderBadges() {
    const all = computeBadges();
    const have = {};
    (C.D().badgesEarned || []).forEach((b) => { have[b] = true; });
    return backBar('Badges') + '<div class="badge-grid">' + all.map((id) =>
      '<div class="badge-card' + (have[id] ? ' on' : '') + '"><h4>' + esc(BADGE_L[id]) + '</h4><p>' + (have[id] ? 'Earned' : 'Locked') + '</p></div>'
    ).join('') + '</div><p class="hint">No-spend streak: ' + noSpendStreak() + ' days</p>';
  }
  function renderChallenges() {
    const rows = (C.D().challenges || []).map((c) =>
      '<div class="list-card"><div class="row-between"><h4>' + esc(c.name) + '</h4><b>' + F.inr(c.limit) + '</b></div><p>' + esc(c.month) + '</p></div>'
    ).join('');
    return backBar('Challenges', '<button class="icon-btn" data-act="new-challenge">+</button>') + (rows || '<div class="empty">Set a “spend under ₹X this month” challenge.</div>');
  }
  function renderTrips() {
    const rows = (C.D().trips || []).map((tr) => {
      const spent = (C.D().transactions || []).filter((x) => x.tripId === tr.id && x.type === 'expense').reduce((s, x) => s + Number(x.amount), 0);
      return '<div class="list-card"><div class="row-between"><h4>' + esc(tr.name) + '</h4><b>' + F.inr(spent) + ' / ' + F.inr(tr.budget) + '</b></div><p>' + esc(tr.start || '') + ' – ' + esc(tr.end || '') + '</p></div>';
    }).join('');
    return backBar('Trips', '<button class="icon-btn" data-act="new-trip">+</button>') + (rows || '<div class="empty">Track a trip or event budget.</div>');
  }
  function renderGroups() {
    const rows = (C.D().groups || []).map((g) => {
      const share = g.people && g.people.length ? F.round2((g.amount || 0) / (g.people.length + 1)) : g.amount;
      const msg = encodeURIComponent('Jebkhata: ' + (g.name || 'split') + ' — your share is ₹' + share);
      return '<div class="list-card"><div class="row-between"><h4>' + esc(g.name) + '</h4><b>' + F.inr(share) + ' each</b></div>' +
        '<p>' + esc((g.people || []).join(', ')) + '</p>' +
        '<a class="wa" href="https://wa.me/?text=' + msg + '">WhatsApp share</a></div>';
    }).join('');
    return backBar('Groups', '<button class="icon-btn" data-act="new-group">+</button>') + (rows || '<div class="empty">Split a bill and share a WhatsApp link. Nothing is sent until you tap send.</div>');
  }
  function renderWarranties() {
    const rows = (C.D().warranties || []).map((w) =>
      '<div class="list-card"><div class="row-between"><h4>' + esc(w.name) + '</h4><span>' + esc(w.until) + '</span></div><p>' + esc(w.note || '') + '</p></div>'
    ).join('');
    return backBar('Warranties', '<button class="icon-btn" data-act="new-warranty">+</button>') + (rows || '<div class="empty">Remember when a warranty ends.</div>');
  }
  function renderDocs() {
    const rows = (C.D().docs || []).map((d) =>
      '<div class="list-card"><div class="row-between"><h4>' + esc(d.name) + '</h4></div><p>' + esc(d.kind || '') + ' · ' + esc((d.added || '').slice(0, 10)) + '</p></div>'
    ).join('');
    return backBar('Document vault', '<button class="icon-btn" data-act="new-doc">+</button>') +
      '<p class="hint">Files stay inside your locked khata on this device.</p>' + (rows || '<div class="empty">Add a photo or small PDF.</div>');
  }
  function renderNotes() {
    const rows = (C.D().moneyNotes || []).map((n) =>
      '<div class="list-card"><h4>' + esc(n.title || 'Note') + '</h4><p>' + esc(n.body || '') + '</p></div>'
    ).join('');
    return backBar('Notes', '<button class="icon-btn" data-act="new-note">+</button>') + (rows || '<div class="empty">A private money note.</div>');
  }
  function renderTax() {
    const rows = (C.D().taxBuckets || []).map((b) =>
      '<div class="list-card"><div class="row-between"><h4>' + esc(b.name) + '</h4><b>' + F.inr(b.amount) + ' / ' + F.inr(b.limit) + '</b></div></div>'
    ).join('');
    return backBar('Tax helper (80C etc.)', '<button class="icon-btn" data-act="new-tax">+</button>') + (rows || '<div class="empty">Track 80C, 80D and similar limits for the year. This is a reminder, not tax advice.</div>');
  }
  function renderSalary() {
    const day = C.D().settings.salaryDay || 1;
    const amt = C.D().settings.salaryAmt || 0;
    const today = F.istDateISO();
    let start = today.slice(0, 8) + String(day).padStart(2, '0');
    if (start > today) start = F.addMonths(start, -1);
    const end = F.addMonths(start, 1);
    const txs = (C.D().transactions || []).filter((x) => x.date >= start && x.date < end);
    let spent = 0, inc = 0;
    txs.forEach((x) => { if (x.type === 'expense') spent += Number(x.amount); if (x.type === 'income') inc += Number(x.amount); });
    return backBar('Salary cycle') +
      '<p class="hint">From payday ' + esc(start) + ' to ' + esc(end) + '</p>' +
      '<div class="summary"><div class="k">This cycle</div><div class="amt">' + F.inr(spent) + '</div>' +
      '<div class="row"><div class="pill good"><span>In</span><b>' + F.inr(inc || amt) + '</b></div><div class="pill bad"><span>Out</span><b>' + F.inr(spent) + '</b></div></div></div>' +
      '<div class="field"><label>Payday (day of month)</label><input id="sal-day" inputmode="numeric" value="' + esc(day) + '"></div>' +
      '<div class="field"><label>Usual salary ₹</label><input id="sal-amt" inputmode="decimal" value="' + esc(amt) + '"></div>' +
      '<button class="btn-primary" data-act="save-salary">Save</button>';
  }
  function renderEmergency() {
    const t0 = C.D().emergencyFund || { target: 0 };
    const cash = (C.D().accounts || []).filter((a) => a.type === 'cash' || a.type === 'savings' || a.type === 'bank' || a.type === 'current')
      .reduce((s, a) => s + Math.max(0, C.accountBalance(a.id)), 0);
    const pct = t0.target ? Math.min(100, Math.round((cash / t0.target) * 100)) : 0;
    return backBar('Emergency fund') +
      '<div class="summary"><div class="k">Filled</div><div class="amt">' + pct + '%</div>' +
      '<div class="row"><div class="pill"><span>Ready</span><b>' + F.inr(cash) + '</b></div><div class="pill"><span>Target</span><b>' + F.inr(t0.target) + '</b></div></div></div>' +
      '<div class="field"><label>Target ₹</label><input id="ef-target" inputmode="decimal" value="' + esc(t0.target || 0) + '"></div>' +
      '<button class="btn-primary" data-act="save-emergency">Save</button>';
  }
  function renderWhatIf() {
    const mk = C.browseMonth || F.istDateISO().slice(0, 7);
    const by = {};
    monthTx(mk).forEach((x) => { if (x.type === 'expense') by[x.categoryId] = (by[x.categoryId] || 0) + Number(x.amount); });
    const rows = Object.keys(by).sort((a, b) => by[b] - by[a]).slice(0, 10).map((id) =>
      '<div class="list-card"><div class="row-between"><h4>' + esc(catName(id)) + '</h4><b>' + F.inr(by[id]) + '</b></div>' +
      '<p>If cut by half: ' + F.inr(by[id] / 2) + ' saved</p></div>'
    ).join('');
    return backBar('What-if') + '<p class="hint">A simple “cut this category by half” picture for ' + esc(mk) + '.</p>' + rows;
  }
  function renderFdRd() {
    const rows = (C.D().fdRd || []).map((f) =>
      '<div class="list-card"><div class="row-between"><h4>' + esc(f.name) + '</h4><b>' + F.inr(f.amount) + '</b></div><p>' + esc(f.kind) + ' · ' + (f.rate || 0) + '% · ' + esc(f.maturity || '') + '</p></div>'
    ).join('');
    return backBar('FD / RD', '<button class="icon-btn" data-act="new-fdrd">+</button>') + (rows || '<div class="empty">Track a fixed or recurring deposit.</div>');
  }
  function renderSips() {
    const rows = (C.D().sips || []).map((s) =>
      '<div class="list-card"><div class="row-between"><h4>' + esc(s.name) + '</h4><b>' + F.inr(s.amount) + '/mo</b></div><p>Value ' + F.inr(s.value || s.amount) + (s.returnPct != null ? ' · ' + s.returnPct + '%' : '') + '</p></div>'
    ).join('');
    return backBar('SIPs', '<button class="icon-btn" data-act="new-sip">+</button>') + (rows || '<div class="empty">A monthly SIP and a value you type yourself.</div>');
  }
  function renderMetals() {
    const rows = (C.D().metals || []).map((m) =>
      '<div class="list-card"><div class="row-between"><h4>' + esc(m.name) + '</h4><b>' + F.inr((m.grams || 0) * (m.rate || 0)) + '</b></div><p>' + (m.grams || 0) + ' g · ₹' + (m.rate || 0) + '/g</p></div>'
    ).join('');
    return backBar('Gold & silver', '<button class="icon-btn" data-act="new-metal">+</button>') + (rows || '<div class="empty">You type the rate. Nothing is fetched from the internet.</div>');
  }
  function renderCreditScore() {
    const cs = C.D().creditScore || { score: 0, asOf: '', notes: '' };
    return backBar('Credit score notes') +
      '<div class="field"><label>Score</label><input id="cs-score" inputmode="numeric" value="' + esc(cs.score || '') + '"></div>' +
      '<div class="field"><label>As of</label><input id="cs-asof" type="date" value="' + esc(cs.asOf || '') + '"></div>' +
      '<div class="field"><label>Notes</label><textarea id="cs-notes" rows="4">' + esc(cs.notes || '') + '</textarea></div>' +
      '<button class="btn-primary" data-act="save-cscore">Save</button>';
  }
  function renderDuplicates() {
    const map = {};
    (C.D().transactions || []).forEach((x) => {
      const k = [x.date, x.amount, x.type, x.note || ''].join('|');
      (map[k] = map[k] || []).push(x);
    });
    const dups = Object.keys(map).map((k) => map[k]).filter((a) => a.length > 1);
    const rows = dups.map((arr) =>
      '<div class="list-card"><h4>' + esc(arr[0].date) + ' · ' + F.inr(arr[0].amount) + ' · ' + esc(arr[0].note || catName(arr[0].categoryId)) + '</h4><p>' + arr.length + ' similar</p>' +
      arr.slice(1).map((x) => '<button class="btn-ghost" data-act="del-tx" data-id="' + x.id + '">Remove extra</button>').join('') + '</div>'
    ).join('');
    return backBar('Duplicate finder') + (rows || '<div class="empty">No obvious doubles.</div>');
  }
  function renderUndoLog() {
    const rows = (C.D().undoLog || []).slice().reverse().slice(0, 20).map((u) =>
      '<div class="list-card"><h4>' + esc(u.what) + '</h4><p>' + esc(u.at || '') + '</p></div>'
    ).join('');
    return backBar('Undo history') + (rows || '<div class="empty">Your last changes will show here.</div>');
  }
  function renderReportsPlus() {
    const mk = C.browseMonth || F.istDateISO().slice(0, 7);
    const byAcc = {}, byTag = {}, byPerson = {};
    monthTx(mk).forEach((x) => {
      const a = x.accountId || '—';
      byAcc[a] = (byAcc[a] || 0) + (x.type === 'expense' ? Number(x.amount) : 0);
      (x.tags || []).forEach((tg) => { byTag[tg] = (byTag[tg] || 0) + Number(x.amount); });
      if (x.person) byPerson[x.person] = (byPerson[x.person] || 0) + Number(x.amount);
    });
    const accName = (id) => {
      const a = (C.D().accounts || []).find((x) => x.id === id);
      return a ? a.name : id;
    };
    const block = (title, map, nameFn) => '<div class="section-h"><h3>' + title + '</h3></div>' +
      Object.keys(map).sort((a, b) => map[b] - map[a]).map((k) =>
        '<div class="list-card"><div class="row-between"><h4>' + esc(nameFn ? nameFn(k) : k) + '</h4><b>' + F.inr(map[k]) + '</b></div></div>'
      ).join('');
    return backBar('Reports plus') + block('By account', byAcc, accName) + block('By tag', byTag) + block('By person', byPerson);
  }
  function renderPrivacyPlus() {
    const s = C.D().settings;
    const bioOn = !!s.biometric;
    const hide = !!s.hideAmounts;
    const canBio = (window.JebNative && window.JebNative.canBiometric && window.JebNative.canBiometric()) || (window.PublicKeyCredential);
    return backBar('Privacy & unlock') +
      '<button class="chip-lg' + (hide ? ' on' : '') + '" data-act="toggle-hide-amt">' + (hide ? 'Amounts hidden' : 'Hide amounts') + '</button>' +
      (canBio ? '<button class="chip-lg' + (bioOn ? ' on' : '') + '" data-act="toggle-bio">' + (bioOn ? 'Fingerprint unlock on' : 'Use fingerprint / face after auto-lock') + '</button>' : '<p class="hint">This device has no fingerprint/face unlock.</p>') +
      '<p class="hint">Fingerprint only skips the PIN after this app auto-locks. If you swipe the app away, you will need your PIN again. Nothing is uploaded.</p>' +
      '<div class="field"><label>Panic PIN (opens an empty khata; never your real numbers)</label><input id="decoy-pin" inputmode="numeric" maxlength="12" placeholder="Optional, 4–6 digits"></div>' +
      '<button class="btn-primary" data-act="save-decoy">Save panic PIN</button>' +
      '<div class="section-h"><h3>Accent colour</h3></div><div class="lang-row">' +
      [['yellow','#FFE14A'],['mint','#7CFFB2'],['peach','#FFB089'],['lavender','#C4B5FD'],['blue','#7DD3FC']].map((a) =>
        '<button class="accent-dot' + ((s.accent||'yellow')===a[0]?' on':'') + '" data-act="set-accent" data-v="' + a[0] + '" style="background:' + a[1] + '"></button>'
      ).join('') + '</div>';
  }
  function renderFxPlus() {
    const s = C.D().settings;
    return backBar('Currencies') +
      '<p class="hint">Accounts can be INR or USD. You can also keep a rate for EUR, GBP and AED for your own notes.</p>' +
      '<div class="field"><label>1 USD = INR</label><input id="usd-rate" inputmode="decimal" value="' + esc(s.usdRate || 83) + '"></div>' +
      '<div class="field"><label>1 EUR = INR</label><input id="eur-rate" inputmode="decimal" value="' + esc(s.eurRate || 90) + '"></div>' +
      '<div class="field"><label>1 GBP = INR</label><input id="gbp-rate" inputmode="decimal" value="' + esc(s.gbpRate || 105) + '"></div>' +
      '<div class="field"><label>1 AED = INR</label><input id="aed-rate" inputmode="decimal" value="' + esc(s.aedRate || 22.5) + '"></div>' +
      '<button class="btn-primary" data-act="save-fx-plus">Save</button>';
  }
  function renderQuickAdd() {
    return backBar('Quick add') +
      '<p class="hint">Type like “chai 20 yesterday” or “200 petrol”.</p>' +
      '<div class="field"><input id="nl-in" placeholder="chai 20 yesterday"></div>' +
      '<button class="btn-primary" data-act="run-quick">Add</button>';
  }
  function renderAlloc() {
    const mk = F.istDateISO().slice(0, 7);
    const left = C.monthTotals(mk).left;
    const goals = C.D().goals || [];
    return backBar('Auto-allocate leftover') +
      '<p>Leftover this month: <b>' + F.inr(left) + '</b>. Split equally into your goals, or skip if leftover is not positive.</p>' +
      goals.map((g) => '<div class="list-card"><h4>' + esc(g.name) + '</h4><p>' + F.inr(g.saved || 0) + ' / ' + F.inr(g.target || 0) + '</p></div>').join('') +
      '<button class="btn-primary" data-act="do-allocate">Allocate leftover</button>';
  }

  const PAGES = {
    whatsnew: renderWhatsNew, insights3: renderInsights, templates: renderTemplates,
    envelopes: renderEnvelopes, badges: renderBadges, challenges: renderChallenges,
    trips: renderTrips, groups: renderGroups, warranties: renderWarranties,
    docs: renderDocs, notes3: renderNotes, tax: renderTax, salary: renderSalary,
    emergency: renderEmergency, whatif3: renderWhatIf, fdrd: renderFdRd, sips: renderSips,
    metals: renderMetals, cscore: renderCreditScore, dups: renderDuplicates,
    undolog: renderUndoLog, rplus: renderReportsPlus, privacy3: renderPrivacyPlus,
    fxplus: renderFxPlus, quickadd: renderQuickAdd, alloc: renderAlloc
  };

  const prevSub = window.__jebPages.renderSub;
  window.__jebPages.renderSub = function () {
    if (PAGES[C.sub]) return '<div class="page sub">' + PAGES[C.sub]() + '</div>';
    return prevSub();
  };

  const prevMine = window.__jebPages.renderMine;
  window.__jebPages.renderMine = function () {
    let html = prevMine();
    const extra = '<div class="group-label">v3 tools</div><div class="tilecard"><div class="tilegrid">' +
      [['whatsnew',"What's new",'demo'],['insights3','Insights','reports'],['templates','Templates','tiles'],
       ['envelopes','Envelopes','budget'],['badges','Badges','savings'],['challenges','Challenges','goals'],
       ['trips','Trips','calendar'],['groups','Groups','split'],['warranties','Warranties','reminders'],
       ['docs','Documents','import'],['notes3','Notes','note'],['tax','Tax helper','invest'],
       ['salary','Salary cycle','salary'],['emergency','Emergency','savings'],['whatif3','What-if','reports'],
       ['fdrd','FD / RD','invest'],['sips','SIPs','invest'],['metals','Gold & silver','invest'],
       ['cscore','Credit score','cards'],['dups','Duplicates','search'],['undolog','Undo log','backup'],
       ['rplus','Reports plus','reports'],['privacy3','Privacy','privacy'],['fxplus','Currencies','fx'],
       ['quickadd','Quick add','voice'],['alloc','Allocate','goals']
      ].map((r) => '<button class="mtile" data-act="open" data-sub="' + r[0] + '"><div class="c">' + Ico.iconHtml(r[2]) + '</div><span>' + r[1] + '</span></button>').join('') +
      '</div></div>';
    const mark = '<div class="group-label">';
    const at = html.indexOf(mark);
    if (at >= 0) return html.slice(0, at) + extra + html.slice(at);
    return html + extra;
  };

  const prevLock = window.__jebUI.renderLock;
  window.__jebUI.renderLock = function () {
    let html = prevLock();
    const can = window.JebNative && window.JebNative.canBiometric && window.JebNative.canBiometric();
    const on = Store.data && Store.data.settings && Store.data.settings.biometric;
    if (C.softLock && Store.key && (can || window.PublicKeyCredential) && (on || true)) {
      html = html.replace('</div>', '<button class="btn-ghost" data-act="try-bio" style="margin-top:12px">Unlock with fingerprint / face</button></div>');
    }
    return html;
  };

  function promptSimple(title, fields, cb) {
    /* reuse JebApp form if present; otherwise a small sheet */
    if (typeof window.__jebForm === 'function') return window.__jebForm(title, fields, cb);
    /* fall back: use first promptForm via a fake click path - open a sheet */
    const inner = '<h3>' + esc(title) + '</h3>' + fields.map((f) =>
      '<div class="field"><label>' + esc(f.label) + '</label><input id="v3-' + f.id + '" ' + (f.inputmode ? 'inputmode="' + f.inputmode + '"' : '') + (f.type === 'date' ? 'type="date"' : '') + ' value="' + esc(f.value || '') + '" placeholder="' + esc(f.placeholder || '') + '"></div>'
    ).join('') + '<button class="btn-primary" id="v3-go">Save</button>';
    C.sheet = { html: inner };
    window.JebApp.render();
    const go = document.getElementById('v3-go');
    if (go) go.onclick = () => {
      const v = {};
      fields.forEach((f) => { v[f.id] = ((document.getElementById('v3-' + f.id) || {}).value || '').trim(); });
      C.sheet = null;
      cb(v);
    };
  }

  function handle(act, btn) {
    const id = btn && btn.getAttribute('data-id');
    if (act === 'dismiss-whatsnew') { C.D().settings.seenWhatsNew3 = true; C.persist(); C.sub = null; window.JebApp.render(); return true; }
    if (act === 'toggle-hide-amt') { C.D().settings.hideAmounts = !C.D().settings.hideAmounts; C.persist(); applyChrome(); window.JebApp.render(); return true; }
    if (act === 'set-accent') { C.D().settings.accent = btn.getAttribute('data-v'); C.persist(); applyChrome(); window.JebApp.render(); return true; }
    if (act === 'toggle-bio') { C.D().settings.biometric = !C.D().settings.biometric; C.persist(); window.JebApp.showToast(baseT('saved')); window.JebApp.render(); return true; }
    if (act === 'try-bio') {
      window.__jebOnBio = function (status) {
        if (status === 'ok' && C.softLock && Store.key) {
          C.softLock = false; C.view = 'main'; C.nav = 'home'; window.JebApp.render();
        }
      };
      if (window.JebNative && window.JebNative.startBiometric) window.JebNative.startBiometric();
      return true;
    }
    if (act === 'save-decoy') {
      const pin = ((document.getElementById('decoy-pin') || {}).value || '').trim();
      if (pin.length < 4) { window.JebApp.showToast('Use at least 4 digits'); return true; }
      const empty = C.emptyVault({ name: C.D().settings.name, lang: C.lang });
      empty.meta.decoy = true;
      Store.createDecoy(pin, empty).then(() => window.JebApp.showToast('Panic PIN saved')).catch(() => window.JebApp.showToast('Could not save'));
      return true;
    }
    if (act === 'save-salary') {
      C.D().settings.salaryDay = parseInt((document.getElementById('sal-day') || {}).value, 10) || 1;
      C.D().settings.salaryAmt = parseFloat((document.getElementById('sal-amt') || {}).value) || 0;
      C.persist(); window.JebApp.showToast(baseT('saved')); return true;
    }
    if (act === 'save-emergency') {
      C.D().emergencyFund = { target: parseFloat((document.getElementById('ef-target') || {}).value) || 0 };
      C.persist(); window.JebApp.showToast(baseT('saved')); window.JebApp.render(); return true;
    }
    if (act === 'save-cscore') {
      C.D().creditScore = {
        score: parseInt((document.getElementById('cs-score') || {}).value, 10) || 0,
        asOf: (document.getElementById('cs-asof') || {}).value || '',
        notes: (document.getElementById('cs-notes') || {}).value || ''
      };
      C.persist(); window.JebApp.showToast(baseT('saved')); return true;
    }
    if (act === 'save-fx-plus') {
      const s = C.D().settings;
      s.usdRate = parseFloat((document.getElementById('usd-rate') || {}).value) || s.usdRate;
      s.eurRate = parseFloat((document.getElementById('eur-rate') || {}).value) || 0;
      s.gbpRate = parseFloat((document.getElementById('gbp-rate') || {}).value) || 0;
      s.aedRate = parseFloat((document.getElementById('aed-rate') || {}).value) || 0;
      C.persist(); window.JebApp.showToast(baseT('saved')); return true;
    }
    if (act === 'run-quick') {
      const raw = ((document.getElementById('nl-in') || {}).value || '').trim();
      const p = parseQuick(raw);
      if (!p.ok || !p.amount) { window.JebApp.showToast(baseT('typeAmount')); return true; }
      C.D().transactions.push({
        id: F.uid('tx'), type: 'expense', amount: F.round2(p.amount), currency: 'INR',
        accountId: C.accountId || C.D().settings.lastAccountId || 'acc_upi',
        categoryId: p.categoryKey || 'other', mode: 'upi', note: p.note || raw, date: p.date,
        tags: [], createdAt: new Date().toISOString()
      });
      if (p.note) learnMerchant(p.note, p.categoryKey || 'other');
      C.persist(); C.sub = null; C.nav = 'home';
      window.JebApp.showToast(baseT('saved') + ' ' + F.inr(p.amount));
      window.JebApp.render(); return true;
    }
    if (act === 'use-template') {
      const tp = (C.D().templates || []).find((x) => x.id === id);
      if (!tp) return true;
      C.view = 'add'; C.addTab = 'expense'; C.selectedCat = tp.categoryId; C.padExpr = String(tp.amount); C.note = tp.note || tp.name || '';
      window.JebApp.render(); return true;
    }
    if (act === 'do-allocate') {
      const mk = F.istDateISO().slice(0, 7);
      const left = C.monthTotals(mk).left;
      const goals = C.D().goals || [];
      if (left <= 0 || !goals.length) { window.JebApp.showToast('Nothing to allocate'); return true; }
      const slice = F.round2(left / goals.length);
      goals.forEach((g) => { g.saved = F.round2((Number(g.saved) || 0) + slice); });
      C.persist(); window.JebApp.showToast('Added ' + F.inr(slice) + ' to each goal'); window.JebApp.render(); return true;
    }
    if (act === 'new-template') return promptSimple('New template', [{ id: 'name', label: 'Name' }, { id: 'amount', label: 'Amount', inputmode: 'decimal' }], (v) => {
      C.D().templates.push({ id: F.uid('tp'), name: v.name, amount: parseFloat(v.amount) || 0, categoryId: C.selectedCat || 'other', note: v.name });
      C.persist(); window.JebApp.render();
    }), true;
    if (act === 'new-envelope') return promptSimple('Envelope', [{ id: 'name', label: 'Name' }, { id: 'amount', label: 'Amount', inputmode: 'decimal' }], (v) => {
      C.D().envelopes.push({ id: F.uid('env'), name: v.name, amount: parseFloat(v.amount) || 0 }); C.persist(); window.JebApp.render();
    }), true;
    if (act === 'new-challenge') return promptSimple('Challenge', [{ id: 'name', label: 'Name', placeholder: 'No eating out' }, { id: 'limit', label: 'Spend under ₹', inputmode: 'decimal' }], (v) => {
      C.D().challenges.push({ id: F.uid('ch'), name: v.name, limit: parseFloat(v.limit) || 0, month: F.istDateISO().slice(0, 7) }); C.persist(); window.JebApp.render();
    }), true;
    if (act === 'new-trip') return promptSimple('Trip', [{ id: 'name', label: 'Name' }, { id: 'budget', label: 'Budget', inputmode: 'decimal' }, { id: 'start', label: 'Start', type: 'date' }, { id: 'end', label: 'End', type: 'date' }], (v) => {
      C.D().trips.push({ id: F.uid('tr'), name: v.name, budget: parseFloat(v.budget) || 0, start: v.start, end: v.end }); C.persist(); window.JebApp.render();
    }), true;
    if (act === 'new-group') return promptSimple('Group', [{ id: 'name', label: 'Title' }, { id: 'amount', label: 'Amount', inputmode: 'decimal' }, { id: 'people', label: 'People (comma)' }], (v) => {
      C.D().groups.push({ id: F.uid('gr'), name: v.name, amount: parseFloat(v.amount) || 0, people: (v.people || '').split(',').map((s) => s.trim()).filter(Boolean) }); C.persist(); window.JebApp.render();
    }), true;
    if (act === 'new-warranty') return promptSimple('Warranty', [{ id: 'name', label: 'Item' }, { id: 'until', label: 'Valid until', type: 'date' }, { id: 'note', label: 'Note' }], (v) => {
      C.D().warranties.push({ id: F.uid('wr'), name: v.name, until: v.until, note: v.note }); C.persist(); window.JebApp.render();
    }), true;
    if (act === 'new-note') return promptSimple('Note', [{ id: 'title', label: 'Title' }, { id: 'body', label: 'Note' }], (v) => {
      C.D().moneyNotes.push({ id: F.uid('nt'), title: v.title, body: v.body, at: F.istDateISO() }); C.persist(); window.JebApp.render();
    }), true;
    if (act === 'new-tax') return promptSimple('Tax bucket', [{ id: 'name', label: 'Name', placeholder: '80C' }, { id: 'limit', label: 'Limit ₹', inputmode: 'decimal' }, { id: 'amount', label: 'Used ₹', inputmode: 'decimal' }], (v) => {
      C.D().taxBuckets.push({ id: F.uid('txb'), name: v.name, limit: parseFloat(v.limit) || 0, amount: parseFloat(v.amount) || 0 }); C.persist(); window.JebApp.render();
    }), true;
    if (act === 'new-fdrd') return promptSimple('FD / RD', [{ id: 'name', label: 'Bank / name' }, { id: 'kind', label: 'FD or RD', placeholder: 'FD' }, { id: 'amount', label: 'Amount', inputmode: 'decimal' }, { id: 'rate', label: 'Rate %', inputmode: 'decimal' }, { id: 'maturity', label: 'Matures', type: 'date' }], (v) => {
      C.D().fdRd.push({ id: F.uid('fd'), name: v.name, kind: v.kind || 'FD', amount: parseFloat(v.amount) || 0, rate: parseFloat(v.rate) || 0, maturity: v.maturity }); C.persist(); window.JebApp.render();
    }), true;
    if (act === 'new-sip') return promptSimple('SIP', [{ id: 'name', label: 'Name' }, { id: 'amount', label: 'Monthly ₹', inputmode: 'decimal' }, { id: 'value', label: 'Current value', inputmode: 'decimal' }, { id: 'returnPct', label: 'Return %', inputmode: 'decimal' }], (v) => {
      C.D().sips.push({ id: F.uid('sip'), name: v.name, amount: parseFloat(v.amount) || 0, value: parseFloat(v.value) || 0, returnPct: parseFloat(v.returnPct) || 0 }); C.persist(); window.JebApp.render();
    }), true;
    if (act === 'new-metal') return promptSimple('Metal', [{ id: 'name', label: 'Gold or silver' }, { id: 'grams', label: 'Grams', inputmode: 'decimal' }, { id: 'rate', label: '₹ per gram', inputmode: 'decimal' }], (v) => {
      C.D().metals.push({ id: F.uid('mt'), name: v.name || 'Gold', grams: parseFloat(v.grams) || 0, rate: parseFloat(v.rate) || 0 }); C.persist(); window.JebApp.render();
    }), true;
    if (act === 'new-doc') {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*,.pdf,.txt';
      inp.onchange = async () => {
        const f = inp.files && inp.files[0];
        if (!f) return;
        if (f.size > 1.5 * 1024 * 1024) { window.JebApp.showToast('Please pick a file under 1.5 MB'); return; }
        const reader = new FileReader();
        reader.onload = () => {
          C.D().docs.push({ id: F.uid('doc'), name: f.name, kind: f.type, added: new Date().toISOString(), data: reader.result });
          C.persist(); window.JebApp.render();
        };
        reader.readAsDataURL(f);
      };
      inp.click();
      return true;
    }
    return false;
  }

  function afterUnlock() {
    applyChrome();
    computeBadges();
    const n = autoPostRecurring();
    if (n) window.JebApp.showToast('Posted ' + n + ' due bill' + (n > 1 ? 's' : ''));
    if (C.D().settings && !C.D().settings.seenWhatsNew3) {
      C.sub = 'whatsnew';
    }
    /* Budget rollover once a month */
    const mk = F.istDateISO().slice(0, 7);
    if (C.D().settings.lastRollover !== mk) {
      (C.D().budgets || []).forEach((b) => {
        if (b.rollover === false) return;
        const spent = (C.D().transactions || []).filter((x) => x.type === 'expense' && x.categoryId === b.categoryId && (x.date || '').slice(0, 7) === F.addMonths(mk + '-01', -1).slice(0, 7)).reduce((s, x) => s + Number(x.amount), 0);
        const leftover = Math.max(0, (Number(b.amount) || 0) - spent);
        b.rolled = leftover;
      });
      C.D().settings.lastRollover = mk;
    }
    C.persist();
  }

  const prev = window.__jebV2 || {};
  const prevHandle = prev.handle;
  const prevAfter = prev.afterUnlock;
  window.__jebV2 = Object.assign(prev, {
    handle: function (act, btn) {
      if (handle(act, btn)) return;
      if (prevHandle) prevHandle(act, btn);
    },
    afterUnlock: function () {
      if (prevAfter) prevAfter();
      afterUnlock();
    },
    FEATURES: FEATURES,
    parseQuick: parseQuick,
    healthScore: healthScore
  });

  window.__jebV3 = { FEATURES: FEATURES, parseQuick: parseQuick, healthScore: healthScore, applyChrome: applyChrome };
})();
