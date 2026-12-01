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
