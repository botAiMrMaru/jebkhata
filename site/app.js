/* Jebkhata UI core: state, vault, money helpers */
(function () {
  'use strict';
  const F = JebFinance;
  const Store = JebStore;
  const Ico = JebIcons;
  const T = JebI18N;

  let lang = 'en';
  const t = (k) => (T[lang] && T[lang][k]) || T.en[k] || k;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const catById = (id) => Ico.CATEGORIES.find((c) => c.id === id) || { id: id, en: id, hi: id, kind: 'expense', icon: 'other' };
  const catName = (c) => (typeof c === 'string' ? catName(catById(c)) : (lang === 'hi' ? c.hi : c.en));

  let view = 'boot';
  let nav = 'home';
  let sub = null;
  let setupStep = 0;
  let setup = { lang: 'en', pin: '', pin2: '', name: 'Sohit', cash: '', tiles: ['chai', 'petrol', 'kirana', 'auto', 'recharge', 'food'], demo: false, pin2phase: false };
  let pinBuf = '';
  let addTab = 'expense';
  let selectedCat = null;
  let padExpr = '';
  let note = '';
  let photo = null;
  let timeHM = (function(){ const p = F.istParts(new Date()); return p.hour + ':' + p.minute; })();
  let browseMonth = F.istDateISO().slice(0, 7);
  let homeView = 'list';
  let homeFilter = 'all';
  let dateISO = F.istDateISO();
  let accountId = null;
  let toAccountId = null;
  let tag = '';
  let personName = '';
  let mode = 'upi';
  let mascotMood = 'peek';
  let undo = null;
  let toastMsg = null;
  let sheet = null;
  let editingId = null;
  let searchQ = '';
  let lastActive = Date.now();
  let failCount = 0;
  let loanDetailId = null;
  let loanWhatIf = null;
  let insightPeriod = 'month';

  function D() { return Store.data; }

  function haptic(ms) {
    if (D() && D().settings && D().settings.haptic === false) return;
    try { if (navigator.vibrate) navigator.vibrate(ms || 12); } catch (e) {}
    try { if (window.JebNative && window.JebNative.haptic) window.JebNative.haptic(ms || 12); } catch (e) {}
  }

  function themeApply() {
    const th = (D() && D().settings && D().settings.theme) || 'dark';
    document.documentElement.setAttribute('data-theme', th === 'light' ? 'light' : 'dark');
    document.documentElement.lang = lang === 'hi' ? 'hi' : 'en';
  }

  function persist() { return Store.save(); }

  function defaultAccounts() {
    return [
      { id: 'acc_cash', name: 'Cash', nameHi: 'नकद', type: 'cash', currency: 'INR', opening: 0 },
      { id: 'acc_upi', name: 'UPI', nameHi: 'यूपीआई', type: 'upi', currency: 'INR', opening: 0 },
      { id: 'acc_bank', name: 'Bank', nameHi: 'बैंक', type: 'bank', currency: 'INR', opening: 0 },
      { id: 'acc_card', name: 'Card', nameHi: 'कार्ड', type: 'card', currency: 'INR', opening: 0 }
    ];
  }

  function emptyVault(extra) {
    extra = extra || {};
    return {
      meta: { created: new Date().toISOString(), updated: new Date().toISOString(), demo: !!extra.demo, v: 3 },
      settings: {
        lang: extra.lang || 'en', theme: 'dark', name: extra.name || 'Sohit',
        lastAccountId: 'acc_cash', lastMode: 'upi', usdRate: 83,
        quickTiles: extra.tiles || ['chai', 'petrol', 'kirana', 'auto', 'recharge', 'food'],
        lockMinutes: 5, haptic: true, defaultCurrency: 'INR'
      },
      accounts: defaultAccounts(),
      customCats: [], transactions: [], budgets: [], bills: [], loans: [],
      cards: [], goals: [], investments: [], people: [], splits: [], tags: [], photos: {},
      inbox: [], netWorthHistory: [], spendAlerts: [],
      templates: [], merchantRules: [], envelopes: [], badgesEarned: [],
      challenges: [], trips: [], groups: [], warranties: [], docs: [],
      moneyNotes: [], undoLog: [], fdRd: [], sips: [], metals: [], taxBuckets: []
    };
  }

  function sampleVault(base) {
    const v = base || emptyVault({ demo: true, name: 'Sohit', lang: lang });
    v.meta.demo = true;
    const today = F.istDateISO();
    const m1 = F.addMonths(today, -1);
    function tx(partial) {
      return Object.assign({
        id: F.uid('tx'), type: 'expense', amount: 0, currency: 'INR', accountId: 'acc_upi',
        categoryId: 'food', mode: 'upi', note: '', date: today, tags: [], createdAt: new Date().toISOString(), sample: true
      }, partial);
    }
    v.accounts[0].opening = 5000;
    v.transactions = [
      tx({ amount: 20, categoryId: 'chai', note: 'SAMPLE · cutting chai', mode: 'cash', accountId: 'acc_cash' }),
      tx({ amount: 1850, categoryId: 'petrol', note: 'SAMPLE · HP petrol', mode: 'upi' }),
      tx({ amount: 2340, categoryId: 'kirana', note: 'SAMPLE · kirana', mode: 'upi' }),
      tx({ amount: 499, categoryId: 'recharge', note: 'SAMPLE · Jio recharge' }),
      tx({ amount: 80, categoryId: 'auto', note: 'SAMPLE · auto to market', mode: 'cash', accountId: 'acc_cash' }),
      tx({ type: 'income', amount: 80000, categoryId: 'salary', note: 'SAMPLE · salary', accountId: 'acc_bank', mode: 'bank' }),
      tx({ amount: 12500, categoryId: 'rent', note: 'SAMPLE · rent', accountId: 'acc_bank', mode: 'bank' }),
      tx({ amount: 640, categoryId: 'electric', note: 'SAMPLE · electricity', date: m1, accountId: 'acc_upi' }),
      tx({ amount: 2100, categoryId: 'puja', note: 'SAMPLE · puja samagri', mode: 'cash', accountId: 'acc_cash' }),
      tx({ amount: 1500, categoryId: 'medical', note: 'SAMPLE · medicines' })
    ];
    v.loans = [
      { id: F.uid('ln'), kind: 'bank', person: 'SAMPLE · Home loan', phone: '', principal: 500000, rate: 9.5, interestType: 'reducing', tenureMonths: 60, startDate: F.addMonths(today, -8), accountId: 'acc_bank', notes: 'SAMPLE', payments: [], sample: true },
      { id: F.uid('ln'), kind: 'given', person: 'SAMPLE · Ramesh', phone: '9000000000', principal: 5000, rate: 0, interestType: 'simple', tenureMonths: 3, startDate: F.addMonths(today, -1), accountId: 'acc_cash', notes: 'SAMPLE', payments: [{ id: F.uid('p'), date: today, amount: 1000, type: 'prepay' }], sample: true }
    ];
    v.bills = [{ id: F.uid('bl'), name: 'SAMPLE · Electricity', amount: 800, accountId: 'acc_upi', categoryId: 'electric', cycle: 'monthly', nextDue: today.slice(0, 8) + '12', remindDays: 2, sample: true }];
    v.budgets = [{ id: F.uid('bd'), categoryId: 'kirana', amount: 8000, period: 'monthly', sample: true }];
    v.goals = [{ id: F.uid('gl'), name: 'SAMPLE · Emergency fund', target: 100000, current: 18000, deadline: F.addMonths(today, 10), sample: true }];
    v.investments = [
      { id: F.uid('inv'), name: 'SAMPLE · Equity', platform: 'zerodha', currency: 'INR', value: 125000, asOf: today, sample: true },
      { id: F.uid('inv'), name: 'SAMPLE · US stocks', platform: 'vested', currency: 'USD', value: 420, asOf: today, sample: true }
    ];
    v.cards = [{ id: F.uid('cd'), name: 'SAMPLE · Credit card', limit: 100000, statementDay: 17, dueDay: 6, accountId: 'acc_card', sample: true }];
    return v;
  }

  function migrateVault() {
    const d = D();
    if (!d) return;
    d.meta = d.meta || {};
    d.settings = d.settings || {};
    const lists = ['inbox', 'netWorthHistory', 'spendAlerts', 'transactions', 'budgets', 'bills', 'loans', 'cards', 'goals', 'investments', 'people', 'splits', 'tags', 'templates', 'merchantRules', 'envelopes', 'badgesEarned', 'challenges', 'trips', 'groups', 'warranties', 'docs', 'moneyNotes', 'undoLog', 'fdRd', 'sips', 'metals', 'taxBuckets'];
    lists.forEach((k) => { if (!Array.isArray(d[k])) d[k] = []; });
    d.photos = d.photos || {};
    d.accounts = d.accounts || [];
    d.accounts.forEach((a) => { if (!a.last4) a.last4 = ''; if (!a.bankName) a.bankName = ''; });
    if (!d.settings.spendAlertDaily) d.settings.spendAlertDaily = 0;
    if (d.settings.notifyInbox == null) d.settings.notifyInbox = true;
    if (d.settings.hideAmounts == null) d.settings.hideAmounts = false;
    if (!d.settings.accent) d.settings.accent = 'yellow';
    if (!d.settings.salaryDay) d.settings.salaryDay = 1;
    if (!d.emergencyFund) d.emergencyFund = { target: 0 };
    if (!d.creditScore) d.creditScore = { score: 0, asOf: '', notes: '' };
    if ((d.meta.v || 1) < 3) d.meta.v = 3;
  }

  function monthKey(iso) { return (iso || F.istDateISO()).slice(0, 7); }
  function thisMonthTx() {
    const mk = monthKey();
    return (D().transactions || []).filter((x) => (x.date || '').slice(0, 7) === mk);
  }
  function accountBalance(id) {
    const acc = (D().accounts || []).find((a) => a.id === id);
    if (!acc) return 0;
    let n = Number(acc.opening) || 0;
    (D().transactions || []).forEach((x) => {
      if (x.type === 'income' && x.accountId === id) n = F.round2(n + Number(x.amount));
      else if (x.type === 'expense' && x.accountId === id) n = F.round2(n - Number(x.amount));
      else if (x.type === 'transfer') {
        if (x.accountId === id) n = F.round2(n - Number(x.amount));
        if (x.toAccountId === id) n = F.round2(n + Number(x.amount));
      }
    });
    return n;
  }
  function monthTotals(mk) {
    mk = mk || monthKey();
    let spent = 0, income = 0;
    (D().transactions || []).forEach((x) => {
      if ((x.date || '').slice(0, 7) !== mk) return;
      if (x.type === 'expense') spent += Number(x.amount) || 0;
      if (x.type === 'income') income += Number(x.amount) || 0;
    });
    return { spent: F.round2(spent), income: F.round2(income), left: F.round2(income - spent) };
  }
  function loanOutstanding(ln) {
    return F.amortize({
      principal: ln.principal, annualRatePct: ln.rate, months: ln.tenureMonths,
      startDate: ln.startDate, interestType: ln.interestType, payments: ln.payments || []
    });
  }
  function udhaarTotals() {
    let given = 0, taken = 0;
    (D().loans || []).forEach((ln) => {
      if (ln.kind === 'given') given += loanOutstanding(ln).outstanding;
      if (ln.kind === 'taken') taken += loanOutstanding(ln).outstanding;
    });
    return { given: F.round2(given), taken: F.round2(taken) };
  }
  function upcomingEmis() {
    const today = F.istDateISO();
    const out = [];
    (D().loans || []).forEach((ln) => {
      if (ln.kind !== 'bank' && ln.kind !== 'taken') return;
      const r = loanOutstanding(ln);
      if (r.outstanding <= 0) return;
      const next = (r.rows || []).find((row) => row.date >= today && row.emi);
      out.push({ loan: ln, next: next ? next.date : r.endDate, emi: r.currentEmi || r.emi, outstanding: r.outstanding });
    });
    return out.sort((a, b) => (a.next || '').localeCompare(b.next || ''));
  }
  function upcomingBills() {
    const today = F.istDateISO();
    return (D().bills || []).slice().sort((a, b) => (a.nextDue || '').localeCompare(b.nextDue || ''))
      .map((b) => ({ bill: b, due: b.nextDue, overdue: b.nextDue && b.nextDue < today }));
  }
  function netWorth() {
    let assets = 0, liab = 0;
    const rate = Number(D().settings.usdRate) || 83;
    (D().accounts || []).forEach((a) => {
      const b = accountBalance(a.id);
      const val = a.currency === 'USD' ? b * rate : b;
      if (val >= 0) assets += val; else liab += -val;
    });
    (D().investments || []).forEach((inv) => {
      assets += inv.currency === 'USD' ? Number(inv.value) * rate : Number(inv.value) || 0;
    });
    (D().loans || []).forEach((ln) => {
      const o = loanOutstanding(ln).outstanding;
      if (ln.kind === 'given') assets += o; else liab += o;
    });
    return { assets: F.round2(assets), liabilities: F.round2(liab), net: F.round2(assets - liab) };
  }
  function helloName() { return (D() && D().settings && D().settings.name) || 'Sohit'; }
  function greetLine() { return F.greeting(lang) + ', ' + helloName(); }
  function yesterdayISO() {
    const p = F.istDateISO().split('-').map(Number);
    const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] - 1));
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  }
  function dateLabel() {
    const tdy = F.istDateISO();
    if (dateISO === tdy) return t('today');
    if (dateISO === yesterdayISO()) return t('yesterday');
    const p = dateISO.split('-');
    return p[2] + ' ' + F.monthShort(+p[1], lang);
  }
  function waNum(phone) {
    const n = String(phone || '').replace(/\D/g, '');
    return n.length === 10 ? '91' + n : n;
  }

  window.__jebCore = {
    F, Store, Ico, t, esc, catById, catName,
    get lang() { return lang; }, set lang(v) { lang = v; },
    get view() { return view; }, set view(v) { view = v; },
    get nav() { return nav; }, set nav(v) { nav = v; },
    get sub() { return sub; }, set sub(v) { sub = v; },
    setup, get setupStep() { return setupStep; }, set setupStep(v) { setupStep = v; },
    get pinBuf() { return pinBuf; }, set pinBuf(v) { pinBuf = v; },
    get addTab() { return addTab; }, set addTab(v) { addTab = v; },
    get selectedCat() { return selectedCat; }, set selectedCat(v) { selectedCat = v; },
    get padExpr() { return padExpr; }, set padExpr(v) { padExpr = v; },
    get note() { return note; }, set note(v) { note = v; },
    get photo() { return photo; }, set photo(v) { photo = v; },
    get dateISO() { return dateISO; }, set dateISO(v) { dateISO = v; },
    get timeHM() { return timeHM; }, set timeHM(v) { timeHM = v; },
    get browseMonth() { return browseMonth; }, set browseMonth(v) { browseMonth = v; },
    get homeView() { return homeView; }, set homeView(v) { homeView = v; },
    get homeFilter() { return homeFilter; }, set homeFilter(v) { homeFilter = v; },
    get accountId() { return accountId; }, set accountId(v) { accountId = v; },
    get toAccountId() { return toAccountId; }, set toAccountId(v) { toAccountId = v; },
    get tag() { return tag; }, set tag(v) { tag = v; },
    get personName() { return personName; }, set personName(v) { personName = v; },
    get mode() { return mode; }, set mode(v) { mode = v; },
    get mascotMood() { return mascotMood; }, set mascotMood(v) { mascotMood = v; },
    get undo() { return undo; }, set undo(v) { undo = v; },
    get toastMsg() { return toastMsg; }, set toastMsg(v) { toastMsg = v; },
    get sheet() { return sheet; }, set sheet(v) { sheet = v; },
    get editingId() { return editingId; }, set editingId(v) { editingId = v; },
    get searchQ() { return searchQ; }, set searchQ(v) { searchQ = v; },
    get lastActive() { return lastActive; }, set lastActive(v) { lastActive = v; },
    get failCount() { return failCount; }, set failCount(v) { failCount = v; },
    get loanDetailId() { return loanDetailId; }, set loanDetailId(v) { loanDetailId = v; },
    get loanWhatIf() { return loanWhatIf; }, set loanWhatIf(v) { loanWhatIf = v; },
    get insightPeriod() { return insightPeriod; }, set insightPeriod(v) { insightPeriod = v; },
    D, haptic, themeApply, persist, emptyVault, sampleVault, migrateVault,
    monthKey, thisMonthTx, accountBalance, monthTotals, loanOutstanding,
    udhaarTotals, upcomingEmis, upcomingBills, netWorth, helloName, greetLine,
    yesterdayISO, dateLabel, waNum
  };
})();

