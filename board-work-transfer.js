/* Очередь из «Работ» для досок этого браузера. Пока доска закрыта,
   карточка хранится отдельно от её данных и ждёт открытия. */
(() => {
  'use strict';
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('mathh:work-to-board') : null;
  const storeName = 'tasks';
  let queueDb;

  function openQueue() {
    if (!queueDb) {
      queueDb = new Promise((resolve, reject) => {
        const req = indexedDB.open('mathhWorkToBoard', 1);
        req.onupgradeneeded = () => req.result.createObjectStore(storeName, { keyPath: 'id' })
          .createIndex('target', ['owner', 'boardId']);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }).catch(error => { queueDb = null; throw error; });
    }
    return queueDb;
  }

  async function queue(mode, operation) {
    const db = await openQueue();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const req = operation(tx.objectStore(storeName));
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
    });
  }

  async function listBoards() {
    // Здесь нужен только существующий индекс списка, без загрузки холстов.
    const index = await new Promise((resolve, reject) => {
      const req = indexedDB.open('ogeBoardsDB');
      req.onupgradeneeded = () => req.transaction.abort();
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('state')) { db.close(); resolve(null); return; }
        const tx = db.transaction('state', 'readonly');
        const read = tx.objectStore('state').get('db');
        tx.oncomplete = () => { db.close(); resolve(read.result); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      };
    }).catch(() => null);
    let list = index;
    if (!list) {
      try { list = JSON.parse(localStorage.getItem('ogeBoards:v1')); } catch (e) {}
    }
    const names = new Map((list?.folders || []).map(f => [f.id, f.name]));
    return (list?.boards || []).filter(b => !b.trashedAt && b.kind !== 'deck' && b.cloudRole !== 'viewer')
      .map(b => ({ id: b.id, cloudBoardId: b.cloudBoardId, createdAt: b.createdAt,
        name: b.name || 'Без названия', folder: names.get(b.folderId) }));
  }

  async function send(owner, boardId, item) {
    if (!channel || !navigator.locks) throw Error('Этот браузер не поддерживает отправку между вкладками.');
    const id = 'work-' + crypto.randomUUID();
    await queue('readwrite', store => store.add({ id, owner, boardId, item, at: Date.now() }));
    channel.postMessage({ type: 'queued', owner, boardId });
    return id;
  }

  async function receive(owner, boardId, insert) {
    if (!channel || !navigator.locks) return true;
    // Из нескольких вкладок одной доски карточку принимает только одна.
    return navigator.locks.request('mathh:work-to-board:' + boardId, async () => {
      const tasks = await queue('readonly', store => store.index('target').getAll([owner, boardId]));
      tasks.sort((a, b) => a.at - b.at);
      for (const { id, item } of tasks) {
        const result = await insert(id, item);
        if (!result) return false;
        await queue('readwrite', store => store.delete(id));
        channel.postMessage({ type: result, owner, boardId, id });
      }
      return true;
    });
  }

  window.BoardWorkTransfer = { listBoards, send, receive, channel };
})();
