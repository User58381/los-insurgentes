(function () {
  'use strict';

  // Only gameplay completion callbacks enqueue award keys. The server decides the
  // amount and whether a student's milestone has already been credited.
  const pending = new Map();
  let profile, timer, sending = false, retryDelay = 1000, database;
  const table = 'pending';
  function openDatabase() {
    if (!database) {
      database = new Promise((resolve, reject) => {
        const request = window.indexedDB.open('insurgentes-game-rewards-v1', 1);
        request.onupgradeneeded = () => {
          const store = request.result.createObjectStore(table, {keyPath: 'eventId'});
          store.createIndex('profile', 'profile');
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }).catch(error => { database = null; throw error; });
    }
    return database;
  }

  async function transact(mode, operation) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(table, mode);
      const request = operation(tx.objectStore(table));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = tx.onerror = () => reject(tx.error);
    });
  }

  function schedule(delay = 0) {
    clearTimeout(timer);
    if (profile) timer = setTimeout(flush, delay);
  }

  async function flush() {
    if (!profile || sending) return;
    sending = true;
    let delay = 0;
    try {
      for (;;) {
        const item = Array.from(pending.values()).find(i => i.profile === profile && i.ready);
        if (!item || !profile) break;
        try {
          await window.SchoolSala.submitScore(item.key, item.eventId);
        } catch (error) {
          if (error.code !== 'invalid_request') {
            delay = retryDelay;
            retryDelay = Math.min(30000, retryDelay * 2);
            break;
          }
        }
        pending.delete(item.eventId);
        // A failed delete is safe. On the next visit the same UUID is replayed.
        await transact('readwrite', store => store.delete(item.eventId)).catch(() => {});
        retryDelay = 1000;
      }
    } finally {
      sending = false;
      if (delay) schedule(delay);
    }
  }

  async function record(key) {
    if (!profile) return;
    const item = {profile, key, eventId: crypto.randomUUID()};
    const current = {...item, ready: false};
    pending.set(item.eventId, current);
    // If the browser blocks storage, the session still sends its events from memory.
    await transact('readwrite', store => store.put(item)).catch(() => {});
    current.ready = true;
    schedule();
  }

  window.addEventListener('sala-joined', async event => {
    profile = event.detail.profileKey;
    const owner = profile;
    retryDelay = 1000;
    const saved = await transact('readonly', store => store.index('profile').getAll(owner)).catch(() => []);
    if (profile !== owner) return;
    for (const item of saved) {
      if (!pending.has(item.eventId)) pending.set(item.eventId, {...item, ready: true});
    }
    schedule();
  });
  window.addEventListener('sala-left', () => {
    profile = null;
    clearTimeout(timer);
  });
  window.addEventListener('online', () => { retryDelay = 1000; schedule(); });
  window.SchoolGamePoints = {
    record,
    hasPending: () => Boolean(profile) && Array.from(pending.values()).some(item => item.profile === profile)
  };
})();