/* Jebkhata main screens: setup, lock, home, add, nav */
(function () {
  'use strict';
  const C = window.__jebCore;
  const Ico = C.Ico;
  const F = C.F;
  const t = C.t;
  const esc = C.esc;
  const catById = C.catById;
  const catName = C.catName;

  function padButtons(pinMode) {
    if (pinMode) {
      return ['1','2','3','4','5','6','7','8','9','←','0','✓'].map((k) => {
        const cls = k === '←' ? 'kb' : (k === '✓' ? 'kgo' : (k === '0' ? 'k0' : 'k' + k));
        return '<button class="' + cls + '" data-act="pin-key" data-k="' + esc(k) + '">' + k + '</button>';
      }).join('');
    }
    const keys = [
      ['1', 'k1'], ['2', 'k2'], ['3', 'k3'], ['+', 'kp op'], ['copy', 'kcopy'],
      ['4', 'k4'], ['5', 'k5'], ['6', 'k6'], ['−', 'km op'], ['÷', 'kd op'],
      ['7', 'k7'], ['8', 'k8'], ['9', 'k9'], ['×', 'kx op'], ['+/−', 'kpm op'],
      ['.', 'kdot'], ['0', 'k0'], ['←', 'kb'], ['✓', 'kgo']
    ];
    return keys.map((k) => {
      const label = k[0] === '✓' ? '<span style="font-size:26px">✓</span>' : (k[0] === 'copy' ? 'copy' : esc(k[0]));
      return '<button class="' + k[1] + '" data-act="pad" data-k="' + esc(k[0]) + '">' + label + '</button>';
    }).join('');
  }

  function renderSetup() {
    const dots = [0, 1, 2].map((i) => '<i class="' + (i === C.setupStep ? 'on' : '') + '"></i>').join('');
    if (C.setupStep === 0) {
      return '<div class="gate">' + Ico.mascotHtml('happy', 'hero-mascot') +
        '<h1>' + t('welcome') + '</h1><p>' + t('welcomeBody') + '</p>' +
        '<div class="lang-row">' +
        '<button class="chip-lg' + (C.setup.lang === 'en' ? ' on' : '') + '" data-act="set-lang" data-v="en">' + t('english') + '</button>' +
        '<button class="chip-lg' + (C.setup.lang === 'hi' ? ' on' : '') + '" data-act="set-lang" data-v="hi">' + t('hindi') + '</button></div>' +
        '<div class="field"><label>' + t('name') + '</label>' +
        '<input id="setup-name" value="' + esc(C.setup.name) + '" maxlength="24"></div>' +
        '<div class="setup-dots">' + dots + '</div>' +
        '<button class="btn-primary" data-act="setup-next">' + t('next') + '</button></div>';
    }
    if (C.setupStep === 1) {
      const src = C.setup.pin2phase ? C.setup.pin2 : C.setup.pin;
      const boxes = [0, 1, 2, 3, 4, 5].map((i) => '<span class="' + (src.length > i ? 'filled' : '') + '"></span>').join('');
      return '<div class="gate">' + Ico.mascotHtml('idle', 'hero-mascot') +
        '<h1>' + (C.setup.pin2phase ? t('pinAgain') : t('setupPin')) + '</h1>' +
        '<p>' + t('setupPinBody') + '</p>' +
        '<div class="pin-boxes">' + boxes + '</div>' +
        '<p style="color:var(--muted);font-size:13px">' + t('aboutPin') + '</p>' +
        '<div class="pad" style="width:min(360px,92vw)">' + padButtons(true) + '</div>' +
        '<div class="setup-dots">' + dots + '</div>' +
        '<button class="btn-ghost" data-act="setup-back">' + t('back') + '</button></div>';
    }
    const tileIds = ['chai', 'petrol', 'kirana', 'auto', 'recharge', 'food', 'electric', 'puja'];
    const tiles = tileIds.map((id) => {
      const on = C.setup.tiles.indexOf(id) >= 0;
      return '<button class="qtile" ' + (on ? 'style="outline:2px solid var(--yellow)" ' : '') + 'data-act="toggle-tile" data-id="' + id + '"><span class="c">' + Ico.iconHtml(id) + '</span>' + esc(catName(id)) + '</button>';
    }).join('');
    return '<div class="gate">' + Ico.mascotHtml('peek', 'hero-mascot') +
      '<h1>' + t('setupReady') + '</h1>' +
      '<div class="field"><label>' + t('cashStart') + '</label>' +
      '<input id="setup-cash" inputmode="decimal" value="' + esc(C.setup.cash) + '" placeholder="0"></div>' +
      '<p style="font-weight:800;margin:0">' + t('quickPick') + '</p>' +
      '<div class="quickrow" style="flex-wrap:wrap;justify-content:center">' + tiles + '</div>' +
      '<button class="check' + (!C.setup.demo ? ' on' : '') + '" data-act="set-demo" data-v="0"><div><b>' + t('startEmpty') + '</b><small>' + t('startEmptySub') + '</small></div></button>' +
      '<button class="check' + (C.setup.demo ? ' on' : '') + '" data-act="set-demo" data-v="1"><div><b>' + t('startDemo') + '</b><small>' + t('startDemoSub') + '</small></div></button>' +
      (C.setup.demo ? '<div class="warn-sample">' + t('sampleWarn') + '</div>' : '') +
      '<div class="setup-dots">' + dots + '</div>' +
      '<button class="btn-primary" data-act="setup-finish">' + t('start') + '</button>' +
      '<button class="btn-ghost" data-act="setup-back">' + t('back') + '</button></div>';
  }

  function renderLock() {
    const boxes = [0, 1, 2, 3, 4, 5].map((i) => '<span class="' + (C.pinBuf.length > i ? 'filled' : '') + '"></span>').join('');
    return '<div class="gate">' + Ico.mascotHtml(C.failCount ? 'oops' : 'idle', 'hero-mascot') +
      '<h1>' + t('app') + '</h1><p>' + t('unlockBody') + '</p>' +
      '<div class="pin-boxes">' + boxes + '</div>' +
      (C.failCount ? '<p style="color:var(--bad)">' + t('wrongPin') + '</p>' : '') +
      '<div class="pad" style="width:min(360px,92vw)">' + padButtons(true) + '</div></div>';
  }

  function txnRow(x) {
    const cat = catById(x.categoryId || 'other');
    const sign = x.type === 'income' ? '+' : (x.type === 'transfer' ? '⇄ ' : '−');
    const cls = x.type === 'income' ? 'in' : (x.type === 'transfer' ? '' : 'out');
    const sample = x.sample ? ' · ' + t('demoBadge') : '';
    const title = x.type === 'transfer' ? (t('transfer') + (x.note ? ' · ' + x.note : '')) : (x.note || catName(cat));
    return '<div class="swipe-row" data-id="' + esc(x.id) + '">' +
      '<div class="swipe-actions"><button class="ed" data-act="edit-tx" data-id="' + esc(x.id) + '">' + t('edit') + '</button>' +
      '<button class="del" data-act="del-tx" data-id="' + esc(x.id) + '">' + t('del') + '</button></div>' +
      '<div class="txn" data-swipe="1" data-id="' + esc(x.id) + '">' +
      '<div class="c">' + Ico.iconHtml(cat.icon || cat.id) + '</div>' +
      '<div class="m"><b>' + esc(title) + '</b><span>' + esc(x.date) + ' · ' + esc(catName(cat)) + sample + '</span></div>' +
      '<div class="a ' + cls + '">' + sign + F.inr(x.amount) + '</div></div></div>';
  }

  function renderHome() {
    const tot = C.monthTotals();
    const ud = C.udhaarTotals();
    const emis = C.upcomingEmis();
    const bills = C.upcomingBills();
    const nextEmi = emis[0];
    const dueBills = bills.filter((b) => b.overdue || (b.due && F.daysBetween(F.istDateISO(), b.due) <= 7));
    const tiles = (C.D().settings.quickTiles || []).map((id) =>
      '<button class="qtile" data-act="quick" data-id="' + id + '"><span class="c">' + Ico.iconHtml(id) + '</span>' + esc(catName(id)) + '</button>'
    ).join('');
    const last = (C.D().transactions || []).slice().sort((a, b) => (b.createdAt || b.date).localeCompare(a.createdAt || a.date))[0];
    const recent = (C.D().transactions || []).slice().sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || ''))).slice(0, 12);
    const demo = C.D().meta && C.D().meta.demo;
    return '<div class="page">' +
      '<div class="hello"><div><h1>' + esc(C.greetLine()) + '</h1><p>' + esc(F.istNowLabel()) + (demo ? ' · <span class="badge">' + t('demoBadge') + '</span>' : '') + '</p></div>' +
      '<button class="lockish" data-act="lock" title="Lock">' + Ico.iconHtml('lock') + '</button></div>' +
      '<div class="summary"><div class="k">' + t('thisMonth') + '</div>' +
      '<div class="amt">' + F.inr(tot.spent) + '</div>' +
      '<div class="row"><div class="pill bad"><span>' + t('spent') + '</span><b>' + F.inr(tot.spent) + '</b></div>' +
      '<div class="pill good"><span>' + t('income') + '</span><b>' + F.inr(tot.income) + '</b></div>' +
      '<div class="pill"><span>' + t('left') + '</span><b>' + F.inr(tot.left) + '</b></div></div></div>' +
      '<div class="cards-h">' +
      '<button class="minicard" data-act="open" data-sub="udhaar">' + Ico.iconHtml('udhaar') + '<div class="k">' + t('udhaarOut') + '</div><b>' + F.inr(ud.given) + '</b><em>' + t('seeAll') + '</em></button>' +
      '<button class="minicard" data-act="open" data-sub="loans">' + Ico.iconHtml('loans') + '<div class="k">' + t('emiDue') + '</div><b>' + (nextEmi ? F.inr(nextEmi.emi) : '—') + '</b><em>' + (nextEmi ? esc(nextEmi.next) : t('noDue')) + '</em></button>' +
      '<button class="minicard" data-act="open" data-sub="bills">' + Ico.iconHtml('recurring') + '<div class="k">' + t('billsDue') + '</div><b>' + dueBills.length + '</b><em>' + t('seeAll') + '</em></button>' +
      '<button class="minicard" data-act="open" data-sub="networth">' + Ico.iconHtml('invest') + '<div class="k">' + t('netWorth') + '</div><b>' + F.inr(C.netWorth().net) + '</b><em>' + t('seeAll') + '</em></button>' +
      '</div>' +
      '<div class="section-h"><h3>' + t('home') + '</h3>' +
      '<button data-act="voice-home">' + Ico.iconHtml('voice') + ' ' + t('speak') + '</button></div>' +
      '<div class="quickrow">' + tiles +
      (last && last.type === 'expense' ? '<button class="qtile repeat" data-act="repeat-last">↺ ' + t('repeatLast') + '</button>' : '') +
      '</div>' +
      '<div class="section-h"><h3>' + t('recent') + '</h3><button data-act="nav" data-v="reports">' + t('seeAll') + '</button></div>' +
      (recent.length ? recent.map(txnRow).join('') : '<div class="empty">' + Ico.mascotHtml('think') + '<p>' + t('nothingYet') + '</p></div>') +
      '</div>';
  }

  function favAmounts(catId) {
    const set = [];
    if (catId) {
      (C.D().transactions || []).filter((x) => x.categoryId === catId).slice(-8).forEach((x) => {
        const n = Number(x.amount);
        if (n && set.indexOf(n) < 0) set.push(n);
      });
    }
    [20, 50, 100, 200, 500, 1000].forEach((n) => { if (set.indexOf(n) < 0) set.push(n); });
    return set.slice(0, 6);
  }

  function fmtTime(hm) {
    hm = hm || C.timeHM || '12:00';
    return hm;
  }
  function shiftTime(hm, minutes) {
    const p = String(hm || '00:00').split(':');
    let h = parseInt(p[0], 10) || 0, m = parseInt(p[1], 10) || 0;
    let tot = (h * 60 + m + minutes) % (24 * 60);
    if (tot < 0) tot += 24 * 60;
    return String(Math.floor(tot / 60)).padStart(2, '0') + ':' + String(tot % 60).padStart(2, '0');
  }
  function fmtDateShort(iso) {
    if (!iso) return '';
    const p = iso.split('-').map(Number);
    return p[2] + ' ' + F.monthShort(p[1], C.lang) + ' ' + p[0];
  }
  function entryChips() {
    const accs = (C.D().accounts || []).slice();
    const chips = accs.map((a) => ({
      id: a.id, kind: 'account', type: a.type || 'bank',
      name: (C.lang === 'hi' && a.nameHi) ? a.nameHi : a.name,
      bal: C.accountBalance(a.id)
    }));
    const ud = C.udhaarTotals();
    chips.push({ id: 'virt:udhaar_given', kind: 'udhaar', type: 'udhaar_given', name: C.lang === 'hi' ? 'उधार दिया' : 'Udhar given', bal: ud.given });
    chips.push({ id: 'virt:udhaar_taken', kind: 'udhaar', type: 'udhaar_taken', name: C.lang === 'hi' ? 'उधार लिया' : 'Udhar taken', bal: ud.taken });
    (C.D().loans || []).filter((ln) => !ln.sample || (C.D().meta && C.D().meta.demo)).forEach((ln) => {
      const o = C.loanOutstanding(ln).outstanding;
      const label = (ln.kind === 'given' ? (C.lang === 'hi' ? 'उधार · ' : 'Udhar · ') : (ln.kind === 'taken' ? (C.lang === 'hi' ? 'कर्ज · ' : 'Loan · ') : 'EMI · ')) + (ln.person || 'Loan');
      chips.push({ id: 'loan:' + ln.id, kind: 'loan', type: ln.kind || 'bank', name: label, bal: o, loanId: ln.id });
    });
    return chips;
  }
  function isUdhaarAcc(id) { return id === 'virt:udhaar_given' || id === 'virt:udhaar_taken'; }
  function isLoanAcc(id) { return String(id || '').indexOf('loan:') === 0; }

  function renderAdd() {
    const cats = Ico.CATEGORIES.filter((c) => {
      if (C.addTab === 'income') return c.kind === 'income';
      if (C.addTab === 'transfer') return false;
      return c.kind === 'expense';
    }).concat(C.D().customCats || []);
    let pretty = C.padExpr || '0';
    if (C.padExpr && !/[+\-×÷*/]$/.test(C.padExpr)) {
      const n = F.evalPad(C.padExpr);
      if (!isNaN(n)) pretty = F.inr(n, false);
    }
    const fav = favAmounts(C.selectedCat);
    const favHtml = fav.length ? '<div class="favs">' + fav.map((n) => '<button data-act="fav" data-n="' + n + '">' + F.inr(n) + '</button>').join('') + '</div>' : '';
    const chips = entryChips();
    const chipBtn = (c) => '<button class="acc-chip' + (C.accountId === c.id ? ' on' : '') + (c.kind !== 'account' ? ' ledger' : '') + '" data-act="set-acc-chip" data-id="' + esc(c.id) + '"><b>' + esc(c.name) + '</b><span>' + F.inr(c.bal) + '</span></button>';
    const money = chips.filter((c) => c.kind === 'account');
    const ledger = chips.filter((c) => c.kind !== 'account');
    const chipRow = '<div class="acc-block">' +
      '<div class="acc-chips">' + money.map(chipBtn).join('') +
      '<button class="acc-chip chip-plus" data-act="add-acc-chip" title="+">+</button></div>' +
      (ledger.length ? '<div class="acc-chips ledger-row">' + ledger.map(chipBtn).join('') + '</div>' : '') +
      '</div>';

    const people = (C.D().people || []).slice();
    (C.D().loans || []).forEach((ln) => {
      if (ln.person && people.indexOf(ln.person) < 0) people.push(ln.person);
    });
    const needPerson = isUdhaarAcc(C.accountId) || isLoanAcc(C.accountId);
    const personRow = needPerson ? ('<div class="person-row">' +
      people.map((p) => '<button class="acc-chip' + (C.personName === p ? ' on' : '') + '" data-act="set-person" data-name="' + esc(p) + '">' + esc(p) + '</button>').join('') +
      '<button class="acc-chip chip-plus" data-act="add-person-chip">+ ' + (C.lang === 'hi' ? 'नाम' : 'Person') + '</button></div>') : '';

    let mid = '';
    if (C.addTab === 'transfer') {
      const accs = C.D().accounts || [];
      mid = '<div class="xfer-pair">' +
        '<div><div class="muted">' + t('from') + '</div>' +
        accs.map((a) => '<button class="acc-chip' + (C.accountId === a.id ? ' on' : '') + '" data-act="set-from" data-id="' + a.id + '"><b>' + esc(a.name) + '</b><span>' + F.inr(C.accountBalance(a.id)) + '</span></button>').join('') +
        '</div><div><div class="muted">' + t('to') + '</div>' +
        accs.map((a) => '<button class="acc-chip' + (C.toAccountId === a.id ? ' on' : '') + '" data-act="set-to" data-id="' + a.id + '"><b>' + esc(a.name) + '</b><span>' + F.inr(C.accountBalance(a.id)) + '</span></button>').join('') +
        '</div></div>';
    } else {
      mid = '<div class="cat-chips">' + cats.map((c) =>
        '<button class="cat-chip' + (C.selectedCat === c.id ? ' on' : '') + '" data-act="cat" data-id="' + c.id + '"><span class="c">' + Ico.iconHtml(c.icon || c.id) + '</span>' + esc(catName(c)) + '</button>'
      ).join('') +
        '<button class="cat-chip chip-plus" data-act="add-custom-cat">+</button></div>';
    }

    const title = C.editingId ? (C.lang === 'hi' ? 'लेनदेन बदलें' : 'Edit transaction') : (C.lang === 'hi' ? 'नया लेनदेन' : 'New transaction');
    return '<div class="add">' +
      '<div class="add-top"><button class="x" data-act="close-add">×</button>' +
      '<h2 class="add-title">' + esc(title) + '</h2><span style="width:44px"></span></div>' +
      '<div class="tabs">' +
      '<button class="' + (C.addTab === 'income' ? 'on' : '') + '" data-act="add-tab" data-v="income">' + t('incomeTab') + '</button>' +
      '<button class="' + (C.addTab === 'expense' ? 'on' : '') + '" data-act="add-tab" data-v="expense">' + t('expenseTab') + '</button>' +
      '<button class="' + (C.addTab === 'transfer' ? 'on' : '') + '" data-act="add-tab" data-v="transfer">' + t('transfer') + '</button></div>' +
      '<div class="when-row">' +
      '<button class="when-arr" data-act="date-shift" data-n="-1">‹</button>' +
      '<button class="when-val" data-act="pick-date">' + esc(fmtDateShort(C.dateISO)) + '</button>' +
      '<button class="when-arr" data-act="date-shift" data-n="1">›</button>' +
      '<button class="when-arr" data-act="time-shift" data-n="-15">‹</button>' +
      '<button class="when-val" data-act="pick-time">' + esc(fmtTime(C.timeHM)) + '</button>' +
      '<button class="when-arr" data-act="time-shift" data-n="15">›</button></div>' +
      chipRow + personRow +
      '<div class="amt-hero"><span class="sym">₹</span><span class="n">' + pretty + '</span></div>' +
      '<input class="note-in big" id="note-in" placeholder="' + t('addNote') + '" value="' + esc(C.note) + '">' +
      mid +
      favHtml +
      '<input id="photo-in" type="file" accept="image/*" capture="environment" class="hidden">' +
      '<div class="add-tools"><button data-act="photo" title="' + t('photo') + '">' + Ico.iconHtml('camera') + '</button>' +
      '<button data-act="voice-add" title="' + t('speak') + '">' + Ico.iconHtml('voice') + '</button>' +
      '<button data-act="pick-tag">' + Ico.iconHtml('tags') + (C.tag ? ' ' + esc(C.tag) : '') + '</button></div>' +
      '<div class="pad-wrap tight"><div class="pad pad-v3">' + padButtons(false) + '</div></div></div>';
  }

  function renderNav() {
    const item = (id, icon, label) =>
      '<button class="slot' + (C.nav === id && !C.sub ? ' on' : '') + '" data-act="nav" data-v="' + id + '">' + Ico.iconHtml(icon) + '<span>' + label + '</span></button>';
    return '<nav class="nav">' +
      item('home', 'home', t('home')) +
      item('reports', 'reports', t('reports')) +
      '<div class="fab-wrap"><button class="fab" data-act="open-add" aria-label="' + t('fab') + '">' + Ico.iconHtml('plus') + '</button></div>' +
      item('accounts', 'accounts', t('accounts')) +
      item('mine', 'mine', t('mine')) +
      '</nav>';
  }

  function renderToast() {
    if (!C.toastMsg) return '';
    return '<div class="toast"><span>' + C.toastMsg.html + '</span>' +
      (C.toastMsg.undo ? '<button data-act="undo">' + t('undo') + '</button>' : '') + '</div>';
  }
  function renderSheet() {
    if (!C.sheet) return '';
    return '<div class="overlay" data-act="close-sheet"></div><div class="sheet"><div class="grab"></div>' + C.sheet.html + '</div>';
  }

  window.__jebUI = { padButtons, renderSetup, renderLock, renderHome, renderAdd, renderNav, renderToast, renderSheet, txnRow, favAmounts };
})();

