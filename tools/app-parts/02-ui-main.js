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
