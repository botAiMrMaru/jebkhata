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