/* Jebkhata secondary pages: reports, accounts, mine, loans and other tools */
(function () {
  'use strict';
  const C = window.__jebCore;
  const Ico = C.Ico;
  const F = C.F;
  const t = C.t;
  const esc = C.esc;
  const catName = C.catName;
  const txnRow = window.__jebUI.txnRow;
  const PAL = ['#F2B01E', '#5B8DEF', '#7BC67C', '#E4572E', '#C084FC', '#5BBEF2', '#FF8FAB', '#2A9D8F', '#FFB703', '#A78BFA'];

  function pieSvg(slices) {
    const sum = slices.reduce((a, s) => a + s.v, 0) || 1;
    let a = -Math.PI / 2, d = '';
    const R = 70, cx = 90, cy = 90;
    slices.forEach((s, i) => {
      const ang = (s.v / sum) * Math.PI * 2;
      const a2 = a + ang;
      const x1 = cx + R * Math.cos(a), y1 = cy + R * Math.sin(a);
      const x2 = cx + R * Math.cos(a2), y2 = cy + R * Math.sin(a2);
      const large = ang > Math.PI ? 1 : 0;
      d += '<path d="M' + cx + ',' + cy + ' L' + x1 + ',' + y1 + ' A' + R + ',' + R + ' 0 ' + large + ' 1 ' + x2 + ',' + y2 + ' Z" fill="' + PAL[i % PAL.length] + '"/>';
      a = a2;
    });
    if (!slices.length) d = '<circle cx="90" cy="90" r="70" fill="#2A2A2C"/>';
    return '<svg viewBox="0 0 180 180" width="180" height="180" style="margin:0 auto;display:block">' + d + '<circle cx="90" cy="90" r="38" fill="var(--card)"/></svg>';
  }
  function barSvg(trend) {
    const max = Math.max(1, ...trend.map((r) => Math.max(r.t.spent, r.t.income)));
    const w = 300, h = 140, gap = 8, bw = (w - 20 - gap * trend.length) / (trend.length * 2);
    let x = 10, bars = '';
    trend.forEach((r) => {
      const hs = (r.t.spent / max) * 100, hi = (r.t.income / max) * 100;
      bars += '<rect x="' + x + '" y="' + (h - 20 - hs) + '" width="' + bw + '" height="' + hs + '" rx="3" fill="#E4572E"/>';
      bars += '<rect x="' + (x + bw + 2) + '" y="' + (h - 20 - hi) + '" width="' + bw + '" height="' + hi + '" rx="3" fill="#3DDB8A"/>';
      bars += '<text x="' + (x + bw) + '" y="' + (h - 6) + '" font-size="8" fill="#8E8E93" text-anchor="middle">' + r.m.slice(5) + '</text>';
      x += bw * 2 + gap;
    });
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" height="140">' + bars + '</svg>';
  }

  function renderReports() {
    const tot = C.monthTotals();
    const byCat = {};
    C.thisMonthTx().forEach((x) => {
      if (x.type !== 'expense') return;
      byCat[x.categoryId] = (byCat[x.categoryId] || 0) + Number(x.amount);
    });
    const slices = Object.keys(byCat).map((k) => ({ id: k, v: byCat[k] })).sort((a, b) => b.v - a.v);
    const months = [];
    for (let i = 5; i >= 0; i--) months.push(C.monthKey(F.addMonths(F.istDateISO(), -i)));
    const trend = months.map((m) => ({ m: m, t: C.monthTotals(m) }));
    const q = C.searchQ.trim().toLowerCase();
    let list = (C.D().transactions || []).slice().sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || '')));
    if (q) list = list.filter((x) => (x.note || '').toLowerCase().indexOf(q) >= 0 || (x.categoryId || '').indexOf(q) >= 0 || String(x.amount).indexOf(q) >= 0);
    return '<div class="page"><div class="topbar"><h2>' + t('reportsTitle') + '</h2>' +
      '<div><button class="icon-btn" data-act="open" data-sub="export">' + Ico.iconHtml('export') + '</button>' +
      '<button class="icon-btn" data-act="do-print" title="PDF">' + Ico.iconHtml('export') + '</button></div></div>' +
      '<input class="search" id="search-in" placeholder="' + t('searchHint') + '" value="' + esc(C.searchQ) + '">' +
      '<div class="chart-card"><h3>' + t('pie') + ' · ' + F.inr(tot.spent) + '</h3>' + pieSvg(slices) +
      '<div class="legend">' + slices.slice(0, 8).map((s, i) => '<span><i style="background:' + PAL[i % PAL.length] + '"></i>' + esc(catName(s.id)) + ' ' + F.inr(s.v) + '</span>').join('') + '</div></div>' +
      '<div class="chart-card"><h3>' + t('trend') + '</h3>' + barSvg(trend) + '</div>' +
      '<div class="chart-card"><h3>' + t('cashflow') + '</h3>' +
      trend.map((r) => '<div class="row-between" style="margin:6px 0"><span>' + esc(r.m) + '</span><b>' + F.inr(r.t.left) + '</b></div>').join('') + '</div>' +
      '<div class="section-h"><h3>' + t('recent') + '</h3></div>' +
      list.slice(0, 50).map(txnRow).join('') +
      '<div class="kbd-hint">N new · / search · L lock · Esc close</div></div>';
  }

  function renderAccounts() {
    const rows = (C.D().accounts || []).map((a) =>
      '<button class="account" data-act="edit-acc" data-id="' + a.id + '"><div class="c">' + Ico.iconHtml('accounts') + '</div>' +
      '<div><b>' + esc(C.lang === 'hi' && a.nameHi ? a.nameHi : a.name) + '</b><span>' + esc((a.currency || 'INR') + ' · ' + a.type + (a.last4 ? ' · xx' + a.last4 : '') + (a.bankName ? ' · ' + a.bankName : '')) + '</span></div>' +
      '<div class="bal">' + (a.currency === 'USD' ? F.usd(C.accountBalance(a.id)) : F.inr(C.accountBalance(a.id))) + '</div></button>'
    ).join('');
    return '<div class="page"><div class="topbar"><h2>' + t('accounts') + '</h2>' +
      '<button class="icon-btn" data-act="new-acc">+</button></div>' + rows +
      '<button class="btn-primary" style="margin-top:12px" data-act="open-add-transfer">' + t('transfer') + '</button></div>';
  }

  function mineTile(subId, icon, label) {
    return '<button class="mtile" data-act="open" data-sub="' + subId + '"><div class="c">' + Ico.iconHtml(icon) + '</div><span>' + label + '</span></button>';
  }
  function renderMine() {
    return '<div class="page"><div class="topbar"><h2>' + t('mine') + '</h2></div>' +
      (C.D().meta && C.D().meta.demo ? '<div class="warn-sample" style="margin-bottom:12px">' + t('sampleOn') + '</div>' : '') +
      '<div class="group-label">' + t('commonly') + '</div><div class="tilecard"><div class="tilegrid">' +
      mineTile('budget', 'budget', t('budget')) +
      mineTile('goals', 'savings', t('savings')) +
      mineTile('bills', 'recurring', t('recurring')) +
      mineTile('calendar', 'calendar', t('calendar')) +
      mineTile('loans', 'loans', t('loans')) +
      mineTile('udhaar', 'udhaar', t('udhaar')) +
      mineTile('cards', 'cards', t('cards')) +
      mineTile('tags', 'tags', t('tags')) +
      '</div></div>' +
      '<div class="group-label">' + t('assistive') + '</div><div class="tilecard"><div class="tilegrid">' +
      mineTile('appearance', 'appearance', t('appearance')) +
      mineTile('reminders', 'reminders', t('reminders')) +
      mineTile('pin', 'lock', t('pinLock')) +
      mineTile('fx', 'fx', t('fx')) +
      mineTile('searchpg', 'search', t('search')) +
      mineTile('sms', 'sms', t('sms')) +
      mineTile('export', 'export', t('export')) +
      mineTile('import', 'import', t('import')) +
      mineTile('tiles', 'tiles', t('tiles')) +
      mineTile('voiceinfo', 'voice', t('voice')) +
      mineTile('invest', 'invest', t('invest')) +
      mineTile('split', 'split', t('split')) +
      '</div></div>' +
      '<div class="group-label">' + t('other') + '</div><div class="tilecard"><div class="tilegrid">' +
      mineTile('lang', 'lang', t('languages')) +
      mineTile('haptic', 'haptic', t('haptic')) +
      mineTile('privacy', 'privacy', t('privacy')) +
      mineTile('demo', 'demo', t('demo')) +
      '</div></div>' +
      '<button class="danger" data-act="delete-all">' + t('deleteAll') + '</button></div>';
  }

  function backBar(title, extra) {
    return '<div class="topbar"><button class="icon-btn" data-act="close-sub">←</button><h2>' + title + '</h2><div>' + (extra || '') + '</div></div>';
  }
  function loanCard(ln) {
    const r = C.loanOutstanding(ln);
    const sample = ln.sample ? ' <span class="badge">' + t('demoBadge') + '</span>' : '';
    return '<button class="list-card" data-act="open-loan" data-id="' + ln.id + '">' +
      '<div class="row-between"><h4>' + esc(ln.person || t('bankLoan')) + sample + '</h4><b>' + F.inr(r.outstanding) + '</b></div>' +
      '<p>' + t('outstanding') + ' · ' + (ln.interestType || 'reducing') + ' ' + (ln.rate || 0) + '% · EMI ' + F.inr(r.emi) + '</p></button>';
  }
  function renderLoans() {
    const rows = (C.D().loans || []).filter((l) => l.kind === 'bank' || l.kind === 'taken').map(loanCard).join('');
    return backBar(t('loans'), '<button class="icon-btn" data-act="new-loan" data-kind="bank">+</button>') +
      (rows || '<div class="empty">' + t('noDue') + '</div>') +
      '<button class="btn-primary" style="margin-top:10px" data-act="new-loan" data-kind="bank">' + t('bankLoan') + '</button>' +
      '<button class="btn-ghost" data-act="new-loan" data-kind="taken">' + t('taken') + '</button>';
  }
  function renderUdhaar() {
    const given = (C.D().loans || []).filter((l) => l.kind === 'given').map(loanCard).join('');
    const taken = (C.D().loans || []).filter((l) => l.kind === 'taken').map(loanCard).join('');
    const u = C.udhaarTotals();
    return backBar(t('udhaar'), '<button class="icon-btn" data-act="new-loan" data-kind="given">+</button>') +
      '<div class="summary"><div class="k">' + t('udhaarOut') + '</div><div class="amt">' + F.inr(u.given) + '</div>' +
      '<div class="row"><div class="pill"><span>' + t('given') + '</span><b>' + F.inr(u.given) + '</b></div>' +
      '<div class="pill"><span>' + t('taken') + '</span><b>' + F.inr(u.taken) + '</b></div></div></div>' +
      '<div class="section-h"><h3>' + t('given') + '</h3></div>' + (given || '<div class="empty">—</div>') +
      '<div class="section-h"><h3>' + t('taken') + '</h3></div>' + (taken || '<div class="empty">—</div>') +
      '<button class="btn-primary" data-act="new-loan" data-kind="given">' + t('given') + '</button>';
  }
  function renderLoanDetail() {
    const ln = (C.D().loans || []).find((l) => l.id === C.loanDetailId);
    if (!ln) return backBar(t('loans')) + '<p>Missing</p>';
    const r = C.loanOutstanding(ln);
    const what = C.loanWhatIf;
    let whatBlock = '';
    if (what) {
      const sim = F.amortize({
        principal: ln.principal, annualRatePct: ln.rate, months: ln.tenureMonths,
        startDate: ln.startDate, interestType: ln.interestType, payments: ln.payments || [],
        whatIf: { date: F.istDateISO(), amount: what.amount, mode: what.mode }
      });
      whatBlock = '<div class="chart-card"><h3>' + t('whatIf') + '</h3><p>' + F.inr(what.amount) + ' · ' + (what.mode === 'cutEmi' ? t('cutEmi') : t('cutTenure')) + '</p>' +
        '<div class="row-between"><span>' + t('outstanding') + '</span><b>' + F.inr(sim.outstanding) + '</b></div>' +
        '<div class="row-between"><span>' + t('installment') + '</span><b>' + F.inr(sim.currentEmi || sim.emi) + '</b></div>' +
        '<div class="row-between"><span>' + t('interest') + '</span><b>' + F.inr(sim.totalInterest) + '</b></div></div>';
    }
    const sched = (r.rows || []).slice(0, 24).map((row) =>
      '<tr><td>' + row.n + '</td><td>' + row.date + '</td><td class="num">' + F.inr(row.emi) + '</td><td class="num">' + F.inr(row.interest) + '</td><td class="num">' + F.inr(row.prepay) + '</td><td class="num">' + F.inr(row.balance) + '</td></tr>'
    ).join('');
    let wa = '';
    if (ln.kind === 'given' && ln.phone) {
      const msg = 'Namaste ' + (ln.person || '') + ', this is a gentle reminder of Rs ' + F.inr(r.outstanding, false) + ' outstanding. — ' + C.helloName();
      wa = '<p style="font-size:12px;color:var(--muted)">' + t('waNever') + '</p>' +
        '<a class="wa" href="https://wa.me/' + C.waNum(ln.phone) + '?text=' + encodeURIComponent(msg) + '" target="_blank" rel="noopener">' + t('waRemind') + '</a>';
    }
    return backBar(esc(ln.person || t('bankLoan')), '<button class="icon-btn" data-act="del-loan" data-id="' + ln.id + '">' + Ico.iconHtml('trash') + '</button>') +
      '<div class="summary"><div class="k">' + t('outstanding') + '</div><div class="amt">' + F.inr(r.outstanding) + '</div>' +
      '<div class="row"><div class="pill"><span>' + t('installment') + '</span><b>' + F.inr(r.emi) + '</b></div>' +
      '<div class="pill"><span>' + t('interest') + '</span><b>' + F.inr(r.totalInterest) + '</b></div></div></div>' +
      wa +
      '<div class="section-h"><h3>' + t('whatIf') + '</h3></div>' +
      '<div class="field"><input id="what-amt" inputmode="decimal" placeholder="10000"></div>' +
      '<div class="lang-row" style="margin:8px 0"><button class="chip-lg" data-act="whatif" data-mode="cutTenure">' + t('cutTenure') + '</button>' +
      '<button class="chip-lg" data-act="whatif" data-mode="cutEmi">' + t('cutEmi') + '</button></div>' +
      whatBlock +
      '<button class="btn-primary" data-act="add-pay" data-id="' + ln.id + '">' + t('pay') + '</button>' +
      '<div class="section-h"><h3>' + t('amort') + '</h3></div>' +
      '<table class="rep"><thead><tr><th>#</th><th></th><th class="num">EMI</th><th class="num">' + t('interest') + '</th><th class="num">' + t('prepay') + '</th><th class="num">' + t('balance') + '</th></tr></thead><tbody>' + sched + '</tbody></table>';
  }
  function renderBudget() {
    const rows = (C.D().budgets || []).map((b) => {
      let spent = 0;
      C.thisMonthTx().forEach((x) => { if (x.type === 'expense' && x.categoryId === b.categoryId) spent += Number(x.amount); });
      const pct = Math.min(100, Math.round((spent / (b.amount || 1)) * 100));
      const over = spent > b.amount;
      return '<div class="list-card"><div class="row-between"><h4>' + esc(catName(b.categoryId)) + (b.sample ? ' <span class="badge">' + t('demoBadge') + '</span>' : '') + '</h4><b>' + F.inr(spent) + ' / ' + F.inr(b.amount) + '</b></div>' +
        '<div style="height:8px;background:var(--faint);border-radius:8px;overflow:hidden;margin-top:8px"><div style="width:' + pct + '%;height:100%;background:' + (over ? 'var(--bad)' : 'var(--yellow)') + '"></div></div>' +
        (over ? '<p style="color:var(--bad)">' + t('overBudget') + '</p>' : '') + '</div>';
    }).join('');
    return backBar(t('budget'), '<button class="icon-btn" data-act="new-budget">+</button>') + (rows || '<div class="empty">—</div>');
  }
  function renderGoals() {
    const rows = (C.D().goals || []).map((g) => {
      const pct = Math.min(100, Math.round((Number(g.current) / (g.target || 1)) * 100));
      return '<div class="list-card"><div class="row-between"><h4>' + esc(g.name) + (g.sample ? ' <span class="badge">' + t('demoBadge') + '</span>' : '') + '</h4><b>' + pct + '%</b></div>' +
        '<p>' + F.inr(g.current) + ' / ' + F.inr(g.target) + (g.deadline ? ' · ' + g.deadline : '') + '</p>' +
        '<div style="height:8px;background:var(--faint);border-radius:8px;overflow:hidden;margin-top:8px"><div style="width:' + pct + '%;height:100%;background:var(--good)"></div></div>' +
        '<button class="btn-ghost" data-act="add-goal-amt" data-id="' + g.id + '">+ ' + t('save') + '</button></div>';
    }).join('');
    return backBar(t('savings'), '<button class="icon-btn" data-act="new-goal">+</button>') + (rows || '<div class="empty">—</div>');
  }
  function renderBills() {
    const rows = C.upcomingBills().map(function (item) {
      return '<div class="list-card"><div class="row-between"><h4>' + esc(item.bill.name) + (item.bill.sample ? ' <span class="badge">' + t('demoBadge') + '</span>' : '') + '</h4><b>' + F.inr(item.bill.amount) + '</b></div>' +
        '<p>' + t('nextDue') + ' ' + esc(item.due || '—') + (item.overdue ? ' · <span class="badge red">' + t('overdue') + '</span>' : '') + '</p>' +
        '<button class="btn-ghost" data-act="pay-bill" data-id="' + item.bill.id + '">' + t('pay') + '</button></div>';
    }).join('');
    return backBar(t('recurring'), '<button class="icon-btn" data-act="new-bill">+</button>') + (rows || '<div class="empty">' + t('noDue') + '</div>');
  }
  function renderCalendar() {
    const today = F.istDateISO();
    const events = [];
    C.upcomingEmis().forEach((e) => events.push({ date: e.next, title: (e.loan.person || 'EMI') + ' ' + F.inr(e.emi) }));
    C.upcomingBills().forEach((b) => events.push({ date: b.due, title: b.bill.name + ' ' + F.inr(b.bill.amount) }));
    (C.D().cards || []).forEach((c) => {
      events.push({ date: today.slice(0, 8) + String(c.dueDay).padStart(2, '0'), title: (c.name || 'Card') + ' due' });
    });
    events.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    const rows = events.map((e) => '<div class="list-card"><div class="row-between"><h4>' + esc(e.title) + '</h4><span>' + esc(e.date) + '</span></div></div>').join('');
    return backBar(t('calendar')) + (rows || '<div class="empty">' + t('noDue') + '</div>');
  }
  function renderCards() {
    const rows = (C.D().cards || []).map((c) => {
      const bal = C.accountBalance(c.accountId || 'acc_card');
      const used = Math.abs(Math.min(0, bal));
      const util = c.limit ? Math.round((used / c.limit) * 100) : 0;
      return '<div class="list-card"><div class="row-between"><h4>' + esc(c.name) + (c.sample ? ' <span class="badge">' + t('demoBadge') + '</span>' : '') + '</h4><b>' + F.inr(c.limit) + '</b></div>' +
      '<p>' + t('statementDay') + ' ' + c.statementDay + ' · ' + t('dueDay') + ' ' + c.dueDay + (c.limit ? ' · ' + util + '% used (' + F.inr(used) + ')' : '') + '</p></div>';
    }).join('');
    return backBar(t('cards'), '<button class="icon-btn" data-act="new-card">+</button>') + (rows || '<div class="empty">—</div>');
  }
  function renderTags() {
    const tags = C.D().tags || [];
    return backBar(t('tags'), '<button class="icon-btn" data-act="new-tag">+</button>') +
      '<div class="quickrow" style="flex-wrap:wrap">' + tags.map((tg) => '<span class="qtile">' + esc(tg) + '</span>').join('') + '</div>';
  }
  function renderAppearance() {
    const th = C.D().settings.theme || 'dark';
    return backBar(t('appearance')) +
      '<div class="lang-row"><button class="chip-lg' + (th === 'dark' ? ' on' : '') + '" data-act="theme" data-v="dark">' + t('dark') + '</button>' +
      '<button class="chip-lg' + (th === 'light' ? ' on' : '') + '" data-act="theme" data-v="light">' + t('light') + '</button></div>';
  }
  function renderPin() {
    return backBar(t('pinLock')) + '<p>' + t('aboutPin') + '</p>' +
      '<div class="field"><label>' + t('oldPin') + '</label><input id="old-pin" inputmode="numeric" maxlength="12"></div>' +
      '<div class="field"><label>' + t('newPin') + '</label><input id="new-pin" inputmode="numeric" maxlength="12"></div>' +
      '<button class="btn-primary" data-act="change-pin">' + t('changePin') + '</button>' +
      '<div class="field" style="margin-top:16px"><label>' + t('lockedMins') + '</label>' +
      '<input id="lock-mins" inputmode="numeric" value="' + esc(C.D().settings.lockMinutes || 5) + '"></div>' +
      '<button class="btn-ghost" data-act="save-lock-mins">' + t('save') + '</button>' +
      '<div class="field" style="margin-top:16px"><label>Daily spend alert (₹, 0 = off)</label>' +
      '<input id="spend-alert" inputmode="decimal" value="' + esc(C.D().settings.spendAlertDaily || 0) + '"></div>' +
      '<button class="btn-ghost" data-act="save-spend-alert">' + t('save') + '</button>' +
      ('<button class="btn-ghost" data-act="ask-notify">Allow reminders</button>');
  }
  function renderFx() {
    return backBar(t('fx')) + '<p>' + t('usdNote') + '</p>' +
      '<div class="field"><label>1 USD = INR</label><input id="usd-rate" inputmode="decimal" value="' + esc(C.D().settings.usdRate || 83) + '"></div>' +
      '<button class="btn-primary" data-act="save-fx">' + t('save') + '</button>';
  }
  function renderSms() {
    return backBar(t('sms')) +
      '<div class="field"><label>' + t('pasteSms') + '</label><textarea id="sms-in" rows="5" placeholder="Rs.500 debited..."></textarea></div>' +
      '<button class="btn-primary" data-act="parse-sms">' + t('parse') + '</button>';
  }
  function renderExport() {
    return backBar(t('export')) + '<p>' + t('backupBody') + '</p>' +
      '<button class="btn-primary" data-act="do-export">' + t('backup') + '</button>' +
      '<button class="btn-ghost" data-act="do-csv">' + t('exportCsv') + '</button>' +
      '<button class="btn-ghost" data-act="do-print">' + t('exportPdf') + '</button>';
  }
  function renderImport() {
    return backBar(t('import')) + '<p>' + t('importBody') + '</p>' +
      '<input id="import-file" type="file" accept=".json,.jebkhata,application/json">' +
      '<div class="field"><label>' + t('setupPin') + '</label><input id="import-pin" type="password"></div>' +
      '<button class="btn-primary" data-act="do-import">' + t('import') + '</button>';
  }
  function renderTiles() {
    const all = Ico.CATEGORIES.filter((c) => c.kind === 'expense');
    const cur = C.D().settings.quickTiles || [];
    return backBar(t('tiles')) + '<div class="cat-grid">' + all.map((c) =>
      '<button class="cat' + (cur.indexOf(c.id) >= 0 ? ' on' : '') + '" data-act="toggle-q" data-id="' + c.id + '"><div class="c">' + Ico.iconHtml(c.icon) + '</div><span>' + esc(catName(c)) + '</span></button>'
    ).join('') + '</div>';
  }
  function renderVoiceInfo() {
    return backBar(t('voice')) + '<p>' + t('voiceHint') + '</p><p>' + t('noMic') + '</p>' +
      '<button class="btn-primary" data-act="voice-home">' + t('speak') + '</button>';
  }
  function renderInvest() {
    const rate = Number(C.D().settings.usdRate) || 83;
    const rows = (C.D().investments || []).map((inv) => {
      const inr = inv.currency === 'USD' ? Number(inv.value) * rate : Number(inv.value);
      return '<div class="list-card"><div class="row-between"><h4>' + esc(inv.name) + (inv.sample ? ' <span class="badge">' + t('demoBadge') + '</span>' : '') + '</h4><b>' + (inv.currency === 'USD' ? F.usd(inv.value) + ' · ' + F.inr(inr) : F.inr(inv.value)) + '</b></div>' +
        '<p>' + esc(inv.platform) + ' · ' + t('asOf') + ' ' + esc(inv.asOf || '') + '</p>' +
        '<button class="btn-ghost" data-act="edit-inv" data-id="' + inv.id + '">' + t('edit') + '</button></div>';
    }).join('');
    const nw = C.netWorth();
    return backBar(t('invest'), '<button class="icon-btn" data-act="new-inv">+</button>') +
      '<div class="summary"><div class="k">' + t('netWorth') + '</div><div class="amt">' + F.inr(nw.net) + '</div>' +
      '<div class="row"><div class="pill good"><span>' + t('assets') + '</span><b>' + F.inr(nw.assets) + '</b></div>' +
      '<div class="pill bad"><span>' + t('liabilities') + '</span><b>' + F.inr(nw.liabilities) + '</b></div></div></div>' +
      '<button class="btn-ghost" data-act="open" data-sub="timeline">Net worth over time</button>' +
      (rows || '<div class="empty">—</div>');
  }
  function renderSplit() {
    const rows = (C.D().splits || []).map((s) => '<div class="list-card"><h4>' + esc(s.title) + '</h4><p>' + (s.people || []).join(', ') + (s.share ? ' · ' + F.inr(s.share) + ' each' : '') + '</p></div>').join('');
    return backBar(t('split'), '<button class="icon-btn" data-act="new-split">+</button>') + (rows || '<div class="empty">—</div>');
  }
  function renderLang() {
    return backBar(t('languages')) +
      '<div class="lang-row"><button class="chip-lg' + (C.lang === 'en' ? ' on' : '') + '" data-act="set-lang-app" data-v="en">' + t('english') + '</button>' +
      '<button class="chip-lg' + (C.lang === 'hi' ? ' on' : '') + '" data-act="set-lang-app" data-v="hi">' + t('hindi') + '</button></div>';
  }
  function renderHaptic() {
    const on = C.D().settings.haptic !== false;
    return backBar(t('haptic')) +
      '<button class="check' + (on ? ' on' : '') + '" data-act="toggle-haptic"><div><b>' + t('hapticsOn') + '</b></div></button>';
  }
  function renderPrivacy() {
    return backBar(t('privacy')) + '<p style="text-align:left;max-width:520px">' + t('privacyBody') + '</p>';
  }
  function renderDemo() {
    const on = !!(C.D().meta && C.D().meta.demo);
    return backBar(t('demo')) + (on ? '<div class="warn-sample">' + t('sampleOn') + '</div>' : '') +
      '<button class="btn-primary" data-act="toggle-demo">' + (on ? t('startEmpty') : t('startDemo')) + '</button>';
  }

  function renderSub() {
    const map = {
      loans: renderLoans, udhaar: renderUdhaar, budget: renderBudget, goals: renderGoals,
      bills: renderBills, calendar: renderCalendar, cards: renderCards, tags: renderTags,
      appearance: renderAppearance, reminders: renderCalendar, pin: renderPin,
      fx: renderFx, searchpg: renderReports, sms: renderSms, export: renderExport,
      import: renderImport, tiles: renderTiles, voiceinfo: renderVoiceInfo,
      invest: renderInvest, split: renderSplit, lang: renderLang, haptic: renderHaptic,
      privacy: renderPrivacy, demo: renderDemo, networth: renderInvest, loan: renderLoanDetail
    };
    const fn = map[C.sub] || function () { return backBar(C.sub); };
    return '<div class="page sub">' + fn() + '</div>';
  }

  window.__jebPages = { renderReports, renderAccounts, renderMine, renderSub, backBar };
})();

