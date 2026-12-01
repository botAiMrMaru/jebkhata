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
