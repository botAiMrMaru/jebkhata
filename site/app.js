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
  let dateISO = F.istDateISO();
  let accountId = null;
  let toAccountId = null;
  let tag = '';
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
      meta: { created: new Date().toISOString(), updated: new Date().toISOString(), demo: !!extra.demo, v: 1 },
      settings: {
        lang: extra.lang || 'en', theme: 'dark', name: extra.name || 'Sohit',
        lastAccountId: 'acc_cash', lastMode: 'upi', usdRate: 83,
        quickTiles: extra.tiles || ['chai', 'petrol', 'kirana', 'auto', 'recharge', 'food'],
        lockMinutes: 5, haptic: true, defaultCurrency: 'INR'
      },
      accounts: defaultAccounts(),
      customCats: [], transactions: [], budgets: [], bills: [], loans: [],
      cards: [], goals: [], investments: [], people: [], splits: [], tags: [], photos: {}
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
    get accountId() { return accountId; }, set accountId(v) { accountId = v; },
    get toAccountId() { return toAccountId; }, set toAccountId(v) { toAccountId = v; },
    get tag() { return tag; }, set tag(v) { tag = v; },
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
    D, haptic, themeApply, persist, emptyVault, sampleVault,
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
      ['1', 'k1'], ['2', 'k2'], ['3', 'k3'], ['←', 'kb'],
      ['4', 'k4'], ['5', 'k5'], ['6', 'k6'], ['+', 'kp op'], ['×', 'kx op'],
      ['7', 'k7'], ['8', 'k8'], ['9', 'k9'], ['−', 'km op'], ['÷', 'kd op'],
      ['.', 'kdot'], ['0', 'k0'], [C.dateLabel(), 'ktoday'], ['✓', 'kgo']
    ];
    return keys.map((k) => '<button class="' + k[1] + '" data-act="pad" data-k="' + esc(k[0]) + '">' + (k[0] === '✓' ? '<span style="font-size:26px">✓</span>' : esc(k[0])) + '</button>').join('');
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

  function renderAdd() {
    const cats = Ico.CATEGORIES.filter((c) => {
      if (C.addTab === 'income') return c.kind === 'income';
      if (C.addTab === 'transfer') return false;
      return c.kind === 'expense';
    }).concat(C.D().customCats || []);
    const acc = (C.D().accounts || []).find((a) => a.id === C.accountId);
    const accLabel = acc ? (C.lang === 'hi' && acc.nameHi ? acc.nameHi : acc.name) : t('selectAccount');
    let pretty = C.padExpr || '0';
    if (C.padExpr && !/[+\-×÷*/]$/.test(C.padExpr)) {
      const n = F.evalPad(C.padExpr);
      if (!isNaN(n)) pretty = F.inr(n, false);
    }
    const fav = favAmounts(C.selectedCat);
    const favHtml = fav.length ? '<div class="favs">' + fav.map((n) => '<button data-act="fav" data-n="' + n + '">' + F.inr(n) + '</button>').join('') + '</div>' : '';
    let grid = '';
    if (C.addTab === 'transfer') {
      grid = '<div style="padding:8px">' + (C.D().accounts || []).map((a) =>
        '<button class="account" data-act="set-from" data-id="' + a.id + '"><div class="c">' + Ico.iconHtml('accounts') + '</div><div><b>' + esc(a.name) + '</b><span>' + F.inr(C.accountBalance(a.id)) + '</span></div>' +
        (C.accountId === a.id ? '<span class="badge">' + t('from') + '</span>' : '') + '</button>' +
        '<button class="account" data-act="set-to" data-id="' + a.id + '"><div class="c">' + Ico.iconHtml('accounts') + '</div><div><b>' + esc(a.name) + '</b><span>' + F.inr(C.accountBalance(a.id)) + '</span></div>' +
        (C.toAccountId === a.id ? '<span class="badge">' + t('to') + '</span>' : '') + '</button>'
      ).join('') + '</div>';
    } else {
      grid = '<div class="cat-grid">' + cats.map((c) =>
        '<button class="cat' + (C.selectedCat === c.id ? ' on' : '') + '" data-act="cat" data-id="' + c.id + '"><div class="c">' + Ico.iconHtml(c.icon || c.id) + '</div><span>' + esc(catName(c)) + '</span></button>'
      ).join('') + '</div>';
    }
    return '<div class="add">' +
      '<div class="add-top"><button class="x" data-act="close-add">×</button>' +
      '<button class="acct-chip' + (acc ? '' : ' need') + '" data-act="pick-account">' + esc(accLabel) + '</button></div>' +
      '<div class="tabs">' +
      '<button class="' + (C.addTab === 'expense' ? 'on' : '') + '" data-act="add-tab" data-v="expense">' + t('expense') + '</button>' +
      '<button class="' + (C.addTab === 'income' ? 'on' : '') + '" data-act="add-tab" data-v="income">' + t('incomeTab') + '</button>' +
      '<button class="' + (C.addTab === 'transfer' ? 'on' : '') + '" data-act="add-tab" data-v="transfer">' + t('transfer') + '</button></div>' +
      '<div class="cat-scroll">' + grid + '</div>' +
      '<div class="pad-wrap">' +
      '<div class="chips-over">' +
      '<button class="pill-btn" data-act="pick-account">' + esc(accLabel) + '</button>' +
      '<button class="tag-btn" data-act="pick-tag">' + Ico.iconHtml('tags') + '</button>' +
      (C.tag ? '<span class="pill-btn" style="background:var(--card);color:var(--ink)">' + esc(C.tag) + '</span>' : '') +
      '</div>' +
      Ico.mascotHtml(C.mascotMood, 'mascot-peek') +
      '<div class="amt-row"><div class="tools">' +
      '<button data-act="photo" title="' + t('photo') + '">' + Ico.iconHtml('camera') + '</button>' +
      '<button data-act="voice-add" title="' + t('speak') + '">' + Ico.iconHtml('voice') + '</button></div>' +
      '<input class="note-in" id="note-in" placeholder="' + t('addNote') + '" value="' + esc(C.note) + '">' +
      '<div class="amt-box"><div class="n">' + pretty + '</div><div class="c">' + t('inr') + '</div></div></div>' +
      favHtml +
      '<input id="photo-in" type="file" accept="image/*" capture="environment" class="hidden">' +
      '<div class="pad">' + padButtons(false) + '</div></div></div>';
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
      '<div><button class="icon-btn" data-act="open" data-sub="export">' + Ico.iconHtml('export') + '</button></div></div>' +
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
      '<div><b>' + esc(C.lang === 'hi' && a.nameHi ? a.nameHi : a.name) + '</b><span>' + esc((a.currency || 'INR') + ' · ' + a.type) + '</span></div>' +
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
    const rows = (C.D().cards || []).map((c) =>
      '<div class="list-card"><div class="row-between"><h4>' + esc(c.name) + (c.sample ? ' <span class="badge">' + t('demoBadge') + '</span>' : '') + '</h4><b>' + F.inr(c.limit) + '</b></div>' +
      '<p>' + t('statementDay') + ' ' + c.statementDay + ' · ' + t('dueDay') + ' ' + c.dueDay + '</p></div>'
    ).join('');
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
      '<button class="btn-ghost" data-act="save-lock-mins">' + t('save') + '</button>';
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
      searchIn.addEventListener('input', () => { C.searchQ = searchIn.value; });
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
      default: break;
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
      C.view = 'main'; C.nav = 'home';
      maybeNotifyDue();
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
    if (C.addTab !== 'transfer' && !C.selectedCat) { C.haptic(30); showToast(t('pickCat')); return; }
    if (!C.accountId) { C.haptic(30); showToast(t('pickAcct')); return; }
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
      note: noteNow, date: C.dateISO, tags: C.tag ? [C.tag] : [], photoId: photoId,
      createdAt: new Date().toISOString()
    };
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
      { id: 'type', label: 'Type', type: 'select', value: a ? a.type : 'bank', options: [{ v: 'cash', l: t('cash') }, { v: 'upi', l: t('upi') }, { v: 'bank', l: t('bank') }, { v: 'card', l: t('card') }] },
      { id: 'currency', label: t('currencies'), type: 'select', value: a ? a.currency : 'INR', options: [{ v: 'INR', l: 'INR' }, { v: 'USD', l: 'USD' }] },
      { id: 'opening', label: t('opening'), inputmode: 'decimal', value: a ? a.opening : '0' }
    ], (v) => {
      if (a) { a.name = v.name; a.type = v.type; a.currency = v.currency; a.opening = parseFloat(v.opening) || 0; }
      else C.D().accounts.push({ id: F.uid('acc'), name: v.name || 'Account', type: v.type, currency: v.currency, opening: parseFloat(v.opening) || 0 });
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
    if (due.length && 'Notification' in window && Notification.permission === 'granted') {
      try { new Notification('Jebkhata', { body: due.join(', ') }); } catch (e) {}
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

  document.addEventListener('DOMContentLoaded', function(){ if (window.__JEB_SKIP_BOOT) return; boot(); });
})();