/* Jebkhata actions, save flows, voice, forms, boot */
(function () {
  'use strict';
  const C = window.__jebCore;
  const UI = window.__jebUI;
  const Pages = window.__jebPages;
  const F = C.F;
  const Store = C.Store;
  const Ico = C.Ico;
  const t = C.t;
  const esc = C.esc;
  const catName = C.catName;

  const root = () => document.getElementById('app');

  function render() {
    C.themeApply();
    const el = root();
    if (C.view === 'setup') el.innerHTML = UI.renderSetup();
    else if (C.view === 'lock') el.innerHTML = UI.renderLock();
    else if (C.view === 'add') el.innerHTML = UI.renderAdd();
    else {
      let body = '';
      if (C.sub) body = Pages.renderSub();
      else if (C.nav === 'home') body = UI.renderHome();
      else if (C.nav === 'reports') body = Pages.renderReports();
      else if (C.nav === 'accounts') body = Pages.renderAccounts();
      else if (C.nav === 'mine') body = Pages.renderMine();
      el.innerHTML = body + (C.sub ? '' : UI.renderNav()) + UI.renderToast() + UI.renderSheet();
    }
    bind();
  }

  function showToast(html, undoFn, ms) {
    C.toastMsg = { html: html, undo: !!undoFn };
    C.undo = undoFn || null;
    render();
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () { C.toastMsg = null; C.undo = null; render(); }, ms || 3500);
  }

  function bind() {
    const el = root();
    el.querySelectorAll('[data-act]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        handle(btn.getAttribute('data-act'), btn);
      });
    });
    const nameIn = el.querySelector('#setup-name');
    if (nameIn) nameIn.addEventListener('input', () => { C.setup.name = nameIn.value; });
    const cashIn = el.querySelector('#setup-cash');
    if (cashIn) cashIn.addEventListener('input', () => { C.setup.cash = cashIn.value; });
    const noteIn = el.querySelector('#note-in');
    if (noteIn) noteIn.addEventListener('input', () => { C.note = noteIn.value; });
    const searchIn = el.querySelector('#search-in');
    if (searchIn) {
      searchIn.addEventListener('input', () => {
        C.searchQ = searchIn.value;
        clearTimeout(searchIn._t);
        searchIn._t = setTimeout(() => {
          const v = searchIn.value, s = searchIn.selectionStart;
          render();
          const n = document.getElementById('search-in');
          if (n) { n.focus(); n.value = v; try { n.setSelectionRange(s, s); } catch (e) {} }
        }, 180);
      });
      searchIn.addEventListener('change', () => { C.searchQ = searchIn.value; render(); });
    }
    const photoIn = el.querySelector('#photo-in');
    if (photoIn) photoIn.addEventListener('change', onPhoto);
    bindSwipe(el);
  }

  function handle(act, btn) {
    C.haptic(10);
    C.lastActive = Date.now();
    const v = btn && btn.getAttribute('data-v');
    const id = btn && btn.getAttribute('data-id');
    switch (act) {
      case 'set-lang': C.setup.lang = v; C.lang = v; render(); break;
      case 'setup-next':
        if (C.setupStep === 0) {
          C.setup.name = (document.getElementById('setup-name') || {}).value || C.setup.name;
          C.setupStep = 1; C.setup.pin = ''; C.setup.pin2 = ''; C.setup.pin2phase = false;
        }
        render(); break;
      case 'setup-back': if (C.setupStep > 0) C.setupStep -= 1; render(); break;
      case 'pin-key': onPinKey(btn.getAttribute('data-k')); break;
      case 'toggle-tile': {
        const ix = C.setup.tiles.indexOf(id);
        if (ix >= 0) C.setup.tiles.splice(ix, 1); else C.setup.tiles.push(id);
        render(); break;
      }
      case 'set-demo': C.setup.demo = btn.getAttribute('data-v') === '1'; render(); break;
      case 'setup-finish': finishSetup(); break;
      case 'lock': doLock(); break;
      case 'nav': C.nav = v; C.sub = null; render(); break;
      case 'open-add': openAdd('expense'); break;
      case 'open-add-transfer': openAdd('transfer'); break;
      case 'close-add': C.view = 'main'; render(); break;
      case 'add-tab': C.addTab = v; C.selectedCat = null; C.padExpr = ''; render(); break;
      case 'cat': C.selectedCat = id; C.haptic(8); render(); break;
      case 'pad': onPad(btn.getAttribute('data-k')); break;
      case 'fav': C.padExpr = String(btn.getAttribute('data-n')); saveEntry(true); break;
      case 'quick': openAdd('expense', id); break;
      case 'repeat-last': repeatLast(); break;
      case 'open':
        C.sub = btn.getAttribute('data-sub');
        if (C.sub === 'searchpg') { C.sub = null; C.nav = 'reports'; }
        render(); break;
      case 'close-sub': C.sub = null; render(); break;
      case 'close-sheet': C.sheet = null; render(); break;
      case 'set-acc-chip': {
        if (C.accountId === id && String(id).indexOf('virt:') !== 0 && String(id).indexOf('loan:') !== 0) {
          renameAccountChip(id); break;
        }
        C.accountId = id;
        if (String(id).indexOf('virt:') !== 0 && String(id).indexOf('loan:') !== 0) {
          if (C.D()) C.D().settings.lastAccountId = id;
          C.persist();
        }
        if (String(id).indexOf('virt:udhaar') !== 0) C.personName = C.personName;
        render(); break;
      }
      case 'add-acc-chip': formAccountQuick(); break;
      case 'add-person-chip': addPersonChip(); break;
      case 'set-person': C.personName = btn.getAttribute('data-name') || ''; render(); break;
      case 'date-shift': {
        const n = parseInt(btn.getAttribute('data-n'), 10) || 0;
        C.dateISO = F.addDays(C.dateISO || F.istDateISO(), n);
        render(); break;
      }
      case 'time-shift': {
        C.timeHM = shiftTimeHM(C.timeHM, parseInt(btn.getAttribute('data-n'), 10) || 0);
        render(); break;
      }
      case 'pick-time': openTimeSheet(); break;
      case 'pick-date': openDateSheet(); break;
      case 'add-custom-cat': formCustomCat(); break;
      case 'pick-account': openAccountSheet(); break;
      case 'pick-tag': openTagSheet(); break;
      case 'set-acc': C.accountId = id; if (C.D()) C.D().settings.lastAccountId = id; C.persist(); C.sheet = null; render(); break;
      case 'set-from': C.accountId = id; render(); break;
      case 'set-to': C.toAccountId = id; render(); break;
      case 'set-tag': C.tag = btn.getAttribute('data-tag'); C.sheet = null; render(); break;
      case 'set-mode': C.mode = v; if (C.D()) C.D().settings.lastMode = v; C.persist(); break;
      case 'photo': {
        const p = document.getElementById('photo-in');
        if (p) p.click();
        break;
      }
      case 'voice-home': startVoice('home'); break;
      case 'voice-add': startVoice('add'); break;
      case 'edit-tx': startEdit(id); break;
      case 'del-tx': deleteTx(id); break;
      case 'undo': if (C.undo) C.undo(); C.toastMsg = null; C.undo = null; render(); break;
      case 'theme': C.D().settings.theme = v; C.persist(); render(); break;
      case 'set-lang-app': C.lang = v; C.D().settings.lang = v; C.persist(); render(); break;
      case 'toggle-haptic': C.D().settings.haptic = C.D().settings.haptic === false; C.persist(); render(); break;
      case 'save-fx':
        C.D().settings.usdRate = parseFloat((document.getElementById('usd-rate') || {}).value) || 83;
        C.persist(); showToast(t('saved')); break;
      case 'save-lock-mins':
        C.D().settings.lockMinutes = parseInt((document.getElementById('lock-mins') || {}).value, 10) || 5;
        C.persist(); showToast(t('saved')); break;
      case 'change-pin': changePin(); break;
      case 'toggle-q': {
        const cur = C.D().settings.quickTiles || [];
        const ix = cur.indexOf(id);
        if (ix >= 0) cur.splice(ix, 1); else { if (cur.length >= 8) cur.shift(); cur.push(id); }
        C.D().settings.quickTiles = cur; C.persist(); render(); break;
      }
      case 'toggle-demo': toggleDemo(); break;
      case 'delete-all':
        if (confirm(t('deleteWarn'))) {
          Store.wipeEverything().then(() => { C.view = 'setup'; C.setupStep = 0; render(); });
        }
        break;
      case 'do-export': doExport(); break;
      case 'do-csv': doCsv(); break;
      case 'do-print': doPrint(); break;
      case 'do-import': doImport(); break;
      case 'parse-sms': parseSmsUI(); break;
      case 'new-acc': formAccount(); break;
      case 'edit-acc': formAccount(id); break;
      case 'new-loan': formLoan(btn.getAttribute('data-kind')); break;
      case 'open-loan': C.loanDetailId = id; C.loanWhatIf = null; C.sub = 'loan'; render(); break;
      case 'del-loan': C.D().loans = C.D().loans.filter((l) => l.id !== id); C.persist(); C.sub = 'loans'; render(); break;
      case 'whatif': {
        const amt = parseFloat((document.getElementById('what-amt') || {}).value);
        if (!amt) { showToast(t('typeAmount')); break; }
        C.loanWhatIf = { amount: amt, mode: btn.getAttribute('data-mode') }; render(); break;
      }
      case 'add-pay': formPay(id); break;
      case 'new-budget': formBudget(); break;
      case 'new-goal': formGoal(); break;
      case 'add-goal-amt': formGoalAmt(id); break;
      case 'new-bill': formBill(); break;
      case 'pay-bill': payBill(id); break;
      case 'new-card': formCard(); break;
      case 'new-tag': formTag(); break;
      case 'new-inv': formInv(); break;
      case 'edit-inv': formInv(id); break;
      case 'new-split': formSplit(); break;
      default:
        if (window.__jebV2 && window.__jebV2.handle) window.__jebV2.handle(act, btn);
        break;
    }
  }

  function onPinKey(k) {
    if (C.view === 'setup') {
      const target = C.setup.pin2phase ? 'pin2' : 'pin';
      if (k === '←' || k === '⌫') C.setup[target] = C.setup[target].slice(0, -1);
      else if (k === '✓') {
        if (!C.setup.pin2phase) {
          if (C.setup.pin.length < 4) return C.haptic(30);
          C.setup.pin2phase = true; C.setup.pin2 = '';
        } else {
          if (C.setup.pin2 !== C.setup.pin) { C.setup.pin2 = ''; C.haptic(40); }
          else C.setupStep = 2;
        }
      } else if (/^\d$/.test(k) && C.setup[target].length < 6) C.setup[target] += k;
      render();
      return;
    }
    if (C.view === 'lock') {
      if (k === '←' || k === '⌫') C.pinBuf = C.pinBuf.slice(0, -1);
      else if (k === '✓') { tryUnlock(); return; }
      else if (/^\d$/.test(k) && C.pinBuf.length < 6) {
        C.pinBuf += k;
        if (C.pinBuf.length === 6) { render(); tryUnlock(); return; }
      }
      render();
    }
  }

  async function tryUnlock() {
    try {
      await Store.unlock(C.pinBuf);
      C.lang = (C.D().settings && C.D().settings.lang) || 'en';
      C.accountId = C.D().settings.lastAccountId || 'acc_cash';
      C.mode = C.D().settings.lastMode || 'upi';
      C.pinBuf = ''; C.failCount = 0;
      if (C.migrateVault) C.migrateVault();
      C.view = 'main'; C.nav = 'home';
      maybeNotifyDue();
      if (window.__jebV2 && window.__jebV2.afterUnlock) window.__jebV2.afterUnlock();
      render();
    } catch (e) {
      C.failCount += 1; C.pinBuf = ''; C.haptic(40); render();
    }
  }

  async function finishSetup() {
    const cash = parseFloat((document.getElementById('setup-cash') || {}).value || C.setup.cash || '0') || 0;
    C.lang = C.setup.lang;
    let vault = C.emptyVault({ lang: C.setup.lang, name: C.setup.name || 'Sohit', tiles: C.setup.tiles, demo: C.setup.demo });
    if (C.setup.demo) vault = C.sampleVault(vault);
    vault.accounts[0].opening = cash;
    vault.settings.lang = C.setup.lang;
    vault.settings.name = C.setup.name || 'Sohit';
    vault.settings.quickTiles = C.setup.tiles;
    try {
      await Store.create(C.setup.pin, vault);
      C.accountId = 'acc_cash';
      C.view = 'main'; C.nav = 'home';
      C.haptic(16);
      render();
    } catch (e) {
      alert('Could not create the vault.');
    }
  }

  function doLock() {
    if (C.D() && C.D().settings && C.D().settings.biometric && Store.key) {
      C.softLock = true;
      C.pinBuf = '';
      C.view = 'lock';
      render();
      return;
    }
    C.softLock = false;
    Store.lock();
    C.pinBuf = '';
    C.view = 'lock';
    render();
  }

  function openAdd(tab, cat) {
    C.addTab = tab || 'expense';
    C.selectedCat = cat || null;
    C.padExpr = '';
    C.note = '';
    C.photo = null;
    C.tag = '';
    C.dateISO = F.istDateISO();
    const nowp = F.istParts(new Date());
    C.timeHM = nowp.hour + ':' + nowp.minute;
    C.personName = '';
    C.accountId = (C.D().settings && C.D().settings.lastAccountId) || C.accountId || 'acc_cash';
    C.toAccountId = null;
    C.mode = (C.D().settings && C.D().settings.lastMode) || 'upi';
    C.editingId = null;
    C.mascotMood = 'peek';
    C.view = 'add';
    render();
  }

  function onPad(k) {
    if (k === '←' || k === '⌫') { C.padExpr = C.padExpr.slice(0, -1); render(); return; }
    if (k === '✓') { saveEntry(false); return; }
    if (k === 'copy') {
      const n = currentAmount();
      const s = String(n || C.padExpr || '');
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).catch(function(){});
      showToast(t('copyAmt') === 'copyAmt' ? 'Copied' : t('copyAmt'));
      return;
    }
    if (k === '+/−' || k === '+/-') {
      if (!C.padExpr) return;
      const n = F.evalPad(C.padExpr);
      if (!isNaN(n)) C.padExpr = String(F.round2(-n));
      render(); return;
    }
    if (k === t('today') || k === t('yesterday') || k === C.dateLabel() || k === 'Today') {
      openDateSheet(); return;
    }
    const ops = { '+': '+', '−': '-', '×': '*', '÷': '/', '-': '-', '*': '*', '/': '/' };
    if (ops[k]) {
      if (!C.padExpr) return;
      if (/[+\-*/]$/.test(C.padExpr)) C.padExpr = C.padExpr.slice(0, -1) + ops[k];
      else C.padExpr += ops[k];
      render(); return;
    }
    if (k === '.') {
      const last = C.padExpr.split(/[+\-*/]/).pop();
      if (last.indexOf('.') >= 0) return;
      C.padExpr += '.'; render(); return;
    }
    if (/^\d$/.test(k)) { C.padExpr += k; render(); }
  }

  function currentAmount() {
    if (!C.padExpr) return 0;
    const n = F.evalPad(C.padExpr);
    return isNaN(n) ? 0 : Math.abs(n);
  }

  async function saveEntry() {
    const amt = currentAmount();
    if (!amt) { C.haptic(30); showToast(t('typeAmount')); return; }
    const virt = String(C.accountId || '').indexOf('virt:') === 0 || String(C.accountId || '').indexOf('loan:') === 0;
    if (virt && !C.selectedCat) C.selectedCat = 'udhaar';
    if (C.addTab !== 'transfer' && !C.selectedCat) { C.haptic(30); showToast(t('pickCat')); return; }
    if (!C.accountId) { C.haptic(30); showToast(t('pickAcct')); return; }
    if (virt && String(C.accountId).indexOf('virt:udhaar') === 0 && !(C.personName || '').trim()) { C.haptic(30); showToast(t('pickPerson')); return; }
    if (C.addTab === 'transfer' && (!C.toAccountId || C.toAccountId === C.accountId)) { C.haptic(30); showToast(t('sameAcct')); return; }
    const noteNow = (document.getElementById('note-in') && document.getElementById('note-in').value) || C.note;
    let photoId = null;
    if (C.photo) { photoId = F.uid('ph'); C.D().photos[photoId] = C.photo; }
    const rec = {
      id: C.editingId || F.uid('tx'),
      type: C.addTab === 'transfer' ? 'transfer' : C.addTab,
      amount: F.round2(amt), currency: 'INR',
      accountId: C.accountId, toAccountId: C.addTab === 'transfer' ? C.toAccountId : undefined,
      categoryId: C.selectedCat || (C.addTab === 'transfer' ? 'transfer' : 'other'),
      mode: C.addTab === 'transfer' ? 'transfer' : C.mode,
      note: noteNow, date: C.dateISO, time: C.timeHM || '', tags: C.tag ? [C.tag] : [], photoId: photoId,
      person: C.personName || '', createdAt: new Date().toISOString()
    };
    if (!applyLedger(rec)) return;
    const prev = C.editingId ? (C.D().transactions || []).find((x) => x.id === C.editingId) : null;
    if (C.editingId) C.D().transactions = C.D().transactions.map((x) => x.id === C.editingId ? rec : x);
    else C.D().transactions.push(rec);
    C.D().settings.lastAccountId = C.accountId;
    C.D().settings.lastMode = C.mode;
    if (C.tag && C.D().tags.indexOf(C.tag) < 0) C.D().tags.push(C.tag);
    await C.persist();
    C.mascotMood = 'happy';
    C.haptic(18);
    const newId = rec.id;
    C.view = 'main'; C.nav = 'home'; C.sub = null;
    showToast(t('saved') + ' ' + F.inr(amt), function () {
      if (prev) C.D().transactions = C.D().transactions.map((x) => x.id === newId ? prev : x);
      else C.D().transactions = C.D().transactions.filter((x) => x.id !== newId);
      C.persist();
    });
    C.editingId = null;
  }

  function startEdit(id) {
    const x = (C.D().transactions || []).find((t0) => t0.id === id);
    if (!x) return;
    C.editingId = id;
    C.addTab = x.type === 'transfer' ? 'transfer' : x.type;
    C.selectedCat = x.categoryId;
    C.padExpr = String(x.amount);
    C.note = x.note || '';
    C.dateISO = x.date;
    C.timeHM = x.time || C.timeHM;
    C.personName = x.person || '';
    C.accountId = x.accountId;
    C.toAccountId = x.toAccountId;
    C.tag = (x.tags && x.tags[0]) || '';
    C.mode = x.mode || 'upi';
    C.view = 'add';
    render();
  }
  async function deleteTx(id) {
    const prev = (C.D().transactions || []).find((x) => x.id === id);
    C.D().transactions = C.D().transactions.filter((x) => x.id !== id);
    await C.persist();
    showToast(t('del'), function () { C.D().transactions.push(prev); C.persist(); });
  }
  function repeatLast() {
    const last = (C.D().transactions || []).filter((x) => x.type === 'expense').sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0];
    if (!last) return;
    openAdd('expense', last.categoryId);
    C.padExpr = String(last.amount);
    C.note = last.note || '';
    C.accountId = last.accountId;
    C.mode = last.mode || C.mode;
    render();
  }


  function shiftTimeHM(hm, minutes) {
    const p = String(hm || '00:00').split(':');
    let h = parseInt(p[0], 10) || 0, m = parseInt(p[1], 10) || 0;
    let tot = (h * 60 + m + minutes) % (24 * 60);
    if (tot < 0) tot += 24 * 60;
    return String(Math.floor(tot / 60)).padStart(2, '0') + ':' + String(tot % 60).padStart(2, '0');
  }
  function applyLedger(rec) {
    const acc = rec.accountId || '';
    if (acc === 'virt:udhaar_given' || acc === 'virt:udhaar_taken') {
      const person = (C.personName || rec.person || '').trim();
      if (!person) { showToast(t('pickPerson')); return false; }
      rec.person = person;
      rec.categoryId = rec.categoryId || (acc === 'virt:udhaar_given' ? 'udhaar' : 'udhaar');
      upsertUdhaar(acc === 'virt:udhaar_given' ? 'given' : 'taken', person, rec);
    } else if (acc.indexOf('loan:') === 0) {
      const lid = acc.slice(5);
      const ln = (C.D().loans || []).find((x) => x.id === lid);
      if (!ln) { showToast('Loan not found'); return false; }
      rec.person = ln.person;
      rec.loanId = lid;
      ln.payments = ln.payments || [];
      if (rec.type === 'expense') {
        ln.payments.push({ id: F.uid('p'), date: rec.date, amount: rec.amount, type: ln.kind === 'given' ? 'gave' : 'emi' });
      } else if (rec.type === 'income') {
        if (ln.kind === 'given') ln.payments.push({ id: F.uid('p'), date: rec.date, amount: rec.amount, type: 'repay' });
        else ln.principal = F.round2((Number(ln.principal) || 0) + rec.amount);
      }
    }
    return true;
  }
  function upsertUdhaar(kind, person, rec) {
    C.D().people = C.D().people || [];
    if (C.D().people.indexOf(person) < 0) C.D().people.push(person);
    let ln = (C.D().loans || []).find((x) => x.kind === kind && String(x.person || '').toLowerCase() === person.toLowerCase() && !x.sample);
    if (!ln) {
      ln = {
        id: F.uid('ln'), kind: kind, person: person, phone: '',
        principal: 0, rate: 0, interestType: 'simple', tenureMonths: 1,
        startDate: rec.date || F.istDateISO(), accountId: 'acc_cash', notes: '', payments: []
      };
      C.D().loans.push(ln);
    }
    rec.loanId = ln.id;
    ln.payments = ln.payments || [];
    /* given: expense = I gave more; income = they repaid me.
       taken: income = I borrowed more; expense = I repaid them. */
    const lending = (kind === 'given' && rec.type === 'expense') || (kind === 'taken' && rec.type === 'income');
    if (lending) {
      ln.principal = F.round2((Number(ln.principal) || 0) + rec.amount);
      ln.payments.push({ id: F.uid('p'), date: rec.date, amount: rec.amount, type: 'gave' });
    } else {
      ln.payments.push({ id: F.uid('p'), date: rec.date, amount: rec.amount, type: 'repay' });
    }
  }
  function formAccountQuick() {
    promptForm(t('addAccount'), [
      { id: 'name', label: t('account'), placeholder: 'HDFC / Cash / GPay' },
      { id: 'type', label: 'Type', type: 'select', value: 'bank', options: [
        { v: 'cash', l: t('cash') }, { v: 'savings', l: t('savings') }, { v: 'current', l: t('current') },
        { v: 'bank', l: t('bank') }, { v: 'card', l: t('card') }, { v: 'upi', l: t('upi') }, { v: 'wallet', l: t('wallet') }
      ] },
      { id: 'opening', label: t('opening'), inputmode: 'decimal', value: '0' },
      { id: 'last4', label: 'Last 4 digits', inputmode: 'numeric', value: '' }
    ], (v) => {
      const acc = { id: F.uid('acc'), name: v.name || 'Account', type: v.type || 'bank', currency: 'INR', opening: parseFloat(v.opening) || 0, last4: String(v.last4 || '').replace(/\D/g, '').slice(-4), bankName: '' };
      C.D().accounts.push(acc);
      C.accountId = acc.id;
      C.D().settings.lastAccountId = acc.id;
      C.persist(); render();
    });
  }
  function renameAccountChip(id) {
    const a = (C.D().accounts || []).find((x) => x.id === id);
    if (!a) return;
    promptForm(t('renameAcc'), [
      { id: 'name', label: t('account'), value: a.name }
    ], (v) => {
      if (v.name) a.name = v.name;
      C.persist(); render();
    });
  }
  function addPersonChip() {
    promptForm(t('addPerson'), [
      { id: 'name', label: t('person'), placeholder: 'Ramesh' },
      { id: 'phone', label: t('phone'), inputmode: 'tel' }
    ], (v) => {
      const name = (v.name || '').trim();
      if (!name) return;
      C.D().people = C.D().people || [];
      if (C.D().people.indexOf(name) < 0) C.D().people.push(name);
      C.personName = name;
      C.persist(); render();
    });
  }
  function formCustomCat() {
    promptForm(t('categories') === 'categories' ? 'New category' : t('categories'), [
      { id: 'en', label: 'Name', placeholder: 'Snacks' },
      { id: 'kind', label: 'Type', type: 'select', value: C.addTab === 'income' ? 'income' : 'expense', options: [
        { v: 'expense', l: t('expense') }, { v: 'income', l: t('incomeTab') }
      ] }
    ], (v) => {
      if (!v.en) return;
      const id = 'c_' + F.uid('c').slice(-6);
      C.D().customCats = C.D().customCats || [];
      C.D().customCats.push({ id: id, en: v.en, hi: v.en, kind: v.kind || 'expense', icon: 'other' });
      C.selectedCat = id;
      C.persist(); render();
    });
  }
  function openTimeSheet() {
    C.sheet = {
      html: '<h3>Time</h3><div class="field"><input id="tm-pick" type="time" value="' + esc(C.timeHM || '12:00') + '"></div>' +
        '<button class="btn-primary" id="tm-go">' + t('done') + '</button>'
    };
    render();
    const g = document.getElementById('tm-go');
    if (g) g.onclick = () => { C.timeHM = (document.getElementById('tm-pick') || {}).value || C.timeHM; C.sheet = null; render(); };
  }

  function openAccountSheet() {
    const rows = (C.D().accounts || []).map((a) =>
      '<button class="account" data-act="set-acc" data-id="' + a.id + '"><div class="c">' + Ico.iconHtml('accounts') + '</div><div><b>' + esc(a.name) + '</b><span>' + F.inr(C.accountBalance(a.id)) + '</span></div></button>'
    ).join('');
    const modes = ['cash', 'upi', 'card', 'bank'].map((m) =>
      '<button class="chip-lg' + (C.mode === m ? ' on' : '') + '" data-act="set-mode" data-v="' + m + '">' + t(m) + '</button>'
    ).join('');
    C.sheet = { html: '<h3>' + t('account') + '</h3>' + rows + '<div class="section-h"><h3>' + t('mode') + '</h3></div><div class="lang-row">' + modes + '</div>' };
    render();
  }
  function openTagSheet() {
    const tags = C.D().tags || [];
    C.sheet = {
      html: '<h3>' + t('tag') + '</h3>' +
        tags.map((tg) => '<button class="chip-lg" data-act="set-tag" data-tag="' + esc(tg) + '">' + esc(tg) + '</button> ').join('') +
        '<div class="field" style="margin-top:10px"><input id="new-tag-in" placeholder="' + t('addTag') + '"></div>' +
        '<button class="btn-primary" id="add-tag-go">' + t('add') + '</button>'
    };
    render();
    const go = document.getElementById('add-tag-go');
    if (go) go.addEventListener('click', () => {
      const val = ((document.getElementById('new-tag-in') || {}).value || '').trim();
      if (!val) return;
      C.tag = val;
      if (C.D().tags.indexOf(val) < 0) C.D().tags.push(val);
      C.persist(); C.sheet = null; render();
    });
  }
  function openDateSheet() {
    C.sheet = {
      html: '<h3>' + t('pickDate') + '</h3>' +
        '<div class="lang-row"><button class="chip-lg" id="dt-today">' + t('today') + '</button>' +
        '<button class="chip-lg" id="dt-yday">' + t('yesterdayBtn') + '</button></div>' +
        '<div class="field" style="margin-top:10px"><input type="date" id="dt-pick" value="' + C.dateISO + '"></div>' +
        '<button class="btn-primary" id="dt-go">' + t('done') + '</button>'
    };
    render();
    const setD = (d) => { C.dateISO = d; C.sheet = null; render(); };
    const t1 = document.getElementById('dt-today'); if (t1) t1.onclick = () => setD(F.istDateISO());
    const t2 = document.getElementById('dt-yday'); if (t2) t2.onclick = () => setD(C.yesterdayISO());
    const g = document.getElementById('dt-go'); if (g) g.onclick = () => setD((document.getElementById('dt-pick') || {}).value || C.dateISO);
  }

  function onPhoto(ev) {
    const f = ev.target.files && ev.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const cnv = document.createElement('canvas');
        const max = 900;
        let w = img.width, h = img.height;
        if (w > max) { h = h * max / w; w = max; }
        cnv.width = w; cnv.height = h;
        cnv.getContext('2d').drawImage(img, 0, 0, w, h);
        C.photo = cnv.toDataURL('image/jpeg', 0.72);
        showToast(t('photo'));
      };
      img.src = r.result;
    };
    r.readAsDataURL(f);
  }

  function bindSwipe(el) {
    el.querySelectorAll('.txn[data-swipe]').forEach((row) => {
      let x0 = 0, cur = 0, active = false;
      row.addEventListener('touchstart', (e) => { active = true; x0 = e.touches[0].clientX; }, { passive: true });
      row.addEventListener('touchmove', (e) => {
        if (!active) return;
        cur = e.touches[0].clientX - x0;
        if (cur > 0) cur = 0;
        if (cur < -160) cur = -160;
        row.style.transform = 'translateX(' + cur + 'px)';
      }, { passive: true });
      row.addEventListener('touchend', () => {
        active = false;
        const open = cur < -70;
        row.style.transform = open ? 'translateX(-144px)' : 'translateX(0)';
        cur = open ? -144 : 0;
      });
    });
  }

  function startVoice(where) {
    window.__jebOnVoice = function (text, err) {
      if (err || !text) { showToast(t('noMic')); return; }
      const p = F.parseVoice(text);
      if (where === 'add' || C.view === 'add') {
        if (p.amount) C.padExpr = String(p.amount);
        if (p.note) C.note = p.note;
        if (p.categoryKey) {
          const c = Ico.CATEGORIES.find((x) => x.id === p.categoryKey);
          if (c) C.selectedCat = c.id;
        }
        C.mascotMood = 'wink';
        render();
        if (p.amount && C.selectedCat) saveEntry(true);
        return;
      }
      if (p.amount && p.categoryKey) {
        openAdd('expense', p.categoryKey);
        C.padExpr = String(p.amount);
        C.note = p.note || text;
        render();
        saveEntry(true);
      } else {
        openAdd('expense', p.categoryKey || null);
        if (p.amount) C.padExpr = String(p.amount);
        C.note = p.note || text;
        render();
      }
    };
    if (window.JebNative && window.JebNative.startVoice) {
      window.JebNative.startVoice(C.lang === 'hi' ? 'hi-IN' : 'en-IN');
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { showToast(t('noMic')); return; }
    const rec = new SR();
    rec.lang = C.lang === 'hi' ? 'hi-IN' : 'en-IN';
    rec.onresult = (e) => window.__jebOnVoice(e.results[0][0].transcript, null);
    rec.onerror = () => window.__jebOnVoice(null, 'err');
    rec.start();
  }

  function promptForm(title, fields, onOk) {
    const html = '<h3>' + title + '</h3>' + fields.map((f) =>
      '<div class="field"><label>' + esc(f.label) + '</label>' +
      (f.type === 'select' ? '<select id="' + f.id + '">' + f.options.map((o) => '<option value="' + esc(o.v) + '"' + (o.v === f.value ? ' selected' : '') + '>' + esc(o.l) + '</option>').join('') + '</select>'
        : '<input id="' + f.id + '" ' + (f.inputmode ? 'inputmode="' + f.inputmode + '"' : '') + (f.type === 'date' ? 'type="date"' : '') + ' value="' + esc(f.value || '') + '" placeholder="' + esc(f.placeholder || '') + '">') +
      '</div>'
    ).join('') + '<button class="btn-primary" id="form-ok">' + t('save') + '</button>';
    C.sheet = { html: html };
    render();
    const go = document.getElementById('form-ok');
    if (go) go.addEventListener('click', () => {
      const vals = {};
      fields.forEach((f) => { vals[f.id] = (document.getElementById(f.id) || {}).value; });
      C.sheet = null;
      onOk(vals);
    });
  }
  function formAccount(id) {
    const a = id && (C.D().accounts || []).find((x) => x.id === id);
    promptForm(t('addAccount'), [
      { id: 'name', label: t('account'), value: a ? a.name : '' },
      { id: 'type', label: 'Type', type: 'select', value: a ? a.type : 'bank', options: [
        { v: 'cash', l: t('cash') }, { v: 'savings', l: t('savings') }, { v: 'current', l: t('current') },
        { v: 'bank', l: t('bank') }, { v: 'card', l: t('card') }, { v: 'upi', l: t('upi') }, { v: 'wallet', l: t('wallet') }
      ] },
      { id: 'currency', label: t('currencies'), type: 'select', value: a ? a.currency : 'INR', options: [{ v: 'INR', l: 'INR' }, { v: 'USD', l: 'USD' }] },
      { id: 'opening', label: t('opening'), inputmode: 'decimal', value: a ? a.opening : '0' },
      { id: 'last4', label: 'Last 4 digits', inputmode: 'numeric', value: a ? (a.last4 || '') : '' },
      { id: 'bankName', label: 'Bank name', value: a ? (a.bankName || '') : '' }
    ], (v) => {
      const last4 = String(v.last4 || '').replace(/\D/g, '').slice(-4);
      if (a) { a.name = v.name; a.type = v.type; a.currency = v.currency; a.opening = parseFloat(v.opening) || 0; a.last4 = last4; a.bankName = v.bankName || a.bankName || ''; }
      else C.D().accounts.push({ id: F.uid('acc'), name: v.name || 'Account', type: v.type, currency: v.currency, opening: parseFloat(v.opening) || 0, last4: last4, bankName: v.bankName || '' });
      C.persist(); render();
    });
  }
  function formLoan(kind) {
    promptForm(kind === 'given' ? t('given') : (kind === 'taken' ? t('taken') : t('bankLoan')), [
      { id: 'person', label: t('person'), placeholder: 'HDFC / Ramesh' },
      { id: 'phone', label: t('phone'), inputmode: 'tel' },
      { id: 'principal', label: t('principal'), inputmode: 'decimal' },
      { id: 'rate', label: t('rate'), inputmode: 'decimal', value: '10' },
      { id: 'interestType', label: 'Type', type: 'select', value: 'reducing', options: [{ v: 'reducing', l: t('reducing') }, { v: 'simple', l: t('simple') }, { v: 'compound', l: t('compound') }] },
      { id: 'tenureMonths', label: t('tenure'), inputmode: 'numeric', value: '12' },
      { id: 'startDate', label: t('today'), type: 'date', value: F.istDateISO() }
    ], (v) => {
      C.D().loans.push({
        id: F.uid('ln'), kind: kind || 'bank', person: v.person, phone: v.phone,
        principal: parseFloat(v.principal) || 0, rate: parseFloat(v.rate) || 0,
        interestType: v.interestType, tenureMonths: parseInt(v.tenureMonths, 10) || 12,
        startDate: v.startDate || F.istDateISO(), accountId: C.accountId, notes: '', payments: []
      });
      C.persist(); render();
    });
  }
  function formPay(loanId) {
    promptForm(t('pay'), [
      { id: 'amount', label: t('splitAmt'), inputmode: 'decimal' },
      { id: 'date', label: t('today'), type: 'date', value: F.istDateISO() },
      { id: 'type', label: 'Type', type: 'select', value: 'emi', options: [{ v: 'emi', l: 'EMI' }, { v: 'prepay', l: t('prepay') }] }
    ], (v) => {
      const ln = C.D().loans.find((l) => l.id === loanId);
      if (!ln) return;
      ln.payments = ln.payments || [];
      ln.payments.push({ id: F.uid('p'), date: v.date, amount: parseFloat(v.amount) || 0, type: v.type });
      C.persist(); render();
    });
  }
  function formBudget() {
    const opts = Ico.CATEGORIES.filter((c) => c.kind === 'expense').map((c) => ({ v: c.id, l: catName(c) }));
    promptForm(t('budget'), [
      { id: 'categoryId', label: t('categories'), type: 'select', options: opts },
      { id: 'amount', label: t('budgetOf'), inputmode: 'decimal' }
    ], (v) => {
      C.D().budgets.push({ id: F.uid('bd'), categoryId: v.categoryId, amount: parseFloat(v.amount) || 0, period: 'monthly' });
      C.persist(); render();
    });
  }
  function formGoal() {
    promptForm(t('savings'), [
      { id: 'name', label: t('name') },
      { id: 'target', label: t('target'), inputmode: 'decimal' },
      { id: 'current', label: t('current'), inputmode: 'decimal', value: '0' },
      { id: 'deadline', label: t('deadline'), type: 'date' }
    ], (v) => {
      C.D().goals.push({ id: F.uid('gl'), name: v.name, target: parseFloat(v.target) || 0, current: parseFloat(v.current) || 0, deadline: v.deadline });
      C.persist(); render();
    });
  }
  function formGoalAmt(id) {
    promptForm(t('save'), [{ id: 'amount', label: t('splitAmt'), inputmode: 'decimal' }], (v) => {
      const g = C.D().goals.find((x) => x.id === id);
      if (g) g.current = F.round2((Number(g.current) || 0) + (parseFloat(v.amount) || 0));
      C.persist(); render();
    });
  }
  function formBill() {
    const opts = Ico.CATEGORIES.filter((c) => c.kind === 'expense').map((c) => ({ v: c.id, l: catName(c) }));
    promptForm(t('recurring'), [
      { id: 'name', label: t('name') },
      { id: 'amount', label: t('splitAmt'), inputmode: 'decimal' },
      { id: 'categoryId', label: t('categories'), type: 'select', options: opts },
      { id: 'cycle', label: t('cycle'), type: 'select', value: 'monthly', options: [{ v: 'monthly', l: t('monthly') }, { v: 'weekly', l: t('weekly') }, { v: 'yearly', l: t('yearly') }] },
      { id: 'nextDue', label: t('nextDue'), type: 'date', value: F.istDateISO() }
    ], (v) => {
      C.D().bills.push({ id: F.uid('bl'), name: v.name, amount: parseFloat(v.amount) || 0, accountId: C.accountId, categoryId: v.categoryId, cycle: v.cycle, nextDue: v.nextDue, remindDays: 2 });
      C.persist(); render();
    });
  }
  function payBill(id) {
    const b = C.D().bills.find((x) => x.id === id);
    if (!b) return;
    C.D().transactions.push({
      id: F.uid('tx'), type: 'expense', amount: b.amount, currency: 'INR', accountId: b.accountId || C.accountId,
      categoryId: b.categoryId, mode: C.mode, note: b.name, date: F.istDateISO(), tags: [], createdAt: new Date().toISOString()
    });
    if (b.cycle === 'weekly') {
      const p = (b.nextDue || F.istDateISO()).split('-').map(Number);
      const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + 7));
      b.nextDue = d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
    } else if (b.cycle === 'yearly') b.nextDue = F.addMonths(b.nextDue || F.istDateISO(), 12);
    else b.nextDue = F.addMonths(b.nextDue || F.istDateISO(), 1);
    C.persist(); showToast(t('saved') + ' ' + F.inr(b.amount));
  }
  function formCard() {
    promptForm(t('cards'), [
      { id: 'name', label: t('name') },
      { id: 'limit', label: t('limit'), inputmode: 'decimal' },
      { id: 'statementDay', label: t('statementDay'), inputmode: 'numeric', value: '1' },
      { id: 'dueDay', label: t('dueDay'), inputmode: 'numeric', value: '15' }
    ], (v) => {
      C.D().cards.push({ id: F.uid('cd'), name: v.name, limit: parseFloat(v.limit) || 0, statementDay: parseInt(v.statementDay, 10) || 1, dueDay: parseInt(v.dueDay, 10) || 15, accountId: 'acc_card' });
      C.persist(); render();
    });
  }
  function formTag() {
    promptForm(t('addTag'), [{ id: 'tag', label: t('tag') }], (v) => {
      if (v.tag && C.D().tags.indexOf(v.tag) < 0) C.D().tags.push(v.tag);
      C.persist(); render();
    });
  }
  function formInv(id) {
    const inv = id && C.D().investments.find((x) => x.id === id);
    promptForm(t('invest'), [
      { id: 'name', label: t('name'), value: inv ? inv.name : '' },
      { id: 'platform', label: t('platform'), type: 'select', value: inv ? inv.platform : 'zerodha', options: [{ v: 'zerodha', l: 'Zerodha' }, { v: 'groww', l: 'Groww' }, { v: 'vested', l: 'Vested' }, { v: 'other', l: 'Other' }] },
      { id: 'currency', label: t('currencies'), type: 'select', value: inv ? inv.currency : 'INR', options: [{ v: 'INR', l: 'INR' }, { v: 'USD', l: 'USD' }] },
      { id: 'value', label: t('value'), inputmode: 'decimal', value: inv ? inv.value : '' },
      { id: 'asOf', label: t('asOf'), type: 'date', value: inv ? inv.asOf : F.istDateISO() }
    ], (v) => {
      const rec = { id: inv ? inv.id : F.uid('inv'), name: v.name, platform: v.platform, currency: v.currency, value: parseFloat(v.value) || 0, asOf: v.asOf };
      if (inv) Object.assign(inv, rec); else C.D().investments.push(rec);
      C.persist(); render();
    });
  }
  function formSplit() {
    promptForm(t('split'), [
      { id: 'title', label: t('name'), placeholder: 'Goa trip' },
      { id: 'people', label: t('friends'), placeholder: 'Amit, Neha' },
      { id: 'amount', label: t('splitAmt'), inputmode: 'decimal' }
    ], (v) => {
      const people = (v.people || '').split(',').map((s) => s.trim()).filter(Boolean);
      const amt = parseFloat(v.amount) || 0;
      const share = people.length ? F.round2(amt / (people.length + 1)) : amt;
      C.D().splits.push({ id: F.uid('sp'), title: v.title, people: people, amount: amt, share: share, created: F.istDateISO() });
      C.persist(); render();
    });
  }

  function parseSmsUI() {
    const text = (document.getElementById('sms-in') || {}).value || '';
    const p = F.parseSms(text);
    if (!p.amount) { showToast(t('typeAmount')); return; }
    openAdd(p.type === 'income' ? 'income' : 'expense', p.categoryKey || null);
    C.padExpr = String(p.amount);
    C.note = p.merchant || p.note;
    if (p.date) C.dateISO = p.date;
    render();
  }

  async function doExport() {
    const json = await Store.exportFile();
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'jebkhata-backup-' + F.istDateISO() + '.jebkhata';
    a.click();
  }
  function doCsv() {
    const rows = [['date', 'type', 'amount', 'category', 'account', 'mode', 'note', 'tags']];
    (C.D().transactions || []).forEach((x) => {
      rows.push([x.date, x.type, x.amount, x.categoryId, x.accountId, x.mode, (x.note || '').replace(/,/g, ' '), (x.tags || []).join('|')]);
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' }));
    a.download = 'jebkhata-' + F.istDateISO() + '.csv';
    a.click();
  }
  function doPrint() {
    const tot = C.monthTotals();
    const w = window.open('', '_blank');
    w.document.write('<html><head><title>Jebkhata ' + C.monthKey() + '</title><style>body{font-family:sans-serif;padding:24px}td,th{padding:6px;border-bottom:1px solid #ddd;text-align:left}</style></head><body>');
    w.document.write('<h1>Jebkhata — ' + C.helloName() + '</h1><p>' + C.monthKey() + ' · ' + t('spent') + ' ' + F.inr(tot.spent) + ' · ' + t('income') + ' ' + F.inr(tot.income) + '</p>');
    w.document.write('<table><tr><th>Date</th><th>Type</th><th>Category</th><th>Note</th><th>Amount</th></tr>');
    (C.D().transactions || []).filter((x) => (x.date || '').slice(0, 7) === C.monthKey()).forEach((x) => {
      w.document.write('<tr><td>' + esc(x.date) + '</td><td>' + esc(x.type) + '</td><td>' + esc(catName(x.categoryId)) + '</td><td>' + esc(x.note) + '</td><td>' + F.inr(x.amount) + '</td></tr>');
    });
    w.document.write('</table><p style="margin-top:24px;color:#666;font-size:12px">Jebkhata private report · IST</p></body></html>');
    w.document.close(); w.focus(); w.print();
  }
  async function doImport() {
    const f = document.getElementById('import-file');
    const pin = (document.getElementById('import-pin') || {}).value;
    if (!f || !f.files || !f.files[0] || !pin) return;
    const text = await f.files[0].text();
    try {
      await Store.importFile(text, pin);
      C.lang = C.D().settings.lang || 'en';
      C.view = 'main'; C.nav = 'home'; C.sub = null;
      showToast(t('saved'));
    } catch (e) {
      showToast(t('wrongPin'));
    }
  }
  async function changePin() {
    const oldP = (document.getElementById('old-pin') || {}).value;
    const newP = (document.getElementById('new-pin') || {}).value;
    if (!oldP || !newP || newP.length < 4) return;
    try { await Store.changeSecret(oldP, newP); showToast(t('saved')); }
    catch (e) { showToast(t('wrongPin')); }
  }
  async function toggleDemo() {
    if (C.D().meta.demo) {
      ['transactions', 'loans', 'bills', 'budgets', 'goals', 'investments', 'cards'].forEach((k) => {
        C.D()[k] = (C.D()[k] || []).filter((x) => !x.sample);
      });
      C.D().meta.demo = false;
    } else {
      const mixed = C.sampleVault(JSON.parse(JSON.stringify(C.D())));
      ['transactions', 'loans', 'bills', 'budgets', 'goals', 'investments', 'cards'].forEach((k) => {
        const extra = (mixed[k] || []).filter((x) => x.sample);
        C.D()[k] = (C.D()[k] || []).concat(extra);
      });
      C.D().meta.demo = true;
    }
    await C.persist(); render();
  }

  function maybeNotifyDue() {
    const today = F.istDateISO();
    const due = [];
    C.upcomingEmis().forEach((e) => { if (e.next && F.daysBetween(today, e.next) <= 2) due.push('EMI ' + F.inr(e.emi) + ' · ' + e.next); });
    C.upcomingBills().forEach((b) => { if (b.due && F.daysBetween(today, b.due) <= 2) due.push(b.bill.name); });
    if (due.length && 'Notification' in window) {
      if (Notification.permission === 'default') { try { Notification.requestPermission(); } catch (e) {} }
      if (Notification.permission === 'granted') {
        try { new Notification('Jebkhata', { body: due.join(', ') }); } catch (e) {}
      }
    }
    if (due.length && !maybeNotifyDue._did) {
      maybeNotifyDue._did = true;
      setTimeout(() => showToast(due[0], null, 4000), 600);
    }
  }

  document.addEventListener('keydown', (e) => {
    if (C.view === 'lock' || C.view === 'setup') return;
    if (!Store.data) return;
    if (e.key === 'Escape') {
      if (C.sheet) { C.sheet = null; render(); }
      else if (C.view === 'add') { C.view = 'main'; render(); }
      else if (C.sub) { C.sub = null; render(); }
      return;
    }
    if (C.view === 'add') {
      if (e.key === 'Enter') { e.preventDefault(); saveEntry(false); }
      return;
    }
    const tagN = (e.target && e.target.tagName) || '';
    if (tagN === 'INPUT' || tagN === 'TEXTAREA' || tagN === 'SELECT') return;
    if (e.key === 'n' || e.key === 'N' || e.key === '+') { e.preventDefault(); openAdd('expense'); }
    if (e.key === '/') { e.preventDefault(); C.nav = 'reports'; C.sub = null; render(); setTimeout(() => { const s = document.getElementById('search-in'); if (s) s.focus(); }, 50); }
    if (e.key === 'l' || e.key === 'L') { e.preventDefault(); doLock(); }
    if (e.key === '?') { showToast('N add · / search · L lock · Esc close'); }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) C.lastActive = Date.now();
    else {
      const mins = (C.D() && C.D().settings && C.D().settings.lockMinutes) || 5;
      if (Store.data && Date.now() - C.lastActive > mins * 60 * 1000) doLock();
    }
  });

  async function boot() {
    const has = await Store.hasVault();
    if (!has) { C.view = 'setup'; C.setupStep = 0; render(); return; }
    C.view = 'lock'; render();
  }

  window.JebApp = {
    t: t, F: F, Store: Store, boot: boot, render: render, openAdd: openAdd, saveEntry: saveEntry,
    monthTotals: C.monthTotals, loanOutstanding: C.loanOutstanding, netWorth: C.netWorth,
    parseVoice: F.parseVoice, parseSms: F.parseSms, emi: F.emi, amortize: F.amortize,
    get data() { return Store.data; },
    get lang() { return C.lang; },
    setLang: (l) => { C.lang = l; },
    _state: () => ({ view: C.view, nav: C.nav, sub: C.sub, padExpr: C.padExpr, selectedCat: C.selectedCat, dateISO: C.dateISO }),
    _set: (k, v) => { C[k] = v; },
    emptyVault: C.emptyVault, sampleVault: C.sampleVault, currentAmount: currentAmount, startVoice: startVoice, showToast: showToast
  };

  document.addEventListener('DOMContentLoaded', function () { if (window.__JEB_SKIP_BOOT) return; boot(); });
})();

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
