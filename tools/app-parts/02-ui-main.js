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
