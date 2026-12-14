(function () {
  'use strict';

  // Only gameplay completion callbacks enqueue award keys. The server decides the
  // amount and whether a student's milestone has already been credited.
  const pending = new Map();
  // Only these award families are one-time milestones under the current rules.
  // Acknowledgements live in this tab only. Every spin win remains independent.
  const milestones = /^(?:quiz:|challenge:|pacman:|theater:)/;
  const confirmed = new Map();
  function alreadyQueued(owner, key) {
    if (confirmed.get(owner)?.has(key)) return true;
    for (const item of pending.values()) {
      if (item.profile === owner && item.key === key) return true;
    }
    return false;
  }
  let profile, guest=false, timer, sending = null, retryDelay = 1000, database;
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

  function forget(item, accepted) {
    if (!pending.delete(item.eventId)) return;
    if (accepted && milestones.test(item.key)) {
      if (!confirmed.has(item.profile)) confirmed.set(item.profile, new Set());
      confirmed.get(item.profile).add(item.key);
    }
    // The final score can arrive while the original write is still pending.
    // If deletion fails, a later login replays the same UUID safely.
    if (!item.guest) return Promise.resolve(item.persist).then(() =>
      transact('readwrite', store => store.delete(item.eventId))).catch(() => {});
  }

  async function flush() {
    if (!profile || sending) return;
    const run = sending = {};
    let delay = 0;
    try {
      while (sending === run) {
        const item = Array.from(pending.values()).find(i => i.profile === profile && i.ready);
        if (!item || !profile) break;
        let accepted = false;
        try {
          item.flight = window.SchoolSala.submitScore(item.key, item.eventId);
          await item.flight;
          accepted = true;
        } catch (error) {
          if (error.code !== 'invalid_request') {
            if (sending !== run) break;
            delay = retryDelay;
            retryDelay = Math.min(30000, retryDelay * 2);
            break;
          }
        } finally {
          item.flight = null;
        }
        await forget(item, accepted);
        if (sending === run) retryDelay = 1000;
      }
    } finally {
      if (sending === run) {
        sending = null;
        if (delay) schedule(delay);
      }
    }
  }

  // Called synchronously before sala-left clears guest data. Only the room
  // knows the departing token. No delayed send may consult the next session.
  function finish(submit) {
    const queue = Array.from(pending.values()).filter(item => item.profile === profile);
    if (!queue.length) return null;
    let expired = false, complete = true, timeout;
    const limit = new Promise(resolve => {
      timeout = setTimeout(() => { expired = true; resolve(false); }, 2100);
    });
    async function send() {
      while (!expired && queue.length) {
        const item = queue.shift();
        for (let attempt = 0; attempt < 2 && !expired; attempt++) {
          try {
            // Share an in-flight request. A lost receipt gets one retry.
            await (item.flight || submit(item.key, item.eventId));
            void forget(item, true);
            break;
          } catch (error) {
            if (error.code === 'invalid_request') void forget(item, false);
            if (attempt || ['invalid_request', 'expired', 'rate_limited'].includes(error.code)) {
              complete = false;
              break;
            }
          }
        }
      }
    }
    const done = Promise.all([send(), send(), send()]).then(() => complete);
    return Promise.race([done, limit]).finally(() => clearTimeout(timeout));
  }

  async function record(key) {
    if (!profile) return;
    // Leave an existing pending event intact, including its UUID and retry timer.
    if (milestones.test(key) && alreadyQueued(profile, key)) return;
    const item = {profile, key, eventId: crypto.randomUUID()};
    const current = {...item, guest, ready: false};
    pending.set(item.eventId, current);
    // If the browser blocks storage, the session still sends its events from memory.
    if (!guest) {
      current.persist = transact('readwrite', store => store.put(item)).catch(() => {});
      await current.persist;
    }
    current.ready = true;
    if (profile === item.profile && pending.has(item.eventId)) schedule();
  }

  window.addEventListener('sala-joined', async event => {
    // Teachers and support staff can play, but their practice must never enter student rankings.
    if(['teacher','staff'].includes(event.detail.role)) {profile=null;clearTimeout(timer);return;}
    profile = event.detail.profileKey;
    const owner = profile;
    retryDelay = 1000;
    guest = event.detail.role==='guest';
    if (guest) return;
    const saved = await transact('readonly', store => store.index('profile').getAll(owner)).catch(() => []);
    if (profile !== owner) return;
    for (const item of saved) {
      if (!pending.has(item.eventId)) pending.set(item.eventId, {...item, ready: true});
    }
    schedule();
  });
  window.addEventListener('sala-left', () => {
    if (guest) {
      for (const [id,item] of pending) if (item.profile===profile) pending.delete(id);
      confirmed.delete(profile);
      guest=false;
    }
    profile = null;
    sending = null;
    clearTimeout(timer);
  });
  window.addEventListener('online', () => { retryDelay = 1000; schedule(); });
  window.SchoolGamePoints = {
    record, finish,
    hasPending: () => Boolean(profile) && Array.from(pending.values()).some(item => item.profile === profile)
  };
})();
