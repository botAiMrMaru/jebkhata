/* Jebkhata encrypted local store. IndexedDB + WebCrypto AES-GCM, PBKDF2-SHA-256.
   Data never leaves the device unless the user exports an encrypted file. */
(function (G) {
  'use strict';
  const DB_NAME = 'jebkhata-vault';
  const DB_VER = 1;
  const ITERATIONS = 210000;
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  function b64(buf) {
    const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
    return btoa(s);
  }
  function unb64(s) {
    const bin = atob(s);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
        if (!db.objectStoreNames.contains('vault')) db.createObjectStore('vault');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  function idbGet(store, key) {
    return openDb().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readonly');
      const q = tx.objectStore(store).get(key);
      q.onsuccess = () => { db.close(); resolve(q.result); };
      q.onerror = () => { db.close(); reject(q.error); };
    }));
  }
  function idbSet(store, key, val) {
    return openDb().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(val, key);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    }));
  }
  function idbDelAll() {
    return openDb().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(['meta', 'vault'], 'readwrite');
      tx.objectStore('meta').clear();
      tx.objectStore('vault').clear();
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    }));
  }

  async function deriveKey(secret, salt, iterations) {
    const base = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: iterations || ITERATIONS, hash: 'SHA-256' },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encryptRaw(key, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
    return { iv: b64(iv), ct: b64(ct) };
  }
  async function decryptRaw(key, pack) {
    const iv = unb64(pack.iv);
    const ct = unb64(pack.ct);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
    return JSON.parse(dec.decode(pt));
  }

  const Store = {
    ITERATIONS,
    key: null,
    data: null,
    decoyMode: false,
    hasVault: async function () {
      const m = await idbGet('meta', 'kdf');
      return !!m;
    },
    _wipeMem: function () {
      this.key = null;
      this.data = null;
      this.decoyMode = false;
    },
    create: async function (secret, initialData) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const key = await deriveKey(secret, salt, ITERATIONS);
      const verifier = await encryptRaw(key, { ok: 'jebkhata', at: Date.now() });
      const vault = await encryptRaw(key, initialData);
      await idbSet('meta', 'kdf', { v: 1, kdf: 'PBKDF2-SHA-256', iterations: ITERATIONS, salt: b64(salt) });
      await idbSet('meta', 'verifier', verifier);
      await idbSet('vault', 'main', vault);
      this.key = key;
      this.data = initialData;
      this.decoyMode = false;
      return true;
    },
    unlock: async function (secret) {
      this.decoyMode = false;
      const kdf = await idbGet('meta', 'kdf');
      if (!kdf) throw new Error('none');
      const salt = unb64(kdf.salt);
      const key = await deriveKey(secret, salt, kdf.iterations || ITERATIONS);
      const ver = await idbGet('meta', 'verifier');
      let mainOk = false;
      try {
        const check = await decryptRaw(key, ver);
        if (check && check.ok === 'jebkhata') mainOk = true;
      } catch (e) { mainOk = false; }
      if (mainOk) {
        const pack = await idbGet('vault', 'main');
        this.data = await decryptRaw(key, pack);
        this.key = key;
        this.decoyMode = false;
        return this.data;
      }
      /* Try the optional panic PIN — a separate empty vault. Never writes to main. */
      const dk = await idbGet('meta', 'decoyKdf');
      const dv = await idbGet('meta', 'decoyVerifier');
      if (!dk || !dv) throw new Error('bad-pin');
      const dkey = await deriveKey(secret, unb64(dk.salt), dk.iterations || ITERATIONS);
      try {
        const check = await decryptRaw(dkey, dv);
        if (!check || check.ok !== 'jebkhata-decoy') throw new Error('bad-pin');
      } catch (e) { throw new Error('bad-pin'); }
      const pack = await idbGet('vault', 'decoy');
      this.data = await decryptRaw(dkey, pack);
      this.key = dkey;
      this.decoyMode = true;
      return this.data;
    },
    createDecoy: async function (secret, initialData) {
      if (this.decoyMode) throw new Error('decoy');
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const key = await deriveKey(secret, salt, ITERATIONS);
      const verifier = await encryptRaw(key, { ok: 'jebkhata-decoy', at: Date.now() });
      const vault = await encryptRaw(key, initialData);
      await idbSet('meta', 'decoyKdf', { v: 1, kdf: 'PBKDF2-SHA-256', iterations: ITERATIONS, salt: b64(salt) });
      await idbSet('meta', 'decoyVerifier', verifier);
      await idbSet('vault', 'decoy', vault);
      return true;
    },
    save: async function () {
      if (!this.key || !this.data) throw new Error('locked');
      this.data.meta = this.data.meta || {};
      this.data.meta.updated = new Date().toISOString();
      const vault = await encryptRaw(this.key, this.data);
      await idbSet('vault', this.decoyMode ? 'decoy' : 'main', vault);
    },
    lock: function () {
      this._wipeMem();
    },
    changeSecret: async function (oldSecret, newSecret) {
      await this.unlock(oldSecret);
      const snapshot = this.data;
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const key = await deriveKey(newSecret, salt, ITERATIONS);
      const verifier = await encryptRaw(key, { ok: 'jebkhata', at: Date.now() });
      const vault = await encryptRaw(key, snapshot);
      await idbSet('meta', 'kdf', { v: 1, kdf: 'PBKDF2-SHA-256', iterations: ITERATIONS, salt: b64(salt) });
      await idbSet('meta', 'verifier', verifier);
      await idbSet('vault', 'main', vault);
      this.key = key;
      this.data = snapshot;
    },
    exportFile: async function () {
      if (!this.key || !this.data) throw new Error('locked');
      const kdf = await idbGet('meta', 'kdf');
      const pack = await encryptRaw(this.key, this.data);
      return JSON.stringify({
        app: 'jebkhata',
        version: 1,
        exportedAt: new Date().toISOString(),
        kdf: 'PBKDF2-SHA-256',
        iterations: kdf.iterations || ITERATIONS,
        salt: kdf.salt,
        iv: pack.iv,
        ciphertext: pack.ct
      });
    },
    importFile: async function (text, secret) {
      const obj = JSON.parse(text);
      if (!obj || obj.app !== 'jebkhata' || !obj.salt || !obj.ciphertext) throw new Error('format');
      const salt = unb64(obj.salt);
      const key = await deriveKey(secret, salt, obj.iterations || ITERATIONS);
      const data = await decryptRaw(key, { iv: obj.iv, ct: obj.ciphertext });
      const verifier = await encryptRaw(key, { ok: 'jebkhata', at: Date.now() });
      await idbSet('meta', 'kdf', { v: 1, kdf: 'PBKDF2-SHA-256', iterations: obj.iterations || ITERATIONS, salt: obj.salt });
      await idbSet('meta', 'verifier', verifier);
      await idbSet('vault', 'main', { iv: obj.iv, ct: obj.ciphertext });
      this.key = key;
      this.data = data;
      return data;
    },
    /* Re-wrap an exported backup with the current key already loaded? used after unlock. */
    wipeEverything: async function () {
      this._wipeMem();
      await idbDelAll();
    },
    /* for tests */
    _encryptRoundTrip: async function (secret, obj) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const key = await deriveKey(secret, salt, 10000);
      const pack = await encryptRaw(key, obj);
      return decryptRaw(key, pack);
    }
  };

  G.JebStore = Store;
})(typeof globalThis !== 'undefined' ? globalThis : this);
