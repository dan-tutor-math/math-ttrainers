/* ═══════════════════════════════════════════════════════════════════════
   boards-core.js — движок приложения «Доски» (boards.html): список папок и
   досок, бесконечный векторный холст из тетрадных листов, хранение в
   IndexedDB, экспорт. Вход и общие доски — отдельным слоем в boards-cloud.js.
   С главной (index.html) сюда ведёт кнопка «Доски». Карта модели данных и
   история решений — в HANDOFF.md, разделы 6–8.
   ═══════════════════════════════════════════════════════════════════════ */

const STORAGE_KEY = 'ogeBoards:v1';

function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function nowTs(){ return Date.now(); }
function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }
function dist(a, b){ return Math.hypot(a.x - b.x, a.y - b.y); }
function clonePts(obj){ return { points: obj.points.map(p => ({ x: p.x, y: p.y })), ctrl: obj.ctrl ? { x: obj.ctrl.x, y: obj.ctrl.y } : null }; }

/* ───────── хранилище ─────────
   Раньше ВСЕ доски со всеми картинками лежали в одном ключе localStorage.
   У localStorage потолок около 5 МБ на весь сайт — одна вставленная в доску
   картинка со скриншотом съедала его целиком, и с этого момента доски просто
   переставали сохраняться. Теперь доски живут в IndexedDB: там браузер даёт
   не мегабайты, а сотни мегабайт (обычно доли свободного места на диске).
   localStorage остаётся только как аварийный запасной вариант — и как
   источник для одноразового переезда старых досок. */
const guestBoardSession = window.MathhDemo?.active ? window.MathhDemo.state : null;
let DB = guestBoardSession?.db || { folders: [], boards: [] };

const IDB_NAME = 'ogeBoardsDB';
const IDB_STORE = 'state';
let idbPromise = null;
let idbCurrentDb = null;   // Промпт №77: какое соединение сейчас в кэше
function idbOpen(){
  if (idbPromise) return idbPromise;
  const p = new Promise((resolve, reject) => {
    if (!window.indexedDB) { reject(new Error('IndexedDB недоступен')); return; }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
    };
    req.onsuccess = () => {
      const db = req.result;
      // Промпт №77: соединение может умереть само (см. idbRun ниже) —
      // тогда следующее обращение должно открыть новое, а не брать мёртвое
      db.onclose = () => { if (idbPromise === p) idbPromise = null; };
      db.onversionchange = () => { try { db.close(); } catch (e) {} if (idbPromise === p) idbPromise = null; };
      idbCurrentDb = db;
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  }).catch(err => { if (idbPromise === p) idbPromise = null; throw err; });
  idbPromise = p;
  return p;
}
/* Промпт №77: «Доска не сохраняется (UnknownError)» у ученицы на iPad, при
   свободных десятках гигабайт. Safari (и на iPad, и на Mac) держит
   IndexedDB в отдельном процессе; когда вкладка постоит в фоне, а система
   этот процесс выгрузит или перезапустит, открытое соединение молча
   умирает: каждая транзакция на нём падает с UnknownError («Connection to
   Indexed Database server lost») или InvalidStateError, а событие close
   Safari при этом не шлёт. Соединение раньше открывалось один раз и
   держалось до перезагрузки страницы — значит, после такого обрыва не
   проходило уже НИ ОДНО сохранение, и красная плашка висела до конца
   урока. Chromium (Яндекс у учителя) так соединения не теряет, поэтому у
   него плашки и не было. Теперь при такой ошибке мёртвое соединение
   выбрасывается, открывается новое и та же операция повторяется один раз.
   Повторять безопасно: все операции здесь — целиком одна транзакция,
   упавшая транзакция ничего не записала */
function idbConnectionLost(err){
  if (!err) return false;
  const name = err.name || '', msg = String(err.message || '');
  return name === 'UnknownError' || name === 'InvalidStateError'
    || /connection.*(lost|clos)|database.*clos/i.test(msg);
}
function idbRun(work){
  let used = null;   // соединение, на котором шла попытка
  const attempt = () => idbOpen().then(db => { used = db; return new Promise((resolve, reject) => {
    // db.transaction на умершем соединении бросает сразу, а не через onerror
    try { work(db, resolve, reject); } catch (e) { reject(e); }
  }); });
  return attempt().catch(err => {
    if (!idbConnectionLost(err) || !used) throw err;
    console.warn('[boards] соединение с хранилищем потеряно, открываю заново:', (err && err.name) || err);
    const dead = used;
    try { dead.close(); } catch (e) {}
    // сбрасываем, только если общий кэш всё ещё держит это же мёртвое
    // соединение: параллельная операция могла уже открыть новое
    if (idbPromise && idbCurrentDb === dead) idbPromise = null;
    return attempt();
  });
}
function idbGet(key){
  return idbRun((db, resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.onabort = () => reject(tx.error || new Error('чтение прервано'));
  });
}
/* ═══ Замок хранилища по номеру формата ═══
   Вкладка со старым кодом после деплоя читает хранилище, сливает со своей
   памятью и пишет обратно ПО-СТАРОМУ. Пока формат не меняется, это безвредно
   (слияние idbSaveMerged), но после смены формата такая вкладка затёрла бы
   урок записью, которую новый код не поймёт. Поэтому код отказывается
   писать, если на диске индекс с номером формата больше IDB_INDEX_VERSION:
   его записал более новый код. Раньше такая запись считалась «старым
   форматом» и уходила в migrateToSplitStorage — та переписывала её и
   затирала boarddata пустыми досками (у лёгкого индекса нет objects).
   Замок выкатывается раньше первой смены формата, чтобы к тому моменту
   попасть во все браузеры. Флаг ставится один раз и не снимается: снимает
   его только перезагрузка с новым кодом — сама страница не
   перезагружается, идёт урок. Любой новый путь записи в IndexedDB обязан
   проверять этот флаг. */
let boardsStorageLocked = !!guestBoardSession;
function storedIsNewer(stored){
  return !!stored && typeof stored.__v === 'number' && stored.__v > IDB_INDEX_VERSION;
}
function lockStorage(){
  if (boardsStorageLocked) return;
  boardsStorageLocked = true;
  console.warn('[boards] на диске формат хранилища новее, чем понимает эта вкладка, — запись в хранилище остановлена');
  // ученик на просмотре доски учителя в хранилище не пишет вовсе — его
  // посреди урока не дёргаем
  if (window.__boardViewer) return;
  try { showOutdatedBanner(); } catch (e) {}
}
window.boardsStorageLocked = () => boardsStorageLocked;
// запись индекса и тяжёлой части доски: номер формата на диске сверяется в
// ТОЙ ЖЕ транзакции, что и запись, — иначе соседняя вкладка с новым кодом
// успела бы переписать индекс между проверкой и записью
// Снимки (db_snap*) — тоже копия формата досок: снимок старым кодом поверх
// снимков нового испортил бы восстановление из копии
function idbKeyNeedsFormatCheck(key){
  return typeof key === 'string' && (key === 'db' || key.indexOf(IDB_BOARD_PREFIX) === 0 || key.indexOf('db_snap') === 0);
}
// work(store) выполняется внутри транзакции, только если на диске формат не
// новее нашего; иначе поднимается замок и ничего не пишется
function idbGuardedWrite(store, key, work){
  if (!idbKeyNeedsFormatCheck(key)) { work(); return; }
  const r = store.get('db');
  // исключение внутри обработчика (например, DataCloneError в put) браузер
  // превращает в откат транзакции — дойдёт до onabort, как и раньше
  r.onsuccess = () => {
    if (storedIsNewer(r.result)) { lockStorage(); return; }
    work();
  };
}

function idbPut(key, value){
  // при замке молча ничего не пишем: это не сбой записи, и красная плашка
  // «Доска не сохраняется» тут была бы неправдой — о замке своя плашка
  if (boardsStorageLocked) return Promise.resolve(false);
  return idbRun((db, resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    let wrote = false;
    idbGuardedWrite(store, key, () => {
      // «„скорость досок“»: сколько стоила сериализация записи доски — по
      // ней saveDB решает, ждать ли паузу подлиннее (scheduleIdbSave)
      const t0 = performance.now();
      store.put(value, key);
      wrote = true;
      if (typeof key === 'string' && key.indexOf(IDB_BOARD_PREFIX) === 0) idbLastHeavyPutMs = performance.now() - t0;
    });
    tx.oncomplete = () => resolve(wrote);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('запись прервана'));
  });
}
function idbDelete(key){
  if (boardsStorageLocked) return Promise.resolve(false);
  return idbRun((db, resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    idbGuardedWrite(store, key, () => store.delete(key));
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('удаление прервано'));
  }).catch(() => {});   // это только уборка мусора — сбой здесь не критичен
}

/* ═══ Промпт №45: доски — отдельными записями ═══
   Раньше ВСЕ доски со всеми картинками лежали ОДНОЙ записью ('db') — и на
   каждое сохранение (пауза 300 мс после любого штриха) сериализовалась и
   переписывалась целиком вся коллекция, а не только та доска, в которой
   рисуют. Пока досок было немного, это не чувствовалось; когда их
   накопилось два десятка, часть — с вставленными картинками, запись стала
   ощутимо грузить процессор и диск при каждом штрихе, а один раз вкладка
   так и вовсе упала. Проблема не в новой правке — она была заложена
   изначально, просто раньше не набрала веса, чтобы её заметить.

   Теперь тяжёлые поля каждой доски (штрихи `objects` и `imageLib`) лежат
   СВОЕЙ записью `boarddata:<id>`, а запись `db` держит только лёгкие
   метаданные — имена, папки, даты, `rev`, вид. При автосохранении во время
   рисования переписывается индекс (маленький, метаданные всех досок сразу)
   и запись ОДНОЙ активной доски — остальные 21 не трогаются вовсе.

   В памяти доски тоже лёгкие, пока их не открыли: тяжёлые поля
   подгружаются по одной при открытии (Промпт №47, ensureBoardLoaded) и
   выгружаются обратно при выходе в список (Промпт №48, unloadBoard).
   Код, которому нужны ВСЕ доски целиком (экспорт архива, перенос, копии),
   сам догружает их и «застолбляет» на время работы (pinAllBoards). */
const IDB_BOARD_PREFIX = 'boarddata:';
const IDB_INDEX_VERSION = 2;
// Промпт №49: ключ метки «пытаемся открыть доску по хэшу из адреса» — см.
// boardsAppBoot внизу файла, защита от бесконечного цикла крах-перезагрузка
const AUTO_OPEN_GUARD_KEY = 'boardsAutoOpenAttempt';

// то, что уходит в индекс: доска без тяжёлых полей
function stripHeavy(b){
  const copy = Object.assign({}, b);
  delete copy.objects;
  delete copy.imageLib;
  return copy;
}
// то, что уходит в отдельную запись доски
function heavyOf(b){
  return { objects: b.objects || [], imageLib: b.imageLib || [] };
}

// Промпт №47: доска из индекса приходит БЕЗ objects/imageLib (см. stripHeavy) —
// b.objects === undefined и есть признак «эту доску ещё не подгружали».
// Догружаем её тяжёлые поля из собственной записи один раз и дальше держим
// в памяти как обычно (это не меняется — меняется только МОМЕНТ загрузки:
// не все 22 доски разом при заходе на сайт, а по одной, когда её реально
// открывают/используют)
// Промпт №54: если прочитать запись НЕ ПОЛУЧИЛОСЬ (сбой хранилища, а не
// «записи нет»), доска остаётся невыгруженной и обещание отклоняется. Раньше
// сбой чтения превращался в `objects = []` — доска выглядела подгруженной и
// пустой, и первый же штрих на ней переписал бы на диске весь урок этим
// одним штрихом (та же беда, что в промпте №52, только через чтение).
// Отсутствие записи — законная пустая доска (например, только что созданная
// или подтянутая из облака), её по-прежнему считаем пустой.
function ensureBoardLoaded(b){
  if (!b || b.objects !== undefined) return Promise.resolve(b);
  return idbGet(IDB_BOARD_PREFIX + b.id).then(payload => {
    // пока читали, доску могли подгрузить другим путём — не затираем
    if (b.objects !== undefined) return b;
    b.objects = (payload && payload.objects) || [];
    b.imageLib = (payload && payload.imageLib) || [];
    return b;
  });
}
// одно сообщение на все места, где доску не удалось прочитать с диска
function alertBoardReadFailed(err){
  console.error('[boards] не удалось прочитать доску с диска:', err);
  alert('Не получилось прочитать доску из памяти браузера. Её содержимое не тронуто — '
    + 'попробуйте ещё раз или перезагрузите страницу. Если повторяется — см. HANDOFF, '
    + '«Если доски тормозят или падают».');
}

// Промпт №48: ensureBoardLoaded подгружает доску один раз, но ничего не
// выгружает обратно — доска, которую открывали в этой сессии, так и
// оставалась в памяти НАВСЕГДА, пока не перезагрузишь всю страницу. За
// долгую рабочую сессию (открыл одну доску, вернулся в список, открыл
// другую, и так десяток раз) это тихо копится — а декодированная в
// памяти браузера картинка (imgCache, см. ниже) весит НАМНОГО больше
// своего же base64-веса на диске: скриншот в пару мегабайт разворачивается
// в десятки мегабайт по 4 байта на пиксель. Через несколько часов работы
// с несколькими досками с картинками это и даёт тот самый мгновенный
// скачок на несколько гигабайт и крах вкладки, который ловили в этой
// сессии живьём через Activity Monitor. Выгружаем доску обратно в лёгкое
// состояние (как будто её не открывали) при уходе со страницы доски —
// вызывается из backToList(); данные при этом никуда не пропадают, они
// уже сохранены в свою запись boarddata:<id> и просто подгрузятся заново,
// если доску откроют снова.
// Промпт №48 (правка после находки гонки): пока идёт операция, которой
// ЗАКОНОМЕРНО нужны все доски разом (выгрузка всего архива, восстановление
// из копии, слияние архива) — она сама держит подгруженные доски какое-то
// время через await/диалоги, и если ровно в этот момент пользователь (или,
// в тестах, соседний вызов) успевает уйти с другой доски, unloadBoard мог
// выдернуть objects из-под уже идущей операции ПОСЛЕ того, как та их
// прочитала, но ДО того, как записала итог, — доска экспортировалась бы
// пустой. Пока счётчик > 0, выгрузку просто откладываем: доска полежит в
// памяти чуть дольше, зато операции с «нужны все доски» ничего не потеряют.
let boardsPinned = 0;
function pinAllBoards(){ boardsPinned++; }
function unpinAllBoards(){ boardsPinned = Math.max(0, boardsPinned - 1); }

function unloadBoard(b){
  if (boardsPinned > 0) return;              // идёт операция «нужны все доски целиком» — не мешаем
  // выгрузка ждёт записи на диск (backToList), а за это время ту же доску могли
  // открыть снова: открытую выгружать нельзя — кадр упадёт на B.objects.forEach,
  // а штрихи перестанут сохраняться. Выгрузится при следующем выходе в список
  if (b === B && boardActive) return;
  if (!b || b.objects === undefined) return; // уже не подгружена — нечего выгружать
  const srcs = new Set();
  (b.objects || []).forEach(o => { if (o.type === 'image' && o.src) srcs.add(o.src); });
  (b.refPanel && b.refPanel.imageObjects || []).forEach(o => { if (o.src) srcs.add(o.src); });
  // не трогаем кэш картинки, если она же используется какой-то ДРУГОЙ доской,
  // до сих пор подгруженной в память, — редкий случай (общая картинка), но
  // проверить его дешевле, чем потом ловить «Загрузка…» на чужой доске
  DB.boards.forEach(other => {
    if (other === b || other.objects === undefined) return;
    (other.objects || []).forEach(o => { if (o.type === 'image' && o.src) srcs.delete(o.src); });
    (other.refPanel && other.refPanel.imageObjects || []).forEach(o => { if (o.src) srcs.delete(o.src); });
  });
  srcs.forEach(src => { delete imgCache[src]; });
  b.objects = undefined;
  b.imageLib = undefined;
}

// какие доски правились с последнего сохранения — раз в 300 мс рисования
// это почти всегда ровно одна (открытая), но объёмные операции (импорт
// файла, перенос архивом, восстановление из копии) правят сразу несколько
let dirtyBoardIds = new Set();
function markBoardDirty(id){ if (id) dirtyBoardIds.add(id); }

// синхронное чтение старого хранилища — нужно и для переезда, и на случай,
// если IndexedDB почему-то недоступен (например, приватное окно)
function loadDB(){
  try { const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); if (raw && raw.boards) DB = raw; } catch(e){}
}

/* Переезд со старого формата (одна запись 'db' со ВСЕМИ полями каждой
   доски) на новый (лёгкий индекс + отдельная запись на каждую доску).
   Тяжёлые поля уже лежат у нас в памяти (пришли из старой записи целиком),
   поэтому просто раскладываем их по своим ключам и переписываем индекс.
   Одноразовая операция: как только индекс получит __v: 2, дальше грузимся
   уже по-новому. Делается один раз при первом заходе после обновления —
   стоит ровно столько же записи, сколько раньше стоило одно обычное
   сохранение, просто раздельными кусками вместо одного. */
function migrateToSplitStorage(oldDb){
  const boards = Array.isArray(oldDb.boards) ? oldDb.boards : [];
  return Promise.all(boards.map(b => idbPut(IDB_BOARD_PREFIX + b.id, heavyOf(b))))
    .then(() => idbPut('db', {
      __v: IDB_INDEX_VERSION,
      folders: oldDb.folders || [],
      boards: boards.map(stripHeavy),
      deleted: oldDb.deleted || [],
      sortMode: oldDb.sortMode,
    }))
    .then(() => console.info('[boards] доски переведены на раздельное хранение — обычное сохранение больше не переписывает всё сразу'));
}

/* Загрузка из IndexedDB. Если там пусто, а в localStorage лежат старые
   доски — переносим их и только ПОСЛЕ успешной записи освобождаем старый
   ключ: до этого момента ничего удалять нельзя, иначе при сбое переезда
   доски пропали бы совсем. */
// Промпт №54: IndexedDB прочитался при загрузке — значит, доски живут в нём.
// Тогда сбой записи — это настоящий сбой, и о нём надо сказать человеку, а не
// прятать за копией в localStorage (см. idbSaveDB)
let idbWorks = false;
function idbLoadDB(){
  return idbGet('db').then(saved => {
    idbWorks = true;
    // Замок: индекс записан более новым кодом. Раньше он уходил ниже в
    // migrateToSplitStorage как «старый формат» и переписывался — с пустыми
    // boarddata. Теперь только показываем список как есть и ничего не пишем
    // (замок мог поднять и rebuildResume — тогда тоже ни миграции, ни
    // переезда из localStorage: он удалил бы старый ключ, ничего не записав)
    if (boardsStorageLocked || storedIsNewer(saved)) {
      DB = (saved && Array.isArray(saved.boards)) ? saved : { folders: [], boards: [] };
      lockStorage();
      return true;
    }
    if (saved && Array.isArray(saved.boards)) {
      if (saved.__v === IDB_INDEX_VERSION) {
        // Промпт №47: раньше тут же, при самой загрузке страницы, тяжёлые
        // поля ВСЕХ досок разом подгружались в память (Promise.all по
        // каждой доске) — при десятках досок с картинками это столько
        // памяти, что вкладка падала ещё до того, как успевал появиться
        // список досок (без единого штриха, без открытия хоть одной
        // доски). Теперь в индексе только лёгкие поля, а штрихи и картинки
        // каждой доски подгружаются лениво — при её открытии (см.
        // ensureBoardLoaded, вызывается из openBoard)
        DB = saved;
        // раздутый список удалённых (см. pruneDeleted) схлопываем сразу, а не
        // на первом сохранении: иначе первое слияние склеит 2^24 + 2^24
        DB.deleted = pruneDeleted(DB.deleted);
        return true;
      }
      // старый формат — доски уже полные (со штрихами и картинками), просто
      // раскладываем их по новым записям
      DB = saved;
      return migrateToSplitStorage(saved).then(() => true).catch(err => {
        // не удалось разложить — не страшно, работаем как раньше единым
        // блоком, следующая попытка будет при следующей загрузке страницы
        console.warn('[boards] переезд на раздельное хранение не удался, работаем по-старому:', err && err.message);
        // Промпт №54: но первое же сохранение запишет индекс УЖЕ без
        // штрихов поверх старой полной записи — значит, штрихи каждой доски
        // должны уйти в её собственную запись тем же сохранением. Без этой
        // пометки туда попали бы только правленные доски, а остальные
        // остались бы лишь в памяти до перезагрузки
        (DB.boards || []).forEach(b => { if (b && b.objects !== undefined) markBoardDirty(b.id); });
        return true;
      });
    }
    loadDB();
    if (DB && DB.boards && DB.boards.length) {
      return migrateToSplitStorage(DB).then(() => {
        try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
        console.info('[boards] доски перенесены из localStorage в IndexedDB — место больше не кончится');
        return true;
      });
    }
    return true;
  }).catch(err => {
    console.warn('[boards] IndexedDB недоступен, работаем на localStorage:', err && err.message);
    // Промпт №54: сюда попадаем и когда чтение прошло, а переезд из
    // localStorage записаться не смог — тогда доски живут в localStorage,
    // и именно туда должна идти аварийная копия (см. idbSaveDB)
    idbWorks = false;
    loadDB();
    return false;
  });
}
let saveTimer = null;
// ── раньше ошибка сохранения (например, кончилось место в localStorage —
// лимит на весь сайт около 5–10 МБ, а тут в ОДНОМ ключе лежат вообще все
// доски со всеми картинками) проглатывалась молча: работа в моменте
// выглядела нормально, но по факту с этого момента вообще ничего не
// сохранялось, и пропажа обнаруживалась только через день-два, когда было
// уже поздно. Теперь неудачное сохранение сразу показывает предупреждение
// на весь экран — один раз, пока не появится успешное сохранение снова, —
// вместо того чтобы молчать. ──
let saveFailedWarned = false;

/* ── сколько места занято и сколько всего доступно ──
   Раньше сообщение о сбое сохранения было гаданием: «вероятно, кончилось
   место» — а понять, так это или нет, было нечем. Теперь считаем реальные
   цифры: вес самих досок и оценку браузера по всему origin. */
function fmtMB(bytes){
  if (!isFinite(bytes) || bytes < 0) return '?';
  const mb = bytes / (1024 * 1024);
  return (mb < 10 ? mb.toFixed(1) : Math.round(mb)) + ' МБ';
}
function boardsPayloadBytes(){
  try { return JSON.stringify(DB).length; } catch (e) { return -1; }
}
function isQuotaError(e){
  if (!e) return false;
  const name = e.name || '';
  return name === 'QuotaExceededError'
      || name === 'NS_ERROR_DOM_QUOTA_REACHED'
      || e.code === 22 || e.code === 1014;
}
// оценка браузера приходит асинхронно — как только придёт, дополняем текст
async function storageEstimateText(){
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      if (est && est.quota) return ' Браузер отводит на этот сайт около ' + fmtMB(est.quota)
        + ', занято примерно ' + fmtMB(est.usage || 0) + '.';
    }
  } catch (e) {}
  return '';
}
window.boardsStorageInfo = async function(){
  const used = boardsPayloadBytes();
  let quota = null, usage = null;
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      quota = est && est.quota || null;
      usage = est && est.usage || null;
    }
  } catch (e) {}
  return { boardsBytes: used, quota, usage };
};

function showSaveFailedWarning(err){
  if (saveFailedWarned) return;
  saveFailedWarned = true;
  try {
    const quotaLike = isQuotaError(err);
    const bar = document.createElement('div');
    bar.id = 'saveFailBanner';
    bar.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:99999;background:#c0392b;color:#fff;'
      + 'font-family:system-ui,sans-serif;font-size:14px;line-height:1.45;padding:10px 16px;text-align:center;'
      + 'box-shadow:0 2px 10px rgba(0,0,0,.35);display:flex;gap:12px;align-items:center;justify-content:center;'
      + 'flex-wrap:wrap;';

    const text = document.createElement('span');
    text.id = 'saveFailText';
    // после переезда на IndexedDB упереться в место почти невозможно, поэтому
    // формулировка больше не утверждает «кончилось место» как единственную
    // причину: браузер может отказать в записи и в приватном окне, и при
    // переполненном диске
    text.textContent = quotaLike
      ? '⚠️ Доска не сохраняется: браузер отказал в записи, похоже, из-за нехватки места. Все доски вместе весят '
        + fmtMB(boardsPayloadBytes()) + '.'
      : '⚠️ Доска не сохраняется (' + ((err && (err.name || err.message)) || 'причина неизвестна')
        + '). Все доски вместе весят ' + fmtMB(boardsPayloadBytes()) + '.';

    // кнопка спасения прямо здесь: не нужно выходить из доски, чтобы
    // сохранить работу файлом — именно в этот момент выходить и опаснее всего
    const save = document.createElement('button');
    save.textContent = 'Выгрузить в файл';
    save.style.cssText = 'background:#fff;color:#c0392b;border:0;border-radius:8px;padding:6px 12px;'
      + 'font:inherit;font-weight:700;cursor:pointer;';
    save.addEventListener('click', () => {
      // Промпт №54: на списке досок B указывает на ПОКИНУТУЮ и уже
      // выгруженную доску (промпт №52) — её выгрузка давала файл без
      // единого штриха. А «все доски» раньше писались как JSON.stringify(DB),
      // где у неоткрытых досок нет содержимого, и такой файл даже не
      // загружался обратно. Теперь: открыта доска — она, иначе — полный архив.
      try {
        if (boardActive && B) exportBoardToFile(B);
        else exportAllBoardsArchive();
      } catch (e) { alert('Не удалось выгрузить: ' + (e && e.message || e)); }
    });

    const hide = document.createElement('button');
    hide.textContent = 'Скрыть';
    hide.style.cssText = 'background:transparent;color:#fff;border:1px solid rgba(255,255,255,.6);'
      + 'border-radius:8px;padding:6px 12px;font:inherit;cursor:pointer;';
    hide.addEventListener('click', () => bar.remove());

    bar.appendChild(text); bar.appendChild(save); bar.appendChild(hide);
    document.body.appendChild(bar);

    // дополняем оценкой браузера, когда она посчитается
    // Промпт №77: у общей доски главная копия — в облаке, штрихи уходят туда
    // мимо локального сохранения. Пугать ученицу «работа потеряется» там
    // незачем: не пишется только копия на этом устройстве
    const cloud = !!(boardActive && B && B.cloudBoardId);
    storageEstimateText().then(extra => {
      if (document.getElementById('saveFailText') && (extra || cloud)) {
        document.getElementById('saveFailText').textContent += (extra || '') + (cloud
          ? ' Доска общая: записи уходят в облако и не потеряются — не сохраняется только копия на этом устройстве. Если плашка не уйдёт сама, перезагрузите страницу.'
          : ' Сначала выгрузите эту доску в файл кнопкой ниже — так работа точно не потеряется.');
      }
    });
  } catch (e) {}
}
/* ═══ Промпт №92: облачные доски — без копии в браузере, когда места нет ═══
   У облачной доски главная копия в базе, а запись в IndexedDB — только кэш,
   чтобы быстрее открывалась. В инкогнито (особенно Яндекс) браузер даёт
   сайту крошечное хранилище, кэш упирался в него, и учитель видел красную
   плашку «Доска не сохраняется» и перезагрузки — хотя ни один штрих не
   терялся. Теперь при нехватке места (или маленькой квоте с самого
   начала) облачные доски просто перестают кэшироваться: открываются из
   облака, пишут в облако, а кэш чужих облачных досок освобождается, чтобы
   влез индекс и доски, которые есть только здесь. Доски без облака
   сохраняются как раньше — для них плашка остаётся, там потеря реальна */
const CLOUD_ONLY_QUOTA = 300 * 1024 * 1024;   // меньше — это инкогнито или забитый диск
let cloudOnly = false;
// облачная доска, которая уже целиком в базе (перенос №90 не на середине)
function isFullyCloud(b){ return !!(b && b.cloudBoardId && !b.cloudPendingId); }
function skipLocalCopy(b){ return cloudOnly && isFullyCloud(b); }
function hasLocalOnlyAtRisk(ids){
  return (ids || []).some(id => { const b = DB.boards.find(x => x.id === id); return b && !isFullyCloud(b); });
}
function enterCloudOnly(why){
  if (cloudOnly) return;
  cloudOnly = true;
  if (!boardActive) refreshLocalCopyLabels();
  console.info('[boards] облачные доски работают без копии в браузере (' + why + ')');
  clearSaveFailedWarning();
  // кэш облачных досок, которые сейчас не в памяти, — освобождаем: это
  // копия базы, а место нужно индексу и доскам, которых больше нигде нет
  (DB.boards || []).forEach(b => {
    if (isFullyCloud(b) && b.objects === undefined) idbDelete(IDB_BOARD_PREFIX + b.id).catch(() => {});
  });
  if (why === 'quota' || why === 'small') showCloudOnlyNote();
}
function showCloudOnlyNote(){
  try {
    if (document.getElementById('cloudOnlyNote')) return;
    const n = document.createElement('div');
    n.id = 'cloudOnlyNote';
    n.textContent = 'В браузере мало места — общие доски открываются прямо из облака, без копии на этом устройстве. Записи не теряются.';
    n.style.cssText = 'position:fixed;left:50%;bottom:72px;transform:translateX(-50%);z-index:9000;max-width:min(560px,90vw);'
      + 'padding:8px 14px;border-radius:10px;background:var(--glass-strong,rgba(255,255,255,.95));'
      + 'border:1px solid var(--glass-border,rgba(0,0,0,.1));box-shadow:0 4px 16px rgba(0,0,0,.12);'
      + 'font:13px/1.35 system-ui,sans-serif;color:var(--ink,#1b2230);text-align:center;cursor:pointer';
    n.addEventListener('click', () => n.remove());
    document.body.appendChild(n);
    setTimeout(() => n.remove(), 9000);
  } catch (e) {}
}
// квоту смотрим сразу: в инкогнито лучше не начинать кэшировать вовсе, чем
// упереться посреди урока
function checkQuotaForCloudOnly(){
  try {
    if (!(navigator.storage && navigator.storage.estimate)) return Promise.resolve();
    return navigator.storage.estimate().then(est => {
      if (est && est.quota && est.quota < CLOUD_ONLY_QUOTA) enterCloudOnly('small');
    }).catch(() => {});
  } catch (e) { return Promise.resolve(); }
}
window.boardsCloudOnly = () => cloudOnly;
window.__cloudOnlyTest = { isOn: () => cloudOnly, enter: enterCloudOnly, check: checkQuotaForCloudOnly };

function clearSaveFailedWarning(){
  saveFailedWarned = false;
  const bar = document.getElementById('saveFailBanner');
  if (bar) bar.remove();
}

/* ── Плашки сверху: место ищется как у «Добавьте пароль» (placePwBanner в
   boards-cloud.js) ──
   В фиксированный угол ставить нельзя: там «К тренажёрам», поиск, рейл
   доски, и плашка их перекрывала (так было с «Вы вошли как»). Сначала —
   верхняя строка правее «Назад к доскам» (на доске) или заголовка (в
   списке); не влезло — первое свободное место в верхних 200 px; нет и
   такого — плашка сжимается до короткого текста (класс mini) и ищет снова.
   Экраны переключаются без событий, поэтому пока плашка на странице —
   сверяемся раз в полсекунды. Плашки живут в body, а не в #screenBoard:
   показ презентации (deck-toolbar.js) прячет всё на #screenBoard, кроме
   своего списка, а эти плашки в показе должны оставаться видны. */
const TOP_BANNER_BLOCKERS = '#screenList button, #screenList a, #screenList input, #screenList .bl-title, '
  + '#screenBoard button, #screenBoard a, #screenBoard input, .bd-rail, #bdShareBtn, #lgMenuToggle, '
  + '.ag-user-pill, .ag-pill-handle, #agPwBanner, #bdOutdated, #bdUpdate, #dtbShowBar';
function topBannerBlockers(el){
  const out = [];
  document.querySelectorAll(TOP_BANNER_BLOCKERS).forEach(b => {
    if (b === el || el.contains(b)) return;
    const r = b.getBoundingClientRect();
    if (r.width && r.height && r.top < 260 && getComputedStyle(b).visibility !== 'hidden') out.push(r);
  });
  return out;
}
function topBannerFree(left, top, w, h, rects){
  if (left < 6 || top < 6 || left + w > window.innerWidth - 6) return false;
  return !rects.some(r => left < r.right + 4 && r.left - 4 < left + w && top < r.bottom + 4 && r.top - 4 < top + h);
}
function topBannerSpot(el, rects){
  const w = el.offsetWidth, h = el.offsetHeight;
  const vis = a => { if (!a) return null; const r = a.getBoundingClientRect(); return r.width ? r : null; };
  const anchor = vis(document.getElementById('bdBack')) || vis(document.getElementById('blTitle'))
    || vis(document.getElementById('blToIndex'));
  if (anchor){
    const l = Math.round(anchor.right + 10), t = Math.round(anchor.top + (anchor.height - h) / 2);
    if (topBannerFree(l, t, w, h, rects)) return [l, t];
  }
  for (let t = 8; t <= 200; t += 6)
    for (let l = 8; l + w <= window.innerWidth - 6; l += 6)
      if (topBannerFree(l, t, w, h, rects)) return [l, t];
  return null;
}
function topBannerKey(el){
  const board = document.getElementById('screenBoard');
  return [window.innerWidth, window.innerHeight, board && getComputedStyle(board).display,
    document.documentElement.classList.contains('deck-show'), el.classList.contains('mini')].join('|');
}
function placeTopBanner(el){
  if (!el || !el.isConnected) return;
  const rects = topBannerBlockers(el);
  const cur = el.getBoundingClientRect();
  if (el.__placeKey === topBannerKey(el) && topBannerFree(cur.left, cur.top, cur.width, cur.height, rects)) return;
  el.classList.remove('mini');
  let spot = topBannerSpot(el, rects);
  // и сжатой места нет — всё равно показываем: плашка важнее, чем то, что
  // она на время прикроет
  if (!spot){ el.classList.add('mini'); spot = topBannerSpot(el, rects) || [16, 64]; }
  el.style.left = spot[0] + 'px';
  el.style.top = spot[1] + 'px';
  el.__placeKey = topBannerKey(el);
}
function keepTopBannerPlaced(el){
  placeTopBanner(el);
  const t = setInterval(() => { if (!el.isConnected){ clearInterval(t); return; } placeTopBanner(el); }, 500);
  window.addEventListener('resize', () => placeTopBanner(el));
}
window.placeTopBanner = placeTopBanner;
window.keepTopBannerPlaced = keepTopBannerPlaced;

// Плашка замка хранилища (см. lockStorage). Закрыть нельзя и сама страница
// не перезагружается: идёт урок, перезагрузить — решение человека
const OUTDATED_TEXT = 'Вышло обновление. Перезагрузите страницу — правки в этой вкладке не сохраняются';
function showOutdatedBanner(){
  if (document.getElementById('bdOutdated')) return;
  if (!document.getElementById('bdTopBannerCss')){
    const css = document.createElement('style');
    css.id = 'bdTopBannerCss';
    css.textContent = '#bdOutdated{position:fixed;left:16px;top:64px;z-index:1000;display:inline-flex;align-items:center;gap:10px;'
      + 'box-sizing:border-box;min-height:34px;padding:4px 6px 4px 12px;border-radius:10px;white-space:nowrap;'
      + 'border:2px solid #FF3B30;background:var(--glass-strong,rgba(255,255,255,.96));color:var(--ink,#1b2230);'
      + 'font:600 13.5px/1.3 var(--font-ui,system-ui),sans-serif;box-shadow:0 0 0 3px rgba(255,59,48,.16),var(--shadow,0 4px 16px rgba(0,0,0,.12));'
      + 'backdrop-filter:blur(20px) saturate(180%);-webkit-backdrop-filter:blur(20px) saturate(180%)}'
      + '#bdOutdated button{flex:none;font:inherit;font-weight:700;border:0;border-radius:8px;padding:5px 12px;cursor:pointer;background:#FF3B30;color:#fff}'
      + '#bdOutdated .tb-short{display:none}#bdOutdated.mini .tb-long{display:none}#bdOutdated.mini .tb-short{display:inline}';
    document.head.appendChild(css);
  }
  const bar = document.createElement('div');
  bar.id = 'bdOutdated';
  bar.setAttribute('role', 'alert');
  const long = document.createElement('span');
  long.className = 'tb-long';
  long.textContent = OUTDATED_TEXT;
  const short = document.createElement('span');
  short.className = 'tb-short';
  short.textContent = 'Вышло обновление';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Перезагрузить';
  btn.addEventListener('click', () => location.reload());
  bar.appendChild(long); bar.appendChild(short); bar.appendChild(btn);
  document.body.appendChild(bar);
  keepTopBannerPlaced(bar);
}
/* ═══ Промпт №40: сохранение больше не затирает чужую работу ═══
   Все доски лежат в хранилище ОДНОЙ записью, а каждая вкладка держит свою
   копию в памяти и раньше писала её туда целиком. Достаточно было открыть
   доску во второй вкладке и что-нибудь там тронуть — и запись этой вкладки
   стирала всё, что успели написать в первой. Именно так и пропадали записи
   после занятия: вторая вкладка, открытая утром, «помнила» доску пустой.

   Теперь запись идёт в одной транзакции: читаем то, что реально лежит в
   хранилище прямо сейчас, вливаем в него свои изменения и только потом
   записываем. Доска берётся та, у которой свежее отметка правки; доски,
   созданные в другой вкладке, не теряются; удаление разносится отдельным
   списком «удалённых» (иначе удалённая в одной вкладке доска возвращалась бы
   из копии другой). */
const DELETED_KEEP_MS = 90 * 24 * 3600 * 1000;   // сколько помним об удалении

function noteDeleted(kind, id, extra){
  DB.deleted = DB.deleted || [];
  DB.deleted.push(Object.assign({ kind, id, at: nowTs() }, extra || {}));
}
// Одна запись на доску/папку. mergeDbs складывает список с диска и из памяти
// через concat, а после записи оба списка одинаковые — без схлопывания
// дублей список удваивался на каждом сохранении. С 13.09 по 19.10.2026 так
// одна удалённая доска разрослась у учителя до 16,7 млн копий (2^24): гигабайты
// памяти при открытии списка, DataCloneError при записи, зависание даже в
// чистом браузере — хватало удалить одну доску (раздел 6 HANDOFF). Здесь же
// уже раздутый список чинится сам на первом слиянии
function pruneDeleted(list){
  const edge = nowTs() - DELETED_KEEP_MS;
  const byKey = new Map();
  const src = list || [];
  for (let i = 0; i < src.length; i++) {
    const d = src[i];
    if (!d || !d.id) continue;
    // След облачной доски, стирание которой сервер ещё НЕ подтвердил
    // (pending, у старых следов поля нет — тоже не подтверждено), живёт без
    // срока: пока строка доски на сервере, без следа импорт заведёт её
    // заново. Подтверждённый (boards-cloud.js, cloudConfirmGone) — обычные 90 дней
    if (!((d.at || 0) > edge) && !(d.kind === 'cloud' && d.pending !== false)) continue;
    const key = (d.kind || '') + '|' + d.id;
    const was = byKey.get(key);
    if (!was || (d.at || 0) > (was.at || 0)) byKey.set(key, d);
  }
  return Array.from(byKey.values());
}
function stamp(b){ return Math.max(b && b.updatedAt || 0, b && b.createdAt || 0); }
// «чья версия главнее»: сперва номер правки, при равенстве — время
function storedWins(sb, mb){
  const rs = (sb.rev || 0), rm = (mb.rev || 0);
  if (rs !== rm) return rs > rm;
  return stamp(sb) > stamp(mb);
}

/* Слияние «что в хранилище» и «что у меня в памяти». mine — главный по
   порядку следования и по общим настройкам, но содержимое каждой доски
   берётся то, которое новее. */
function mergeDbs(stored, mine){
  if (!stored || !Array.isArray(stored.boards)) return mine;
  const deleted = pruneDeleted((stored.deleted || []).concat(mine.deleted || []));
  const goneIds = new Set(deleted.map(d => d.id));

  const storedById = new Map(stored.boards.map(b => [b.id, b]));
  const mineById = new Map(mine.boards.map(b => [b.id, b]));
  const out = [];
  const taken = new Set();
  let activeChanged = false;
  // сначала — в моём порядке (порядок карточек тоже настройка вкладки).
  // Объекты досок НЕ подменяем новыми: на открытую доску указывает B, и
  // подмена оборвала бы связь с тем, что сейчас рисуют. Если свежее оказалась
  // чужая версия — переливаем её содержимое в свой же объект.
  mine.boards.forEach(mb => {
    if (goneIds.has(mb.id)) return;
    taken.add(mb.id);
    const sb = storedById.get(mb.id);
    if (!sb) { out.push(mb); return; }
    const lastOpened = Math.max(sb.lastOpenedAt || 0, mb.lastOpenedAt || 0);
    const myView = mb.view;
    if (storedWins(sb, mb)) {
      Object.assign(mb, sb);
      if (B && B.id === mb.id) activeChanged = true;
    }
    // «Вставка и вид доски»: вид — какой запомнили последним, в этой вкладке или в
    // соседней. Раньше всегда оставался свой, и вкладка со старым видом
    // затирала свежий (камеру открытой доски это не двигает: вид читается
    // только при открытии)
    const view = newerView(myView, sb.view);
    if (view) mb.view = view;
    mb.lastOpenedAt = lastOpened;
    out.push(mb);
  });
  // если открытая доска подтянула чужую, более свежую версию — перерисуем
  if (activeChanged) setTimeout(() => { try { scheduleRedraw(); } catch (e) {} }, 0);
  // доски, созданные в другой вкладке, пока я работал
  stored.boards.forEach(sb => { if (!taken.has(sb.id) && !goneIds.has(sb.id)) out.push(sb); });

  const folders = [];
  const fTaken = new Set();
  (mine.folders || []).forEach(f => { if (!goneIds.has(f.id)) { fTaken.add(f.id); folders.push(f); } });
  (stored.folders || []).forEach(f => { if (!fTaken.has(f.id) && !goneIds.has(f.id)) folders.push(f); });

  return Object.assign({}, mine, { boards: out, folders, deleted });
}

/* Одна транзакция на чтение+запись индекса: пока она идёт, другая вкладка
   в эту же запись не влезет — значит, слияние не может «разъехаться».
   Сюда идут только лёгкие метаданные — штрихи и картинки сохраняются
   отдельно, см. idbSaveDB. Возвращает, проиграла ли открытая доска слияние
   (тогда её содержимое устарело и его нужно перечитать, а не переписывать
   своим). */
function idbSaveIndexMerged(){
  return idbRun((db, resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.get('db');
    let activeLost = false, locked = false;
    req.onsuccess = () => {
      try {
        // Замок: индекс на диске записан более новым кодом — не сливаем и не
        // пишем (проверка в этой же транзакции, до mergeDbs: между чтением
        // и записью соседняя вкладка сюда не влезет)
        if (storedIsNewer(req.result)) { locked = true; lockStorage(); return; }
        const stored = (req.result && Array.isArray(req.result.boards)) ? req.result : null;
        activeLost = activeLostTo(stored);
        // сравниваем и переставляем ЛЁГКИЕ копии — mergeDbs не трогает
        // тяжёлые поля (rev/updatedAt на них не завязаны), а сами реальные
        // доски (с их objects/imageLib в памяти) ниже подставляются обратно
        const mineIndex = {
          folders: DB.folders, deleted: DB.deleted, sortMode: DB.sortMode,
          boards: DB.boards.map(stripHeavy),
        };
        const merged = mergeDbs(stored, mineIndex);
        merged.deleted = pruneDeleted(merged.deleted);
        applyMergedIndex(merged);
        store.put(Object.assign({ __v: IDB_INDEX_VERSION }, {
          folders: DB.folders, boards: DB.boards.map(stripHeavy),
          deleted: DB.deleted, sortMode: DB.sortMode,
        }), 'db');
      } catch (e) { reject(e); return; }
    };
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => resolve({ activeLost, locked });
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('запись прервана'));
  });
}
// проиграла ли МОЯ открытая доска слияние (в другой вкладке её продвинули
// дальше) — тогда мои несохранённые правки по ней уже не главные
function activeLostTo(stored){
  if (!B || !stored) return false;
  // Промпт №10 (новый список): у общей доски главная копия — в базе, а не на
  // диске соседней вкладки. Перечитать её с диска посреди работы значит
  // подменить B.objects устаревшим содержимым, и облачный модуль на ближайшем
  // жесте разослал бы разницу как «я удалил» — удаление ушло бы в базу.
  // Обе вкладки и так получают одно и то же из realtime, пусть пишут своё
  if (B.cloudBoardId) return false;
  const sb = stored.boards && stored.boards.find(x => x.id === B.id);
  return !!(sb && storedWins(sb, stripHeavy(B)));
}
// результат mergeDbs (лёгкие копии) — обратно в реальные доски с их
// тяжёлыми полями. Доска, которая была и раньше, получает СВОИ метаданные
// (Object.assign не трогает objects/imageLib — их просто нет у lite-копии);
// доска, которой раньше не было (её создали в другой вкладке), пока лежит
// без содержимого — оно подтянется, когда её откроют
function applyMergedIndex(merged){
  const realById = new Map(DB.boards.map(r => [r.id, r]));
  DB.boards = merged.boards.map(m => {
    const real = realById.get(m.id);
    if (real) { Object.assign(real, m); return real; }
    return m;
  });
  DB.folders = merged.folders;
  DB.deleted = merged.deleted;
}
// открытая доска проиграла слияние — подтягиваем то, что реально лежит на
// диске, вместо того чтобы через триста миллисекунд затереть это своим
// устаревшим содержимым (та же логика, что раньше делал Object.assign(mb, sb)
// целиком, просто тяжёлая часть теперь лежит отдельно и её надо перечитать)
function refreshActivePayloadIfLost(lost){
  if (!lost || !B) return Promise.resolve();
  const id = B.id;
  return idbGet(IDB_BOARD_PREFIX + id).then(payload => {
    if (!B || B.id !== id) return;   // за время запроса успели закрыть доску
    B.objects = (payload && payload.objects) || [];
    B.imageLib = (payload && payload.imageLib) || [];
    try { scheduleRedraw(); } catch (e) {}
  });
}

/* ═══ Промпт №40: автоматические резервные копии ═══
   Даже с правильным слиянием остаётся класс бед, от которых спасает только
   копия: сбой браузера, случайное «удалить», чужая ошибка в коде. Поэтому
   не чаще раза в 15 минут откладываем снимок всего хранилища. Снимков три —
   примерно на последние сутки работы.
   Промпт №45/47: снимок берём из того, что реально лежит в памяти (DB), —
   с диска ради снимка ничего не дочитываем (см. комментарий в
   maybeSnapshot: это вернуло бы падения по памяти). Неоткрытые в этой
   сессии доски попадают в снимок лёгкими, без штрихов. */
const SNAP_KEYS = ['db_snap1', 'db_snap2', 'db_snap3'];
const SNAP_EVERY_MS = 15 * 60 * 1000;
function maybeSnapshot(){
  if (!DB || !Array.isArray(DB.boards) || !DB.boards.length) return Promise.resolve();
  return idbGet('db_snap_meta').then(meta => {
    const now = Date.now();
    const last = (meta && meta.at) || 0;
    if (now - last < SNAP_EVERY_MS) return;
    const slot = ((meta && meta.slot) || 0) % SNAP_KEYS.length;
    // Промпт №47 (первая версия) пыталась догружать с диска штрихи ВСЕХ
    // неоткрытых досок прямо тут, чтобы снимок был полным — но это ровно та
    // же исходная беда: разом в памяти оказываются штрихи и картинки всех
    // 22 досок, только теперь это происходит не при заходе на сайт, а через
    // пару секунд после открытия ЛЮБОЙ доски (как только придёт время
    // очередного 15-минутного снимка) — вкладка падала снова, просто по
    // другому поводу. Берём в снимок только то, что и так уже подгружено —
    // доска, которую в этой сессии не открывали, останется в снимке лёгкой
    // (без штрихов); её содержимое и так цело в своей записи `boarddata:<id>`
    // независимо от снимков, так что это не потеря данных, а осознанный
    // компромисс ради того, чтобы снимок никогда не стоил всей памяти сразу
    const snap = JSON.parse(JSON.stringify({ folders: DB.folders, boards: DB.boards, deleted: DB.deleted, sortMode: DB.sortMode }));
    return idbPut(SNAP_KEYS[slot], { at: now, db: snap })
      .then(() => idbPut('db_snap_meta', { at: now, slot: slot + 1 }));
  }).catch(() => {});
}
function listSnapshots(){
  return Promise.all(SNAP_KEYS.map(k => idbGet(k).then(v => (v && v.db ? { key: k, at: v.at, db: v.db } : null)).catch(() => null)))
    .then(list => list.filter(Boolean).sort((a, b) => b.at - a.at));
}

/* Промпт №45: раньше здесь одной записью писалась вся `DB` целиком — на
   каждый штрих переписывались все доски со всеми картинками разом. Теперь
   отдельно (и всегда) — маленький индекс всех досок, и отдельно — тяжёлая
   часть ТОЛЬКО тех досок, что реально правили с прошлого сохранения
   (dirtyBoardIds, см. touchBoard). Пока правят одну открытую доску, это
   значит: индекс + ровно одна запись, а не двадцать две. */
function idbSaveDB(){
  // Замок: ничего не пишем, правки остаются в памяти вкладки. false — как
  // «не сохранилось»: выход в список по нему доску не выгружает
  if (boardsStorageLocked) return Promise.resolve(false);
  maybeSnapshot().catch(() => {});
  const toFlush = Array.from(dirtyBoardIds);
  dirtyBoardIds = new Set();
  // №92: дошли ли до записи тяжёлых частей — значит, список досок записался
  let indexSaved = false;
  return idbSaveIndexMerged()
    .then(({ activeLost, locked }) => {
      // индекс на диске оказался новее — тяжёлые части тоже не пишем
      if (locked) { toFlush.forEach(id => dirtyBoardIds.add(id)); return 'locked'; }
      indexSaved = true;
      const jobs = [];
      if (activeLost) {
        jobs.push(refreshActivePayloadIfLost(true));
        // свои правки по ЭТОЙ доске уже не главные — её мы не дописываем,
        // остальные «грязные» доски (например, из только что загруженного
        // файла) это не касается, их пишем как обычно
        const i = B ? toFlush.indexOf(B.id) : -1;
        if (i >= 0) toFlush.splice(i, 1);
      }
      toFlush.forEach(id => {
        const b = DB.boards.find(x => x.id === id);
        // Промпт №52: доска, выгруженная из памяти (objects === undefined,
        // см. unloadBoard/ensureBoardLoaded), НЕ пустая — её содержимое лежит
        // на диске в своей записи. Метаданные такой доски правят и на списке
        // (перенос в папку, переименование), это метит её «грязной», и
        // heavyOf() тогда писал бы вместо настоящих штрихов пустой массив —
        // ровно так пропал целый урок после переноса доски в архив. Пишем
        // тяжёлую часть только у доски, которая реально лежит в памяти
        if (b && b.objects !== undefined && !skipLocalCopy(b)) jobs.push(idbPut(IDB_BOARD_PREFIX + id, heavyOf(b)));
      });
      return Promise.all(jobs);
    })
    .then(r => { if (r === 'locked') return false; clearSaveFailedWarning(); pingOtherTabs(); return true; })
    .catch(err => {
      // не получилось — возвращаем доски в список «грязных», чтобы
      // следующее сохранение попробовало ещё раз
      toFlush.forEach(id => dirtyBoardIds.add(id));
      /* Промпт №54: раньше здесь всегда шла аварийная копия в localStorage,
         и если она вставала — предупреждение снималось. Но при рабочем
         IndexedDB эту копию при загрузке НИКТО не читает (idbLoadDB берёт
         localStorage, только когда в IndexedDB пусто), то есть человеку
         говорили «всё в порядке», а сохранённое терялось. Вдобавок копия
         всех досок забивала localStorage, где лежат вход Supabase, тема и
         «Подборка» — их запись могла начать отказывать следом. Поэтому
         копия в localStorage — только когда IndexedDB недоступен вовсе
         (приватное окно): тогда именно её и прочитает следующая загрузка. */
      if (idbWorks) {
        console.error('[boards] сохранение не прошло:', err);
        // №92: не пишется только копия облачных досок — не беда, главная
        // копия в облаке. Переходим на работу без копии и молчим; красная
        // плашка — только если под угрозой доска, которая есть лишь здесь
        // Не записался сам список досок — под угрозой и доски только-здесь
        // (их названия, папки), поэтому молчим, лишь если таких нет совсем
        const atRisk = indexSaved ? hasLocalOnlyAtRisk(toFlush) : DB.boards.some(b => !isFullyCloud(b));
        if (!atRisk) { enterCloudOnly(isQuotaError(err) ? 'quota' : 'error'); return false; }
        showSaveFailedWarning(err);
        return false;
      }
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(DB)); clearSaveFailedWarning(); return true; }
      catch (e) { console.error('[boards] сохранение не прошло:', err || e); showSaveFailedWarning(err || e); return false; }
    });
}

/* Соседние вкладки должны узнавать о чужих сохранениях — иначе они так и
   будут держать в памяти устаревшую копию и подсовывать её при каждом своём
   сохранении (слияние это переживёт, но список досок будет врать). */
const DB_PING = 'boardsDbPing';
let lastPingSent = 0;
function pingOtherTabs(){
  if (boardActive && cloudLoadComplete(B)) confirmFirstCloudLoad(B);
  const now = Date.now();
  if (now - lastPingSent < 400) return;     // не частим
  lastPingSent = now;
  try { localStorage.setItem(DB_PING, String(now)); } catch (e) {}
}
// visibleToo — на вкладку вернулись: тогда и камера переезжает на более
// свежий вид из соседней вкладки, даже если эта видима (см. adoptFresherView)
function refreshFromStore(visibleToo){
  if (guestBoardSession) return Promise.resolve();
  return idbGet('db').then(stored => {
    // Замок: соседняя вкладка уже на новом коде — её индекс в память не
    // сливаем (его формат нам непонятен), а запись останавливаем сразу,
    // не дожидаясь первого сохранения
    if (boardsStorageLocked) return;
    if (storedIsNewer(stored)) { lockStorage(); return; }
    if (!stored || !Array.isArray(stored.boards)) return;
    const lost = activeLostTo(stored);
    const mineIndex = { folders: DB.folders, deleted: DB.deleted, sortMode: DB.sortMode, boards: DB.boards.map(stripHeavy) };
    const merged = mergeDbs(stored, mineIndex);
    merged.deleted = pruneDeleted(merged.deleted);
    applyMergedIndex(merged);
    // «Вид и вкладки»: слияние могло принести вид этой доски свежее того, что на экране
    adoptFresherView(!!visibleToo);
    return refreshActivePayloadIfLost(lost).then(() => { if (!boardActive) renderList(); });
  }).catch(() => {});
}
window.addEventListener('storage', (e) => { if (e.key === DB_PING) refreshFromStore(); });
/* Промпт №43: и обязательно — при возвращении к вкладке. Сообщение о чужом
   сохранении вкладка получает и в фоне, но перерисовать себя она в фоне не
   может: браузер останавливает отрисовку у невидимых вкладок. Плюс само
   сообщение может и не дойти (окно другого браузера, приватный режим,
   отключённое хранилище). Поэтому переключение на вкладку — отдельный повод
   перечитать хранилище: так доска свежая уже в момент, когда на неё
   посмотрели, а не через несколько секунд. */
document.addEventListener('visibilitychange', () => {
  // «Вид и вкладки»: localStorage читается сразу — камера на свежем месте уже в
  // первом кадре, не дожидаясь чтения IndexedDB
  if (document.visibilityState === 'visible'){ adoptFresherView(true); refreshFromStore(true); }
});
window.addEventListener('focus', () => { adoptFresherView(true); refreshFromStore(true); });
/* Отметка времени правки. Раньше updatedAt записывалось один раз при
   создании доски и дальше не менялось никогда — то есть узнать, какая из
   двух версий доски свежее, было в принципе невозможно. Сохранение идёт
   через одну точку (saveDB вызывается из полусотни мест), поэтому здесь же
   и штампуем открытую доску: любое изменение внутри неё проходит тут. */
function touchBoard(board){
  // Промпт №52: без аргумента правится открытая доска. Но B после выхода в
  // список не обнуляется и указывает на только что покинутую (и уже
  // выгруженную) доску — а saveDB() на списке зовут удаление, переименование
  // и перенос ЛЮБОЙ доски. Раньше это молча поднимало rev покинутой доске и
  // метило её «грязной». На списке «открытой доски» нет — и штамповать некого
  if (!board && !boardActive) return;
  const b = board || (typeof B !== 'undefined' ? B : null);
  if (!b) return;
  b.updatedAt = nowTs();
  // Промпт №40: номер правки. По нему слияние вкладок понимает, чья копия
  // доски главнее. Одного updatedAt мало: загрузка доски из файла осознанно
  // ставит СТАРУЮ версию, и по времени слияние бы её тут же откатило.
  b.rev = (b.rev || 0) + 1;
  // Промпт №45: любая правка отмечается как «грязная» — при следующем
  // сохранении её тяжёлые поля (штрихи/картинки) действительно запишутся на
  // диск. Через этот же путь идёт весь обычный рисунок (saveDB → touchBoard
  // без аргумента → правится B), поэтому обычное рисование помечает ровно
  // одну доску — открытую.
  markBoardDirty(b.id);
}
function bumpRev(copy, a, b){
  copy.rev = Math.max((a && a.rev) || 0, (b && b.rev) || 0) + 1;
  return copy;
}
function saveDB(){
  // Промпт №88: новое на слайде в «Конструкторе» — заготовка (deck-core.js)
  if (typeof deckStampLayers === 'function') deckStampLayers();
  stampAuthors();
  touchBoard();
  // шаг 4: жест кончается сохранением — досчитать его запись отмены
  if (undoOpen) undoRefreshOpen();
  scheduleIdbSave();
}
/* «„скорость досок“», шаг 4: запись в IndexedDB — в паузу.
   Тяжёлая часть записи — сериализация (structured clone) всей доски в
   самом put(): на доске из 5000 штрихов это сотни миллисекунд на слабом
   ноутбуке, и раньше она шла через 300 мс после каждого штриха — посреди
   письма. Формат записи не трогаем (boarddata:<id> — вся доска одной
   записью, и пишется только изменившаяся доска, промпт №45), а вот КОГДА
   писать — меняем: после паузы в правках (300 мс, а если прошлая запись
   этой доски была тяжёлой — 1,5 с), и не посреди жеста (перо, ластик,
   перетаскивание), и в простое браузера (requestIdleCallback с таймаутом).
   Чтобы при долгом непрерывном письме доска всё же писалась, ожидание не
   дольше SAVE_MAX_WAIT_MS с первой несохранённой правки. При уходе со
   вкладки (скрыли, закрыли) несохранённое пишется сразу. */
const SAVE_PAUSE_MS = 300, SAVE_PAUSE_HEAVY_MS = 1500, SAVE_MAX_WAIT_MS = 8000, SAVE_HEAVY_PUT_MS = 40;
let saveIdle = null, savePendingSince = 0, idbLastHeavyPutMs = 0;
function cancelPendingSave(){
  clearTimeout(saveTimer); saveTimer = null;
  if (saveIdle !== null){ try { (window.cancelIdleCallback || clearTimeout)(saveIdle); } catch (e) {} saveIdle = null; }
  savePendingSince = 0;
}
function scheduleIdbSave(){
  const now = Date.now();
  if (!savePendingSince) savePendingSince = now;
  clearTimeout(saveTimer);
  if (saveIdle !== null){ try { (window.cancelIdleCallback || clearTimeout)(saveIdle); } catch (e) {} saveIdle = null; }
  const pause = idbLastHeavyPutMs > SAVE_HEAVY_PUT_MS ? SAVE_PAUSE_HEAVY_MS : SAVE_PAUSE_MS;
  saveTimer = setTimeout(saveWhenIdle, Math.max(0, Math.min(pause, savePendingSince + SAVE_MAX_WAIT_MS - now)));
}
function saveWhenIdle(){
  saveTimer = null;
  const overdue = Date.now() - savePendingSince >= SAVE_MAX_WAIT_MS;
  // посреди жеста не пишем — сериализация отняла бы кадры у самого жеста
  if (!overdue && (penStroke || eraseGesture || dragMode === 'move' || dragMode === 'handle' || dragMode === 'multimove')){
    saveTimer = setTimeout(saveWhenIdle, SAVE_PAUSE_MS);
    return;
  }
  const run = () => { saveIdle = null; savePendingSince = 0; idbSaveDB(); };
  if (window.requestIdleCallback) saveIdle = window.requestIdleCallback(run, { timeout: overdue ? 200 : 1000 });
  else saveIdle = setTimeout(run, 0);
}
function flushPendingSave(){
  if (!savePendingSince) return;
  cancelPendingSave();
  idbSaveDB();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushPendingSave(); });
if (!guestBoardSession) loadDB();

/* ───────── экспорт/импорт отдельной доски файлом ─────────
   Обычные доски хранятся только в этом браузере (IndexedDB), на сервере —
   лишь общие (boards-cloud.js). Файл — ручной, но надёжный способ не
   потерять конкретную доску и перенести её на другое устройство. Загружается
   он той же кнопкой «Загрузить из файла», что и архив всех досок
   (importAnyBoardsFile разбирается по содержимому). */
function exportBoardToFile(board){
  const payload = {
    __app: 'oge-boards', __kind: 'board-export', __version: 1,
    exportedAt: nowTs(),
    board: JSON.parse(JSON.stringify(board)),
  };
  const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = (board.name || 'доска').replace(/[\\/:*?"<>|]/g, '_') + '.board.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ═══════════════════════════════════════════════════════════════════════
   Перенос всех досок между устройствами файлом

   Сценарий: дома выгрузил всё одной кнопкой, увёз файл на ноутбук, там
   загрузил одной кнопкой, поработал, выгрузил обратно, дома загрузил —
   и всё на месте и в свежем виде.

   Почему не «заменить всё целиком»: доска, созданная дома уже ПОСЛЕ
   отъезда, в ноутбучном файле отсутствует — замена стёрла бы её. Поэтому
   слияние: стороны складываются, а по каждой доске отдельно решается,
   чья версия новее.

   Опознаются доски по внутреннему id, а не по имени: переименовал на
   ноутбуке — дома обновится та же самая доска, а не появится вторая.

   Одного времени правки мало: по нему не отличить «правил только там» от
   «правил и там, и тут». Поэтому у доски есть вторая отметка — syncedAt,
   время последнего обмена. Спорной считается доска, изменённая после этой
   точки с обеих сторон; только про такие и спрашиваем.
   ═══════════════════════════════════════════════════════════════════════ */

function workedAt(b){ return Math.max(b.lastOpenedAt || 0, b.updatedAt || 0, b.createdAt || 0); }

function fmtWhen(ts){
  if (!ts) return 'неизвестно';
  const d = new Date(ts);
  const dd = String(d.getDate()).padStart(2,'0'), mm = String(d.getMonth()+1).padStart(2,'0');
  const hh = String(d.getHours()).padStart(2,'0'), mi = String(d.getMinutes()).padStart(2,'0');
  return `${dd}.${mm}.${d.getFullYear()} ${hh}:${mi}`;
}
function boardWeight(b){
  try { return Math.round(JSON.stringify(b).length / 1024); } catch (e) { return 0; }
}

function exportAllBoardsArchive(){
  // единственное место, где нам ЗАКОНОМЕРНО нужны все доски целиком сразу —
  // это осознанное разовое действие пользователя, а не то, что происходит
  // на каждой загрузке страницы (см. Промпт №47 про ленивую подгрузку).
  // pinAllBoards() — см. Промпт №48: пока собираем архив, не даём
  // unloadBoard() выдернуть чью-то доску из-под уже идущего экспорта
  pinAllBoards();
  Promise.all((DB.boards || []).map(ensureBoardLoaded))
    // архив без одной из досок хуже, чем никакого: человек решит, что всё
    // сохранено, и пойдёт пересобирать хранилище (HANDOFF, раздел 6)
    .then(() => exportAllBoardsArchiveReady(), alertBoardReadFailed)
    .finally(unpinAllBoards);
}
function exportAllBoardsArchiveReady(){
  const stamp = nowTs();
  const payload = {
    __app: 'oge-boards', __kind: 'boards-archive', __version: 1,
    exportedAt: stamp,
    sortMode: DB.sortMode || sortMode,
    folders: JSON.parse(JSON.stringify(DB.folders || [])),
    boards: JSON.parse(JSON.stringify(DB.boards || [])),
  };
  const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const d = new Date(stamp);
  a.download = 'доски-' + d.getFullYear() + '-' +
    String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0') + '.boards.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);

  // точка расхождения: с этого момента считаем, что стороны выровнены
  (DB.boards || []).forEach(b => { b.syncedAt = stamp; });
  saveDB();
}

/* ═══ Промпт №88б: «Пересобрать хранилище» ═══
   Три раза (№51 и дважды 15.10.2026) было одно и то же: данные целы и
   весят сотни мегабайт, а страница досок у учителя при загрузке забирает
   3 ГБ и падает, даже на списке, где ни одна доска не загружена. В
   инкогнито с тем же аккаунтом всё летает — испорчено само хранилище
   браузера (его файлы на диске), а не записи в нём. Лечит пересоздание:
   записи те же, файлы новые (HANDOFF, раздел 6, «Если доски тормозят или
   падают»). Раньше это делали руками из консоли — теперь одной кнопкой.
   Порядок такой, чтобы потерять было нечего на любом шаге:
   1) файл со всеми досками скачивается (страховка, формат «Выгрузить все
      доски»); 2) все записи по одной копируются во временную базу — по
      одной, чтобы больная вкладка не держала в памяти всё разом; 3) старая
      база удаляется; 4) записи по одной возвращаются в новую; 5) временная
      удаляется, страница перезагружается. Шаг пишется в localStorage: если
      вкладка упадёт между 3 и 5, при следующей загрузке boardsAppBoot сам
      доведёт перенос до конца (rebuildResume) */
const IDB_TMP_NAME = 'ogeBoardsDB_rebuild';
const REBUILD_KEY = 'boardsRebuildStage';
function rawIdbOpen(name){
  return new Promise((resolve, reject) => {
    const q = indexedDB.open(name, 1);
    q.onupgradeneeded = () => { if (!q.result.objectStoreNames.contains(IDB_STORE)) q.result.createObjectStore(IDB_STORE); };
    q.onsuccess = () => resolve(q.result);
    q.onerror = () => reject(q.error);
  });
}
function rawIdbReq(db, mode, fn){
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, mode);
    const req = fn(tx.objectStore(IDB_STORE));
    let out;
    req.onsuccess = () => { out = req.result; };
    tx.oncomplete = () => resolve(out);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('операция прервана'));
  });
}
// удаление базы ждёт, пока все соединения закроются: свои закрываем сами,
// у соседних вкладок закрывает onversionchange (см. idbOpen). Если какая-то
// вкладка не отпускает — просим её закрыть, а не бросаем на полпути
function rawIdbDelete(name){
  return new Promise((resolve, reject) => {
    const q = indexedDB.deleteDatabase(name);
    q.onsuccess = () => resolve();
    q.onerror = () => reject(q.error);
    q.onblocked = () => rebuildStatus('Закройте другие вкладки с досками — пересборка ждёт их');
  });
}
// записи одной базы в другую, по одной (ключи — заранее одним списком)
async function rawIdbCopy(from, to, onStep){
  const keys = await rawIdbReq(from, 'readonly', st => st.getAllKeys());
  for (let i = 0; i < keys.length; i++){
    const v = await rawIdbReq(from, 'readonly', st => st.get(keys[i]));
    await rawIdbReq(to, 'readwrite', st => st.put(v, keys[i]));
    if (onStep) onStep(i + 1, keys.length);
  }
  const got = await rawIdbReq(to, 'readonly', st => st.count());
  if (got < keys.length) throw new Error(`скопировано ${got} записей из ${keys.length}`);
  return keys.length;
}
function rebuildStatus(text){
  const btn = document.getElementById('blRebuild');
  const lbl = btn && btn.querySelector('span');
  if (lbl) lbl.textContent = text || 'Пересобрать хранилище';
  if (btn) btn.disabled = !!text;
  // пункт живёт в меню «Ещё», а оно закрывается сразу после выбора — ход
  // пересборки (и «закройте другие вкладки») показываем на самой кнопке меню
  const more = document.getElementById('blMoreLabel');
  if (more) more.textContent = text || 'Ещё';
}
function rebuildStage(v){ try { if (v) localStorage.setItem(REBUILD_KEY, v); else localStorage.removeItem(REBUILD_KEY); } catch (e) {} }
// архив по одной доске: строки досок складываются в Blob кусками, целиком
// в память (как у «Выгрузить все доски») ничего не поднимается
async function downloadArchiveStreamed(fileName){
  const idx = await idbGet('db');
  const boards = (idx && Array.isArray(idx.boards)) ? idx.boards : [];
  const head = { __app: 'oge-boards', __kind: 'boards-archive', __version: 1, exportedAt: nowTs(), sortMode: idx && idx.sortMode, folders: (idx && idx.folders) || [] };
  const parts = [JSON.stringify(head).slice(0, -1) + ',"boards":['];
  for (let i = 0; i < boards.length; i++){
    const b = boards[i];
    const h = (await idbGet(IDB_BOARD_PREFIX + b.id)) || {};
    parts.push((i ? ',' : '') + JSON.stringify(Object.assign({}, b, { objects: h.objects || [], imageLib: h.imageLib || [] })));
    rebuildStatus(`Файл-страховка: ${i + 1} из ${boards.length}`);
  }
  parts.push(']}');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(parts, { type: 'application/json' }));
  a.download = fileName;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return boards.length;
}
// шаги 4–5: из временной базы в новую и уборка; зовётся и кнопкой, и при
// загрузке страницы, если прошлая пересборка оборвалась после удаления
async function rebuildFinish(){
  if (boardsStorageLocked) return;
  const tmp = await rawIdbOpen(IDB_TMP_NAME);
  // Замок: оборванную пересборку начинал более новый код (индекс в копии
  // новее нашего) — дописывать её по-старому нельзя. Копию и этап не
  // трогаем: их доведёт новый код после перезагрузки
  if (storedIsNewer(await rawIdbReq(tmp, 'readonly', st => st.get('db')))) { tmp.close(); lockStorage(); return; }
  const main = await idbOpen();
  await rawIdbCopy(tmp, main, (i, n) => rebuildStatus(`Запись заново: ${i} из ${n}`));
  tmp.close();
  rebuildStage('');
  await rawIdbDelete(IDB_TMP_NAME);
}
async function rebuildStorage(){
  if (!window.indexedDB) return;
  // Замок: пересборка переписывает всё хранилище — при новом формате на
  // диске это затёрло бы его старым кодом
  if (boardsStorageLocked) { alert(OUTDATED_TEXT); return; }
  if (!confirm('Пересобрать хранилище досок?\n\nЭто лечит случай, когда доски сильно тормозят или вкладка падает. '
    + 'Сначала скачается файл со всеми досками (страховка), потом хранилище запишется заново. '
    + 'Займёт до пары минут — вкладку не закрывайте.')) return;
  try {
    rebuildStatus('Сохраняю…');
    await idbSaveDB();
    const d = new Date(), pad = n => String(n).padStart(2, '0');
    await downloadArchiveStreamed(`доски-пересборка-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.boards.json`);
    // временная база могла остаться от оборванной попытки — с чистого листа
    await rawIdbDelete(IDB_TMP_NAME);
    const tmp = await rawIdbOpen(IDB_TMP_NAME);
    const main = await idbOpen();
    await rawIdbCopy(main, tmp, (i, n) => rebuildStatus(`Копирую: ${i} из ${n}`));
    // пока шла пересборка, соседняя вкладка могла обновиться — тогда индекс
    // нового формата лежит в копии (успела до копирования) или ТОЛЬКО в
    // основной базе (записала уже после): смотрим обе, и основную — самой
    // последней, чтобы от проверки до удаления шло только синхронное. Тогда
    // удалять основную базу ради записи старым кодом нельзя: убираем копию
    // и останавливаемся. Полностью закрыть щель нельзя — IndexedDB не умеет
    // «проверить и удалить» одним действием, — но она сжата до долей секунды
    const tmpIdx = await rawIdbReq(tmp, 'readonly', st => st.get('db'));
    const mainIdx = await rawIdbReq(main, 'readonly', st => st.get('db'));
    if (boardsStorageLocked || storedIsNewer(tmpIdx) || storedIsNewer(mainIdx)) {
      tmp.close();
      await rawIdbDelete(IDB_TMP_NAME);
      lockStorage();
      rebuildStatus('');
      alert(OUTDATED_TEXT);
      return;
    }
    tmp.close();
    // с этого места записи живут во временной базе — шаг помечаем ДО удаления
    rebuildStage('copied');
    rebuildStatus('Удаляю старое хранилище…');
    if (idbCurrentDb){ try { idbCurrentDb.close(); } catch (e) {} }
    idbPromise = null; idbCurrentDb = null;
    await rawIdbDelete(IDB_NAME);
    await rebuildFinish();
    rebuildStatus('Готово — перезагружаю');
    location.hash = '';
    location.reload();
  } catch (err) {
    console.error('[boards] пересборка хранилища:', err);
    rebuildStatus('');
    alert('Пересборка не удалась: ' + ((err && err.message) || err) + '\n\nДоски не потеряны: файл-страховка уже скачан, '
      + 'а если старое хранилище успели удалить — записи лежат во временной базе и вернутся сами при следующей загрузке страницы.');
  }
}
// оборвалась после удаления старой базы — доводим до конца до чтения досок
function rebuildResume(){
  let stage = null;
  try { stage = localStorage.getItem(REBUILD_KEY); } catch (e) {}
  if (stage !== 'copied' || !window.indexedDB) return Promise.resolve();
  console.warn('[boards] прошлая пересборка хранилища оборвалась — дописываю записи из временной базы');
  return rebuildFinish().catch(err => console.error('[boards] не удалось довести пересборку:', err));
}

/* ── окно выбора версии для спорной доски ─────────────────────────────
   Показываем по одной: что за доска, чем версии отличаются (когда над
   каждой работали, сколько весит), и галочку «так же для остальных» —
   чтобы не отвечать на каждую по отдельности. */
function askWhichVersion(mine, theirs, restCount){
  return new Promise(resolve => {
    const wrap = document.createElement('div');
    wrap.className = 'bl-conflict-back';
    wrap.innerHTML = `
      <div class="bl-conflict">
        <div class="bl-conflict-title">Доска «${escHtml(mine.name || theirs.name)}» изменена в двух местах</div>
        <div class="bl-conflict-sub">Соединить их автоматически нельзя — выберите, какую версию оставить.</div>
        <div class="bl-conflict-cols">
          <label class="bl-conflict-opt">
            <input type="radio" name="blConflictPick" value="mine" checked>
            <span class="bl-conflict-h">Эта версия (здесь)</span>
            <span class="bl-conflict-m">работали: ${fmtWhen(workedAt(mine))}</span>
            <span class="bl-conflict-m">объектов: ${(mine.objects||[]).length} · ${boardWeight(mine)} КБ</span>
          </label>
          <label class="bl-conflict-opt">
            <input type="radio" name="blConflictPick" value="theirs">
            <span class="bl-conflict-h">Версия из файла</span>
            <span class="bl-conflict-m">работали: ${fmtWhen(workedAt(theirs))}</span>
            <span class="bl-conflict-m">объектов: ${(theirs.objects||[]).length} · ${boardWeight(theirs)} КБ</span>
          </label>
          <label class="bl-conflict-opt">
            <input type="radio" name="blConflictPick" value="both">
            <span class="bl-conflict-h">Оставить обе</span>
            <span class="bl-conflict-m">версия из файла ляжет рядом отдельной доской</span>
          </label>
        </div>
        <label class="bl-conflict-all${restCount > 0 ? '' : ' hidden'}">
          <input type="checkbox" id="blConflictAll"> Так же для остальных спорных досок (ещё ${restCount})
        </label>
        <div class="bl-conflict-btns"><button id="blConflictOk">Применить</button></div>
      </div>`;
    document.body.appendChild(wrap);
    wrap.querySelector('#blConflictOk').addEventListener('click', () => {
      const pick = wrap.querySelector('input[name="blConflictPick"]:checked').value;
      const all = wrap.querySelector('#blConflictAll').checked;
      wrap.remove();
      resolve({ pick, all });
    });
  });
}

/* ═══ Промпт №40: окно «Резервные копии» ═══
   Восстановление — только добавляющее: ничего из того, что есть сейчас, оно
   не стирает. Доска, которой сейчас нет, возвращается как была; доска,
   которая есть, но в копии полнее, кладётся рядом отдельной доской с датой
   в названии — а дальше уже человек решает, какая ему нужна. */
function openSnapshotsModal(){
  listSnapshots().then(snaps => {
    const wrap = document.createElement('div');
    wrap.className = 'bl-conflict-back';
    const rows = snaps.length ? snaps.map((sn, i) => {
      const boards = sn.db.boards || [];
      const objs = boards.reduce((n, b) => n + (b.objects || []).length, 0);
      return `<label class="bl-conflict-opt">
          <input type="radio" name="blSnapPick" value="${i}"${i === 0 ? ' checked' : ''}>
          <span class="bl-conflict-h">Копия от ${fmtWhen(sn.at)}</span>
          <span class="bl-conflict-m">досок: ${boards.length} · объектов: ${objs}</span>
        </label>`;
    }).join('') : '<div class="bl-conflict-sub">Копий пока нет — они появляются сами, примерно раз в четверть часа работы.</div>';
    wrap.innerHTML = `
      <div class="bl-conflict">
        <div class="bl-conflict-title">Резервные копии</div>
        <div class="bl-conflict-sub">Копии складываются автоматически. Восстановление только добавляет: ничего из того, что есть сейчас, не пропадёт.</div>
        <div class="bl-conflict-cols">${rows}</div>
        <div class="bl-conflict-btns">
          ${snaps.length ? '<button id="blSnapOk">Восстановить</button>' : ''}
          <button id="blSnapCancel">Закрыть</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    wrap.querySelector('#blSnapCancel').addEventListener('click', () => wrap.remove());
    const ok = wrap.querySelector('#blSnapOk');
    if (ok) ok.addEventListener('click', () => {
      const i = +wrap.querySelector('input[name="blSnapPick"]:checked').value;
      wrap.remove();
      restoreFromSnapshot(snaps[i]);
    });
  });
}
function restoreFromSnapshot(sn){
  // Промпт №47: сравнение «что полнее» ниже читает mine.objects — доска
  // могла быть ещё не подгружена в память (см. ensureBoardLoaded), сначала
  // догружаем всех «своих» кандидатов, иначе сравнение соврёт (посчитает
  // недогруженную доску пустой) и создаст лишнюю копию.
  // pinAllBoards() — см. Промпт №48: то же самое соображение, что и в
  // exportAllBoardsArchive — не даём unloadBoard() выдернуть доску, пока
  // сравниваем её с копией
  pinAllBoards();
  Promise.all((sn.db.boards || []).map(sb => ensureBoardLoaded(DB.boards.find(b => b.id === sb.id))))
    .then(() => restoreFromSnapshotReady(sn), alertBoardReadFailed)
    .finally(unpinAllBoards);
}
function restoreFromSnapshotReady(sn){
  const when = fmtWhen(sn.at);
  let back = 0, copies = 0;
  (sn.db.boards || []).forEach(sb => {
    const mine = DB.boards.find(b => b.id === sb.id);
    if (!mine){
      const b = JSON.parse(JSON.stringify(sb));
      // след об удалении мешал бы доске вернуться — раз человек восстанавливает
      // осознанно, снимаем его
      DB.deleted = (DB.deleted || []).filter(d => d.id !== b.id);
      DB.boards.push(b); markBoardDirty(b.id); back++;
      return;
    }
    if ((sb.objects || []).length > (mine.objects || []).length){
      const b = JSON.parse(JSON.stringify(sb));
      b.id = uid();
      b.name = (sb.name || 'Доска') + ' (копия от ' + when + ')';
      b.createdAt = nowTs(); b.updatedAt = nowTs(); b.syncedAt = 0; b.pairMissing = false;
      DB.boards.push(b); markBoardDirty(b.id); copies++;
    }
  });
  (sn.db.folders || []).forEach(sf => {
    if (!DB.folders.some(f => f.id === sf.id)){
      DB.deleted = (DB.deleted || []).filter(d => d.id !== sf.id);
      DB.folders.push(JSON.parse(JSON.stringify(sf)));
    }
  });
  idbSaveDB();
  renderList();
  alert(back || copies
    ? `Восстановлено из копии от ${when}:\n· вернулось досок: ${back}\n· добавлено копий более полных версий: ${copies}`
    : `В копии от ${when} нет ничего, чего не было бы сейчас.`);
}

/* ── слияние архива ───────────────────────────────────────────────── */
async function mergeArchive(payload){
  // Промпт №48: слияние может подолгу ждать пользователя в askWhichVersion
  // (диалог выбора версии) с уже подгруженной mine — держим pin на всё
  // время функции, а не только вокруг ensureBoardLoaded, иначе unloadBoard
  // успеет отработать прямо во время ожидания клика в диалоге
  pinAllBoards();
  try {
    return await mergeArchiveReady(payload);
  } finally {
    unpinAllBoards();
  }
}
async function mergeArchiveReady(payload){
  const stamp = nowTs();
  const theirBoards = Array.isArray(payload.boards) ? payload.boards : [];
  const theirFolders = Array.isArray(payload.folders) ? payload.folders : [];

  // папки: по id, недостающие добавляем, имя берём у более свежей стороны
  theirFolders.forEach(tf => {
    const mine = DB.folders.find(f => f.id === tf.id);
    if (!mine) DB.folders.push(JSON.parse(JSON.stringify(tf)));
    else if ((tf.updatedAt || 0) > (mine.updatedAt || 0)) mine.name = tf.name;
  });

  const stats = { added: 0, updated: 0, kept: 0, both: 0, marked: 0 };
  const theirIds = new Set(theirBoards.map(b => b.id));
  let blanket = null;   // выбор, применяемый к остальным спорным доскам

  // сначала считаем спорные — чтобы в окне честно писать, сколько осталось
  const conflicts = theirBoards.filter(tb => {
    const mine = DB.boards.find(b => b.id === tb.id);
    if (!mine) return false;
    const base = Math.max(mine.syncedAt || 0, tb.syncedAt || 0);
    return (mine.updatedAt || 0) > base && (tb.updatedAt || 0) > base;
  }).map(b => b.id);
  let conflictsLeft = conflicts.length;

  for (const tb of theirBoards){
    const idx = DB.boards.findIndex(b => b.id === tb.id);
    if (idx < 0){
      const copy = JSON.parse(JSON.stringify(tb));
      copy.syncedAt = stamp;
      copy.pairMissing = false;
      DB.boards.push(copy);
      markBoardDirty(copy.id);
      stats.added++;
      continue;
    }
    const mine = DB.boards[idx];
    mine.pairMissing = false;

    if (conflicts.indexOf(tb.id) >= 0){
      conflictsLeft--;
      let choice = blanket;
      if (!choice){
        // окно сравнения ниже читает mine.objects — доска могла быть ещё не
        // подгружена в память (см. ensureBoardLoaded)
        await ensureBoardLoaded(mine);
        const res = await askWhichVersion(mine, tb, conflictsLeft);
        choice = res.pick;
        if (res.all) blanket = res.pick;
      }
      if (choice === 'theirs'){
        const copy = bumpRev(JSON.parse(JSON.stringify(tb)), mine, tb);
        copy.syncedAt = stamp; copy.pairMissing = false;
        DB.boards[idx] = copy; markBoardDirty(copy.id); stats.updated++;
      } else if (choice === 'both'){
        const copy = JSON.parse(JSON.stringify(tb));
        copy.id = uid();
        copy.name = (tb.name || 'Доска') + ' (версия из файла)';
        copy.syncedAt = stamp; copy.pairMissing = false;
        DB.boards.push(copy);
        markBoardDirty(copy.id);
        mine.syncedAt = stamp;
        stats.both++;
      } else {
        mine.syncedAt = stamp; stats.kept++;
      }
      continue;
    }

    // спора нет — просто берём ту версию, над которой работали позже
    if ((tb.updatedAt || 0) > (mine.updatedAt || 0)){
      const copy = bumpRev(JSON.parse(JSON.stringify(tb)), mine, tb);
      copy.syncedAt = stamp; copy.pairMissing = false;
      DB.boards[idx] = copy; markBoardDirty(copy.id); stats.updated++;
    } else {
      mine.syncedAt = stamp; stats.kept++;
    }
  }

  // доски, которых в файле не оказалось: может быть, их удалили на другом
  // устройстве, а может быть — создали только здесь. Не гадаем и ничего не
  // трогаем, просто помечаем точкой, чтобы это было видно с первого взгляда
  DB.boards.forEach(b => {
    if (!theirIds.has(b.id) && (b.syncedAt || 0) < stamp){
      b.pairMissing = true;
      stats.marked++;
    }
  });

  saveDB();
  renderList();
  const parts = [];
  if (stats.added) parts.push('добавлено: ' + stats.added);
  if (stats.updated) parts.push('обновлено: ' + stats.updated);
  if (stats.kept) parts.push('оставлено своих: ' + stats.kept);
  if (stats.both) parts.push('сохранено обеих версий: ' + stats.both);
  if (stats.marked) parts.push('без пары (помечены точкой): ' + stats.marked);
  alert('Доски перенесены.\n' + (parts.join('\n') || 'изменений нет'));
  return stats;
}

function importAnyBoardsFile(file){
  // Замок: доски из файла некуда записать — не делаем вид, что загрузили
  if (boardsStorageLocked) { alert(OUTDATED_TEXT); return; }
  const reader = new FileReader();
  reader.onload = async () => {
    let payload = null;
    try { payload = JSON.parse(reader.result); } catch (e) {}
    if (payload && payload.__kind === 'boards-archive'){
      try { await mergeArchive(payload); }
      catch (e) {
        // сюда приходим, если посреди переноса не прочиталась одна из своих
        // досок (окно сравнения версий) — часть досок из файла к этому
        // моменту уже добавлена. Повторная загрузка того же файла безопасна:
        // слияние идёт по id, уже перенесённое просто совпадёт
        console.error('[boards] перенос из файла прерван:', e);
        renderList();
        alert('Перенос прерван: не получилось прочитать одну из досок в памяти браузера. '
          + 'Часть досок из файла уже добавлена. Перезагрузите страницу и загрузите тот же файл ещё раз.');
      }
      return;
    }
    if (payload && payload.__kind === 'board-export' && payload.board){ importBoardPayload(payload.board); return; }
    alert('Не удалось прочитать файл — это не файл досок.');
  };
  reader.readAsText(file);
}

function importBoardPayload(src){
  if (!src || !Array.isArray(src.objects)){ alert('Файл доски испорчен.'); return; }
  const folderStillExists = src.folderId && DB.folders.some(f => f.id === src.folderId);
  const b = Object.assign({}, src, {
    id: uid(),
    folderId: folderStillExists ? src.folderId : null,
    createdAt: nowTs(), updatedAt: nowTs(), lastOpenedAt: null,
  });
  DB.boards.push(b);
  markBoardDirty(b.id);
  saveDB();
  renderList();
  alert(`Доска «${b.name}» загружена.`);
}
/* ───────── палитра — привязана к переменным темы, поэтому чернила
   остаются читаемыми что на светлой, что на тёмной бумаге ───────── */
const PALETTE = [
  { tok: '--pencil',  name: 'Чёрный/белый' },
  { tok: '--ink',     name: 'Синий' },
  { tok: '--teacher', name: 'Красный' },
  { tok: '--ok',      name: 'Зелёный' },
  { tok: '--moved',   name: 'Голубой' },
];
/* Промпт №54: значения переменных темы кэшируем. resolveColor зовётся на
   КАЖДЫЙ объект КАЖДЫЙ кадр (render → renderObject), и каждый вызов
   getComputedStyle(...).getPropertyValue стоил заметно: на доске из 2500
   штрихов в кадре это ~15% времени отрисовки. Переменные темы меняются только
   при смене темы или оттенка бумаги, поэтому следим за их атрибутами. */
const themeVarCache = new Map();
function themeVar(name){
  let v = themeVarCache.get(name);
  if (v === undefined) {
    v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    themeVarCache.set(name, v);
  }
  return v;
}
const taskVarCache = new Map();
function taskVar(name){
  if (!taskVarCache.has(name)) {
    const layer = taskLayer();
    layer.dataset.theme = boardTaskMode();
    taskVarCache.set(name, getComputedStyle(layer).getPropertyValue(name).trim());
  }
  return taskVarCache.get(name);
}
function refreshBoardColors(){
  themeVarCache.clear();
  taskVarCache.clear();
  if (taskLayerEl) taskLayerEl.dataset.theme = boardTaskMode();
  // Сохранённые пиксели и образцы инструментов используют прежние цвета.
  if (typeof boardCacheReset === 'function') boardCacheReset('оформление');
  if (boardActive) {
    if (typeof deckThumbsInvalidate === 'function' && isDeckBoard()) {
      deckInkSync();
      deckThumbsInvalidate();
    }
    renderSwatches();
    scheduleRedraw();
  }
}
new MutationObserver(refreshBoardColors).observe(document.documentElement, {
  attributes: true, attributeFilter: ['data-theme', 'data-board-paper', 'data-task-theme']
});
window.addEventListener('mathh-accent-change', refreshBoardColors);
function resolveColor(tok){
  // Промпт №87: на тёмной подложке слайда перо по умолчанию светлое
  if (tok === '--pencil' && typeof deckInkOnDark !== 'undefined' && deckInkOnDark) return DECK_DARK_INK;
  if (tok === '--pencil' && !document.documentElement.classList.contains('deck-mode')) return themeVar('--board-pencil') || themeVar(tok);
  if (tok === '--pencil' && typeof deckLightPaper === 'function' && deckLightPaper()) return themeVar('--pencil-light');
  // В сохранённых штрихах --ink означает именно синие чернила.
  if (tok === '--ink') return themeVar('--board-blue');
  if (typeof tok === 'string' && tok.indexOf('--') === 0) return themeVar(tok) || '#000';
  return tok || '#000';
}
// canvas 2D context НЕ умеет резолвить CSS-переменные внутри строки font
// (в отличие от обычных DOM-элементов) — присвоение вида
// `ctx.font = fs+'px ' + UI_FONT_FAMILY` целиком отклоняется как
// невалидное и молча откатывается к дефолту canvas (`10px sans-serif`),
// из-за чего ЛЮБОЙ текст на канвасе (подписи листов, надписи углов,
// «Загрузка…» у картинок и, главное, сам инструмент «Текст») всегда
// рисовался и измерялся крошечным 10px шрифтом независимо от заданного
// размера. Резолвим переменную один раз здесь и везде подставляем уже
// готовое значение семейства шрифтов, а не саму переменную
const UI_FONT_FAMILY = getComputedStyle(document.documentElement).getPropertyValue('--font-ui').trim() || 'sans-serif';

/* ═══════════════════════════════════════════════════════════════════════
   ЭКРАН 1 — список папок и досок
   ═══════════════════════════════════════════════════════════════════════ */
const screenList = document.getElementById('screenList');
const screenBoard = document.getElementById('screenBoard');
let curFolderId = null;   // null = «Все доски» (корень), '__recent' = «Недавние», иначе id папки
let sortMode = 'schedule';   // при загрузке восстанавливаем явный выбор преподавателя
// 'my' — порядок, который пользователь выставил сам, перетаскивая карточки.
// Это просто порядок элементов в самих массивах DB.folders/DB.boards, поэтому
// он переживает перезагрузку вместе с досками и не требует отдельных полей.
let searchQuery = '';

function folderIcon(){
  return '<svg viewBox="0 0 24 24" fill="none"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" stroke="currentColor" stroke-width="1.6"/></svg>';
}
function boardIcon(){
  return '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="14" rx="2" stroke="currentColor" stroke-width="1.6"/><path d="M7 20h10M9 17v3M15 17v3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
}
function clockIcon(){
  return '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.6"/><path d="M12 7v5l3.5 2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
}
function allIcon(){
  return '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="7" height="7" rx="1.4" stroke="currentColor" stroke-width="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.4" stroke="currentColor" stroke-width="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.4" stroke="currentColor" stroke-width="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.4" stroke="currentColor" stroke-width="1.6"/></svg>';
}
// значок презентации живёт здесь, а не в deck-core.js: список досок рисуется
// до того, как модуль презентаций подгружен (№96)
function deckIcon(){
  return '<svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="4" width="13" height="9" rx="1.5" stroke="currentColor" stroke-width="1.6"/><rect x="8.5" y="10" width="13" height="9" rx="1.5" fill="var(--paper)" stroke="currentColor" stroke-width="1.6"/></svg>';
}
// разделы списка, которые не папки: доску в них не «кладут», новая доска из
// них создаётся в корне
function isSpecialNav(v){ return v === '__recent' || v === '__trash' || v === '__fromServer'; }

/* Раздел «С сервера»: мои облачные доски, которые ни разу не открывались в
   этом браузере. Сюда попадают доски, удалённые ДО появления корзины: тогда
   удаление было только в браузере, строка оставалась на сервере, и в
   чистом браузере или на другом устройстве импорт заводит её как обычную.
   Отличить такую от нужной доски, созданной на другом устройстве, браузер
   не может — поэтому ничего сам не стирает, а показывает их отдельно:
   владелец сам отмечает лишние и жмёт «Удалить навсегда» (с подтверждением;
   на сервер — тот же boards_delete_now, что и из корзины). Открытая хоть
   раз доска из раздела уходит (lastOpenedAt) */
function isFromServerUnopened(b){
  return !!(b && b.cloudBoardId && b.cloudRole === 'owner' && !b.lastOpenedAt && !b.trashedAt && !b.cloudPendingId);
}
function serverCopyLabel(b){
  if (!isFullyCloud(b) || isTrashed(b)) return '';
  const local = b.lastOpenedAt ? '<span class="bl-local-copy" hidden>, <span>сохранена локально</span></span>' : '';
  return ' · <span class="bl-from-server"><span>с сервера</span>' + local + '</span>';
}

// При первом входе даже часть ответа может попасть на диск. Незавершённую
// загрузку запоминаем отдельно от данных урока, в том числе при перезагрузке.
const firstCloudLoads = new Set();
const firstCloudLoadKey = 'boards:awaiting-copy:';
function awaitingFirstCloudLoad(id){
  if (firstCloudLoads.has(id)) return true;
  try { return localStorage.getItem(firstCloudLoadKey + id) === '1'; }
  catch (e) { return false; }
}
function trackFirstCloudLoad(b){
  if (!isFullyCloud(b)) return;
  const openedWithContent = b.lastOpenedAt && (b.objects?.length || b.imageLib?.length);
  if (openedWithContent && !awaitingFirstCloudLoad(b.id)) return;
  firstCloudLoads.add(b.id);
  try { localStorage.setItem(firstCloudLoadKey + b.id, '1'); } catch (e) {}
}
function cloudLoadComplete(b){
  return b && firstCloudLoads.has(b.id) && window.__cloudDiffTest?.loadState?.() === 'done';
}
function confirmFirstCloudLoad(b){
  if (cloudOnly || boardsStorageLocked || saveFailedWarned || dirtyBoardIds.has(b.id)) return;
  firstCloudLoads.delete(b.id);
  try { localStorage.removeItem(firstCloudLoadKey + b.id); } catch (e) {}
}
window.addEventListener('storage', e => {
  if (!e.key?.startsWith(firstCloudLoadKey)) return;
  if (e.newValue === null) firstCloudLoads.delete(e.key.slice(firstCloudLoadKey.length));
  if (!boardActive) refreshLocalCopyLabels();
});

let copyLabelRequest = 0;
async function refreshLocalCopyLabels(){
  const request = ++copyLabelRequest;
  const labels = document.querySelectorAll('#blGrid .bl-local-copy');
  if (!labels.length) return;
  let keys;
  if (!cloudOnly && !boardsStorageLocked && !saveFailedWarned) {
    try {
      // Читаем только ключи сохранённых полотен, без картинок и штрихов всех уроков.
      const range = IDBKeyRange.bound(IDB_BOARD_PREFIX, IDB_BOARD_PREFIX + '\uffff');
      const db = await idbOpen();
      keys = new Set(await rawIdbReq(db, 'readonly', store => store.getAllKeys(range)));
    } catch (e) { /* Без подтверждения на карточке остаётся только «с сервера». */ }
  }
  if (request !== copyLabelRequest) return;
  for (const label of labels){
    const id = label.closest('[data-board]').dataset.board;
    const saved = keys?.has(IDB_BOARD_PREFIX + id) && !awaitingFirstCloudLoad(id)
      && !dirtyBoardIds.has(id) && !cloudOnly && !boardsStorageLocked && !saveFailedWarned;
    label.hidden = !saved;
  }
}
function fromServerView(){ return curFolderId === '__fromServer' && !searchQuery; }

/* ═══ №113: доски и презентации — два разных раздела ═══
   Презентации ещё в бете, поэтому по умолчанию список показывает ТОЛЬКО
   доски: ни в «Недавних», ни в папках, ни в поиске, ни в корзине презентаций
   не видно. Увидеть их можно, явно переключив вид: «Презентации» (только
   они) или «Все доски и презентации» (вперемешку). Вид не запоминается между
   заходами нарочно: пока раздел в бете, каждый заход начинается с обычных
   досок, а на презентации ведёт адрес boards.html#decks. */
let listKind = 'boards';   // 'boards' | 'all' | 'decks'
function kindMatch(b){
  if (listKind === 'all') return true;
  return listKind === 'decks' ? boardIsDeck(b) : !boardIsDeck(b);
}
// живые доски выбранного вида. Сама liveBoards() вида не знает: удаление
// папки обязано унести в корзину и презентации внутри неё, какой бы вид ни
// был включён, иначе они остались бы без папки и без корзины
function kindBoards(){ return liveBoards().filter(kindMatch); }
function kindTrashed(){ return DB.boards.filter(b => isTrashed(b) && kindMatch(b)); }
function kindFromServer(){ return kindBoards().filter(isFromServerUnopened); }
const LIST_KIND_TITLES = { boards: 'Основные доски', all: 'Все доски и презентации', decks: 'Презентации' };
function setListKind(k){
  if (!LIST_KIND_TITLES[k] || k === listKind) return;
  listKind = k;
  renderList();   // выделение из чужого вида подрежет blSyncSelection в конце renderList
  syncListHash();
}
function curRealFolderId(){ return (curFolderId && !isSpecialNav(curFolderId)) ? curFolderId : null; }

/* ═══════════════════════════════════════════════════════════════════════
   Промпт №96: презентации — свой раздел и свой код, который подгружается,
   только когда открыта презентация.

   Зачем. Презентации растут: впереди импорт PPTX и PDF, экспорт, шрифты,
   редактор форматированного текста — это в разы тяжелее листания слайдов.
   Обычная доска этого кода не выполняет и даже не скачивает: сломался
   импорт — доски этого не заметят, а страница досок не тяжелеет.

   Как. Модули презентаций (DECK_MODULES) — обычные скрипты, грузятся по
   порядку тегом <script> при первом открытии презентации (openBoard,
   deckAdopt, «Создать презентацию», доска учителя у ученика). Хуки в этом
   файле и раньше вызывали их через typeof — без модуля они молчат. Чтобы
   урок не сорвался, если связь пропадёт уже после загрузки страницы,
   файлы заранее скачиваются в кэш браузера (fetch без выполнения).
   ═══════════════════════════════════════════════════════════════════════ */
// №101: deck-toolbar.js — панель инструментов презентации, строго после
// deck-core.js (берёт его узлы и функции)
const DECK_MODULES = ['deck-core.js', 'deck-toolbar.js'];
let deckLoadPromise = null;
function deckModuleReady(){ return typeof deckOnOpen === 'function'; }
// признак презентации — служебный объект слайдов: у облачной доски с другого
// устройства поля kind в индексе может не быть (раздел 6б)
function boardIsDeck(b){
  return !!b && (b.kind === 'deck' || (Array.isArray(b.objects) && b.objects.some(o => o && o.type === 'deck')));
}
function ensureDeckModule(){
  if (deckModuleReady()) return Promise.resolve();
  if (deckLoadPromise) return deckLoadPromise;
  deckLoadPromise = DECK_MODULES.reduce((p, src) => p.then(() => new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => { s.remove(); reject(new Error('не загрузился ' + src)); };
    document.head.appendChild(s);
  })), Promise.resolve()).catch(err => {
    // следующая попытка — заново: связь могла вернуться
    deckLoadPromise = null;
    throw err;
  });
  return deckLoadPromise;
}
function deckLoadFailed(){
  alert('Не удалось загрузить презентации — проверьте связь с интернетом и попробуйте ещё раз.');
}
// прогрев кэша: скачать, но не выполнять. Через пару секунд после старта,
// чтобы не мешать первой отрисовке
setTimeout(() => {
  // только на странице досок: тренажёры тоже подключают этот файл, а
  // презентаций там нет
  if (deckModuleReady() || typeof fetch !== 'function' || !document.getElementById('blCreateDeck')) return;
  DECK_MODULES.forEach(src => { fetch(src, { cache: 'force-cache' }).catch(() => {}); });
}, 2500);
// облачная доска приходит без kind, а её объекты — уже после открытия
// (boards-cloud.js зовёт window.deckAdopt). Пока модуля нет — подгружаем и
// передаём настоящему deckAdopt из deck-core.js (он заменит эту заглушку)
window.deckAdopt = function deckAdoptStub(b){
  if (typeof B === 'undefined' || b !== B || !boardIsDeck(b)) return;
  ensureDeckModule().then(() => {
    if (window.deckAdopt !== deckAdoptStub && b === B) window.deckAdopt(b);
  }, deckLoadFailed);
};

function fmtDate(ts){
  if (!ts) return '';
  const d = new Date(ts);
  const pad = n => String(n).padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth()+1)}.${d.getFullYear()} в ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function renderNav(){
  const live = kindBoards();
  const recentCount = live.filter(b => b.lastOpenedAt).length;
  const trashCount = kindTrashed().length;
  let html = `
    <button class="bl-nav-item${curFolderId==='__recent'?' active':''}" data-nav="__recent">${clockIcon()}Недавние<span class="cnt">${recentCount}</span></button>
    <button class="bl-nav-item${curFolderId===null?' active':''}" data-nav="__root">${allIcon()}Все доски<span class="cnt">${live.length}</span></button>
    <div class="bl-folders">
  `;
  DB.folders.forEach(f => {
    const n = live.filter(b => b.folderId === f.id).length;
    html += `<button class="bl-nav-item bl-folder-item${curFolderId===f.id?' active':''}" data-nav="${f.id}">${folderIcon()}${escHtml(f.name)}<span class="cnt">${n}</span></button>`;
  });
  html += '</div>';
  html += `<button class="bl-nav-item bl-nav-trash${curFolderId==='__trash'?' active':''}" data-nav="__trash" title="Удалённые доски — 5 дней их можно восстановить">${trashIcon()}Корзина<span class="cnt">${trashCount}</span></button>`;
  const fromServerCount = kindFromServer().length;
  if (fromServerCount || curFolderId === '__fromServer')
    html += `<button class="bl-nav-item bl-nav-fromserver${curFolderId==='__fromServer'?' active':''}" data-nav="__fromServer" title="Ваши облачные доски, которые ни разу не открывались в этом браузере. Среди них могут быть удалённые до появления корзины">${cloudNavIcon()}С сервера<span class="cnt">${fromServerCount}</span></button>`;
  document.getElementById('blNav').innerHTML = html;
  document.querySelectorAll('.bl-nav-item').forEach(btn => {
    btn.addEventListener('click', () => {
      if (blSuppressClick) return;
      const v = btn.dataset.nav;
      curFolderId = v === '__root' ? null : v === '__recent' ? '__recent' : v;
      searchQuery = '';
      document.getElementById('blSearch').value = '';
      renderList();
      syncListHash();
    });
  });
}

function escHtml(s){ return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

function boardLesson(b){
  const lesson = window.BoardLessonSchedule?.mark(b);
  return lesson && !isTrashed(b) && !boardIsDeck(b) ? lesson : null;
}

function currentBoardsAndFolders(){
  // доски из корзины видны только в самой корзине — ни в поиске, ни в
  // «Недавних», ни в папках, из которых их удалили
  const live = kindBoards();
  if (searchQuery){
    const q = searchQuery.toLowerCase();
    return {
      folders: DB.folders.filter(f => f.name.toLowerCase().includes(q)),
      boards: live.filter(b => b.name.toLowerCase().includes(q)),
    };
  }
  if (inTrashView()){
    // свежеудалённые сверху: их чаще всего и хотят вернуть
    return { folders: [], boards: kindTrashed().sort((a, b) => (b.trashedAt || 0) - (a.trashedAt || 0)) };
  }
  if (fromServerView()){
    return { folders: [], boards: kindFromServer() };
  }
  if (curFolderId === '__recent'){
    return { folders: [], boards: live.filter(b => b.lastOpenedAt) };
  }
  // №96: в виде «Презентации» корень — все презентации сразу, в какой бы
  // папке они ни лежали (так было у раздела «Презентации» до №113)
  if (curFolderId === null && listKind === 'decks'){
    return { folders: [], boards: live };
  }
  if (curFolderId === null){
    // Вынесенная к уроку карточка по-прежнему принадлежит своей папке.
    return { folders: DB.folders, boards: live.filter(b => !b.folderId || sortMode === 'schedule' && boardLesson(b)) };
  }
  return { folders: [], boards: live.filter(b => b.folderId === curFolderId) };
}

function sortBoards(list, mode = sortMode){
  const arr = list.slice();
  if (mode === 'my') return arr;   // как расставил пользователь — не трогаем
  // «по дате работы» — когда доску последний раз открывали или правили;
  // для повседневной работы это куда полезнее даты создания
  if (mode === 'schedule') {
    arr.sort((a, b) => {
      const x = boardLesson(a), y = boardLesson(b);
      if (x && y) return x.rank - y.rank || x.start - y.start;
      if (x || y) return x ? -1 : 1;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }
  else if (mode === 'work') arr.sort((a,b) => workedAt(b) - workedAt(a));
  else if (mode === 'new') arr.sort((a,b) => (b.createdAt||0) - (a.createdAt||0));
  else if (mode === 'old') arr.sort((a,b) => (a.createdAt||0) - (b.createdAt||0));
  else arr.sort((a,b) => a.name.localeCompare(b.name, 'ru'));
  return arr;
}


/* ═══════════════════════════════════════════════════════════════════════
   Перетаскивание карточек в списке досок

   Как в проводнике: тянешь карточку левой кнопкой — она едет за курсором;
   бросаешь между двумя другими — встаёт туда; бросаешь доску на папку —
   попадает внутрь неё. Папки переставляются между папками, доски — между
   досками. Работает и пальцем на планшете: события указателя общие.

   Порядок хранится не отдельным полем, а самим порядком элементов в
   DB.folders / DB.boards, поэтому он сохраняется вместе с досками.
   ═══════════════════════════════════════════════════════════════════════ */
let blDragState = null;
let blSuppressClick = false;
const BL_DRAG_THRESHOLD = 5;   // px — меньше этого считаем обычным кликом

function ensureDragStyle(){
  if (document.getElementById('blDragStyle')) return;
  const st = document.createElement('style');
  st.id = 'blDragStyle';
  st.textContent = `
    .bl-card{ touch-action: manipulation; }
    .bl-card.bl-dragging{ opacity:.35; }
    .bl-drag-ghost{ position:fixed; z-index:9999; pointer-events:none; opacity:.92;
      transform:translate(-50%,-50%) rotate(-1.5deg); box-shadow:0 18px 40px rgba(0,0,0,.28);
      border-radius:16px; overflow:hidden; }
    .bl-card.bl-drop-into{ outline:2px solid var(--ink,#1b3b6f); outline-offset:2px;
      background:var(--hl-10, rgba(27,59,111,.10)); }
    .bl-nav-item.bl-drop-into{ outline:2px solid var(--ink,#1b3b6f); outline-offset:-2px; border-radius:10px; }
    .bl-drop-line{ position:fixed; z-index:9998; width:3px; border-radius:2px;
      background:var(--ink,#1b3b6f); pointer-events:none; }
    .bl-drag-count{ position:absolute; top:8px; left:8px; min-width:24px; height:24px; padding:0 7px;
      border-radius:12px; background:var(--ink,#1b3b6f); color:#fff; font-weight:800; font-size:13px;
      display:flex; align-items:center; justify-content:center; z-index:3; }
  `;
  document.head.appendChild(st);
}

function blDropLine(){
  let el = document.getElementById('blDropLine');
  if (!el){
    el = document.createElement('div');
    el.id = 'blDropLine';
    el.className = 'bl-drop-line';
    document.body.appendChild(el);
  }
  return el;
}
function hideDropMarks(){
  const l = document.getElementById('blDropLine');
  if (l) l.style.display = 'none';
  document.querySelectorAll('.bl-drop-into').forEach(el => el.classList.remove('bl-drop-into'));
}

function blCardKind(card){ return card.dataset.folder ? 'folder' : 'board'; }

// куда именно упадёт карточка, если отпустить прямо сейчас
function resolveDropTarget(x, y){
  const el = document.elementFromPoint(x, y);
  if (!el) return null;

  // папка в левом списке разделов — «положить доску в эту папку»
  const nav = el.closest('.bl-nav-item');
  if (nav && blDragState.kind === 'board'){
    const v = nav.dataset.nav;
    if (v === '__recent' || v === '__fromServer') return null;
    if (v === '__trash') return { type: 'trash', el: nav };
    return { type: 'into', folderId: v === '__root' ? null : v, el: nav };
  }

  const card = el.closest('.bl-card');
  if (!card || card === blDragState.card) return null;
  const kind = blCardKind(card);
  // Множественный выбор: тащим всю выделенную пачку — бросить её на одну из
  // своих же карточек некуда (ни «внутрь», ни «рядом с собой»)
  if (blDragState.group && blDragState.group.includes(card.dataset.folder || card.dataset.board)) return null;

  // доска на папку — внутрь папки
  if (blDragState.kind === 'board' && kind === 'folder'){
    return { type: 'into', folderId: card.dataset.folder, el: card };
  }
  // переставлять можно только среди своих: папки с папками, доски с досками
  if (kind !== blDragState.kind) return null;
  const r = card.getBoundingClientRect();
  const after = x > r.left + r.width / 2;
  return { type: 'reorder', card, after, rect: r };
}

function showDropTarget(t){
  hideDropMarks();
  if (!t) return;
  if (t.type === 'into' || t.type === 'trash'){ t.el.classList.add('bl-drop-into'); return; }
  const line = blDropLine();
  line.style.display = 'block';
  line.style.height = t.rect.height + 'px';
  line.style.top = t.rect.top + 'px';
  line.style.left = (t.after ? t.rect.right + 3 : t.rect.left - 6) + 'px';
}

// переставляем элемент в исходном массиве: видимый список может быть
// отфильтрован (папка, поиск), но порядок хранится в самом DB
function moveInArray(arr, id, targetId, after){
  const from = arr.findIndex(x => x.id === id);
  if (from < 0) return false;
  const [item] = arr.splice(from, 1);
  let to = arr.findIndex(x => x.id === targetId);
  if (to < 0) { arr.splice(from, 0, item); return false; }
  if (after) to += 1;
  arr.splice(to, 0, item);
  return true;
}

// Перестановка сразу нескольких выделенных: вынимаем их все (в том порядке,
// в каком они уже стояли между собой) и вставляем подряд у цели. Цель —
// никогда не из самой пачки (resolveDropTarget такое отсекает)
function moveGroupInArray(arr, ids, targetId, after){
  const set = new Set(ids);
  if (set.has(targetId)) return false;
  const moving = arr.filter(x => set.has(x.id));
  if (!moving.length) return false;
  const rest = arr.filter(x => !set.has(x.id));
  let to = rest.findIndex(x => x.id === targetId);
  if (to < 0) return false;
  if (after) to += 1;
  rest.splice(to, 0, ...moving);
  arr.length = 0;
  arr.push(...rest);
  return true;
}

// состояние перетаскивания передаём явно: к моменту применения броска
// blDragState уже сброшен (перетаскивание закончилось), и брать данные
// оттуда нельзя — именно на этом сначала и споткнулись
function applyDrop(st, t){
  if (!t || !st) return false;
  const { id, kind } = st;
  // st.group — id выделенных карточек того же вида, что и тащимая (сама она
  // в их числе). Без выделения — пачка из одной карточки, как раньше
  const group = (st.group && st.group.length) ? st.group : [id];
  if (t.type === 'trash'){
    if (kind !== 'board') return false;
    const n = trashBoards(group);
    if (n) blTrashToast(group);
    return n > 0;
  }
  if (t.type === 'into'){
    if (kind !== 'board') return false;
    return moveBoardsToFolder(group, t.folderId || null) > 0;
  }
  const arr = kind === 'folder' ? DB.folders : DB.boards;
  const targetId = kind === 'folder' ? t.card.dataset.folder : t.card.dataset.board;
  const ok = group.length > 1 ? moveGroupInArray(arr, group, targetId, t.after)
                              : moveInArray(arr, id, targetId, t.after);
  if (!ok) return false;
  // ручная расстановка имеет смысл только в своём порядке — переключаемся,
  // иначе список тут же пересортировался бы по дате и перестановка пропала
  if (sortMode !== 'my'){
    sortMode = 'my';
    DB.sortMode = 'my';
    const lbl = document.getElementById('blSortLabel');
    if (lbl && typeof sortLabels === 'object') lbl.textContent = sortLabels['my'] || 'Мой порядок';
  }
  return true;
}

function onCardPointerDown(e){
  if (e.button !== undefined && e.button !== 0) return;      // только левая кнопка
  if (e.target.closest('.bl-card-menu')) return;             // меню «⋯» — не перетаскивание
  if (inTrashView()) return;                                 // в корзине порядок и папки не нужны
  const card = e.currentTarget;
  ensureDragStyle();
  blDragState = {
    card,
    kind: blCardKind(card),
    id: card.dataset.folder || card.dataset.board,
    startX: e.clientX, startY: e.clientY,
    moved: false, ghost: null, target: null,
    pointerId: e.pointerId,
    group: null,
  };
  // Тащат выделенную карточку — едет вся выделенная пачка её вида. Тащат
  // невыделенную — только её, выделение не трогаем (как в Finder)
  const myKey = blSelKey(blDragState.kind, blDragState.id);
  if (blSel.has(myKey) && blSel.size > 1){
    const prefix = blDragState.kind === 'folder' ? 'f:' : 'b:';
    const g = [...blSel].filter(k => k.startsWith(prefix)).map(k => k.slice(2));
    if (g.length > 1) blDragState.group = g;
  }
  try { card.setPointerCapture(e.pointerId); } catch (err) {}
  card.addEventListener('pointermove', onCardPointerMove);
  card.addEventListener('pointerup', onCardPointerUp);
  card.addEventListener('pointercancel', onCardPointerUp);
}

function onCardPointerMove(e){
  if (!blDragState || e.pointerId !== blDragState.pointerId) return;
  const dx = e.clientX - blDragState.startX, dy = e.clientY - blDragState.startY;
  if (!blDragState.moved){
    if (Math.hypot(dx, dy) < BL_DRAG_THRESHOLD) return;      // ещё не перетаскивание
    blDragState.moved = true;
    const card = blDragState.card;
    const r = card.getBoundingClientRect();
    const ghost = card.cloneNode(true);
    ghost.className = 'bl-card bl-drag-ghost';
    ghost.style.width = r.width + 'px';
    ghost.style.height = r.height + 'px';
    if (blDragState.group){
      const badge = document.createElement('span');
      badge.className = 'bl-drag-count';
      badge.textContent = blDragState.group.length;
      ghost.appendChild(badge);
      blDragState.group.forEach(gid => {
        const sel = blDragState.kind === 'folder' ? `[data-folder="${gid}"]` : `[data-board="${gid}"]`;
        document.querySelector('#blGrid .bl-card' + sel)?.classList.add('bl-dragging');
      });
    }
    document.body.appendChild(ghost);
    blDragState.ghost = ghost;
    card.classList.add('bl-dragging');
    document.body.style.userSelect = 'none';
  }
  const g = blDragState.ghost;
  if (g){ g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px'; }
  blDragState.target = resolveDropTarget(e.clientX, e.clientY);
  showDropTarget(blDragState.target);
  e.preventDefault();
}

function onCardPointerUp(e){
  if (!blDragState || e.pointerId !== blDragState.pointerId) return;
  const st = blDragState;
  const card = st.card;
  card.removeEventListener('pointermove', onCardPointerMove);
  card.removeEventListener('pointerup', onCardPointerUp);
  card.removeEventListener('pointercancel', onCardPointerUp);
  try { card.releasePointerCapture(st.pointerId); } catch (err) {}
  document.querySelectorAll('.bl-card.bl-dragging').forEach(c => c.classList.remove('bl-dragging'));
  if (st.ghost) st.ghost.remove();
  hideDropMarks();
  document.body.style.userSelect = '';
  blDragState = null;

  if (!st.moved) return;                 // это был обычный клик — пусть откроется
  // после перетаскивания click всё равно прилетит — гасим его, иначе доска
  // открылась бы сразу после того, как её просто переставили
  blSuppressClick = true;
  setTimeout(() => { blSuppressClick = false; }, 0);

  if (e.type === 'pointercancel') return;
  if (applyDrop(st, st.target)){ saveDB(); renderList(); }
}

function initCardDnd(grid){
  ensureDragStyle();
  grid.querySelectorAll('.bl-card').forEach(card => {
    card.addEventListener('pointerdown', onCardPointerDown);
  });
}

// переключатель вида над заголовком. Обе кнопки создания видны в любом виде:
// созданное откроется само, а при выходе backToList переключит список на тот
// вид, где оно лежит, — так новое не «теряется» в виде, который его не показывает
function renderKindSwitch(){
  document.querySelectorAll('#blKindSwitch [data-kind]').forEach(btn => {
    const on = btn.dataset.kind === listKind;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
  });
}
document.querySelectorAll('#blKindSwitch [data-kind]').forEach(btn => {
  btn.addEventListener('click', () => setListKind(btn.dataset.kind));
});

function renderList(){
  renderKindSwitch();
  renderNav();
  const { folders, boards } = currentBoardsAndFolders();
  const sortedBoards = inTrashView() ? boards : sortBoards(boards);

  let titleHtml = '';
  if (searchQuery) titleHtml = `${allIcon()} Результаты поиска «${escHtml(searchQuery)}»`;
  else if (inTrashView()) titleHtml = `${trashIcon()} Корзина <span class="bl-title-note">доски удаляются насовсем через 5 дней</span>`;
  else if (fromServerView()) titleHtml = `${cloudNavIcon()} С сервера <span class="bl-title-note">ваши облачные доски, ни разу не открытые в этом браузере. Если среди них удалённые раньше — отметьте их и «Удалить навсегда»</span>`;
  else if (curFolderId === '__recent') titleHtml = `${clockIcon()} Недавние`;
  else if (curFolderId === null) titleHtml = listKind === 'decks'
    ? `${deckIcon()} Презентации <span class="bl-beta">Бета</span>`
    : `${allIcon()} ${listKind === 'all' ? 'Все доски и презентации' : 'Все доски'}`;
  else {
    const f = DB.folders.find(x => x.id === curFolderId);
    titleHtml = `${folderIcon()} ${escHtml(f ? f.name : '')}`;
  }
  document.getElementById('blTitle').innerHTML = titleHtml;

  const grid = document.getElementById('blGrid');
  if (!folders.length && !sortedBoards.length){
    grid.innerHTML = '';
    grid.insertAdjacentHTML('afterend', '');
    document.querySelector('.bl-empty')?.remove();
    grid.insertAdjacentHTML('beforebegin', '');
    grid.innerHTML = inTrashView()
      ? `<div class="bl-empty" style="grid-column:1/-1">Корзина пуста. Удалённые доски лежат здесь 5 дней — пока они тут, их можно восстановить.</div>`
      : fromServerView()
      ? `<div class="bl-empty" style="grid-column:1/-1">Таких досок больше нет.</div>`
      : (listKind === 'decks' && !DB.boards.some(boardIsDeck))
        ? `<div class="bl-empty" style="grid-column:1/-1">Презентаций пока нет — создайте первую кнопкой выше. Раздел в бете: что-то может работать не так.</div>`
        : `<div class="bl-empty" style="grid-column:1/-1">Здесь пока пусто — создайте первую доску или папку кнопками выше.</div>`;
    positionCardMenu();
    blSyncSelection();
    return;
  }

  let folderHtml = '', lessonHtml = '', boardHtml = '';
  folders.forEach(f => {
    const n = kindBoards().filter(b => b.folderId === f.id).length;
    const nWord = listKind === 'decks' ? blPlural(n, 'презентация', 'презентации', 'презентаций')
      : listKind === 'all' ? blPlural(n, 'элемент', 'элемента', 'элементов')
      : blPlural(n, 'доска', 'доски', 'досок');
    folderHtml += `
      <div class="bl-card folder" data-folder="${f.id}">
        <span class="bl-check" aria-hidden="true"></span>
        <button class="bl-card-menu" data-menu="folder:${f.id}">⋯</button>
        <div class="bl-card-icon">${folderIcon()}</div>
        <div class="bl-card-body">
          <div class="bl-card-name">${escHtml(f.name)}</div>
          <div class="bl-card-meta">${n} ${nWord}</div>
        </div>
      </div>`;
  });
  sortedBoards.forEach(b => {
    const lesson = boardLesson(b);
    let lessonLabel = '';
    if (lesson && (lesson.highlight || sortMode === 'schedule')){
      const time = new Date(lesson.start).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
      const prefix = ['Идёт урок ·', 'Урок в', 'Урок прошёл ·'][lesson.rank];
      lessonLabel = `<div class="bl-card-meta bl-lesson-time">${prefix} ${time}</div>`;
    }
    const card = `
      <div class="bl-card" data-board="${b.id}"${lesson?.highlight ? ` data-lesson="${lesson.highlight}"` : ''}>
        <span class="bl-check" aria-hidden="true"></span>
        ${b.pairMissing ? `<span class="bl-pair-dot" title="При последнем переносе пары для этой доски не нашлось — возможно, её удалили на другом устройстве или она создана только здесь"></span>` : ''}
        <button class="bl-card-menu" data-menu="board:${b.id}">⋯</button>
        <div class="bl-card-icon">${boardIsDeck(b) ? deckIcon() : boardIcon()}</div>
        <div class="bl-card-body">
          <div class="bl-card-name">${escHtml(b.name)}</div>
          ${lessonLabel}
          <div class="bl-card-meta">${isTrashed(b) ? trashLeftText(b) : `${boardIsDeck(b) ? 'Презентация · бета · с' : 'С'}оздана ${fmtDate(b.createdAt)}`}${serverCopyLabel(b)}</div>
        </div>
      </div>`;
    if (lesson && sortMode === 'schedule') lessonHtml += card;
    else boardHtml += card;
  });
  grid.innerHTML = lessonHtml + folderHtml + boardHtml;
  positionCardMenu();
  refreshLocalCopyLabels();

  initCardDnd(grid);   // перетаскивание карточек мышью

  grid.querySelectorAll('.bl-card[data-folder]').forEach(card => {
    card.addEventListener('click', (e) => {
      if (blSuppressClick) return;
      if (e.target.closest('.bl-card-menu')) return;
      if (blHandleSelectClick(e, card)) return;
      curFolderId = card.dataset.folder;
      searchQuery = ''; document.getElementById('blSearch').value = '';
      renderList();
    });
  });
  grid.querySelectorAll('.bl-card[data-board]').forEach(card => {
    card.addEventListener('click', (e) => {
      if (blSuppressClick) return;
      if (e.target.closest('.bl-card-menu')) return;
      if (blHandleSelectClick(e, card)) return;
      openBoard(card.dataset.board);
    });
  });
  grid.querySelectorAll('.bl-card-menu').forEach(btn => {
    btn.addEventListener('click', (e) => { e.stopPropagation(); openCardMenu(btn); });
  });
  blSyncSelection();
}

/* ═══════════════════════════════════════════════════════════════════════
   Корзина досок

   «Удалить» больше не стирает доску сразу: у неё ставится trashedAt, и
   5 дней она лежит в «Корзине» (пункт в левой колонке), откуда её можно
   восстановить. Через 5 дней, или по «Удалить навсегда», доска стирается
   целиком: запись в браузере (deleteListItems) и, если она облачная и
   моя, — на сервере вместе со всеми объектами (boards-cloud.js,
   onBoardsPurged → boards_delete_now, boards-trash-schema.sql).

   Поле trashedAt лежит в самой доске, а не отдельным списком: так оно
   разносится между вкладками тем же слиянием по rev, что и название
   (touchBoard). Восстановление ставит trashedAt = 0, а не delete: слияние
   переливает поля через Object.assign, и удалённый ключ у одной вкладки
   не стёр бы его у другой — доска осталась бы в корзине.

   Сам движок про сервер ничего не знает (как и с onBoardOpened): сообщает
   облачному модулю через необязательные onBoardsTrashed / onBoardsRestored
   / onBoardsPurged.
   ═══════════════════════════════════════════════════════════════════════ */
const TRASH_KEEP_MS = 5 * 24 * 3600 * 1000;

function isTrashed(b){ return !!(b && b.trashedAt); }
function liveBoards(){ return DB.boards.filter(b => !b.trashedAt); }
function inTrashView(){ return curFolderId === '__trash' && !searchQuery; }
function cloudNavIcon(){
  return '<svg viewBox="0 0 24 24" fill="none"><path d="M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.2 4.5 4.5 0 0 0 7 18z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
}
function trashIcon(){
  return '<svg viewBox="0 0 24 24" fill="none"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
function trashLeftText(b){
  const left = (b.trashedAt || 0) + TRASH_KEEP_MS - nowTs();
  if (left <= 3600 * 1000) return 'В корзине · удалится в течение часа';
  if (left < 24 * 3600 * 1000){
    const h = Math.ceil(left / 3600000);
    return `В корзине · удалится через ${h} ${blPlural(h, 'час', 'часа', 'часов')}`;
  }
  const d = Math.ceil(left / (24 * 3600 * 1000));
  return `В корзине · удалится через ${d} ${blPlural(d, 'день', 'дня', 'дней')}`;
}
function callBoardsHook(name, arg){
  if (typeof window[name] !== 'function') return;
  try { window[name](arg); } catch (e) { console.warn('[корзина] ' + name + ':', e); }
}

// в корзину; возвращает, сколько досок ушло (уже лежавшие там не считаются)
function trashBoards(ids){
  const list = [];
  ids.forEach(id => {
    const b = DB.boards.find(x => x.id === id);
    if (!b || b.trashedAt) return;
    b.trashedAt = nowTs();
    b.trashSource = '';            // удалил сам человек, а не пришло с сервера
    touchBoard(b);
    list.push(b);
  });
  if (list.length) callBoardsHook('onBoardsTrashed', list);
  return list.length;
}

function restoreBoards(ids){
  const list = [];
  ids.forEach(id => {
    const b = DB.boards.find(x => x.id === id);
    if (!b || !b.trashedAt) return;
    b.trashedAt = 0;
    b.trashSource = '';
    // папку, из которой доску удалили, могли удалить следом — тогда в корень
    if (b.folderId && !DB.folders.some(f => f.id === b.folderId)) b.folderId = null;
    touchBoard(b);
    list.push(b);
  });
  if (list.length) callBoardsHook('onBoardsRestored', list);
  return list.length;
}

// Папка удаляется сразу (пустая обёртка, восстанавливать в ней нечего), её
// доски — в корзину. Возвращает id досок, ушедших в корзину
function trashFolders(folderIds){
  const fset = new Set(folderIds);
  const inside = liveBoards().filter(b => b.folderId && fset.has(b.folderId)).map(b => b.id);
  trashBoards(inside);
  fset.forEach(id => noteDeleted('folder', id));
  DB.folders = DB.folders.filter(f => !fset.has(f.id));
  return inside;
}

// Насовсем. Хук зовём ДО удаления: облачному модулю нужно видеть, нет ли в
// списке второй карточки той же облачной доски (тогда сервер не трогаем)
function purgeBoards(ids){
  const list = ids.map(id => DB.boards.find(x => x.id === id)).filter(Boolean);
  if (!list.length) return 0;
  callBoardsHook('onBoardsPurged', list);
  deleteListItems(list.map(b => b.id), []);
  return list.length;
}

// Просроченное в корзине — насовсем. Зовётся при старте и раз в час.
// Открытую сейчас доску не трогаем (её могли открыть по старой ссылке)
function purgeExpiredTrash(quiet){
  const edge = nowTs() - TRASH_KEEP_MS;
  const ids = DB.boards
    .filter(b => b.trashedAt && b.trashedAt < edge && !(boardActive && B && B.id === b.id))
    .map(b => b.id);
  if (!ids.length) return 0;
  purgeBoards(ids);
  saveDB();
  if (!quiet && !boardActive) renderList();
  return ids.length;
}
setInterval(() => { try { purgeExpiredTrash(); } catch (e) {} }, 3600 * 1000);

// Внизу на 6 секунд: «2 доски в корзине · Вернуть»
let blToastTimer = null;
function blTrashToast(ids){
  let el = document.getElementById('blToast');
  if (!el){
    el = document.createElement('div');
    el.id = 'blToast';
    el.className = 'bl-toast';
    el.setAttribute('role', 'status');
    (document.getElementById('screenList') || document.body).appendChild(el);
  }
  const n = ids.length;
  el.innerHTML = `<span>${n === 1 ? 'Доска в корзине' : `${n} ${blPlural(n, 'доска', 'доски', 'досок')} в корзине`} — 5 дней её можно восстановить</span><button type="button" id="blToastUndo">Вернуть</button>`;
  if (n > 1) el.querySelector('span').textContent = `${n} ${blPlural(n, 'доска', 'доски', 'досок')} в корзине — 5 дней их можно восстановить`;
  el.hidden = false;
  el.querySelector('#blToastUndo').addEventListener('click', (e) => {
    e.stopPropagation();
    restoreBoards(ids);
    saveDB(); renderList();
    el.hidden = true;
  });
  clearTimeout(blToastTimer);
  blToastTimer = setTimeout(() => { el.hidden = true; }, 6000);
}

/* ═══════════════════════════════════════════════════════════════════════
   Множественный выбор в списке досок

   ⌘ (на Windows — Ctrl) + щелчок по карточке добавляет её в выделение или
   убирает, Shift + щелчок выделяет подряд от последней отмеченной, ⌘/Ctrl+A —
   всё, что видно на экране. Снизу всплывает панель с действиями над всей
   пачкой: «В папку», «Открыть во вкладках», «Удалить». Выделенные доски
   можно и просто перетащить на папку — поедут все.

   Пока что-то выделено, обычный щелчок по карточке тоже отмечает её, а не
   открывает доску: иначе, набрав пять досок, легко промахнуться мимо ⌘ и
   вместо шестой отметки уйти с экрана, потеряв выбор. Так же устроены
   галереи на телефоне. Для планшета без клавиатуры — кнопка «Выбрать»
   в шапке: включает тот же режим без ⌘.

   Выделение хранится ключами «b:<id>» и «f:<id>» — у досок и папок id из
   одного генератора, но смешивать их в одном множестве без вида опасно.
   Выделение живёт только в этой вкладке и только среди видимого: при
   переходе в другую папку, поиске, удалении доски в соседней вкладке оно
   само подрезается до того, что осталось на экране (blSyncSelection).
   ═══════════════════════════════════════════════════════════════════════ */
const blSel = new Set();
let blSelAnchor = null;     // ключ карточки, от которой считает Shift+щелчок
let blSelectMode = false;   // режим «Выбрать» с кнопки (для планшета)

function blSelKey(kind, id){ return (kind === 'folder' ? 'f:' : 'b:') + id; }
function blCardKey(card){ return card.dataset.folder ? 'f:' + card.dataset.folder : 'b:' + card.dataset.board; }
function blSelectionActive(){ return blSelectMode || blSel.size > 0; }
function blSelectedIds(prefix){ return [...blSel].filter(k => k.startsWith(prefix)).map(k => k.slice(2)); }

// true — щелчок ушёл на выделение и открывать доску/папку не надо
function blHandleSelectClick(e, card){
  const key = blCardKey(card);
  const cards = [...document.querySelectorAll('#blGrid .bl-card')];
  if (e.shiftKey && (blSelAnchor || blSelectionActive())){
    const keys = cards.map(blCardKey);
    let a = keys.indexOf(blSelAnchor), b = keys.indexOf(key);
    if (a < 0) a = b;
    const [lo, hi] = a < b ? [a, b] : [b, a];
    for (let i = lo; i <= hi; i++) blSel.add(keys[i]);
    blSyncSelection();
    return true;
  }
  // Ctrl+щелчок на Mac — это правая кнопка (contextmenu, а не click), так
  // что ctrlKey здесь приходит только с Windows/Linux, где он и есть «⌘»
  // в корзине доску не открыть — щелчок по ней всегда отмечает
  if (e.metaKey || e.ctrlKey || e.shiftKey || blSelectionActive() || inTrashView()){
    if (blSel.has(key)) blSel.delete(key); else blSel.add(key);
    blSelAnchor = key;
    blSyncSelection();
    return true;
  }
  return false;
}

function blClearSelection(){
  blSel.clear();
  blSelAnchor = null;
  blSelectMode = false;
  blSyncSelection();
}

function blSelectAllVisible(){
  document.querySelectorAll('#blGrid .bl-card').forEach(c => blSel.add(blCardKey(c)));
  blSyncSelection();
}

// подрезаем выделение до видимого, расставляем отметки, показываем панель
function blSyncSelection(){
  const grid = document.getElementById('blGrid');
  if (!grid) return;
  const visible = new Set([...grid.querySelectorAll('.bl-card')].map(blCardKey));
  [...blSel].forEach(k => { if (!visible.has(k)) blSel.delete(k); });
  if (blSelAnchor && !visible.has(blSelAnchor)) blSelAnchor = null;
  grid.querySelectorAll('.bl-card').forEach(c => c.classList.toggle('bl-selected', blSel.has(blCardKey(c))));
  grid.classList.toggle('bl-selecting', blSelectionActive());
  const pick = document.getElementById('blSelectBtn');
  if (pick){
    pick.classList.toggle('active', blSelectionActive());
    const lbl = pick.querySelector('span');
    if (lbl) lbl.textContent = blSelectionActive() ? 'Готово' : 'Выбрать';
  }
  blRenderSelBar();
}

function blPlural(n, one, few, many){
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
function blCountText(nb, nf){
  const parts = [];
  if (nb) parts.push(`${nb} ${blPlural(nb, 'доска', 'доски', 'досок')}`);
  if (nf) parts.push(`${nf} ${blPlural(nf, 'папка', 'папки', 'папок')}`);
  return parts.join(' и ');
}

function blRenderSelBar(){
  const bar = document.getElementById('blSelBar');
  if (!bar) return;
  const show = blSelectionActive() && screenList.style.display !== 'none';
  bar.hidden = !show;
  if (!show){ document.getElementById('blSelFolderPop')?.remove(); return; }
  // плашка «Доска в корзине · Вернуть» стоит на том же месте — панель главнее
  const toast = document.getElementById('blToast');
  if (toast) toast.hidden = true;
  const nb = blSelectedIds('b:').length, nf = blSelectedIds('f:').length;
  document.getElementById('blSelCount').textContent =
    (nb || nf) ? 'Выбрано: ' + blCountText(nb, nf) : 'Отметьте доски щелчком';
  const trash = inTrashView();
  ['blSelMove', 'blSelTabs', 'blSelDelete'].forEach(id => { document.getElementById(id).hidden = trash; });
  ['blSelRestore', 'blSelPurge'].forEach(id => {
    const el = document.getElementById(id);
    if (el){ el.hidden = !trash; el.disabled = !nb; }
  });
  // «С сервера»: удалить старые доски можно сразу насовсем, минуя корзину
  if (fromServerView()) document.getElementById('blSelPurge').hidden = false;
  // в папку и во вкладки — только доски: папку в папку не кладём, а
  // «открыть папку во вкладке» смысла не имеет
  document.getElementById('blSelMove').disabled = !nb;
  document.getElementById('blSelTabs').disabled = !nb;
  const convert = document.getElementById('blSelToDeck');
  convert.hidden = trash || fromServerView();
  convert.disabled = !nb || !!nf;
  document.getElementById('blSelDelete').disabled = !(nb || nf);
}

// Перенос пачки досок в папку (folderId === null — «без папки», в корень).
// touchBoard — как у перетаскивания одной доски: правка должна дойти до
// соседних вкладок и облака, а выгруженной доске это не вредит (промпт №52)
function moveBoardsToFolder(ids, folderId){
  let n = 0;
  ids.forEach(id => {
    const b = DB.boards.find(x => x.id === id);
    if (!b || (b.folderId || null) === (folderId || null)) return;
    b.folderId = folderId || null;
    touchBoard(b);
    n++;
  });
  return n;
}

// Общее удаление и для меню «⋯», и для пачки. Папка уходит вместе с
// досками внутри — так было всегда, и подтверждение об этом предупреждает
function deleteListItems(boardIds, folderIds){
  const fset = new Set(folderIds);
  const bset = new Set(boardIds);
  DB.boards.forEach(b => { if (b.folderId && fset.has(b.folderId)) bset.add(b.id); });
  bset.forEach(id => {
    if (!DB.boards.some(b => b.id === id)) return;
    noteDeleted('board', id);
    idbDelete(IDB_BOARD_PREFIX + id);   // отдельная запись доски — мусор без неё не подчистится сама
  });
  fset.forEach(id => noteDeleted('folder', id));
  DB.boards = DB.boards.filter(b => !bset.has(b.id));
  DB.folders = DB.folders.filter(f => !fset.has(f.id));
  return bset.size;
}

// «Удалить» на панели — в корзину. Доски без подтверждения (их можно
// вернуть кнопкой внизу или из корзины), с папками — спрашиваем: папка
// сама не восстанавливается
function blDeleteSelected(){
  if (inTrashView()) { blPurgeSelected(); return; }
  const bIds = blSelectedIds('b:'), fIds = blSelectedIds('f:');
  if (!bIds.length && !fIds.length) return;
  if (fIds.length){
    const fset = new Set(fIds);
    const inside = liveBoards().filter(b => b.folderId && fset.has(b.folderId) && !bIds.includes(b.id)).length;
    let msg = `Удалить ${blCountText(bIds.length, fIds.length)}?`;
    msg += inside ? ` Доски из ${fIds.length > 1 ? 'папок' : 'папки'} (${inside}) тоже уйдут в корзину.` : '';
    msg += ' Доски можно восстановить из корзины в течение 5 дней, папки — нет.';
    if (!confirm(msg)) return;
  }
  const trashed = bIds.filter(id => trashBoards([id]));
  const fromFolders = fIds.length ? trashFolders(fIds) : [];
  blSel.clear(); blSelAnchor = null;
  saveDB(); renderList();
  const all = trashed.concat(fromFolders);
  if (all.length) blTrashToast(all);
}

function blRestoreSelected(){
  const ids = blSelectedIds('b:');
  if (!ids.length) return;
  restoreBoards(ids);
  blSel.clear(); blSelAnchor = null;
  saveDB(); renderList();
}

function blPurgeSelected(){
  const ids = blSelectedIds('b:');
  if (!ids.length) return;
  const where = fromServerView() ? ' — и в этом браузере, и на сервере' : '';
  if (!confirm(`Удалить навсегда ${blCountText(ids.length, 0)}${where}? Восстановить ${ids.length === 1 ? 'её' : 'их'} будет нельзя.`)) return;
  purgeBoards(ids);
  blSel.clear(); blSelAnchor = null;
  saveDB(); renderList();
}

function blOpenMovePop(){
  const old = document.getElementById('blSelFolderPop');
  if (old){ old.remove(); return; }
  const ids = blSelectedIds('b:');
  if (!ids.length) return;
  const pop = document.createElement('div');
  pop.className = 'bl-menu-pop bl-sel-pop';
  pop.id = 'blSelFolderPop';
  let html = `<button data-folder="">${allIcon()}Без папки</button>`;
  DB.folders.forEach(f => { html += `<button data-folder="${f.id}">${folderIcon()}${escHtml(f.name)}</button>`; });
  html += `<button data-folder="__new" class="bl-sel-new">+ Новая папка…</button>`;
  pop.innerHTML = html;
  document.body.appendChild(pop);
  const r = document.getElementById('blSelMove').getBoundingClientRect();
  // панель внизу экрана — список раскрываем вверх, над кнопкой
  pop.style.position = 'fixed';
  pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - pop.offsetWidth - 8)) + 'px';
  pop.style.top = Math.max(8, r.top - pop.offsetHeight - 8) + 'px';
  pop.addEventListener('click', (e) => {
    e.stopPropagation();
    const btn = e.target.closest('button[data-folder]');
    if (!btn) return;
    let fid = btn.dataset.folder || null;
    if (fid === '__new'){
      const name = prompt('Название папки:', 'Новая папка');
      if (!name || !name.trim()) return;
      fid = uid();
      DB.folders.push({ id: fid, name: name.trim(), createdAt: nowTs() });
    }
    pop.remove();
    moveBoardsToFolder(ids, fid);
    blSel.clear(); blSelAnchor = null;
    saveDB(); renderList();
  });
}

/* Открыть выбранные доски каждую в своей вкладке. Каждая вкладка — обычный
   адрес boards.html#board=<id>, его и так понимает старт приложения
   (boardsAppBoot), а соседние вкладки с досками уже умеют жить вместе
   (слияние при сохранении, раздел 6 HANDOFF).

   Грабли: браузеры на один щелчок разрешают открыть только ОДНО новое окно
   (Chrome, Safari — «активация пользователя» тратится на первом
   window.open), остальные молча блокируют и возвращают null. Обойти это
   нельзя, поэтому: что открылось — открылось, а для заблокированных
   показываем окно с обычными ссылками (щелчок по ссылке — новый жест,
   его не блокируют) и подсказкой разрешить всплывающие окна для сайта —
   после этого в следующий раз все откроются сразу. */
function blOpenSelectedInTabs(){
  const ids = blSelectedIds('b:').filter(id => DB.boards.some(b => b.id === id));
  if (!ids.length) return;
  if (ids.length > 8 && !confirm(`Открыть ${ids.length} ${blPlural(ids.length, 'вкладку', 'вкладки', 'вкладок')}?`)) return;
  // без ?invite и прочего из адреса этой вкладки — нужна чистая ссылка на доску
  const base = location.href.split('#')[0].split('?')[0];
  const blocked = [];
  ids.forEach(id => {
    let w = null;
    const href = base + '#board=' + encodeURIComponent(id);
    try { w = window.open(window.StudentMemory?.handoffUrl(href) || href, '_blank'); } catch (e) {}
    if (!w) { blocked.push(id); return; }
    // не 'noopener' в самом window.open: с ним он всегда возвращает null, и
    // заблокированную вкладку было бы не отличить от открытой
    try { w.opener = null; } catch (e) {}
  });
  if (blocked.length) blShowBlockedTabs(base, blocked, ids.length);
  else blClearSelection();
}

function blShowBlockedTabs(base, ids, total){
  document.getElementById('blTabsModal')?.remove();
  const wrap = document.createElement('div');
  wrap.id = 'blTabsModal';
  wrap.className = 'bl-tabs-backdrop';
  const opened = total - ids.length;
  const links = ids.map(id => {
    const b = DB.boards.find(x => x.id === id);
    return `<a class="bl-tabs-link" href="${base}#board=${encodeURIComponent(id)}" target="_blank" rel="noopener">${boardIcon()}<span>${escHtml(b ? b.name : id)}</span><em>открыта</em></a>`;
  }).join('');
  wrap.innerHTML = `
    <div class="bl-tabs-modal" role="dialog" aria-label="Открыть во вкладках">
      <div class="bl-tabs-title">${opened ? `Открылась ${opened} ${blPlural(opened, 'вкладка', 'вкладки', 'вкладок')} из ${total}` : 'Браузер не дал открыть вкладки'}</div>
      <div class="bl-tabs-note">Браузер заблокировал остальные как всплывающие окна. Разрешите их для этого сайта — значок в правом конце адресной строки, — и в следующий раз откроются все сразу. А пока откройте нужные по ссылкам:</div>
      <div class="bl-tabs-list">${links}</div>
      <div class="bl-tabs-actions"><button class="bl-btn primary" id="blTabsClose">Готово</button></div>
    </div>`;
  document.body.appendChild(wrap);
  wrap.querySelectorAll('.bl-tabs-link').forEach(a => a.addEventListener('click', () => a.classList.add('done')));
  const close = () => { wrap.remove(); blClearSelection(); };
  wrap.querySelector('#blTabsClose').addEventListener('click', close);
  wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
}

(function initSelectionUi(){
  document.getElementById('blSelectBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (blSelectionActive()) blClearSelection();
    else { blSelectMode = true; blSyncSelection(); }
  });
  document.getElementById('blSelMove')?.addEventListener('click', (e) => { e.stopPropagation(); blOpenMovePop(); });
  document.getElementById('blSelTabs')?.addEventListener('click', (e) => { e.stopPropagation(); blOpenSelectedInTabs(); });
  document.getElementById('blSelDelete')?.addEventListener('click', (e) => { e.stopPropagation(); blDeleteSelected(); });
  document.getElementById('blSelRestore')?.addEventListener('click', (e) => { e.stopPropagation(); blRestoreSelected(); });
  document.getElementById('blSelPurge')?.addEventListener('click', (e) => { e.stopPropagation(); blPurgeSelected(); });
  document.getElementById('blSelAll')?.addEventListener('click', (e) => { e.stopPropagation(); blSelectAllVisible(); });
  document.getElementById('blSelCancel')?.addEventListener('click', (e) => { e.stopPropagation(); blClearSelection(); });

  // щелчок по пустому месту списка снимает выделение, как в проводнике;
  // по кнопкам шапки и боковой колонке — нет, это уже другие действия
  document.addEventListener('click', (e) => {
    if (!blSelectionActive()) return;
    const t = e.target;
    if (!t.closest('.bl-main') || t.closest('.bl-card') || t.closest('button') || t.closest('a') || t.closest('input')) return;
    blClearSelection();
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#blSelFolderPop') && !e.target.closest('#blSelMove')) document.getElementById('blSelFolderPop')?.remove();
  });

  document.addEventListener('keydown', (e) => {
    if (boardActive || screenList.style.display === 'none') return;
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || (document.activeElement && document.activeElement.isContentEditable)) return;
    if (document.getElementById('blTabsModal')){
      if (e.key === 'Escape') document.getElementById('blTabsClose')?.click();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'a'){
      if (!document.querySelector('#blGrid .bl-card')) return;
      e.preventDefault();
      blSelectAllVisible();
      return;
    }
    if (!blSelectionActive()) return;
    if (e.key === 'Escape'){ e.preventDefault(); blClearSelection(); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && blSel.size){ e.preventDefault(); blDeleteSelected(); }
  });
})();

function cardMenuAnchor(menu){
  return document.querySelector('#blGrid .bl-card-menu[data-menu="' + CSS.escape(menu.dataset.anchor) + '"]');
}

function positionCardMenu(){
  const pop = document.getElementById('blCardPop');
  if (!pop) return;
  const anchor = cardMenuAnchor(pop);
  if (!anchor){
    pop.remove();
    cardMenuSize?.disconnect();
    return;
  }
  // Меню и сетка прокручиваются вместе. После пересортировки ищем новую кнопку той же карточки.
  const button = anchor.getBoundingClientRect();
  const area = pop.parentElement.getBoundingClientRect();
  const height = pop.offsetHeight;
  const above = button.bottom + 4 + height > window.innerHeight - 8 && button.top >= height + 12;
  const top = above ? button.top - height - 4 : button.bottom + 4;
  const left = Math.max(8, Math.min(button.left, document.documentElement.clientWidth - pop.offsetWidth - 8));
  pop.style.top = (top - area.top) + 'px';
  pop.style.left = (left - area.left) + 'px';
}
const cardMenuSize = window.ResizeObserver ? new ResizeObserver(positionCardMenu) : null;
window.addEventListener('resize', positionCardMenu);

function closeAnyMenu(){
  cardMenuSize?.disconnect();
  document.querySelectorAll('.bl-menu-pop').forEach(m => m.remove());
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('.bl-card-menu') && !e.target.closest('.bl-menu-pop')) closeAnyMenu();
});

function openCardMenu(btn){
  closeAnyMenu();
  const [kind, id] = btn.dataset.menu.split(':');
  const pop = document.createElement('div');
  pop.className = 'bl-menu-pop';
  pop.id = 'blCardPop';
  pop.dataset.anchor = btn.dataset.menu;
  const trashed = kind === 'board' && isTrashed(DB.boards.find(x => x.id === id));
  pop.innerHTML = trashed ? `
    <button data-act="restore">Восстановить</button>
    <button data-act="purge" class="danger">Удалить навсегда</button>
  ` : `
    <button data-act="rename">Переименовать</button>
    ${kind==='board' ? `<button data-act="move">Переместить…</button>` : ''}
    ${kind==='board' ? `<button data-act="export">Экспортировать в файл</button>` : ''}
    <button data-act="delete" class="danger">Удалить</button>
  `;
  const area = document.getElementById('blCardArea');
  area.appendChild(pop);
  positionCardMenu();
  cardMenuSize?.observe(area);
  cardMenuSize?.observe(pop);
  const item = kind === 'board' && DB.boards.find(b => b.id === id);
  const role = window.mathhRole?.();
  if (item && !trashed && !boardIsDeck(item) && (role === 'teacher' || role === 'owner')){
    const owner = window.CURRENT_USER?.id;
    import('./board-student-link.js').then(m => m.addBoardStudentAction(pop, item, owner, () => cardMenuAnchor(pop)))
      .catch(() => { if (pop.isConnected) pop.insertAdjacentText('beforeend', 'Не удалось загрузить список учеников'); });
  }
  pop.addEventListener('click', (e) => {
    e.stopPropagation();
    const act = e.target.dataset.act;
    if (!act) return;
    if (act === 'rename'){
      const list = kind === 'folder' ? DB.folders : DB.boards;
      const item = list.find(x => x.id === id);
      const name = prompt('Новое название:', item.name);
      if (name && name.trim()){ item.name = name.trim(); touchBoard(item); saveDB(); renderList(); }
    } else if (act === 'delete'){
      // Корзина: доска не стирается сразу, а 5 дней лежит в «Корзине»
      // (trashBoards). Поэтому у доски подтверждения больше нет — вместо
      // него внизу «Вернуть». Папку же спрашиваем: сама папка не
      // восстанавливается, её доски из корзины вернутся в «Все доски»
      if (kind === 'folder'){
        const n = liveBoards().filter(b => b.folderId === id).length;
        if (n && !confirm(`Удалить папку? ${n} ${blPlural(n, 'доска', 'доски', 'досок')} из неё ${n === 1 ? 'уйдёт' : 'уйдут'} в корзину — 5 дней их можно восстановить.`)) return;
        const moved = trashFolders([id]);
        if (moved.length) blTrashToast(moved);
      } else {
        if (trashBoards([id])) blTrashToast([id]);
      }
      saveDB(); renderList();
    } else if (act === 'restore'){
      restoreBoards([id]);
      saveDB(); renderList();
    } else if (act === 'purge'){
      if (!confirm('Удалить доску навсегда? Восстановить её будет нельзя.')) return;
      purgeBoards([id]);
      saveDB(); renderList();
    } else if (act === 'export'){
      const b = DB.boards.find(x => x.id === id);
      // доска могла быть ещё не подгружена в память (см. ensureBoardLoaded) —
      // без этого экспорт ушёл бы без штрихов и картинок
      if (b) ensureBoardLoaded(b).then(() => exportBoardToFile(b), alertBoardReadFailed);
    } else if (act === 'move'){
      const b = DB.boards.find(x => x.id === id);
      const names = ['(без папки)'].concat(DB.folders.map(f => f.name));
      const choice = prompt('Введите название папки:\n' + names.join(', '), '(без папки)');
      if (choice == null) return;
      if (choice.trim() === '' || choice === '(без папки)'){ b.folderId = null; }
      else {
        const f = DB.folders.find(f => f.name === choice.trim());
        if (f) b.folderId = f.id; else { alert('Такой папки нет.'); return; }
      }
      saveDB(); renderList();
    }
    closeAnyMenu();
  });
}

document.getElementById('blSearch').addEventListener('input', (e) => {
  searchQuery = e.target.value.trim();
  renderList();
});
function createBoard(layout = null){
  if (boardsStorageLocked) return;
  if (guestBoardSession && DB.boards.filter(b => !guestBoardSession.examples.has(b.id) && !boardIsDeck(b)).length >= 2){
    alert('В демо можно создать до двух своих досок.');
    return;
  }
  const b = {
    id: uid(), name: 'Доска без названия',
    folderId: curRealFolderId(),
    createdAt: nowTs(), updatedAt: nowTs(), lastOpenedAt: null,
    cellSize: 24, sheetCols: 76, sheetRows: 54, sheetCount: 1, pageOrder: 'h',
    objects: layout ? [layout] : [], recentColors: PALETTE.map(p => p.tok), colorUsage: {},
  };
  if (layout){
    b.sheetCols = layout.cols; b.sheetRows = layout.rows; b.pageOrder = 'v';
  }
  DB.boards.push(b); saveDB();
  openBoard(b.id);
  return b;
}
document.getElementById('blCreateBoard').addEventListener('click', () => createBoard());
bindVerticalControls();
bindBoardConversion();
// №96: «Создать презентацию» — сначала подгружаем модуль презентаций
document.getElementById('blCreateDeck')?.addEventListener('click', () => {
  ensureDeckModule().then(() => deckCreate(), deckLoadFailed);
});
// раздел «Презентации» — свой адрес boards.html#decks: его можно держать
// закладкой или открыть кнопкой с главной. replaceState — чтобы переключение
// разделов не копило шаги «Назад» в браузере
function syncListHash(){
  if (boardActive) return;
  const want = listKind === 'decks' ? '#decks' : '';
  if ((location.hash || '') === want) return;
  try { history.replaceState(null, '', location.pathname + location.search + want); } catch (e) {}
}
document.getElementById('blCreateFolder').addEventListener('click', () => {
  const name = prompt('Название папки:', 'Новая папка');
  if (!name || !name.trim()) return;
  DB.folders.push({ id: uid(), name: name.trim(), createdAt: nowTs() });
  saveDB(); renderList();
});
document.getElementById('blExportAll').addEventListener('click', exportAllBoardsArchive);
document.getElementById('blRebuild')?.addEventListener('click', rebuildStorage);
document.getElementById('blSnapshots')?.addEventListener('click', openSnapshotsModal);
document.getElementById('blImportBoard').addEventListener('click', () => {
  const input = document.getElementById('blImportFile');
  input.value = ''; // сброс — иначе повторный выбор ТОГО ЖЕ файла не даст событие change
  input.click();
});
document.getElementById('blImportFile').addEventListener('change', (e) => {
  const file = e.target.files && e.target.files[0];
  // одна кнопка на оба случая: и архив со всеми досками, и старый файл
  // одной доски — разбираемся по содержимому, а не по названию
  if (file) importAnyBoardsFile(file);
});
const sortLabels = { schedule: 'По расписанию', my: 'Мой порядок', work: 'По дате работы', new: 'Сначала новые', old: 'Сначала старые', az: 'По названию (А—Я)' };
document.getElementById('blSortBtn').addEventListener('click', (e) => {
  e.stopPropagation();   // поэтому соседнее меню «Ещё» закрываем сами
  setMoreMenu(false);
  document.getElementById('blSortPop').classList.toggle('open');
});
document.getElementById('blSortPop').addEventListener('click', (e) => {
  const s = e.target.dataset.sort;
  if (!s) return;
  sortMode = s;
  DB.sortMode = s; saveDB();          // выбор порядка тоже запоминаем
  document.getElementById('blSortLabel').textContent = sortLabels[s];
  document.getElementById('blSortPop').classList.remove('open');
  renderList();
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('.bl-sort')) document.getElementById('blSortPop').classList.remove('open');
});
// меню «Ещё»: выбор пункта закрывает его — сам пункт обрабатывается своим
// обработчиком выше (по id), меню нужно только открыть и закрыть
function setMoreMenu(open){
  const pop = document.getElementById('blMorePop');
  if (!pop) return;
  pop.classList.toggle('open', open);
  document.getElementById('blMoreBtn').setAttribute('aria-expanded', open ? 'true' : 'false');
}
document.getElementById('blMoreBtn')?.addEventListener('click', (e) => {
  e.stopPropagation();
  document.getElementById('blSortPop').classList.remove('open');
  setMoreMenu(!document.getElementById('blMorePop').classList.contains('open'));
});
document.getElementById('blMorePop')?.addEventListener('click', (e) => {
  if (e.target.closest('.bl-more-item')) setMoreMenu(false);
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('.bl-more')) setMoreMenu(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') setMoreMenu(false);
});

/* ═══════════════════════════════════════════════════════════════════════
   ЭКРАН 2 — сама доска: бесконечный векторный холст
   ═══════════════════════════════════════════════════════════════════════ */
const canvas = document.getElementById('boardCv');
const ctx = canvas.getContext('2d');
let B = null;              // текущая доска (прямая ссылка на объект в DB.boards)
let boardActive = false;
let dpr = Math.max(1, window.devicePixelRatio || 1);
let cssW = 0, cssH = 0;
// Промпт №68: сколько экрана слева занято панелью тренажёров (открытой или
// свёрнутой в полосу) — холст начинается правее, cssW — ширина самого холста,
// а не окна (см. applyBoardInset)
let boardInset = 0;

/* доска — это одно сплошное полотно, лишь условно, полупрозрачными линиями
   поделённое на «листы» формата А4 (B.sheetCols × B.sheetRows клеток); сетка из
   200×200 таких листов достаточно велика, чтобы на практике ощущаться
   бесконечной, но при этом конечна — значит, можно упереть панораму
   в её края вместо бесконечной прокрутки в пустоту */
const SHEET_COLS = 200, SHEET_ROWS = 200;
const PAN_MARGIN = 40;      // небольшой запас за краем полотна, чтобы «упор» не был слишком резким
// размер листа храним в клетках (B.sheetCols × B.sheetRows), а не в пикселях —
// тогда при любом размере клетки края листа всегда попадают точно на линию сетки
function sheetWpx(){ return B.sheetCols * B.cellSize; }
function sheetHpx(){ return B.sheetRows * B.cellSize; }
function totalW(){ return sheetWpx() * SHEET_COLS; }
function totalH(){ return sheetHpx() * SHEET_ROWS; }
/* ═══ Промпт №39: доска открывается там, где её закрыли ═══
   Раньше каждое открытие начиналось с центрального листа, и после занятия
   приходилось заново искать место, где работали. Теперь у доски есть
   запомненный вид (положение и масштаб). Сохраняем его отдельно от обычного
   saveDB(): тот отмечает доску как ИЗМЕНЁННУЮ, а прокрутка — не правка, и
   из-за неё не должны появляться расхождения при переносе досок между
   компьютерами и скакать сортировка «по дате работы». */
let viewSaveTimer = null;
/* ═══ «Вставка и вид доски»: доска всё равно иногда открывалась не там ═══
   Причин было три, все чинятся здесь:
   1) Вид жил только в индексе досок, а при слиянии вкладок (mergeDbs) каждая
      вкладка считала главным СВОЙ вид. Вкладка с досками, открытая ещё
      утром, держала в памяти утренний вид и при первом же своём сохранении
      или при открытии доски возвращала его. Теперь у вида есть время (at), и
      при слиянии побеждает свежий, чей бы он ни был (newerView).
   2) Закрытие вкладки крестиком: запись в IndexedDB асинхронная, и при
      закрытии браузер её может не дождаться. Поэтому вид дублируется в
      localStorage — он пишется синхронно и доживает до следующего захода
      (VIEW_LS_KEY). При открытии берётся свежий из двух.
   3) Камера двигалась не только колесом и перетаскиванием: подъезд к новому
      заданию, жесты, клавиши, «показать всё» — и эти сдвиги не запоминались.
      Теперь отрисовка сама замечает, что камера сдвинулась (rememberViewIfMoved).
   Вдобавок запоминаем не левый верхний угол, а точку доски в середине окна
   (cx, cy): окно в другой раз может быть другого размера, и с углом середина
   уезжала. Середина считается по окну, а не по холсту: панель тренажёров
   сдвигает холст, но то, что на экране, остаётся на месте (applyBoardInset),
   и середина окна от неё не зависит. x и y оставлены для старых копий. */
const VIEW_LS_KEY = 'boardsViews';
const VIEW_LS_MAX = 300;          // досок много не бывает, но список не должен расти вечно
let viewReady = false;            // вид открытой доски уже восстановлен — до этого не пишем
let lastViewCam = null;           // камера, которую запомнили последней
function viewOf(){
  const z = cam.zoom;
  return {
    x: cam.x, y: cam.y, zoom: z,
    cx: cam.x + (window.innerWidth / 2 - boardInset) / z,
    cy: cam.y + cssH / 2 / z,
    at: Date.now(),
  };
}
function viewIsSane(v){
  if (!v || ![v.x, v.y, v.zoom].every(n => typeof n === 'number' && isFinite(n))) return false;
  if (v.zoom < ZOOM_MIN || v.zoom > ZOOM_MAX) return false;
  if (v.cx !== undefined && !(typeof v.cx === 'number' && isFinite(v.cx) && typeof v.cy === 'number' && isFinite(v.cy))) return false;
  return true;
}
// из двух видов — тот, что запомнен позже; вид без времени (до правки «вставка и вид доски»)
// уступает любому со временем
function newerView(a, b){
  if (!viewIsSane(b)) return a;
  if (!viewIsSane(a)) return b;
  return (b.at || 0) > (a.at || 0) ? b : a;
}
function readLocalViews(){
  try {
    const m = JSON.parse(localStorage.getItem(VIEW_LS_KEY) || 'null');
    return (m && typeof m === 'object') ? m : {};
  } catch (e) { return {}; }
}
function savedBoardView(board){
  return newerView(newerView(null, board.view), readLocalViews()[board.id]);
}
function writeLocalView(id, v){
  try {
    const m = readLocalViews();
    // У старой вкладки могла остаться отложенная запись с более ранним временем.
    if (newerView(m[id], v) !== v) return;
    m[id] = { x: v.x, y: v.y, zoom: v.zoom, cx: v.cx, cy: v.cy, at: v.at };
    const ids = Object.keys(m);
    if (ids.length > VIEW_LS_MAX){
      ids.sort((a, b) => (m[a].at || 0) - (m[b].at || 0))
         .slice(0, ids.length - VIEW_LS_MAX).forEach(k => { delete m[k]; });
    }
    localStorage.setItem(VIEW_LS_KEY, JSON.stringify(m));
  } catch (e) {}
}
/* ═══ «Вид и вкладки»: доска всё равно открывалась не там, если вкладок несколько ═══
   Вкладка, где доска открыта давно (на уроке их бывает несколько), держит в
   памяти свою камеру — где в ней работали в последний раз. Раньше при
   сворачивании, переключении на другую вкладку и закрытии она записывала эту
   камеру видом доски с ТЕКУЩИМ временем, без проверки, двигали ли её вообще.
   И старое место становилось «самым свежим» — перебивало то, где на самом
   деле закончили в другой вкладке. Поэтому:
   - вид пишется, только если камера в этой вкладке правда сдвинулась с
     прошлого запоминания (или такая запись ещё ждёт паузы — тогда её
     дописываем сразу). Время у вида — время движения, а не сворачивания;
   - старая вкладка сама переезжает на более свежий вид из соседней
     (adoptFresherView): когда на неё возвращаются, а пока она в фоне — сразу.
     Видимая вкладка рядом (два окна бок о бок) от чужой прокрутки не прыгает:
     там человек может смотреть в другое место той же доски. */
let shownViewAt = 0;              // время вида, который сейчас на экране этой вкладки
let pendingView = null;           // { id, v } — запомнено, но ещё ждёт паузы перед записью
let boardViewWrite = Promise.resolve();
function accountBoardViewKey(board){
  // Локальная карточка одной облачной доски получает свой id в каждом браузере.
  return board.cloudBoardId ? 'cloud:' + board.cloudBoardId : board.id;
}
async function readAccountBoardView(board){
  const owner = window.CURRENT_USER?.id;
  if (!owner || window.__boardViewer || !window.CabinetCloud) return null;
  const key = accountBoardViewKey(board);
  const wait = savedBoardView(board) ? 120 : 2500;
  let timeout;
  try {
    // При повторном открытии даём быстрому ответу шанс уточнить локальный вид.
    const settings = await Promise.race([
      window.CabinetCloud.getSettings(owner),
      new Promise(resolve => { timeout = setTimeout(resolve, wait); }),
    ]);
    if (window.CURRENT_USER?.id !== owner) return null;
    const views = settings?.boardViews;
    const view = newerView(newerView(null, views?.[key]), views?.[board.id]);
    // Сохраняем старую позицию под общим ключом при первом открытии этой карточки.
    if (view && key !== board.id && view === views?.[board.id]){
      writeAccountBoardView(board.id, key, view, owner);
    }
    return view;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
function writeAccountBoardView(id, key, view, owner){
  if (!owner || window.__boardViewer || !window.CabinetCloud) return;
  // Пишем личную настройку отдельно от объектов доски. При одновременной
  // работе двух браузеров побеждает время движения, включая повтор запроса.
  boardViewWrite = boardViewWrite.then(() => {
    if (window.CURRENT_USER?.id !== owner) return;
    return window.CabinetCloud.changeSettings(owner, settings => {
      const views = { ...settings.boardViews };
      const restore = newerView(newerView(views[key], views[id]), view);
      if (restore === views[key]) return settings;
      views[key] = restore;
      Object.keys(views).sort((a, b) => (views[b]?.at || 0) - (views[a]?.at || 0))
        .slice(VIEW_LS_MAX).forEach(key => { delete views[key]; });
      return { ...settings, boardViews: views };
    });
  }).catch(() => {});
}
function camMovedSinceRemembered(){
  const c = lastViewCam;
  return !(c && c.x === cam.x && c.y === cam.y && c.zoom === cam.zoom);
}
function flushPendingView(){
  clearTimeout(viewSaveTimer); viewSaveTimer = null;
  if (!pendingView) return;
  writeLocalView(pendingView.id, pendingView.v);
  writeAccountBoardView(pendingView.id, pendingView.accountKey, pendingView.v, pendingView.owner);
  pendingView = null;
}
// now = true — при уходе с доски и закрытии вкладки: localStorage пишем
// сразу, без паузы, второго шанса не будет
function rememberView(now){
  if (guidedView) return;
  if (!B || !boardActive || !viewReady || !cssW || !cssH) return;
  if (camMovedSinceRemembered()){
    B.view = viewOf();
    lastViewCam = { x: cam.x, y: cam.y, zoom: cam.zoom };
    shownViewAt = B.view.at;
    pendingView = {
      id: B.id, accountKey: accountBoardViewKey(B), v: B.view,
      owner: boardIsDeck(B) ? null : window.CURRENT_USER?.id,
    };
  }
  // камера стоит там же, где её запомнили, и записывать нечего — молчим:
  // иначе давно открытая вкладка проштамповала бы свой старый вид как свежий
  if (!pendingView) return;
  if (now === true){ flushPendingView(); return; }
  // localStorage — с той же паузой, что и диск: при прокрутке тачпадом
  // rememberView зовут на каждое событие, а переписывать список видов
  // сотни раз в секунду незачем. На закрытие есть now = true
  clearTimeout(viewSaveTimer);
  viewSaveTimer = setTimeout(() => {
    flushPendingView();
    idbSaveDB().catch(() => {});
  }, 700);
}
function rememberViewIfMoved(){
  // При автопереходе запоминаем конечное положение, когда показано задание.
  if (!viewReady || !boardActive || taskFollowFrame) return;
  if (!camMovedSinceRemembered()) return;
  rememberView();
}
// камеру — так, чтобы точка доски из вида оказалась посередине окна
function placeCamAtView(v){
  cam.zoom = v.zoom;
  if (v.cx !== undefined){
    cam.x = v.cx - (window.innerWidth / 2 - boardInset) / v.zoom;
    cam.y = v.cy - cssH / 2 / v.zoom;
  } else { cam.x = v.x; cam.y = v.y; }
}
// «Вид и вкладки»: соседняя вкладка запомнила вид этой доски позже, чем
// показан здесь, — переезжаем туда. visibleToo — вкладку открыли/вернулись
// на неё; без него (сообщение от соседней вкладки) — только пока она в фоне
function adoptFresherView(visibleToo){
  // ученик на чужой доске: камера — учителя, своих видов у него нет
  if (window.__boardViewer || guidedView) return;
  if (!B || !boardActive || !viewReady || !cssW || !cssH) return;
  if (!visibleToo && !document.hidden) return;
  // здесь камеру двигали после запоминания — своё движение свежее любого
  // чужого, его запишет rememberView
  if (pendingView || camMovedSinceRemembered()) return;
  const v = savedBoardView(B);
  if (!v || !((v.at || 0) > shownViewAt)) return;
  placeCamAtView(v);
  clampCam();
  // переезд — не движение человека: запоминаем камеру как уже записанную,
  // чтобы отрисовка не выдала его за новое и не проштамповала свежим временем
  lastViewCam = { x: cam.x, y: cam.y, zoom: cam.zoom };
  shownViewAt = v.at || 0;
  B.view = v;
  updateZoomLabel();
  scheduleRedraw();
}
window.addEventListener('storage', (e) => { if (e.key === VIEW_LS_KEY) adoptFresherView(false); });
/* ═══ Промпт №41: три уровня доступа к общей доске ═══
   «Полный доступ» — можно всё, как у владельца.
   «Только свои записи» — можно писать и править/стирать только то, что
      написал сам; чужое нельзя даже выделить.
   «Только просмотр» — видно всё, тронуть нельзя ничего.
   Уровень приходит из boards-cloud.js при открытии общей доски; на своих
   (необщих) досках он всегда «полный». */
let boardAccess = 'full';          // 'full' | 'own' | 'view'
let boardUserId = null;            // кто я — чтобы отличать свои записи от чужих
let knownObjIds = new Set();       // что уже лежало на доске до моих правок

window.setBoardAccess = function(access, userId){
  boardAccess = (access === 'own' || access === 'view') ? access : 'full';
  boardUserId = userId || null;
  document.documentElement.setAttribute('data-access', boardAccess);
  const note = document.getElementById('bdAccessNote');
  if (note) note.textContent = boardAccess === 'view'
    ? 'Только просмотр — рисовать на этой доске нельзя'
    : (boardAccess === 'own' ? 'Правится только то, что вы написали сами' : '');
  try { selectedId = null; multiSelectIds = []; clearEditLock(); updateContextMenu(); scheduleRedraw(); } catch (e) {}
  // у ученика нет «Конструктора» — он всегда в «Уроке» (№88)
  if (typeof deckSyncModeUI === 'function') deckSyncModeUI();
};
window.getBoardAccess = function(){ return boardAccess; };
// объекты, пришедшие от собеседника, своими не считаются
window.boardsNoteForeignObjects = function(ids){
  (ids || []).forEach(id => knownObjIds.add(id));
  // чужое заготовкой не метим (№88)
  if (typeof deckNoteKnown === 'function') deckNoteKnown(ids);
};
// а это — «подпиши всё моё прямо сейчас»: вызывается ПЕРЕД тем, как в доску
// вольют чужие изменения, иначе мой только что нарисованный штрих, ещё не
// успевший попасть в сохранение, оказался бы записан в чужие
window.boardsStampMine = function(){ stampAuthors(); };

function mayDraw(){ return boardAccess !== 'view'; }
// можно ли трогать конкретный объект — выделять, двигать, стирать
function mayTouch(obj){
  // Промпт №87: картинка-подложка слайда меняется только окном «Слайд» —
  // её не выделить рамкой, не стереть и не сдвинуть вместе с остальным
  if (obj && (obj.bgOf || obj.type === VERTICAL_LAYOUT)) return false;
  // Промпт №88: в «Уроке» заготовку слайда не трогает никто — ни ластик,
  // ни выделение, ни перетаскивание; меняют её только в «Конструкторе»
  if (obj && obj.lay === 'base' && typeof deckLessonMode === 'function' && deckLessonMode()) return false;
  if (boardAccess === 'full') return true;
  if (boardAccess === 'view') return false;
  return !!(obj && boardUserId && obj.by === boardUserId);
}
/* Подпись авторства ставится при сохранении и только на объекты, которых
   раньше на доске не было: всё, что лежало до моего прихода (и всё, что
   прислал собеседник), остаётся чужим — иначе ученик, открыв доску,
   «присвоил» бы себе все записи учителя. */
function stampAuthors(){
  /* «„скорость досок“», шаг 4: раньше каждое сохранение (на каждое движение
     ластика, на каждый штрих) проходило ВСЕ объекты доски и собирало
     заново множество их id. Теперь подписываются только объекты, которые
     появились с прошлого раза: их отдаёт индекс сцены (sceneSync замечает
     новые объекты сам, по ссылкам — siFresh). Множество «уже было на доске»
     (knownObjIds) только пополняется: удалённый id в нём никому не мешает */
  if (!B || !Array.isArray(B.objects)) return;
  sceneSync();
  const fresh = si.fresh;
  si.fresh = [];
  if (!boardUserId) return;
  fresh.forEach(o => { if (!o.by && !knownObjIds.has(o.id)) o.by = boardUserId; knownObjIds.add(o.id); });
}

let guidedView = null;
let boardContact = null;
let finishedContactId = null;

function clampCam(){
  if (!B || !cssW || !cssH) return;
  if (guidedView){
    // У экранов разный размер: даже у края листа общий центр должен совпасть.
    const c = visibleCenterPx();
    cam.zoom = guidedView.zoom;
    cam.x = guidedView.x - c.x / cam.zoom;
    cam.y = guidedView.y - c.y / cam.zoom;
    return;
  }
  // Промпт №84: у презентации камера упирается в текущий слайд, а не в полотно
  if (B.kind === 'deck' && typeof deckClampCam === 'function'){ deckClampCam(); return; }
  if (verticalLayout()){ verticalAdoptPaper(); verticalClampCamera(); return; }
  const tw = totalW(), th = totalH();
  const viewW = cssW / cam.zoom, viewH = cssH / cam.zoom;
  if (viewW >= tw + PAN_MARGIN*2) cam.x = (tw - viewW) / 2;
  else cam.x = clamp(cam.x, -PAN_MARGIN, tw + PAN_MARGIN - viewW);
  if (viewH >= th + PAN_MARGIN*2) cam.y = (th - viewH) / 2;
  else cam.y = clamp(cam.y, -PAN_MARGIN, th + PAN_MARGIN - viewH);
}

const cam = { x: 0, y: 0, zoom: 1 };
const ZOOM_MIN = 0.1, ZOOM_MAX = 4;

// какой из двух холстов (сама доска или заметки справочной панели, см.
// блок rf* ниже) последним получал жест мыши/пера — по нему решаем, куда
// направить общие «отменить/повторить/удалить» (кнопки и горячие клавиши),
// когда оба холста видны и доступны для рисования одновременно
let lastActiveSurface = 'board'; // 'board' | 'notes'

let tool = 'pen';
let curColorTok = '--pencil';
let curWidth = 2;
let curDash = false;
let curFill = false;
let curSnap = true;
let curArrowEnd = false;   // «Стрелка» — только для инструмента «Прямая»
let curArrowBoth = false;  // «Двухсторонняя стрелка» — тоже только для «Прямой»
/* Промпт №81: «Координатная прямая» — клеток в единичном отрезке и
   нумерация делений. Запоминаются между заходами (как док и тема): на
   уроке прямые чертят одной и той же разметкой, перенастраивать каждый раз
   незачем */
const AXIS_OPTS_KEY = 'boardsAxisOpts';
const AXIS_MAX_CELLS = 10;
let curAxisCells = 1, curAxisNums = true;
let curPlaneLabels = 'full';
let recentPlane = null;  // Последняя плоскость на текущем холсте, пока работает её инструмент.
try {
  const v = JSON.parse(localStorage.getItem(AXIS_OPTS_KEY) || 'null');
  if (v && typeof v === 'object'){
    curAxisCells = Math.max(1, Math.min(AXIS_MAX_CELLS, Math.round(+v.cells) || 1));
    curAxisNums = v.nums !== false;
    if (['full','unit','off'].includes(v.planeLabels)) curPlaneLabels = v.planeLabels;
  }
} catch (e) {}
let curOpacity = false;
const SEMI_OPACITY = 0.45; // сама степень прозрачности при включённом тумблере
let radiusSetting = null;   // «заданный радиус» циркуля; null = определять кликом
let curFontSize = 22;       // текущий размер шрифта инструмента «Текст» (в мировых единицах, как ширина линии)
let curBold = false, curItalic = false, curUnderline = false, curStrike = false; // форматирование по умолчанию для следующего текста
let curBgTok = null;        // цвет фона по умолчанию для следующего текста (null — без фона)

// Настройки инструмента принадлежат браузеру и не меняют содержимое доски.
const BOARD_TOOL_PREFS_KEY = 'boardsToolPrefs';
let boardToolPrefs = {};
let boardToolPrefsSource;
function readBoardToolPrefs(){
  try {
    const raw = localStorage.getItem(BOARD_TOOL_PREFS_KEY);
    if (raw !== boardToolPrefsSource){
      const saved = JSON.parse(raw || '{}');
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) boardToolPrefs = saved;
      boardToolPrefsSource = raw;
    }
  } catch (e) {}
  return boardToolPrefs;
}
function saveBoardToolPrefs(name, patch){
  const prefs = readBoardToolPrefs();
  prefs[name] = { ...prefs[name], ...patch };
  try {
    const raw = JSON.stringify(prefs);
    localStorage.setItem(BOARD_TOOL_PREFS_KEY, raw);
    boardToolPrefsSource = raw;
  } catch (e) {}
}
const legacyAxisPrefs = { cells: curAxisCells, nums: curAxisNums };
function restoreBoardToolPrefs(name){
  const p = readBoardToolPrefs()[name] || {};
  curColorTok = typeof p.color === 'string' && p.color ? p.color : '--pencil';
  curWidth = clamp(Math.round(+p.width) || 2, 1, 20);
  curDash = !!p.dash;
  curFill = !!p.fill;
  curSnap = p.snap ?? (name !== 'pen');
  curOpacity = !!p.opacity;
  curArrowEnd = !!p.arrowEnd;
  curArrowBoth = !!p.arrowBoth;
  radiusSetting = typeof p.radius === 'number' && p.radius > 0 ? p.radius : null;
  if (name === 'axis' || name === 'plane'){
    curAxisCells = clamp(Math.round(+p.cells) || legacyAxisPrefs.cells, 1, AXIS_MAX_CELLS);
    curAxisNums = p.nums ?? legacyAxisPrefs.nums;
  }
}
const savedTextTool = readBoardToolPrefs().text || {};
curFontSize = clamp(Math.round(+savedTextTool.fontSize) || 22, 8, 96);
curBold = !!savedTextTool.bold;
curItalic = !!savedTextTool.italic;
curUnderline = !!savedTextTool.underline;
curStrike = !!savedTextTool.strike;
curBgTok = typeof savedTextTool.bg === 'string' ? savedTextTool.bg : null;
if (['full','unit','off'].includes(boardToolPrefs.plane?.labels)) curPlaneLabels = boardToolPrefs.plane.labels;
restoreBoardToolPrefs(tool);

let selectedId = null;
let multiSelectIds = [];     // групповое выделение рамкой (marquee) или по общему groupId
/* ═══ Промпт №38: буфер обмена, общий для ВСЕХ досок ═══
   Раньше «Скопировать»/«Вставить» жили в обычной переменной: закрыл вкладку —
   и скопированного больше нет, а «Вставить» вообще нельзя было нажать на
   пустой доске, потому что меню появляется только у выделения. Теперь буфер
   лежит в том же хранилище, что и сами доски: скопировал на одной доске —
   вставил на любой другой, хоть завтра, хоть в соседней вкладке. */
let clipboardObjs = null;    // что скопировано (в памяти — для мгновенной вставки)
let clipboardFrom = '';      // с какой доски скопировано — показываем в подсказке
let clipboardBoardId = null;
let clipboardCut = false;
const CLIP_KEY = 'clipboard';               // ключ в IndexedDB
const CLIP_PING = 'boardsClipboardPing';    // как соседние вкладки узнают об изменении

function updatePasteUI(){
  const btn = document.getElementById('railPaste');
  if (!btn) return;
  const n = clipboardObjs ? clipboardObjs.length : 0;
  btn.style.display = n ? '' : 'none';
  const tail = n % 10, hund = n % 100;
  const word = (tail === 1 && hund !== 11) ? 'объект'
             : (tail >= 2 && tail <= 4 && (hund < 12 || hund > 14)) ? 'объекта'
             : 'объектов';
  btn.title = n
    ? `Вставить ${n} ${word}` + (clipboardFrom ? ` с доски «${clipboardFrom}»` : '')
    : 'Вставить';
}
function setClipboard(objs, fromName, cut = false){
  clipboardObjs = objs.map(o => JSON.parse(JSON.stringify(o)));
  clipboardFrom = fromName || '';
  clipboardBoardId = B?.id ?? null;
  clipboardCut = cut;
  updatePasteUI();
  // сохраняем рядом с досками; если вдруг не вышло (переполнение и т.п.) —
  // в этой вкладке буфер всё равно работает, просто не переживёт перезагрузку
  idbPut(CLIP_KEY, { objects: clipboardObjs, from: clipboardFrom, boardId: clipboardBoardId, cut, at: nowTs() })
    .then(() => { try { localStorage.setItem(CLIP_PING, String(Date.now())); } catch (e) {} })
    .catch(() => {});
}
function loadClipboard(){
  return idbGet(CLIP_KEY).then(saved => {
    if (saved && Array.isArray(saved.objects) && saved.objects.length){
      clipboardObjs = saved.objects;
      clipboardFrom = saved.from || '';
      clipboardBoardId = saved.boardId ?? null;
      clipboardCut = saved.cut === true;
    }
    updatePasteUI();
  }).catch(() => {});
}
// скопировали в одной вкладке — вторая подхватывает тот же буфер
window.addEventListener('storage', (e) => { if (e.key === CLIP_PING) loadClipboard(); });
let pendingMoveArmed = false; // кнопка «Переместить»: следующий клик где угодно на холсте потащит выделенное, даже мимо самой фигуры (удобно для тонких линий)
// «рука» по умолчанию только панорамирует, даже если жест начался прямо
// на фигуре — иначе панорамирование по доске, полной рисунков, было бы
// мучением. Двойной клик по фигуре «взводит» её (armedHandId) — после
// этого, пока инструмент не сменили, одиночные клики именно по ЭТОЙ
// фигуре двигают её/её узлы, а клики где угодно ещё по-прежнему панорамируют
let armedHandId = null;
// после построения фигуры (или вставки изображения) она сразу должна быть
// редактируемой — тянуть ручки/двигать — БЕЗ переключения на инструмент
// «выделение». editLockId — id этого объекта, editLockTool — каким
// инструментом он создан (или 'image'); пока инструмент не поменяли явно,
// клики по инструменту-создателю не начинают новую фигуру, а редактируют
// именно этот объект. Новую фигуру запускает только повторное нажатие
// кнопки инструмента (см. обработчик .bd-tool ниже).
let editLockId = null;
let editLockTool = null;
function enterEditLock(obj, viaTool){
  editLockId = obj.id; editLockTool = viaTool;
  selectedId = obj.id; multiSelectIds = [];
}
function clearEditLock(){ editLockId = null; editLockTool = null; }
let dragMode = null;        // null | 'move' | 'handle' | 'pan' | 'multimove' | 'marquee' | 'lasso' | 'erase'
let dragHandleRole = null;
let dragObjId = null;
let dragStart = null;
let dragOrig = null;
let dragGroupIds = null;    // групповое перетаскивание (multimove)
let dragOrigMap = null;
let panStart = null, camStart = null;
let marqueeStart = null, marqueeCur = null; // рамка выделения инструмента «выделение»
// Промпт №22: у «Выделения» два режима — 'rect' (рамка, как было) и 'lasso'
// (обвести от руки). Выбор — предпочтение интерфейса, а не данные доски:
// хранится в localStorage, как положение дока
let selectMode = 'rect';
try { if (localStorage.getItem('boardsSelectMode') === 'lasso') selectMode = 'lasso'; } catch (e) {}
let lassoPts = null;        // путь лассо в мировых координатах, пока его ведут
let lassoBase = null;       // что было выделено до обводки с ⌘/Ctrl — к нему и добавляем
// «Выделение»: нажали на невыделенный объект — пошла рамка/лассо, но если
// отпустят почти на месте, это щелчок, и выделяется этот объект: {id, sx, sy}
let selectClickHit = null;
let marqueeBase = null;     // то же для рамки

let draft = null;           // {type, pts:[...]} — для line/ellipse/quad/angle
let curvePts = null;        // {pts:[...], preview} — «кривая»: произвольное число точек
let circleState = null;     // {center, r, previewR}
let polyState = null;       // {pts:[...]}
let penStroke = null;       // штрих, который рисуется прямо сейчас
// Промпт №69: фигуры «одним движением» — зажал, потянул, отпустил.
// {type:'rect'|'pivot', a, b}: у прямоугольника a и b — противоположные
// углы, у прямой с центром a — центр, b — конец под курсором
let shapeDrag = null;

const undoStack = [], redoStack = [];
const UNDO_LIMIT = 60;
/* Промпт №50: НАЙДЕНА настоящая причина падений с почти мгновенным скачком
   памяти на несколько гигабайт (см. HANDOFF, раздел 10 — там же живой
   пример краша на ~6.3 ГБ). pushUndo() вызывается на КАЖДЫЙ штрих/перетаскивание
   и клал в undoStack ПОЛНУЮ копию всей доски целиком (JSON.stringify
   B.objects) — если у доски богатая история (например, общая доска,
   которой пользуются на каждом уроке месяцами, объекты в ней никогда не
   схлопываются и не чистятся), один такой снимок может весить десятки
   мегабайт, а стек хранит их до 60 штук ОДНОВРЕМЕННО — то есть до 60×
   вес доски единовременно висит в памяти. Именно поэтому доска, в которой
   давно никто ничего не трогал руками, спокойно открывалась (её просто
   читают), а падение случалось ровно в момент, когда начинали писать —
   на первом же pushUndo. Теперь общий вес истории отмены/повтора ограничен
   явным бюджетом байт, а не только количеством снимков: на лёгких досках
   поведение не меняется (60 снимков там весят копейки и лимит по счётчику
   срабатывает раньше лимита по байтам), а на тяжёлых стек становится
   короче 60, зато вкладка не падает. */
const UNDO_BYTES_BUDGET = 40 * 1024 * 1024;
let undoBytes = 0, redoBytes = 0;
/* «„скорость досок“», шаг 4: отмена по операциям.
   Полный снимок доски (JSON всех объектов) на большой доске стоил сотни
   миллисекунд на каждый штрих — на слабом ноутбуке это заметный рывок в
   начале каждого штриха, а при бюджете в 40 МБ история отмены вообще
   сжималась до одного-двух шагов. Теперь частые жесты, про которые точно
   известно, какие объекты они трогают, пишут в отмену ЗАПИСЬ ПО ОПЕРАЦИЯМ:
   pushUndo({ ids }) — «жест меняет только эти объекты и, может быть,
   добавляет новые». Так зовут перо, новая фигура, ластик, перетаскивание
   и ручки, щипок над объектом, удаление выделенного. В запись идут
   копии (JSON) только задетых объектов — «было» и «стало», — и добавленных.
   Всё остальное (вставка, цвет, правка текста, фигуры, блоки, слайды…)
   по-прежнему зовёт pushUndo() без подсказки и кладёт полный снимок, как
   раньше: там редкие разовые действия, и переписывать их незачем.
   Записи обоих видов лежат в одном стеке и отменяются по порядку; запись
   по операциям применяется по id, поэтому она верна и после того, как
   снимок восстановил доску новыми объектами.
   Запись создаётся сразу в pushUndo (пустая — как раньше снимок, который
   сделали, а потом ничего не поменяли: число шагов отмены то же), а
   содержимое досчитывается в saveDB — жест кончается сохранением — и ещё
   раз перед отменой и следующим pushUndo. Учёт UNDO_BYTES_BUDGET и
   UNDO_LIMIT — общий: у записи свой вес (bytes), у снимка — его длина.
   На общей доске этим стеком не пользуются (там своя отмена разницами в
   boards-cloud.js), и снимок для него там не снимается вовсе. */
let undoOpen = null;      // { entry, idsBefore, touched: Map(id → { json, index }) } — запись текущего жеста
function undoEntryBytes(e){ return typeof e === 'string' ? e.length : e.bytes; }
function trimStackToBudget(stack, bytesRef){
  // bytesRef — объект-обёртка {v: число}, чтобы менять счётчик байт по ссылке
  while (stack.length > 1 && (stack.length > UNDO_LIMIT || bytesRef.v > UNDO_BYTES_BUDGET)) {
    bytesRef.v -= undoEntryBytes(stack.shift());
  }
}
// досчитать открытую запись: что из задетого поменялось или пропало, что добавилось
function undoRefreshOpen(){
  const u = undoOpen;
  if (!u) return;
  // доску уже покинули и выгрузили (objects нет) — saveDB на списке зовут
  // переименование, перенос и создание досок; запись остаётся какой была
  if (!boardActive || !B || !Array.isArray(B.objects)){ undoOpen = null; return; }
  const ops = [];
  let bytes = 16;
  const now = new Map();
  B.objects.forEach((o, i) => now.set(o.id, i));
  u.touched.forEach((t, id) => {
    if (!now.has(id)){ ops.push({ t: 'del', id, json: t.json, index: t.index }); bytes += t.json.length; return; }
    const after = JSON.stringify(B.objects[now.get(id)]);
    if (after !== t.json){ ops.push({ t: 'upd', id, before: t.json, after }); bytes += t.json.length + after.length; }
  });
  B.objects.forEach((o, i) => {
    if (u.idsBefore.has(o.id)) return;
    const json = JSON.stringify(o);
    ops.push({ t: 'add', id: o.id, json, index: i }); bytes += json.length;
  });
  if (undoStack.includes(u.entry)) undoBytes += bytes - u.entry.bytes;
  u.entry.ops = ops; u.entry.bytes = bytes;
}
function undoCloseOpen(){
  undoRefreshOpen();
  undoOpen = null;
}
function pushUndo(touch){
  undoCloseOpen();
  redoStack.length = 0; redoBytes = 0;
  if (touch && Array.isArray(touch.ids)){
    const want = new Set(touch.ids);
    const touched = new Map(), idsBefore = new Set();
    B.objects.forEach((o, i) => { idsBefore.add(o.id); if (want.has(o.id)) touched.set(o.id, { json: JSON.stringify(o), index: i }); });
    const entry = { ops: [], bytes: 16 };
    undoOpen = { entry, touched, idsBefore };
    undoStack.push(entry);
    const ref = { v: undoBytes + entry.bytes };
    trimStackToBudget(undoStack, ref);
    undoBytes = ref.v;
    return;
  }
  const snap = JSON.stringify(B.objects);
  undoStack.push(snap);
  const ref = { v: undoBytes + snap.length };
  trimStackToBudget(undoStack, ref);
  undoBytes = ref.v;
}
// применить запись по операциям вперёд (повтор) или назад (отмена). Сначала
// убираем, потом правим, потом вставляем по возрастанию места — тогда
// каждый вставленный объект встаёт ровно туда, где был
function undoApplyOps(ops, forward){
  const arr = B.objects.slice();
  const removeIds = new Set(), upd = new Map(), ins = [];
  ops.forEach(op => {
    if (op.t === 'upd') upd.set(op.id, forward ? op.after : op.before);
    else if ((op.t === 'add') === forward) ins.push(op);   // повтор добавления / отмена удаления
    else removeIds.add(op.id);                             // отмена добавления / повтор удаления
  });
  let out = removeIds.size ? arr.filter(o => !removeIds.has(o.id)) : arr;
  if (upd.size) out = out.map(o => upd.has(o.id) ? JSON.parse(upd.get(o.id)) : o);
  ins.sort((a, b) => a.index - b.index).forEach(op => {
    if (out.some(o => o.id === op.id)) return;
    out.splice(Math.min(op.index, out.length), 0, JSON.parse(op.json));
  });
  B.objects = out;
}
function doUndo(){
  if (!mayDraw()) return;                             // Промпт №41
  undoCloseOpen();
  if (!undoStack.length) return;
  const popped = undoStack.pop();
  undoBytes -= undoEntryBytes(popped);
  if (typeof popped === 'string'){
    const redoSnap = JSON.stringify(B.objects);
    redoStack.push(redoSnap);
    const rRef = { v: redoBytes + redoSnap.length };
    trimStackToBudget(redoStack, rRef);
    redoBytes = rRef.v;
    B.objects = JSON.parse(popped);
  } else {
    undoApplyOps(popped.ops, false);
    if (popped.order) layerRefill(B.objects, popped.order.before);   // порядок слоёв (moveLayer)
    redoStack.push(popped);
    const rRef = { v: redoBytes + popped.bytes };
    trimStackToBudget(redoStack, rRef);
    redoBytes = rRef.v;
  }
  selectedId = null; multiSelectIds = []; clearEditLock();
  updateContextMenu();
  if (verticalLayout()){ verticalAdoptPaper(); clampCam(); updateSettingsUI(); updatePageOrderUI(); }
  scheduleRedraw(); saveDB();
}
function doRedo(){
  if (!mayDraw()) return;                             // Промпт №41
  undoCloseOpen();
  if (!redoStack.length) return;
  const popped = redoStack.pop();
  redoBytes -= undoEntryBytes(popped);
  if (typeof popped === 'string'){
    const undoSnap = JSON.stringify(B.objects);
    undoStack.push(undoSnap);
    const uRef = { v: undoBytes + undoSnap.length };
    trimStackToBudget(undoStack, uRef);
    undoBytes = uRef.v;
    B.objects = JSON.parse(popped);
  } else {
    undoApplyOps(popped.ops, true);
    if (popped.order) layerRefill(B.objects, popped.order.after);   // порядок слоёв (moveLayer)
    undoStack.push(popped);
    const uRef = { v: undoBytes + popped.bytes };
    trimStackToBudget(undoStack, uRef);
    undoBytes = uRef.v;
  }
  selectedId = null; multiSelectIds = []; clearEditLock();
  updateContextMenu();
  if (verticalLayout()){ verticalAdoptPaper(); clampCam(); updateSettingsUI(); updatePageOrderUI(); }
  scheduleRedraw(); saveDB();
}

let boardOpenRequest = 0;
function restoreDemoExample(id){
  const example = guestBoardSession?.examples.get(id);
  if (!example) return;
  const index = DB.boards.findIndex(b => b.id === id);
  if (index >= 0) DB.boards[index] = structuredClone(example);
}

const sideBoardParams = new URLSearchParams(location.search);
const sideBoardRef = sideBoardParams.get('sideBoard');
const sideBoardOwner = sideBoardParams.get('sideOwner');
const sideBoardAllowed = b => !sideBoardRef ||
  (!!b && (b.id === sideBoardRef || b.cloudBoardId === sideBoardRef) && window.CURRENT_USER?.id === sideBoardOwner);

if (sideBoardRef){
  // Вкладка может идти в демонстрацию. Список других учеников в ней не показываем.
  const privacy = document.createElement('style');
  privacy.textContent = '#screenList, #bdBack { display:none !important }';
  document.head.append(privacy);
  const placeholder = document.createElement('p');
  placeholder.id = 'sideBoardPlaceholder';
  placeholder.setAttribute('role', 'status');
  placeholder.textContent = 'Открываем доску занятия…';
  document.body.prepend(placeholder);
  const checkSideBoard = () => {
    const visible = boardActive && sideBoardAllowed(B);
    placeholder.hidden = visible;
    if (boardActive && !visible) backToList();
    if (!visible && window.__boardsBooted) {
      placeholder.textContent = window.CURRENT_USER?.id === sideBoardOwner
        ? 'Открываем доску занятия. Если она недоступна, проверьте привязку в Mathh Side.'
        : 'Войдите в Chrome под тем же аккаунтом Mathh.';
    }
  };
  window.setInterval(checkSideBoard, 350);
}

function openBoard(id){
  if (sideBoardRef && !sideBoardAllowed(boardByRef(id))) return;
  if (!boardActive || B?.id !== id) restoreDemoExample(id);
  const b = DB.boards.find(x => x.id === id);
  if (!b) return;
  const request = ++boardOpenRequest;
  // Пока читается полотно, не меняем текущую доску, её камеру и данные.
  const finishOpening = window.MathhLoading?.opening(boardIsDeck(b), boardGridPattern(b), () => {
    if (request !== boardOpenRequest) return;
    boardOpenRequest++;
    if (!boardActive && /board=/.test(location.hash)) location.hash = '';
  });
  // Вид аккаунта и локальные объекты можно запросить одновременно.
  const accountViewRequest = boardIsDeck(b) ? null : readAccountBoardView(b);
  return Promise.all([ensureBoardLoaded(b), accountViewRequest]).then(([, accountView]) => {
    if (request !== boardOpenRequest) return;
    const show = () => openBoardReady(b, id, accountView, request);
    if (!boardIsDeck(b) || deckModuleReady()) return show();
    return ensureDeckModule().then(show, deckLoadFailed);
  }, err => { if (request === boardOpenRequest) alertBoardReadFailed(err); }).finally(finishOpening);
}
function openBoardReady(b, id, accountView, request){
  if (request !== boardOpenRequest || !sideBoardAllowed(b)) return;
  // Во время ожидания сеть или модуль презентации могли задержать открытие.
  // Доску, которую успели выгрузить, снова читаем из хранилища.
  if (b.objects === undefined){
    return ensureBoardLoaded(b).then(() => openBoardReady(b, id, accountView, request), alertBoardReadFailed);
  }
  // «Вид и вкладки»: недописанный вид прошлой доски — дописать сейчас, пока
  // B не стала другой доской
  flushPendingView();
  if (typeof bxCancelTablePreview === 'function') bxCancelTablePreview();
  boardContact = finishedContactId = null;
  viewReady = false;   // «Вставка и вид доски»: пока вид не восстановлен, камера чужая
  trackFirstCloudLoad(b);
  b.lastOpenedAt = nowTs();
  B = b;
  B.objects = B.objects || [];
  // В режиме показа к ученику уезжают границы рисунков без разметки тренажёра.
  // Уточняем их до первого показа, в том числе у карточек за пределами экрана.
  B.objects.forEach(updateLegacyTaskPaper);
  // Промпт №84: презентация — та же доска, отличаются только слайды (deck-core.js)
  if (typeof deckOnOpen === 'function') deckOnOpen(B);
  B.recentColors = B.recentColors && B.recentColors.length ? B.recentColors : PALETTE.map(p => p.tok);
  B.colorUsage = B.colorUsage || {};
  B.cellSize = B.cellSize || 24;
  if (!B.sheetCols || !B.sheetRows){
    // миграция со старых досок (размер листа в пикселях, не выровненный по клеткам) —
    // переходим на новый, всегда идеально выровненный по сетке стандарт
    B.sheetCols = B.sheetW ? Math.max(2, Math.round(B.sheetW / B.cellSize)) : 76;
    B.sheetRows = B.sheetH ? Math.max(2, Math.round(B.sheetH / B.cellSize)) : 54;
  }
  delete B.sheetW; delete B.sheetH;
  B.pageOrder = B.pageOrder || 'h';
  verticalGapPreview = null;
  verticalAdoptPaper();
  document.getElementById('vbWidthNote').textContent = '';
  B.imageLib = B.imageLib || [];
  if (B.gridColor === undefined) B.gridColor = null; // null = цвет по теме (авто)
  if (B.showPageNumbers === undefined) B.showPageNumbers = false;
  B.refPanel = Object.assign(defaultRefPanel(), B.refPanel || {});
  B.refPanel.imageObjects = B.refPanel.imageObjects || [];
  if (B.refPanel.imageSrc){
    // миграция со старых досок: раньше вкладка «Изображение» держала ровно
    // одну картинку строкой (B.refPanel.imageSrc). Теперь картинки — обычные
    // объекты, как на самой доске (B.refPanel.imageObjects), их можно вставить
    // сразу несколько, независимо двигать/масштабировать и рисовать поверх —
    // превращаем старую единственную картинку в такой объект один раз, при
    // первом открытии доски после обновления
    const legacySrc = B.refPanel.imageSrc;
    delete B.refPanel.imageSrc;
    if (!B.refPanel.imageObjects.some(o => o.src === legacySrc)){
      const legacyObj = { id: uid(), type: 'image', src: legacySrc, points: [{x:20,y:20}], w:240, h:180 };
      B.refPanel.imageObjects.push(legacyObj);
      loadImageSize(legacySrc).then(size => {
        if (!B.refPanel.imageObjects.includes(legacyObj)) return; // доску успели закрыть/картинку удалить, пока грузился размер
        const maxDim = 240; let w = size.w, h = size.h;
        if (w > maxDim || h > maxDim){ const s = maxDim / Math.max(w,h); w *= s; h *= s; }
        legacyObj.w = w; legacyObj.h = h; legacyObj.natW = size.w; legacyObj.natH = size.h;
        saveDB(); if (rfVisible()) rfScheduleRedraw();
      });
    }
  }
  // Промпт №39: открытие доски запоминает время последнего захода, но правкой
  // не является — пишем напрямую, минуя saveDB() с его отметкой «изменено»
  cancelPendingSave();
  idbSaveDB().catch(() => {});
  // необязательный хук для boards-cloud.js (общая доска с учеником) — сам
  // движок доски ничего не знает про облако, просто сообщает, какая доска
  // открылась, если такой слушатель вообще подключён
  if (window.onBoardOpened) window.onBoardOpened(B);

  screenList.style.display = 'none';
  screenBoard.style.display = 'block';
  document.documentElement.classList.add('bd-workspace');
  // Промпт №9: пока доска была скрыта, док не мерился — подрезаем смещение
  // теперь (окно могли сузить, а старые версии пускали док за край экрана)
  clampDockOffset(); layoutOptbar();
  boardActive = true;
  window.MathhThemeProfile?.setBoard(b);
  linkFollowBoard();   // код и устройства панели тренажёров — этой доски
  updateBoardTab();
  document.getElementById('bdName').value = b.name;
  location.hash = 'board=' + id;

  knownObjIds = new Set((B.objects || []).map(o => o.id));   // Промпт №41
  undoStack.length = 0; redoStack.length = 0; undoBytes = 0; redoBytes = 0; undoOpen = null; selectedId = null; multiSelectIds = [];
  draft = null; curvePts = null; circleState = null; polyState = null; penStroke = null;
  eraseGesture = null;
  bc.hidden.clear(); boardCacheReset('другая доска');
  armedHandId = null; clearEditLock();
  document.getElementById('bdCtxMenu')?.classList.remove('open');
  document.getElementById('bdImgSrcPop')?.classList.remove('open');
  updateCursor();
  // «заметки» справочной панели — отдельный, независимый холст (см. блок
  // rf* ниже); у каждой доски свой набор объектов в B.refPanel.drawObjects,
  // поэтому его состояние тоже сбрасываем при открытии другой доски
  rfResetTransient();
  rfCam.x = 0; rfCam.y = 0; rfCam.zoom = 1;
  rfUpdateCursor();
  applyRefPanel();

  requestAnimationFrame(() => {
    if (!boardActive || B !== b) return;
    resizeCanvas();
    // Промпт №39: если доска уже открывалась — возвращаемся ровно туда, где
    // работали в прошлый раз; проверяем числа на вменяемость, чтобы испорченная
    // запись не выкинула доску в пустоту (тогда просто открываем как раньше)
    // «Вставка и вид доски»: свежий из двух — индекса и localStorage (туда вид пишется
    // и при закрытии вкладки крестиком, см. rememberView)
    const v = newerView(savedBoardView(B), accountView);
    // «Вид и вкладки»: время вида на экране — по нему вкладка потом решает,
    // свежее ли вид, запомненный в соседней (adoptFresherView)
    shownViewAt = v ? (v.at || 0) : 0;
    if (v) {
      // точка, бывшая в середине окна, снова в середине окна
      placeCamAtView(v);
      B.view = v;
      if (v === accountView) writeLocalView(id, v);
    } else if (verticalLayout()){
      const { left, right } = verticalEdges();
      cam.zoom = Math.max(verticalZoomMin(), Math.min(1, (cssW - 24) / (right - left)));
      cam.x = (left + right - cssW / cam.zoom) / 2;
      cam.y = (sheetHpx() - cssH / cam.zoom) / 2;
    } else {
      cam.zoom = 1;
      // центрируем ровно на середину ОДНОГО конкретного центрального листа, а не
      // на геометрический центр всего полотна — при чётном числе листов (200×200)
      // тот центр приходится точно на стык границ четырёх соседних листов, и
      // доска открывалась «на крестовине». Средний лист (индексы 100,100 из
      // 0..199) даёт целую страницу ровно посередине экрана.
      const midCol = Math.floor(SHEET_COLS/2), midRow = Math.floor(SHEET_ROWS/2);
      const sheetCenterX = (midCol + 0.5) * sheetWpx();
      const sheetCenterY = (midRow + 0.5) * sheetHpx();
      cam.x = sheetCenterX - cssW/2/cam.zoom;
      cam.y = sheetCenterY - cssH/2/cam.zoom;
    }
    if (B.kind === 'deck' && typeof deckOpenCam === 'function') deckOpenCam();
    clampCam();
    // с этого момента камера — вид этой доски; до восстановления в ней была
    // камера прошлой доски, и запомнить её сюда значило бы открыть доску
    // потом на чужом месте
    lastViewCam = { x: cam.x, y: cam.y, zoom: cam.zoom };
    viewReady = true;
    receiveWorkTasks();
    if (typeof deckFlushEarlyGo === 'function') deckFlushEarlyGo();   // листнули до этого кадра
    updateZoomLabel();
    updateSettingsUI();
    syncDrawingToolPrefsUI();
    renderSwatches();
    scheduleRedraw();
    // если у справочной панели сохранена открытая вкладка «Текст» →
    // «Рисовать» — сразу подогнать размер её собственного холста
    if (rfVisible()){ rfResizeCanvas(); rfScheduleRedraw(); }
  });
}

function backToList(){
  boardOpenRequest++;
  window.MathhLoading?.dismissOpening();
  closeZoomPop(false);   // Промпт №20: панель масштаба не переживает выход из доски
  rememberView(true);
  clearTimeout(viewSaveTimer); viewSaveTimer = null;
  boardActive = false;
  if (typeof bxCancelTablePreview === 'function') bxCancelTablePreview();
  window.MathhThemeProfile?.setBoard(null);
  updateBoardTab();
  linkFollowBoard();
  viewReady = false;
  screenBoard.style.display = 'none';
  screenList.style.display = 'flex';
  document.documentElement.classList.remove('bd-workspace');
  // вышли из презентации, а список стоит на «Основных досках» — она там была бы
  // невидима, и человек решил бы, что она пропала
  // (и наоборот: доска, созданная в виде «Презентации», — в «Основных досках»)
  if (B && boardIsDeck(B) && listKind === 'boards') listKind = 'decks';
  else if (B && !boardIsDeck(B) && listKind === 'decks') listKind = 'boards';
  location.hash = listKind === 'decks' ? 'decks' : '';
  // Промпт №39: записываем сразу, но НЕ через saveDB() — он отмечает доску как
  // изменённую, а просто «зашёл и вышел» правкой не является: иначе при
  // переносе досок между компьютерами каждая открытая доска выглядела бы
  // спорной. Настоящие правки свою отметку уже поставили в момент правки.
  cancelPendingSave();
  // Промпт №48: доску, которую покидаем, выгружаем из памяти — но только
  // ПОСЛЕ того, как её собственная запись точно дописана на диск (ждём
  // idbSaveDB здесь, а не идём дальше сразу же), иначе при сбое записи
  // выгрузка удалит из памяти то, что ещё не успело сохраниться
  const leaving = B;
  restoreDemoExample(leaving?.id);
  const completedFirstLoad = cloudLoadComplete(leaving);
  idbSaveDB()
    .catch(() => false)
    // Промпт №54: idbSaveDB при сбое не бросает, а возвращает false — и
    // раньше доска выгружалась всё равно, унося из памяти несохранённые
    // штрихи. При сбое она остаётся подгруженной и «грязной»: следующее
    // сохранение попробует ещё раз, а «Выгрузить в файл» возьмёт её из памяти
    .then(ok => {
      if (ok !== false) {
        if (completedFirstLoad) confirmFirstCloudLoad(leaving);
        unloadBoard(leaving);
      }
      if (!boardActive) refreshLocalCopyLabels();
    });
  renderList();
  if (window.onBoardClosed) window.onBoardClosed();
}
document.getElementById('bdBack').addEventListener('click', (e) => {
  // средняя кнопка (колёсико), Ctrl/⌘+клик, Shift+клик — стандартные способы
  // открыть ссылку в новой вкладке/окне; здесь их не перехватываем и отдаём
  // браузеру. Только обычный левый клик без модификаторов остаётся быстрым
  // переходом внутри приложения, без перезагрузки страницы
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  backToList();
});
document.getElementById('bdName').addEventListener('input', (e) => {
  if (!B) return;
  B.name = e.target.value || 'Доска без названия';
  updateBoardTab();
  saveDB();
});

function updateBoardTab(){
  if (window.__boardViewer) return;
  const name = boardActive && B ? B.name : '';
  const student = name && window.MathhThemeProfile?.info().studentName;
  const label = student && name !== student ? student + ' · ' + name : name;
  document.title = label ? label + ' — Доски' : 'Доски — Тренажёры';
  window.MathhLinkedTheme?.tab(document, label, window.MathhThemeProfile?.get());
}
window.addEventListener('mathh:theme-profile', updateBoardTab);

/* ── подгонка размера холста под окно ── */
function resizeCanvas(){
  dpr = Math.max(1, window.devicePixelRatio || 1);
  cssW = Math.max(1, window.innerWidth - boardInset); cssH = window.innerHeight;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  canvas.style.width = cssW + 'px';
  canvas.style.height = cssH + 'px';
  clampCam();
  boardCacheReset('размер окна');
  scheduleRedraw();
}
window.addEventListener('resize', () => {
  // сначала отступ под панель тренажёров (на узком экране она ложится поверх
  // доски, на широком — рядом), потом уже размер холста
  if (typeof applyBoardInset === 'function') applyBoardInset();
  if (boardActive) resizeCanvas();
  if (rfVisible()) rfResizeCanvas();
});

/* ── камера: мир ↔ экран ──
   activeCam — камера, с которой сейчас идёт отрисовка: обычно это просто
   `cam` (живой вид на экране), но на время экспорта в PNG render() подменяет
   её на отдельную «виртуальную» камеру, чтобы нарисовать всю доску целиком,
   не трогая при этом текущий масштаб/панораму, которые видит пользователь */
let activeCam = cam;
function worldToScreen(p){ return { x: (p.x - activeCam.x) * activeCam.zoom, y: (p.y - activeCam.y) * activeCam.zoom }; }
function screenToWorld(sx, sy){ return { x: sx / cam.zoom + cam.x, y: sy / cam.zoom + cam.y }; }
function eventWorld(e){
  const r = canvas.getBoundingClientRect();
  return screenToWorld(e.clientX - r.left, e.clientY - r.top);
}
function setZoom(z, wx, wy, sx, sy){
  if (guidedView) return;
  z = clamp(z, verticalZoomMin(), ZOOM_MAX);
  cam.zoom = z;
  cam.x = wx - sx / z;
  cam.y = wy - sy / z;
  clampCam();
  updateZoomLabel();
  requestFrame();   // только камера: во время зума кеш растягивается, чётко — после паузы
  rememberView();
}
function updateZoomLabel(){
  document.getElementById('railZoomLabel').textContent = Math.round(cam.zoom * 100) + '%';
  // Промпт №20: проценты в поле и бегунок тянутся за любым изменением
  // масштаба — кнопками, колёсиком, щипком, восстановлением вида
  if (typeof syncZoomPop === 'function') syncZoomPop();
}

function maybeSnap(p, enabled = curSnap){
  if (!enabled || !B) return p;
  const c = B.cellSize;
  return { x: Math.round(p.x / c) * c, y: Math.round(p.y / c) * c };
}

/* ═══════════════════════════════════════════════════════════════════════
   РИСОВАНИЕ
   ═══════════════════════════════════════════════════════════════════════ */
let redrawScheduled = false;
// «„скорость досок“», шаг 3: scheduleRedraw по-прежнему значит «доска могла
// поменяться» — его зовут полсотни мест после любой правки, и каждое из них
// сбрасывает кеш готовых объектов (ничего не нужно помнить в новых местах:
// забытый сброс невозможен, в худшем случае кадр рисуется полностью, как
// раньше). Кадр, в котором объекты точно не менялись — сдвиг камеры, живой
// штрих пера, ластик до отпускания, рамка и лассо, черновик фигуры, — зовёт
// requestFrame. Он идёт через тот же window.scheduleRedraw (с флагом), а не
// мимо: board-stage.js у учителя подслушивает именно его и шлёт ученикам
// живой штрих и сдвиги
let redrawFrameOnly = false;
function requestFrame(){
  redrawFrameOnly = true;
  try { scheduleRedraw(); } finally { redrawFrameOnly = false; }
}
function scheduleRedraw(){
  if (!redrawFrameOnly){
    // кто зовёт перерисовку, мог поменять объекты на месте: индекс сверит
    // рамки, кеш нарисуется заново
    sceneMarkDirty();
    boardCacheReset('scheduleRedraw');
  }
  if (redrawScheduled) return;
  redrawScheduled = true;
  requestAnimationFrame(() => {
    redrawScheduled = false;
    if (!boardActive) return;
    renderScreen();
    rememberViewIfMoved();   // «Вставка и вид доски»: любой сдвиг камеры, чем бы он ни был
    syncTextEditorToCam();
    syncTaskOverlays();   // Промпт №66
    boardPaperWarmup();
    syncPlaceGhost();     // призрак ручного размещения едет вместе с камерой
  });
}

/* ═══ «„скорость досок“», шаг 2: кеш рамок и пространственный индекс ═══
   Раньше рамка каждого штриха считалась заново по ВСЕМ его точкам на каждом
   кадре (отсев по видимой области, промпт №46) и в каждой проверке
   попадания, а ластик и щелчок перебирали все объекты доски и для каждого —
   все отрезки. На доске из 5000 штрихов по 50–300 точек это миллион точек
   на каждое движение.

   Кеш рамок. Рамка хранится в WeakMap по самому объекту — вне данных
   доски: ни в JSON, ни в базу, ни в облако она не попадает, а объект,
   который выбросили (стёрли, заменили копией из облака, вернули отменой —
   doUndo собирает новые объекты из снимка), уносит свою рамку с собой.
   Пересчёт — только если объект изменился. Признак изменения дешёвый:
   массив точек тот же, их столько же, первая, средняя и последняя точки те
   же и стоят там же (плюс опорная точка кривой). Так ловится всё, чем
   правят штрих: перенос и масштаб меняют все точки, ручки заменяют точку
   новой (applyHandle: points[i] = pt), дописывание меняет длину, правка из
   облака и отмена дают новый объект. Объекты из нескольких точек (фигуры,
   прямые, текст, картинки, круги) кешировать незачем — их рамка и так
   считается мгновенно, и для них признак не нужен вовсе. Блоки и таблицы
   (bxBBox, учитывает поворот) — тоже без кеша.

   Индекс — сетка по ячейкам мира (SI_CELL): ячейка → объекты, чья рамка
   её задевает. По нему работают ластик (оба режима), выделение рамкой,
   лассо, щелчок по объекту и частичная перерисовка кеша (шаг 3); точная
   проверка по точкам — только у кандидатов. Индекс сверяется с доской
   перед каждым запросом (sceneSync): если B.objects — тот же массив с теми
   же объектами по местам и никто не звал scheduleRedraw (значит, объекты
   не трогали), сверка — один проход сравнения ссылок. Иначе — точечно:
   новые объекты добавляются, пропавшие убираются, у остальных по кешу
   рамок проверяется, не уехали ли они в другие ячейки. Полностью индекс
   строится заново при открытии другой доски и когда поменялось больше
   половины объектов (загрузка из облака целиком, отмена большой правки). */
const BBOX_CACHE_MIN_PTS = 12;
const bboxCache = new WeakMap();
function objectBBoxRef(obj){
  const pts = obj.points;
  if (!pts || pts.length <= BBOX_CACHE_MIN_PTS || obj.type === 'box' || obj.type === 'table' || obj.type === 'image' || obj.type === 'text') return computeObjectBBox(obj);
  const n = pts.length, a = pts[0], m = pts[n >> 1], z = pts[n - 1], k = obj.ctrl;
  const e = bboxCache.get(obj);
  if (e && e.pts === pts && e.n === n && e.a === a && e.m === m && e.z === z
      && e.ax === a.x && e.ay === a.y && e.mx === m.x && e.my === m.y && e.zx === z.x && e.zy === z.y
      && e.k === k && (!k || (e.kx === k.x && e.ky === k.y))) return e.bb;
  const bb = computeObjectBBox(obj);
  bboxCache.set(obj, { pts, n, a, m, z, ax: a.x, ay: a.y, mx: m.x, my: m.y, zx: z.x, zy: z.y, k, kx: k && k.x, ky: k && k.y, bb });
  return bb;
}
// копия — снаружи рамку иногда правят (расширяют на отступ и т. п.), а
// кешированную трогать нельзя
function objectBBox(obj){
  const b = objectBBoxRef(obj);
  return { minX: b.minX, minY: b.minY, maxX: b.maxX, maxY: b.maxY };
}

const SI_CELL = 1024;            // мировых единиц ≈ пол-листа А4: штрих обычно в одной-двух ячейках
const si = { board: null, arr: null, list: [], cells: new Map(), ent: new Map(), big: new Set(), order: null, dirty: true, fresh: [] };
function siRange(bb){
  // рамка без размера или с NaN (битые данные) — в ячейку 0,0: объект не
  // должен пропасть из индекса, точная проверка его всё равно отсеет
  if (!(bb && isFinite(bb.minX) && isFinite(bb.minY) && isFinite(bb.maxX) && isFinite(bb.maxY))) return [0, 0, 0, 0];
  return [Math.floor(bb.minX / SI_CELL), Math.floor(bb.minY / SI_CELL), Math.floor(bb.maxX / SI_CELL), Math.floor(bb.maxY / SI_CELL)];
}
// очень большой объект (служебный список слайдов на -1e7, гигантская
// картинка) не раскладываем по тысячам ячеек — он лежит в общем списке
// «больших» и попадает в любой запрос
const SI_MAX_CELLS = 256;
function siPut(o, e){
  const [x0, y0, x1, y1] = e.r;
  if ((x1 - x0 + 1) * (y1 - y0 + 1) > SI_MAX_CELLS){ e.big = true; si.big.add(o); return; }
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){
    const key = x + ',' + y;
    let cell = si.cells.get(key);
    if (!cell){ cell = new Set(); si.cells.set(key, cell); }
    cell.add(o);
  }
}
function siTake(o, e){
  if (e.big){ si.big.delete(o); return; }
  const [x0, y0, x1, y1] = e.r;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){
    const key = x + ',' + y, cell = si.cells.get(key);
    if (cell){ cell.delete(o); if (!cell.size) si.cells.delete(key); }
  }
}
// битый объект (без точек — бывает в старых и обрезанных данных) не должен
// ронять индекс, а вместе с ним сохранение: у него рамка «нигде» (ячейка 0,0)
const SI_NOWHERE = { minX: NaN, minY: NaN, maxX: NaN, maxY: NaN };
function siBBox(o){ try { return objectBBoxRef(o); } catch (e) { return SI_NOWHERE; } }
function siAdd(o){
  const bb = siBBox(o);
  const e = { bb, r: siRange(bb), big: false };
  si.ent.set(o, e); siPut(o, e);
  si.fresh.push(o);   // новые объекты — для подписи авторства (stampAuthors)
}
function siRefresh(o, e){
  const bb = siBBox(o);
  if (bb === e.bb) return;
  e.bb = bb;
  const r = siRange(bb);
  if (r[0] === e.r[0] && r[1] === e.r[1] && r[2] === e.r[2] && r[3] === e.r[3]) return;
  siTake(o, e); e.r = r; e.big = false; siPut(o, e);
}
function siRebuild(arr){
  si.cells = new Map(); si.ent = new Map(); si.big = new Set();
  arr.forEach(siAdd);
}
// объекты могли поменяться на месте — индекс сверит их рамки при следующем запросе
function sceneMarkDirty(){ si.dirty = true; }
function sceneSync(){
  const arr = (B && Array.isArray(B.objects)) ? B.objects : [];
  if (si.board !== B){ si.board = B; siRebuild(arr); si.list = arr.slice(); si.arr = arr; si.order = null; si.dirty = false; return; }
  if (!si.dirty && si.arr === arr && arr.length === si.list.length){
    let same = true;
    for (let i = 0; i < arr.length; i++) if (arr[i] !== si.list[i]){ same = false; break; }
    if (same) return;
  }
  const now = new Set(arr);
  let gone = 0;
  for (const o of si.list) if (!now.has(o)) gone++;
  if (gone * 2 > Math.max(8, si.list.length)) siRebuild(arr);
  else {
    for (const o of si.list) if (!now.has(o)){ const e = si.ent.get(o); if (e){ siTake(o, e); si.ent.delete(o); } }
    for (const o of arr){ const e = si.ent.get(o); if (e) siRefresh(o, e); else siAdd(o); }
  }
  si.list = arr.slice(); si.arr = arr; si.order = null; si.dirty = false;
}
function siOrderOf(){
  if (!si.order){ si.order = new Map(); si.list.forEach((o, i) => si.order.set(o, i)); }
  return si.order;
}
// объекты, чья рамка пересекает прямоугольник мира, — в порядке слоёв
function sceneQueryRect(x0, y0, x1, y1){
  sceneSync();
  const cx0 = Math.floor(x0 / SI_CELL), cy0 = Math.floor(y0 / SI_CELL), cx1 = Math.floor(x1 / SI_CELL), cy1 = Math.floor(y1 / SI_CELL);
  const hit = (o) => { const b = si.ent.get(o).bb; return b.maxX >= x0 && b.minX <= x1 && b.maxY >= y0 && b.minY <= y1; };
  // прямоугольник на всю доску (сильно отдалили) — проще пройти список
  if (!(isFinite(cx0) && isFinite(cx1) && isFinite(cy0) && isFinite(cy1)) || (cx1 - cx0 + 1) * (cy1 - cy0 + 1) > Math.max(64, si.list.length / 4)){
    return si.list.filter(o => hit(o) || si.ent.get(o).big);
  }
  const found = new Set();
  for (let y = cy0; y <= cy1; y++) for (let x = cx0; x <= cx1; x++){
    const cell = si.cells.get(x + ',' + y);
    if (cell) cell.forEach(o => { if (!found.has(o) && hit(o)) found.add(o); });
  }
  si.big.forEach(o => found.add(o));
  if (!found.size) return [];
  const ord = siOrderOf();
  return Array.from(found).sort((a, b) => ord.get(a) - ord.get(b));
}
// кандидаты для щелчка в точке с допуском tol (в порядке слоёв: верхний — последний)
function sceneHitCandidates(pt, tol){
  const pad = tol + 2 / cam.zoom;
  return sceneQueryRect(pt.x - pad, pt.y - pad, pt.x + pad, pt.y + pad);
}

/* ═══ «„скорость досок“», шаг 3: статичный слой (как в Excalidraw) ═══
   Раньше КАЖДЫЙ кадр — каждое движение пера, ластика, прокрутка, зум —
   рисовал всю доску заново: фон, сетку и все объекты в кадре. Теперь готовые
   объекты нарисованы один раз во внеэкранный холст bc.cv (кеш), а кадр —
   это копия кеша на boardCv плюс живой слой поверх: текущий штрих пера,
   бледное и куски ластика, перетаскиваемое, выделение и его рамки, рамка
   и лассо выбора, черновик фигуры (renderOverlay). Курсоры собеседников и
   живые задания — свои HTML-элементы, как и были. Новых слоёв в странице нет.

   Кеш шире экрана: запас bc.mx/bc.my CSS-пикселей с каждой стороны
   (около полэкрана). При прокрутке кеш сдвигается; за его границей
   открывшаяся область дорисовывается небольшими плитками. После жеста
   снова используется один холст. Сдвиг на нецелое число пикселей
   копируется со сдвигом до ближайшего пикселя устройства (на глаз не
   отличить), а через 130 мс тишины кеш рисуется точно (bc.stale).
   При зуме кеш растягивается как картинка, чётко — через 130 мс без
   изменений масштаба, а не на каждом событии колеса. Если отдалили так,
   что кеш уже не закрывает экран, — рисуется сразу.

   Точность. Кеш рисуется той же renderBase, что и полная отрисовка, той же
   камерой `cam` (на время рисования её x, y сдвинуты на запас), поэтому все
   «экранные» признаки (activeCam === cam: правка текста, ширина задания)
   работают как на экране. Запас — целое число CSS-пикселей и пикселей
   устройства, поэтому сетка (Math.round в CSS-пикселях) ложится туда же.
   В проверках кадр сверяется с эталонной полной отрисовкой попиксельно
   (test_prompt_boards_perf3_cache.py).

   Перетаскивание. Пока объект тащат, в кеше лежит всё, что НИЖЕ самого
   нижнего из перетаскиваемых (bc.liveFrom), а он и всё, что выше, рисуется
   живым слоем по порядку слоёв — порядок наложения точный. Тащат обычно
   свежее, над ним мало объектов.

   Новое без полной перерисовки. Готовый штрих пера и новая фигура
   дорисовываются в кеш поверх (boardCacheCommitted): они верхние, и
   полная отрисовка нарисовала бы их там же последними. Ластик до
   отпускания вырезает задетое из кеша частичной перерисовкой его области
   (bcRepaintWorld: клип по целым пикселям устройства, фон, сетка и объекты
   из индекса, задевающие эту область), а после отпускания кеш уже
   совпадает с доской — перерисовывать нечего («Область» дорисовывает
   только места кусков).

   Сброс — одна функция boardCacheReset(why). Её зовут: scheduleRedraw
   (любая правка объектов, своя и пришедшая из облака через boardsRedraw),
   смена доски, смена темы, догрузка картинки, догрузка шрифта, правка
   текста, изменение размера окна и devicePixelRatio, отмена жеста ластика.
   Порядок объектов (в том числе lay: 'base' в презентациях — презентации
   кешем не пользуются вовсе, см. bcUsable) и вообще любая подмена объектов
   в B.objects ловится ещё и сверкой ссылок на каждом кадре (bcListMatches),
   а настройки, от которых зависит картинка (тема, размер, редактируемый
   текст или блок, сетка листа…), — ключом bc.key.

   Память. Кеш — (экран + 2 запаса) × devicePixelRatio², не больше
   BC_MAX_PIXELS и не больше трёх экранов: на iPad и слабых машинах при
   большом экране запас просто уменьшается (до нуля — тогда кеш ровно с
   экран и пользу даёт только письмо и ластик).

   Выгрузка в PDF и картинку, миниатюры, презентации, доска ученика
   (board-stage.js подменяет render) рисуются как раньше — полной render(). */
const BC_MAX_PIXELS = 16e6;
const BC_SETTLE_MS = 130;
// до какого времени идёт жест зума колесом/щипком (ставит обработчик wheel).
// Разовая смена масштаба — кнопки, бегунок, ввод процентов, восстановление
// вида — рисуется сразу чётко: растягивать там нечего, следующего события нет
let bcZoomGestureUntil = 0, bcWheelPanUntil = 0;
const renderOrig = render;
const bc = { cv: null, ctx: null, Wd: 0, Hd: 0, W: 0, H: 0, mx: 0, my: 0, dpr: 0, cam: null,
             key: '', list: null, liveFrom: 0, hidden: new Set(), dirty: true, stale: false,
             settleTimer: null, pan: null, resets: 0, why: '', full: 0, partial: 0, appended: 0 };
// единственная точка сброса кеша — см. список мест в комментарии выше
function boardCacheReset(why){
  bc.dirty = true; bc.why = why || ''; bc.resets++;
}
function bcUsable(){
  return !window.__noBoardCache && window.render === renderOrig && !window.__boardViewer
    && !!B && B.kind !== 'deck' && Array.isArray(B.objects) && cssW > 0 && cssH > 0;
}
function bcDrop(){
  bc.pan = null;
  bc.cv = null; bc.ctx = null; bc.cam = null; bc.list = null; bc.key = ''; bc.hidden.clear(); bc.dirty = true;
}
function bcIntegral(v){ return Math.abs(v - Math.round(v)) < 1e-6; }
// размер и запас: запас — целое число CSS-пикселей, у которого и пикселей
// устройства целое число (иначе сетка в кеше легла бы на полпикселя иначе)
function bcEnsureCanvas(){
  if (bc.cv && bc.W && bc.dpr === dpr && bc.cssW === cssW && bc.cssH === cssH) return;
  const screenPx = cssW * cssH * dpr * dpr;
  const cap = Math.min(BC_MAX_PIXELS, 3 * screenPx);
  let k = 1;
  while (k > 0 && (cssW + cssW * k) * (cssH + cssH * k) * dpr * dpr > cap) k -= 0.05;
  k = Math.max(0, k);
  const fit = (m) => { m = Math.floor(m); while (m > 0 && !bcIntegral(m * dpr)) m--; return Math.max(0, m); };
  bc.mx = fit(cssW * k / 2); bc.my = fit(cssH * k / 2);
  bc.W = cssW + 2 * bc.mx; bc.H = cssH + 2 * bc.my;
  bc.Wd = Math.ceil(bc.W * dpr); bc.Hd = Math.ceil(bc.H * dpr);
  if (!bc.cv) bc.cv = document.createElement('canvas');
  bc.cv.width = bc.Wd; bc.cv.height = bc.Hd;
  bc.ctx = bc.cv.getContext('2d');
  bc.dpr = dpr; bc.cssW = cssW; bc.cssH = cssH;
  bc.dirty = true;
}
// снизу вверх: с какого места в B.objects объекты рисует живой слой —
// пока тащат, это самый нижний из перетаскиваемых
function bcLiveFrom(){
  const n = B.objects.length;
  if (dragMode !== 'move' && dragMode !== 'handle' && dragMode !== 'multimove') return n;
  const ids = dragMode === 'multimove' ? (dragGroupIds || []) : [dragObjId];
  let k = n;
  ids.forEach(id => { const i = B.objects.findIndex(o => o.id === id); if (i >= 0 && i < k) k = i; });
  return k;
}
function bcKey(liveFrom){
  const editing = (textEditSession && textEditSession.objId) || '';
  const bx = (typeof bxEditing !== 'undefined' && bxEditing) ? bxEditing.id + ':' + (bxEditing.cell || '') : '';
  let twp = '';
  if (taskWidthPreview.size) taskWidthPreview.forEach((v, id) => { twp += id + JSON.stringify(v); });
  return [B.id, document.documentElement.getAttribute('data-theme') || '', dpr, cssW, cssH, editing, bx, twp,
    B.gridColor || '', boardGridPattern(B), B.cellSize, B.sheetCols, B.sheetRows, B.showPageNumbers ? 1 : 0,
    verticalLayout() ? JSON.stringify([verticalLayout().first, verticalLayout().last, verticalGap(verticalLayout())]) : '',
    liveFrom < B.objects.length ? 'L' + liveFrom : ''].join('|');
}
// в кеше ровно те объекты, что сейчас в B.objects (до liveFrom), — по ссылкам
function bcListMatches(liveFrom){
  const L = bc.list, A = B.objects;
  if (!L || L.length !== Math.min(liveFrom, A.length)) return false;
  for (let i = 0; i < L.length; i++) if (L[i] !== A[i]) return false;
  return true;
}
// нарисовать кеш заново целиком при текущей камере
function bcRenderFull(liveFrom){
  clearTimeout(bc.settleTimer); bc.settleTimer = null;
  bc.pan = null;
  bcEnsureCanvas();
  const z = cam.zoom;
  const keepX = cam.x, keepY = cam.y;
  bc.cam = { x: keepX - bc.mx / z, y: keepY - bc.my / z, zoom: z };
  const list = liveFrom < B.objects.length ? B.objects.slice(0, liveFrom) : B.objects;
  cam.x = bc.cam.x; cam.y = bc.cam.y;
  try { renderBase(bc.ctx, bc.W, bc.H, cam, true, dpr, { list, skip: bc.hidden }); }
  finally { cam.x = keepX; cam.y = keepY; activeCam = cam; }
  bc.list = B.objects.slice(0, Math.min(liveFrom, B.objects.length));
  bc.liveFrom = liveFrom;
  bc.dirty = false; bc.stale = false;
  bc.full++;
}
// как далеко объект может рисовать за своей рамкой: половина толщины и
// скругление концов, наконечник стрелки и отметка центра (несколько толщин,
// но не меньше 9 экранных пикселей), подписи координатной прямой (до ~60
// единиц мира), подложка текста. Запас с избытком: недорисовка — дыра в
// кеше, а лишняя ширина — лишняя работа ластика на каждом шаге
function bcObjPad(o){
  const w = Math.max(1, o.width || 2);
  return w * 4 + (o.axis ? 70 : 0) + (o.type === 'text' || o.type === 'box' || o.type === 'table' ? 12 : 0) + 12 / bc.cam.zoom;
}
// самый большой такой запас среди объектов, которые могут дотянуться до
// перерисовываемого места: по нему выбираются кандидаты из индекса
function bcPadWorld(){ return 100 + 12 / bc.cam.zoom; }
// частичная перерисовка кеша в прямоугольнике мира: клип по целым пикселям
// устройства — внутри клипа каждый пиксель нарисован заново фоном, сеткой и
// всеми объектами, которые до него дотягиваются, в порядке слоёв, поэтому
// он такой же, как при полной отрисовке
function bcRepaintWorld(x0, y0, x1, y1){
  if (!bc.cam || bc.dirty) return false;
  const z = bc.cam.zoom, d = bc.dpr;
  const px0 = Math.max(0, Math.floor((x0 - bc.cam.x) * z * d) - 1), py0 = Math.max(0, Math.floor((y0 - bc.cam.y) * z * d) - 1);
  const px1 = Math.min(bc.Wd, Math.ceil((x1 - bc.cam.x) * z * d) + 1), py1 = Math.min(bc.Hd, Math.ceil((y1 - bc.cam.y) * z * d) + 1);
  if (px1 <= px0 || py1 <= py0) return true;   // вне кеша — нечего перерисовывать
  const pad = bcPadWorld();
  const cand = sceneQueryRect(x0 - pad, y0 - pad, x1 + pad, y1 + pad);
  const list = bc.liveFrom < B.objects.length ? cand.filter(o => B.objects.indexOf(o) < bc.liveFrom) : cand;
  const c = bc.ctx;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.beginPath(); c.rect(px0, py0, px1 - px0, py1 - py0); c.clip();
  const keepX = cam.x, keepY = cam.y, keepZ = cam.zoom;
  cam.x = bc.cam.x; cam.y = bc.cam.y; cam.zoom = bc.cam.zoom;
  // сетка — только по клипу (в мировых единицах, с пикселем запаса)
  const region = { x0: bc.cam.x + (px0 - 1) / (z * d), y0: bc.cam.y + (py0 - 1) / (z * d), x1: bc.cam.x + (px1 + 1) / (z * d), y1: bc.cam.y + (py1 + 1) / (z * d) };
  try { renderBase(c, bc.W, bc.H, cam, true, d, { list, skip: bc.hidden, region }); }
  finally { cam.x = keepX; cam.y = keepY; cam.zoom = keepZ; activeCam = cam; c.restore(); }
  bc.partial++;
  return true;
}
function bcRepaintAround(objs){
  if (!objs.length) return true;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  objs.forEach(o => { const b = objectBBoxRef(o), pad = bcObjPad(o); x0 = Math.min(x0, b.minX - pad); y0 = Math.min(y0, b.minY - pad); x1 = Math.max(x1, b.maxX + pad); y1 = Math.max(y1, b.maxY + pad); });
  if (!(isFinite(x0) && isFinite(y0) && isFinite(x1) && isFinite(y1))) return false;
  return bcRepaintWorld(x0, y0, x1, y1);
}
// ластик задел объекты: вырезать их из кеша (до отпускания доска не меняется)
function boardCacheHide(objs){
  if (bc.pan) boardCacheReset('ластик после прокрутки');
  objs.forEach(o => bc.hidden.add(o));
  if (!bc.dirty && !bcRepaintAround(objs)) boardCacheReset('ластик: область вне мира');
}
// правка уже применена к доске (готовый штрих, новая фигура, отпущенный
// ластик) — привести кеш в соответствие без полной перерисовки, если можно.
// added — объекты, появившиеся в доске этой правкой. Можно, если доска без
// добавленного — это ровно кеш без вырезанного ластиком
function boardCacheCommitted(added){
  if (bc.pan || bc.dirty || !bc.list || !bc.cam || bc.liveFrom < bc.list.length) { boardCacheReset('правка: кеш не готов'); return; }
  const addSet = new Set(added);
  const A = B.objects;
  let i = 0, j = 0;
  const L = bc.list;
  while (true){
    while (i < L.length && bc.hidden.has(L[i])) i++;
    while (j < A.length && addSet.has(A[j])) j++;
    if (i >= L.length || j >= A.length) break;
    if (L[i] !== A[j]){ boardCacheReset('правка: доска разошлась с кешем'); return; }
    i++; j++;
  }
  if (i < L.length || j < A.length){ boardCacheReset('правка: доска разошлась с кешем'); return; }
  bc.hidden.clear();
  bc.list = A.slice(); bc.liveFrom = A.length;
  if (!added.length) return;
  // добавленное — верхнее: просто дорисовать поверх. Иначе — перерисовать его места
  const top = added.every(o => A.indexOf(o) >= A.length - added.length);
  if (!top){ if (!bcRepaintAround(added)) boardCacheReset('правка: вне мира'); return; }
  const keepX = cam.x, keepY = cam.y, keepZ = cam.zoom;
  cam.x = bc.cam.x; cam.y = bc.cam.y; cam.zoom = bc.cam.zoom;
  const c = bc.ctx;
  try { renderBase(c, bc.W, bc.H, cam, true, bc.dpr, { list: added, skip: null, noBg: true }); }
  finally { cam.x = keepX; cam.y = keepY; cam.zoom = keepZ; activeCam = cam; }
  bc.appended++;
}
function bcCovers(){
  const z = cam.zoom, b = bc.cam;
  return cam.x >= b.x - 1e-9 && cam.y >= b.y - 1e-9
    && cam.x + cssW / z <= b.x + bc.W / b.zoom + 1e-9 && cam.y + cssH / z <= b.y + bc.H / b.zoom + 1e-9;
}
function bcScheduleSettle(){
  clearTimeout(bc.settleTimer);
  bc.settleTimer = setTimeout(() => {
    bc.settleTimer = null;
    // Пауза с зажатой кнопкой ещё не конец жеста: точный кеш соберётся при отпускании.
    if (bc.pan && dragMode === 'pan') return;
    bc.stale = true; requestFrame();
  }, BC_SETTLE_MS);
}
// Общая точка отсчёта с основным холстом. Целый сдвиг и в CSS-пикселях,
// и в пикселях устройства сохраняет положение сетки и краёв картинок.
function bcStartPan(){
  let unit = 1;
  while (unit <= 32 && !bcIntegral(unit * bc.dpr)) unit++;
  if (unit > 32) return false;
  const step = Math.max(unit, Math.floor(512 / (unit * bc.dpr)) * unit);
  const gutter = Math.ceil(32 / unit) * unit;
  bc.pan = { step, gutter, px: Math.round(step * bc.dpr), edge: Math.round(gutter * bc.dpr), tiles: new Map() };
  return true;
}
function bcPanTile(col, row){
  const p = bc.pan, key = col + ':' + row;
  let tile = p.tiles.get(key);
  if (tile) return tile;
  tile = document.createElement('canvas');
  tile.width = tile.height = p.px + 2 * p.edge;
  const size = p.step + 2 * p.gutter, z = bc.cam.zoom;
  const keepX = cam.x, keepY = cam.y;
  cam.x = bc.cam.x + (col * p.step - p.gutter) / z;
  cam.y = bc.cam.y + (row * p.step - p.gutter) / z;
  try {
    renderBase(tile.getContext('2d'), size, size, cam, true, bc.dpr, { list: bc.list, skip: bc.hidden });
  } finally { cam.x = keepX; cam.y = keepY; activeCam = cam; }
  p.tiles.set(key, tile);
  return tile;
}
function bcDrawPanArea(sx, sy, x0, y0, x1, y1){
  if (x1 <= x0 || y1 <= y0) return;
  const p = bc.pan, step = p.px;
  for (let row = Math.floor(y0 / step); row * step < y1; row++){
    for (let col = Math.floor(x0 / step); col * step < x1; col++){
      const tx = col * step, ty = row * step;
      const x = Math.max(tx, x0), y = Math.max(ty, y0);
      const w = Math.min(tx + step, x1) - x, h = Math.min(ty + step, y1) - y;
      ctx.drawImage(bcPanTile(col, row), p.edge + x - tx, p.edge + y - ty, w, h, x - sx, y - sy, w, h);
    }
  }
}
function bcDrawPan(sx, sy, w, h){
  const ex = sx + w, ey = sy + h;
  const x0 = Math.max(sx, 0), y0 = Math.max(sy, 0), x1 = Math.min(ex, bc.Wd), y1 = Math.min(ey, bc.Hd);
  if (x0 >= x1 || y0 >= y1) bcDrawPanArea(sx, sy, sx, sy, ex, ey);
  else {
    ctx.drawImage(bc.cv, x0, y0, x1 - x0, y1 - y0, x0 - sx, y0 - sy, x1 - x0, y1 - y0);
    bcDrawPanArea(sx, sy, sx, sy, ex, y0);
    bcDrawPanArea(sx, sy, sx, y1, ex, ey);
    bcDrawPanArea(sx, sy, sx, y0, x0, y1);
    bcDrawPanArea(sx, sy, x1, y0, ex, y1);
  }
  // Дальняя прокрутка не накапливает холсты по всему полотну.
  const { px, tiles } = bc.pan;
  tiles.forEach((tile, key) => {
    const [col, row] = key.split(':').map(Number);
    if ((col + 2) * px < sx || (row + 2) * px < sy || (col - 1) * px > ex || (row - 1) * px > ey) tiles.delete(key);
  });
}
function renderScreen(){
  if (!bcUsable()){
    if (bc.cv) bcDrop();
    render(ctx, cssW, cssH, cam, true);
    return;
  }
  const n = B.objects.length;
  const liveFrom = bcLiveFrom();
  const key = bcKey(liveFrom);
  bcEnsureCanvas();
  if (key !== bc.key){ bc.dirty = true; bc.key = key; }
  if (!bc.dirty && !bcListMatches(liveFrom)) bc.dirty = true;
  // пока кеш строится заново, вырезанное ластиком в нём тоже не рисуется
  if (bc.dirty && !eraseGesture) bc.hidden.clear();
  const z = cam.zoom;
  let exact = true;
  if (bc.dirty || bc.stale || !bc.cam) bcRenderFull(liveFrom);
  else if (z !== bc.cam.zoom){
    if (performance.now() < bcZoomGestureUntil && bcCovers()) exact = false; else bcRenderFull(liveFrom);
  } else {
    const ox = (cam.x - bc.cam.x) * z, oy = (cam.y - bc.cam.y) * z;
    if (ox < -1e-6 || oy < -1e-6 || ox > 2 * bc.mx + 1e-6 || oy > 2 * bc.my + 1e-6){
      if (bc.pan || ((dragMode === 'pan' || performance.now() < bcWheelPanUntil) && bcStartPan())) exact = false;
      else bcRenderFull(liveFrom);
    } else if (!bcIntegral(ox) || !bcIntegral(oy) || !bcIntegral(ox * dpr) || !bcIntegral(oy * dpr)) exact = false;
  }
  // копируем только ту часть кеша, что видна на экране: кеш в несколько раз
  // больше экрана, и растягивать при зуме его целиком — лишняя работа
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const cw = canvas.width, ch = canvas.height;
  if (bc.cam.zoom === z){
    const sx = Math.round((cam.x - bc.cam.x) * z * dpr), sy = Math.round((cam.y - bc.cam.y) * z * dpr);
    if (bc.pan) bcDrawPan(sx, sy, cw, ch);
    else {
      const w = Math.min(cw, bc.Wd - sx), h = Math.min(ch, bc.Hd - sy);
      if (w > 0 && h > 0) ctx.drawImage(bc.cv, sx, sy, w, h, 0, 0, w, h);
    }
  } else {
    const k = bc.cam.zoom / z;   // пикселей кеша на пиксель экрана
    const sx = (cam.x - bc.cam.x) * bc.cam.zoom * dpr, sy = (cam.y - bc.cam.y) * bc.cam.zoom * dpr;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(bc.cv, sx, sy, cw * k, ch * k, 0, 0, cw, ch);
  }
  ctx.restore();
  if (!exact) bcScheduleSettle();
  // живой слой: перетаскиваемое и всё, что над ним, — по порядку слоёв;
  // бледное и куски ластика — поверх
  activeCam = cam;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const pad = 80 / z;
  const vx0 = cam.x - pad, vy0 = cam.y - pad, vx1 = cam.x + cssW / z + pad, vy1 = cam.y + cssH / z + pad;
  const vis = (o) => { const b = objectBBoxRef(o); return !(b.maxX < vx0 || b.minX > vx1 || b.maxY < vy0 || b.minY > vy1); };
  const editingId = (textEditSession && textEditSession.objId) || null;
  for (let i = liveFrom; i < n; i++){
    const o = B.objects[i];
    if (o.id === editingId || bc.hidden.has(o) || !vis(o)) continue;
    renderObject(ctx, o, cam);
  }
  const g = eraseGesture;
  if (g && g.mode === 'object') g.hit.forEach(o => { if (vis(o)) drawErasedFaded(ctx, o, cam); });
  if (g && g.mode === 'area') g.work.forEach(w => w.pieces.forEach(p => { if (vis(p)) renderObject(ctx, p, cam); }));
  ctx.restore();
  renderOverlay(ctx, cam, dpr);
}
// devicePixelRatio меняется и без изменения размера окна (окно перетащили на
// другой монитор) — тогда кеш нужно пересоздать в новой плотности
(function watchDpr(){
  if (!window.matchMedia) return;
  try {
    const mq = window.matchMedia('(resolution: ' + (window.devicePixelRatio || 1) + 'dppx)');
    const on = () => {
      try { mq.removeEventListener('change', on); } catch (e) {}
      boardCacheReset('devicePixelRatio');
      if (boardActive) resizeCanvas();
      watchDpr();
    };
    mq.addEventListener('change', on);
  } catch (e) {}
})();
// открытое поле редактирования текста «приклеено» к своей мировой точке —
// пересчитываем его экранные координаты и размер шрифта на каждый кадр,
// пока камера (панорамирование/зум/ресайз окна) двигается
function syncTextEditorToCam(){
  if (!textEditSession) return;
  const s = textEditSession;
  const { wrap, worldPt } = s;
  const scr = worldToScreen(worldPt);
  const r = canvas.getBoundingClientRect();
  // Промпт №69: поле стоит ровно там, где холст нарисует текст. Горизонталь
  // совпадает сама (у поля нет отступов), по вертикали CSS и canvas ставят
  // первую строку по-разному: холст — верх строки по textBaseline 'top',
  // CSS — с половиной межстрочного интервала сверху. Разницу базовых линий
  // меряем один раз на шрифт (textEditorBaselineRatio) и сдвигаем поле на неё
  const fsPx = Math.max(4, (s.fontSize || curFontSize || 22) * cam.zoom);
  const shift = textEditorBaselineRatio(s.bold, s.italic) * fsPx;
  wrap.style.left = (r.left + scr.x) + 'px';
  wrap.style.top = (r.top + scr.y + shift) + 'px';
  applyTextEditorLiveStyle();
}
/* Разница «где базовая линия первой строки у холста» минус «где у textarea»,
   в долях размера шрифта. Холст: рисуем «H» с textBaseline 'top' и ищем
   нижний ряд закрашенных пикселей. CSS: пустой inline-block нулевой высоты
   садится нижним краем на базовую линию — его offsetTop и есть она. Меряем
   на 100px для точности, результат пропорционален размеру. Кэш сбрасывается,
   когда догружается веб-шрифт: метрики у запасного шрифта другие */
const baselineRatioCache = {};
function textEditorBaselineRatio(bold, italic){
  const key = (bold ? 'b' : '') + (italic ? 'i' : '');
  if (key in baselineRatioCache) return baselineRatioCache[key];
  let ratio = 0;
  try {
    const FS = 100, W = 90, H = 220, TOP = 20;
    const style = (italic ? 'italic ' : '') + (bold ? '700 ' : '');
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d', { willReadFrequently: true });
    c.font = style + FS + 'px ' + UI_FONT_FAMILY;
    c.textBaseline = 'top'; c.fillStyle = '#000';
    c.fillText('H', 10, TOP);
    const data = c.getImageData(0, 0, W, H).data;
    let bottom = -1;
    for (let y = H-1; y >= 0 && bottom < 0; y--){
      for (let x = 0; x < W; x++){ if (data[(y*W + x)*4 + 3] > 127){ bottom = y; break; } }
    }
    const d = document.createElement('div');
    d.style.cssText = 'position:absolute;left:-10000px;top:0;white-space:pre;margin:0;padding:0;border:0;';
    d.style.fontFamily = 'var(--font-ui),sans-serif';
    d.style.fontSize = FS + 'px'; d.style.lineHeight = '1.25';
    d.style.fontWeight = bold ? '700' : '400'; d.style.fontStyle = italic ? 'italic' : 'normal';
    d.innerHTML = 'H<span style="display:inline-block;width:0;height:0;vertical-align:baseline"></span>';
    document.body.appendChild(d);
    const cssBase = d.lastChild.offsetTop;
    d.remove();
    if (bottom >= 0) ratio = ((bottom + 1 - TOP) - cssBase) / FS;
  } catch(e){ ratio = 0; }
  baselineRatioCache[key] = ratio;
  return ratio;
}
if (document.fonts && document.fonts.addEventListener){
  document.fonts.addEventListener('loadingdone', () => {
    Object.keys(baselineRatioCache).forEach(k => delete baselineRatioCache[k]);
    if (textEditSession) syncTextEditorToCam();
    // текст в кеше нарисован запасным шрифтом — перерисовать настоящим
    boardCacheReset('шрифт догрузился');
    if (boardActive) scheduleRedraw();
  });
}
// растягивает textarea точно по содержимому (ширина и высота), без переноса
// строк — canvas ниже тоже никогда не переносит текст сам, только по явным
// «\n»; если разрешить textarea переноситься по своей ширине, то, что видно
// при наборе (несколько коротких визуальных строк), разойдётся с финальным
// рендером на доске (одна длинная строка) — из-за этого итоговый текст и
// выглядел «не тем, что было при редактировании»
function autoGrowTextarea(ta, fixedW){
  // Промпт №69: у поля с рамкой ширина задана (перенос по ней), растёт
  // только высота; без рамки — как раньше, по содержимому в обе стороны
  if (fixedW){
    ta.style.width = fixedW + 'px';
    ta.style.height = '0px';
    ta.style.height = Math.max(4, ta.scrollHeight) + 'px';
    return;
  }
  ta.style.width = '0px';
  ta.style.height = '0px';
  const sw = ta.scrollWidth, sh = ta.scrollHeight;
  ta.style.width = Math.max(4, sw) + 'px';
  ta.style.height = Math.max(4, sh) + 'px';
}
// единая точка, где живые данные редактируемого текста (размер, цвет, фон,
// начертание) превращаются в то, что видно в textarea — используется и при
// открытии поля, и при каждом изменении в панели инструментов, и на каждом
// кадре синхронизации с камерой (syncTextEditorToCam), поэтому то, что
// видно во время редактирования, ВСЕГДА совпадает с тем, что будет
// сохранено в объект при подтверждении (WYSIWYG)
function applyTextEditorLiveStyle(){
  if (!textEditSession) return;
  const s = textEditSession;
  const fs = s.fontSize || curFontSize || 22;
  s.textarea.style.fontSize = Math.max(4, fs * cam.zoom) + 'px';
  s.textarea.style.fontWeight = s.bold ? '700' : '400';
  s.textarea.style.fontStyle = s.italic ? 'italic' : 'normal';
  const deco = [];
  if (s.underline) deco.push('underline');
  if (s.strike) deco.push('line-through');
  s.textarea.style.textDecoration = deco.length ? deco.join(' ') : 'none';
  s.textarea.style.color = resolveColor(s.color);
  // Промпт №69: подложка во время ввода прозрачная — виден лист; цвет только
  // если у текста выбран фон (он и будет на доске)
  s.textarea.style.background = s.bg ? resolveColor(s.bg) : 'transparent';
  const wrapping = !!s.boxW;
  s.textarea.classList.toggle('wrapping', wrapping);
  s.textarea.setAttribute('wrap', wrapping ? 'soft' : 'off');
  autoGrowTextarea(s.textarea, wrapping ? Math.max(4, s.boxW * cam.zoom) : 0);
}

/* доска — сплошное полотно: одна заливка «бумаги» на весь мир (0..totalW,
   0..totalH), поверх — мелкая рабочая сетка и чуть более заметные, но
   всё равно полупрозрачные линии на границах листов формата А4. Линии
   считаются только в видимой части экрана — иначе на сетке 200×200
   листов пришлось бы каждый кадр перебирать десятки тысяч линий. */
// region — прямоугольник мира, которым ограничить линии (частичная
// перерисовка кеша, шаг 3 «„скорость досок“»): иначе каждый шаг ластика
// проводил бы все линии сетки по всему кешу, хотя видна лишь его часть
const BOARD_GRID_PATTERNS = ['none', 'grid', 'big', 'dots', 'lines'];
function boardGridPattern(board){
  return BOARD_GRID_PATTERNS.includes(board?.gridPattern) ? board.gridPattern : 'grid';
}
function setBoardGridPattern(pattern){
  if (!boardActive || !B || boardIsDeck(B) || !BOARD_GRID_PATTERNS.includes(pattern) || boardGridPattern(B) === pattern) return;
  B.gridPattern = pattern;
  updateSettingsUI();
  saveDB();
  scheduleRedraw();
  rfScheduleRedraw();
}

// Одна повторяющаяся точка покрывает и большой экран, и лист при выгрузке в PDF.
let boardDotTile = null;
let boardDotColor = null;
function drawBoardDots(c, color, cell, origin, w, h){
  const size = 48;
  if (!boardDotTile || boardDotColor !== color){
    const tile = document.createElement('canvas');
    tile.width = tile.height = size;
    const brush = tile.getContext('2d');
    brush.fillStyle = color;
    brush.beginPath();
    brush.arc(size / 2, size / 2, 3, 0, Math.PI * 2);
    brush.fill();
    boardDotTile = c.createPattern(tile, 'repeat');
    boardDotColor = color;
  }
  // Центры точек закреплены в координатах доски, в том числе при прокрутке.
  const scale = cell / size;
  boardDotTile.setTransform(new DOMMatrix([scale, 0, 0, scale,
    origin.x % cell - cell / 2, origin.y % cell - cell / 2]));
  c.fillStyle = boardDotTile;
  c.fillRect(0, 0, w, h);
}

function boardPaperColor(){
  return themeVar('--board-sheet') || themeVar('--paper') || '#fff';
}
function drawSheetsAndGrid(c, camv, w, h, region, mainBoard, showGap){
  const gridColor = B.gridColor ? resolveColor(B.gridColor) : themeVar('--board-grid') || themeVar('--grid');
  const paperColor = boardPaperColor();
  const layout = mainBoard ? verticalLayout() : null;
  const edges = layout ? verticalEdges() : { left: 0, right: totalW() };
  const top = layout ? camv.y - 32 / camv.zoom : 0;
  const bottom = layout ? camv.y + (h + 32) / camv.zoom : totalH();
  const p0 = worldToScreen({ x: edges.left, y: top });
  const p1 = worldToScreen({ x: edges.right, y: bottom });
  c.save();
  c.shadowColor = 'rgba(20,30,60,.16)'; c.shadowBlur = 26;
  c.fillStyle = paperColor;
  c.fillRect(p0.x, p0.y, p1.x - p0.x, p1.y - p0.y);
  c.restore();

  let worldLeft = Math.max(edges.left, camv.x), worldTop = Math.max(top, camv.y);
  let worldRight = Math.min(edges.right, camv.x + w / camv.zoom), worldBottom = Math.min(bottom, camv.y + h / camv.zoom);
  if (region){
    // с запасом в лист: подписи листов начинаются в углу листа
    worldLeft = Math.max(worldLeft, Math.floor(region.x0 / sheetWpx()) * sheetWpx());
    worldTop = Math.max(worldTop, Math.floor(region.y0 / sheetHpx()) * sheetHpx());
    worldRight = Math.min(worldRight, region.x1); worldBottom = Math.min(worldBottom, region.y1);
  }
  if (worldLeft >= worldRight || worldTop >= worldBottom) return;

  c.save();
  c.beginPath(); c.rect(p0.x, p0.y, p1.x - p0.x, p1.y - p0.y); c.clip();

  const pattern = boardGridPattern(B);
  const step = pattern === 'big' ? B.cellSize * 2 : B.cellSize;
  const cell = step * camv.zoom;
  c.strokeStyle = gridColor;
  c.lineWidth = 1;
  c.globalAlpha = 0.55;
  if (cell > 4 && pattern === 'dots'){
    drawBoardDots(c, gridColor, cell, layout ? worldToScreen({ x: 0, y: 0 }) : p0, w, h);
  } else if (cell > 4 && pattern !== 'none'){
    if (pattern !== 'lines'){
      const xStart = Math.floor(worldLeft / step) * step;
      for (let x = xStart; x <= worldRight; x += step){
        const sx = Math.round(worldToScreen({ x, y: 0 }).x) + 0.5;
        c.beginPath(); c.moveTo(sx, p0.y); c.lineTo(sx, p1.y); c.stroke();
      }
    }
    const yStart = Math.floor(worldTop / step) * step;
    for (let y = yStart; y <= worldBottom; y += step){
      const sy = Math.round(worldToScreen({ x: 0, y }).y) + 0.5;
      c.beginPath(); c.moveTo(p0.x, sy); c.lineTo(p1.x, sy); c.stroke();
    }
  }

  // условные границы листов А4 — не жёсткое разделение, просто более
  // заметная (но всё ещё полупрозрачная) линия поверх той же сетки
  c.globalAlpha = 0.9; c.lineWidth = 1.6;
  const sw = sheetWpx(), sh = sheetHpx();
  const colStart = Math.floor(worldLeft / sw) * sw;
  const rowStart = Math.floor(worldTop / sh) * sh;
  for (let x = colStart; x <= worldRight; x += sw){
    const sx = worldToScreen({ x, y: 0 }).x;
    c.beginPath(); c.moveTo(Math.round(sx)+0.5, p0.y); c.lineTo(Math.round(sx)+0.5, p1.y); c.stroke();
  }
  for (let y = rowStart; y <= worldBottom; y += sh){
    const sy = worldToScreen({ x: 0, y }).y;
    c.beginPath(); c.moveTo(p0.x, Math.round(sy)+0.5); c.lineTo(p1.x, Math.round(sy)+0.5); c.stroke();
  }

  if (layout && showGap && verticalGap(layout)){
    // Отступ относится к бумаге. Штрихи и рамки продолжают проходить через стык.
    const gap = verticalGap(layout) * camv.zoom;
    c.globalAlpha = 1; c.fillStyle = themeVar('--bg');
    for (let x = colStart; x <= worldRight + gap / camv.zoom; x += sw){
      if (x <= edges.left || x >= edges.right) continue;
      const sx = worldToScreen({ x, y: 0 }).x;
      c.fillRect(sx - gap / 2, p0.y, gap, p1.y - p0.y);
    }
    for (let y = rowStart; y <= worldBottom + gap / camv.zoom; y += sh){
      const sy = worldToScreen({ x: 0, y }).y;
      c.fillRect(p0.x, sy - gap / 2, p1.x - p0.x, gap);
    }
  }

  if (B.showPageNumbers){
    // координаты листов считаем от среднего листа полотна (200×200,
    // индексы 0..199) — та же точка, что openBoard() открывает по
    // умолчанию, поэтому "средняя (стартовая) страница" всегда 0,0
    const midCol = layout ? 0 : Math.floor(SHEET_COLS/2), midRow = layout ? 0 : Math.floor(SHEET_ROWS/2);
    const colFrom = Math.floor(worldLeft / sw), colTo = Math.min(Math.ceil(edges.right / sw) - 1, Math.floor(worldRight / sw));
    const rowFrom = Math.floor(worldTop / sh), rowTo = Math.floor(worldBottom / sh);
    c.save();
    c.setLineDash([]);
    c.fillStyle = gridColor;
    c.globalAlpha = 0.55;
    // размер шрифта — не больше одной клетки (в мировых единицах), но и не
    // мельче читаемого минимума на маленьком масштабе
    c.font = Math.max(8, Math.min(B.cellSize*0.6, B.cellSize) * camv.zoom) + 'px ' + UI_FONT_FAMILY;
    c.textAlign = 'left'; c.textBaseline = 'top';
    const pad = 3 * camv.zoom;
    for (let row = rowFrom; row <= rowTo; row++){
      for (let col = colFrom; col <= colTo; col++){
        const pageX = col - midCol, pageY = midRow - row;
        const corner = worldToScreen({ x: col*sw, y: row*sh });
        c.fillText(pageX + ',' + pageY, corner.x + pad, corner.y + pad);
      }
    }
    c.restore();
  }

  c.restore();
}
function roundRectPath(c, x, y, w, h, rad){
  const r = Math.min(rad, w/2, h/2);
  c.beginPath();
  c.moveTo(x+r, y);
  c.arcTo(x+w, y, x+w, y+h, r);
  c.arcTo(x+w, y+h, x, y+h, r);
  c.arcTo(x, y+h, x, y, r);
  c.arcTo(x, y, x+w, y, r);
  c.closePath();
}

function drawArrowHead(c, from, to, lenPx){
  const angle = Math.atan2(to.y-from.y, to.x-from.x);
  const headLen = Math.max(9, lenPx*3.2);
  const spread = Math.PI/7;
  c.beginPath();
  c.moveTo(to.x - headLen*Math.cos(angle-spread), to.y - headLen*Math.sin(angle-spread));
  c.lineTo(to.x, to.y);
  c.lineTo(to.x - headLen*Math.cos(angle+spread), to.y - headLen*Math.sin(angle+spread));
  c.stroke();
}
function strokePolyline(c, pts, smooth){
  if (!pts.length) return;
  c.beginPath();
  if (pts.length === 1){ c.moveTo(pts[0].x, pts[0].y); c.lineTo(pts[0].x+0.01, pts[0].y+0.01); }
  else if (!smooth || pts.length === 2){
    c.moveTo(pts[0].x, pts[0].y);
    for (let i=1;i<pts.length;i++) c.lineTo(pts[i].x, pts[i].y);
  } else {
    c.moveTo(pts[0].x, pts[0].y);
    for (let i=1;i<pts.length-1;i++){
      const mx=(pts[i].x+pts[i+1].x)/2, my=(pts[i].y+pts[i+1].y)/2;
      c.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    const last=pts[pts.length-1], prev=pts[pts.length-2];
    c.quadraticCurveTo(prev.x, prev.y, last.x, last.y);
  }
  c.stroke();
}

/* «кривая» — произвольное число точек, соединённых ОДНОЙ плавной линией,
   проходящей ровно через каждую поставленную точку: сплайн Катмулла-Рома,
   переведённый в кубические Безье (натяжение 1/6 — мягкая, «параболическая»
   плавность без резких изгибов) */
function strokeSmoothThroughPoints(c, pts){
  if (!pts.length) return;
  if (pts.length === 1){ c.beginPath(); c.moveTo(pts[0].x,pts[0].y); c.lineTo(pts[0].x+0.01,pts[0].y+0.01); c.stroke(); return; }
  if (pts.length === 2){ c.beginPath(); c.moveTo(pts[0].x,pts[0].y); c.lineTo(pts[1].x,pts[1].y); c.stroke(); return; }
  c.beginPath();
  c.moveTo(pts[0].x, pts[0].y);
  for (let i=0;i<pts.length-1;i++){
    const p0 = pts[i-1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i+1];
    const p3 = pts[i+2] || p2;
    const cp1x = p1.x + (p2.x-p0.x)/6, cp1y = p1.y + (p2.y-p0.y)/6;
    const cp2x = p2.x - (p3.x-p1.x)/6, cp2y = p2.y - (p3.y-p1.y)/6;
    c.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
  }
  c.stroke();
}

/* ── изображения: кэш загруженных <img>, чтобы не пересоздавать их каждый кадр ── */
const imgCache = {};
/* Промпт №89б: картинка из хранилища файлов хранится в доске не полным
   адресом, а ключом «img:<путь в бакете>» — адрес сервера подставляется
   здесь, при показе (IMG_BASE_URL в supabase-config.js). Переезд на другой
   сервер (Selectel) тогда меняет одну строку настроек, а не ссылки в
   каждой доске каждого учителя */
const IMG_KEY_PREFIX = 'img:';
function imgUrl(src){
  if (typeof src !== 'string' || !src.startsWith(IMG_KEY_PREFIX)) return src;
  return (window.IMG_BASE_URL || '') + src.slice(IMG_KEY_PREFIX.length);
}
// картинка с сервера — с разрешением CORS, иначе холст «запачкается» и
// «Скачать PNG» / PDF / обрезка и поворот откажут
function setImgSrc(im, src){
  const u = imgUrl(src);
  if (/^https?:/.test(u)) im.crossOrigin = 'anonymous';
  im.src = u;
}
function boardImageLoaded(){
  boardCacheReset('картинка декодирована');
  scheduleRedraw();
  rfScheduleRedraw(); // справочная панель тоже использует этот кеш
}
function getImg(src, preload = false){
  let im = imgCache[src];
  if (!im){
    im = new Image();
    if (!preload) im.onload = boardImageLoaded;
    imgCache[src] = im;
    setImgSrc(im, src);
  } else if (!preload && !im.complete && !im.onload) {
    // Картинку впервые показали до завершения фонового декодирования.
    im.onload = boardImageLoaded;
  }
  return im;
}
const legacyTaskPapers = new WeakMap();
function updateLegacyTaskPaper(obj){
  if (obj.type !== 'image' || !(obj.task?.hot || obj.sol?.hot)) return;
  const css = obj.css, gen = obj.gen;
  if (!css?.bg || css.paperVersion >= 2 || !gen?.html) return;
  let cached = legacyTaskPapers.get(css);
  if (!cached || cached.html !== gen.html){
    const rects = taskLegacyPaperRects(gen.html, css.paperRects);
    // Позднее старый снимок могут перестроить под новую ширину. Если
    // точные границы пока неизвестны, оставляем исходные сведения целиком.
    const updated = rects === null ? css : { ...css, paperVersion: 2, paperRects: rects };
    cached = { html: gen.html, css: updated };
    legacyTaskPapers.set(css, cached);
  }
  obj.css = cached.css;
}

// Для видимых карточек публикуем готовые цвета после жеста и одним кадром.
const readyTaskPapers = new Map();
let readyTaskPaperTimer = null, paperWarmView = null, paperWarmTimer = null;
function boardPaperReady(obj, publish, discard){
  readyTaskPapers.get(obj)?.discard();
  readyTaskPapers.set(obj, {publish, discard});
  if (readyTaskPapers.size > 12){
    const first = readyTaskPapers.keys().next().value;
    readyTaskPapers.get(first).discard();
    readyTaskPapers.delete(first);
  }
  if (readyTaskPaperTimer === null) readyTaskPaperTimer = setTimeout(boardPaperFlush, 45);
}
function boardPaperFlush(){
  if (boardActive && (dragMode || penStroke || shapeDrag || taskFollowFrame || camFlyRaf ||
      performance.now() < Math.max(bcWheelPanUntil, bcZoomGestureUntil))){
    readyTaskPaperTimer = setTimeout(boardPaperFlush, 45);
    return;
  }
  readyTaskPaperTimer = null;
  const changed = [];
  readyTaskPapers.forEach((result, obj) => { if (result.publish()) changed.push(obj); });
  readyTaskPapers.clear();
  if (!changed.length) return;
  if (bc.pan || bc.stale || !bcUsable() || !bcRepaintAround(changed)) boardCacheReset('готова палитра задания');
  requestFrame();
}
function boardPaperJob(obj, mode, accent, painted){
  const board = B, {css, src} = obj;
  function valid(){
    if (board !== B || !boardActive || obj.css !== css || obj.src !== src ||
        mode !== boardTaskMode() || accent !== (window.MathhAccent?.taskAccent()?.color || '')) return false;
    const pad = 800 / cam.zoom, p = obj.points[0];
    return p.x + obj.w >= cam.x - pad && p.y + obj.h >= cam.y - pad &&
      p.x <= cam.x + cssW / cam.zoom + pad && p.y <= cam.y + cssH / cam.zoom + pad &&
      B.objects?.includes(obj);
  }
  return { painted, valid, ready:boardPaperReady };
}
function taskHasPaper(obj){
  const css = obj.css;
  return !!((obj.task?.hot || obj.sol?.hot || css?.boardTemplate) && css?.bg && css.w > 0 && css.h > 0 &&
    Array.isArray(css.paperRects) && (css.paperVersion >= 2 || !css.paperRects.length) &&
    css.paperRects.every(r => Array.isArray(r) && r.length === 4 && r.every(Number.isFinite)));
}
function boardPaperWarmup(){
  if (typeof BoardTaskPaper === 'undefined' || !BoardTaskPaper.canPrepare() || !bcUsable()) return;
  const mode = boardTaskMode(), accent = window.MathhAccent?.taskAccent()?.color || '';
  if (paperWarmView?.board === B && paperWarmView.mode === mode && paperWarmView.accent === accent &&
      paperWarmView.zoom === cam.zoom && paperWarmView.w === cssW && paperWarmView.h === cssH &&
      paperWarmView.count === B.objects.length &&
      Math.max(Math.abs(cam.x - paperWarmView.x), Math.abs(cam.y - paperWarmView.y)) * cam.zoom < 120) return;
  paperWarmView = {board:B, mode, accent, x:cam.x, y:cam.y, zoom:cam.zoom, w:cssW, h:cssH, count:B.objects.length};
  if (paperWarmTimer !== null) return;
  // Один проход после кадра и только рядом с камерой, даже на большой доске.
  paperWarmTimer = setTimeout(() => {
    paperWarmTimer = null;
    const view = paperWarmView;
    if (view.board !== B || !boardActive || view.mode !== boardTaskMode() ||
        view.accent !== (window.MathhAccent?.taskAccent()?.color || '')) return;
    const pad = 380 / cam.zoom, x = cam.x + cssW / cam.zoom, y = cam.y + cssH / cam.zoom;
    const distance = o => {
      const p = o.points[0];
      return Math.max(0, cam.x - p.x - o.w, p.x - x, cam.y - p.y - o.h, p.y - y);
    };
    const candidates = B.objects.filter(o => o.type === 'image' && o.src && o.points?.[0] && o.css?.colors && distance(o) <= pad &&
        (o.css.boardTemplate || o.css.colors.mode !== view.mode || o.css.colors.accent !== view.accent) && taskHasPaper(o));
    candidates.sort((a,b) => distance(a) - distance(b));
    let remaining = 8;
    for (const o of candidates){
      const im = getImg(o.src, true);
      const ready = BoardTaskPaper.themed(im, o, view.mode, view.accent, taskVar, boardPaperJob, false);
      if (!ready && --remaining === 0) break;
    }
  }, 24);
}

function trainerTaskColors(){
  const key = 'trainer-card-colors';
  if (!taskVarCache.has(key)){
    // В тренажёре панель и поле полупрозрачны. Сводим те же слои темы,
    // чтобы живое поле не просвечивало поверх снимка карточки.
    const paper = flattenColor(cssColorToRgba(taskVar('--glass')), cssColorToRgba(taskVar('--bg')));
    const input = flattenColor(cssColorToRgba(taskVar('--card')), paper);
    taskVarCache.set(key, {paper,input});
  }
  return taskVarCache.get(key);
}

// Разность с исходным цветом бумаги даёт яркость напечатанного текста.
// Наложение на новый фон сохраняет сглаживание букв, не требует второго PNG
// и не читает пиксели холста. Исходные иллюстрации рисуем в своих границах.
function paintTaskPaper(c, im, css, x, y, w, h, surface){
  c.save();
  const dark = boardTaskMode() === 'dark';
  // Две инверсии белой бумаги взаимно уничтожаются. WebKit может
  // применить только одну при рисовании на том же слое холста.
  if (dark || css.bg !== 'rgb(255,255,255)'){
    c.globalCompositeOperation = 'difference';
    c.fillStyle = css.bg;
    c.fillRect(x, y, w, h);
    if (!dark){
      c.fillStyle = '#fff';
      c.fillRect(x, y, w, h);
    }
  }
  c.globalCompositeOperation = dark ? 'screen' : 'multiply';
  c.fillStyle = surface;
  c.fillRect(x, y, w, h);
  if (css.paperRects.length){
    c.globalCompositeOperation = 'source-over';
    c.beginPath();
    for (const r of css.paperRects){
      c.rect(x + r[0] * w / css.w, y + r[1] * h / css.h,
        (r[2] - r[0]) * w / css.w, (r[3] - r[1]) * h / css.h);
    }
    c.clip();
    c.drawImage(im, x, y, w, h);
  }
  c.restore();
}
function renderImageObject(c, obj, camv){
  updateLegacyTaskPaper(obj);
  const p0 = worldToScreen(obj.points[0]);
  const p1 = worldToScreen({ x: obj.points[0].x + obj.w, y: obj.points[0].y + obj.h });
  const w = p1.x - p0.x, h = p1.y - p0.y;
  const im = getImg(obj.src);
  c.save();
  // Промпт №97: картинку можно повернуть на любой угол (board-boxes.js)
  if (obj.rot && typeof bxImageTransform === 'function') bxImageTransform(c, obj);
  if (im.complete && im.naturalWidth){
    // Промпт №70: задание с тренажёра — карточка со скруглёнными углами.
    // Обрезаем векторным контуром на каждом кадре: край ровный и чёткий при
    // любом масштабе (в самом PNG углы тоже прозрачные — для выгрузки
    // картинкой и старых вкладок)
    const pv = activeCam === cam ? taskWidthPreview.get(obj.id) : null;
    const isTaskCard = obj.task?.hot || obj.sol?.hot;
    const frameColor = isTaskCard && (taskVar('--mathh-accent-grid') || taskVar('--bg'));
    const css = obj.css;
    const hasPaper = (isTaskCard || css?.boardTemplate) && taskHasPaper(obj);
    const trainerFace = css?.boardTemplate || obj.task?.hot?.style?.trainerFace;
    const paperSurface = hasPaper && (trainerFace ? trainerTaskColors().paper : taskVar('--bg'));
    let native = null;
    if (hasPaper && typeof BoardTaskPaper !== 'undefined'){
      const mode = boardTaskMode(), accent = window.MathhAccent?.taskAccent()?.color || '';
      const makeJob = activeCam === cam && boardActive && bcUsable() ? boardPaperJob : null;
      native = BoardTaskPaper.themed(im, obj, mode, accent, taskVar, makeJob);
    }
    function drawPicture(x, y){
      // В личной копии на Mac векторное условие масштабируется вместе с холстом.
      if (obj.variantBlock?.startsWith?.('mc-') && window.MAI?.board?.paint?.(c, obj, x, y, w, h)) return;
      if (native && native !== im) BoardTaskPaper.draw(c, im, native, obj, x, y, w, h);
      else c.drawImage(im, x, y, w, h);
      // Пока точная палитра готовится, оставляем цвет нативного снимка
      // той же темы. Белая основа шаблона окрашивается сразу.
      if (hasPaper && !native && !(css.boardTemplate && css.bg !== 'rgb(255,255,255)' && css.colors?.mode === boardTaskMode())){
        paintTaskPaper(c, im, css, x, y, w, h, paperSurface);
      }
    }
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    if (pv){
      // Промпт №70: черновик новой ширины — фон карточки нужной ширины и
      // прежний снимок без растяжения, обрезанный по ней
      const pw = pv.w * activeCam.zoom, px = leftResize(pv.side) ? p0.x+w-pw : p0.x;
      const ph = (pv.h || obj.h)*activeCam.zoom, py = topResize(pv.side) ? p0.y+h-ph : p0.y;
      const R = (obj.card ? obj.card.r * w : 0);
      c.save();
      roundRectPath(c, px, py, pw, ph, R);
      c.fillStyle = (hasPaper && paperSurface) || css?.bg || '#fff'; c.fill();
      c.clip();
      drawPicture(px, py);
      if (isTaskCard) drawTaskFace(c, obj, px, py, w, h);
      c.restore();
      c.save();
      roundRectPath(c, px, py, pw, ph, R);
      c.strokeStyle = themeVar('--ink') || '#2e7de0'; c.lineWidth = 1.5; c.setLineDash([6, 4]); c.stroke();
      if (pv.busy){
        c.setLineDash([]);
        c.fillStyle = 'rgba(0,0,0,.55)';
        roundRectPath(c, px + pw / 2 - 70, p0.y + 8, 140, 24, 12); c.fill();
        c.fillStyle = '#fff'; c.font = '12px ' + UI_FONT_FAMILY; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('Перестраиваем…', px + pw / 2, p0.y + 20);
      }
      c.restore();
    } else {
      // У старых карточек без сведений о полях весь снимок может быть
      // чертежом. Окантовка снаружи сохраняет каждый его пиксель.
      if (frameColor && !hasPaper){
        const rim = 4 * w / (css?.w || obj.task?.hot?.w || obj.w);
        const radius = (obj.card?.r || 0) * w;
        c.save();
        roundRectPath(c, p0.x - rim / 2, p0.y - rim / 2, w + rim, h + rim, radius + rim / 2);
        c.strokeStyle = frameColor; c.lineWidth = rim; c.stroke();
        c.restore();
      }
      if (obj.card && obj.card.r > 0){
        roundRectPath(c, p0.x, p0.y, w, h, obj.card.r * w);
        c.clip();
      }
      drawPicture(p0.x, p0.y);
      if (trainerFace && obj.card?.r > 0){
        c.strokeStyle = taskVar('--glass-border');
        c.lineWidth = 2 * w / css.w;
        roundRectPath(c, p0.x, p0.y, w, h, obj.card.r * w);
        c.stroke();
      }
    }
  } else {
    c.fillStyle = themeVar('--glass-strong') || '#eee';
    roundRectPath(c, p0.x, p0.y, w, h, 8);
    c.fill();
    c.fillStyle = themeVar('--muted-2') || '#888';
    c.font = '13px ' + UI_FONT_FAMILY; c.textAlign='center'; c.textBaseline='middle';
    c.fillText('Загрузка…', p0.x + w/2, p0.y + h/2);
  }
  // Вне основной камеры живых элементов нет (PDF, миниатюры, кеш холста).
  // Перекрываем старые кнопки только по сохранённым координатам.
  if (activeCam !== cam && (obj.task || obj.sol)){
    drawTaskFace(c, obj, p0.x, p0.y, w, h, true);
  }
  c.restore();
}

function renderObject(c, obj, camv, opts){
  if (!isBoardContent(obj)) return;   // служебный список слайдов презентации (промпт №84)
  if (obj.type === 'image'){ renderImageObject(c, obj, camv); return; }
  // Промпт №97: блок и таблица «как в презентации» (board-boxes.js)
  if (obj.type === 'box' || obj.type === 'table'){ if (typeof bxRender === 'function') bxRender(c, obj, camv); return; }
  // Промпт №17, этап 2: тело — 'poly' с полем solid, points — его рамка.
  // Без модуля (старая вкладка) рисуется хотя бы рамка
  if (obj.solid && typeof figRenderSolid === 'function'){ figRenderSolid(c, obj, camv); return; }
  opts = opts || {};
  const color = resolveColor(obj.color);
  c.save();
  c.strokeStyle = color; c.fillStyle = color;
  c.lineWidth = Math.max(0.5, obj.width || 1) * camv.zoom;
  // Промпт №85: в миниатюре слайда (масштаб ~0,08) штрих иначе тоньше
  // пикселя и почти не виден
  if (camv.minLine && c.lineWidth < camv.minLine) c.lineWidth = camv.minLine;
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (obj.opacity != null) c.globalAlpha = obj.opacity;
  c.setLineDash(obj.dash ? [obj.width*3.4*camv.zoom, obj.width*2.4*camv.zoom] : []);
  const wp = obj.points.map(p => worldToScreen(p));

  if (obj.type === 'pen'){
    strokePolyline(c, wp, true);
  } else if (obj.type === 'line'){
    strokePolyline(c, wp, false);
    if (obj.pivot) drawPivotMark(c, { x:(wp[0].x+wp[1].x)/2, y:(wp[0].y+wp[1].y)/2 }, obj.width, camv.zoom);
    if (obj.axis) drawAxisDecor(c, wp[0], wp[1], obj.axis, camv.zoom);
    if (obj.arrowEnd || obj.arrowStart){
      c.save(); c.setLineDash([]);
      if (obj.arrowEnd) drawArrowHead(c, wp[0], wp[1], c.lineWidth);
      if (obj.arrowStart) drawArrowHead(c, wp[1], wp[0], c.lineWidth);
      c.restore();
    }
  } else if (obj.type === 'curve'){
    if (obj.ctrl){
      // старый формат (2 точки + управляющая) — квадратичная безье, оставлена для совместимости
      const cw = worldToScreen(obj.ctrl);
      c.beginPath(); c.moveTo(wp[0].x, wp[0].y); c.quadraticCurveTo(cw.x, cw.y, wp[1].x, wp[1].y); c.stroke();
    } else {
      strokeSmoothThroughPoints(c, wp);
    }
  } else if (obj.type === 'quad' || obj.type === 'poly'){
    c.beginPath(); c.moveTo(wp[0].x, wp[0].y);
    for (let i=1;i<wp.length;i++) c.lineTo(wp[i].x, wp[i].y);
    c.closePath();
    if (obj.fill){ c.globalAlpha = 0.16; c.fill(); c.globalAlpha = obj.opacity != null ? obj.opacity : 1; }
    c.stroke();
    // Промпт №17 «фигуры»: подписи, штрихи, высоты и т. п. — из obj.fig
    // (board-figures.js); старая вкладка без модуля рисует хотя бы контур
    if (obj.fig && typeof figDecor === 'function') figDecor(c, obj, wp, camv);
  } else if (obj.type === 'ellipse'){
    const cxy = worldToScreen(obj.points[0]);
    c.beginPath(); c.ellipse(cxy.x, cxy.y, Math.max(1,obj.rx*camv.zoom), Math.max(1,obj.ry*camv.zoom), 0, 0, Math.PI*2);
    if (obj.fill){ c.globalAlpha = 0.16; c.fill(); c.globalAlpha = obj.opacity != null ? obj.opacity : 1; }
    c.stroke();
  } else if (obj.type === 'circle'){
    const cxy = worldToScreen(obj.points[0]);
    c.beginPath(); c.arc(cxy.x, cxy.y, Math.max(1,obj.r*camv.zoom), 0, Math.PI*2);
    if (obj.fill){ c.globalAlpha = 0.16; c.fill(); c.globalAlpha = obj.opacity != null ? obj.opacity : 1; }
    c.stroke();
    c.beginPath(); c.arc(cxy.x, cxy.y, 2, 0, Math.PI*2); c.fill();
    if (obj.fig && typeof figDecor === 'function') figDecor(c, obj, wp, camv);   // Промпт №17
  } else if (obj.type === 'angle'){
    // вершина угла — ВТОРАЯ поставленная точка (obj.points[1]); лучи идут
    // к первой и третьей точкам
    const a = wp[0], v = wp[1], b = wp[2];
    c.beginPath(); c.moveTo(v.x, v.y); c.lineTo(a.x, a.y); c.stroke();
    c.beginPath(); c.moveTo(v.x, v.y); c.lineTo(b.x, b.y); c.stroke();
    drawAngleArcAndLabel(c, v, a, b, camv, obj.width);
  } else if (obj.type === 'text'){
    const p = wp[0];
    const fs = Math.max(1, (obj.fontSize || 22) * camv.zoom);
    c.setLineDash([]);
    c.font = (obj.italic?'italic ':'') + (obj.bold?'700 ':'') + fs + 'px ' + UI_FONT_FAMILY;
    c.textAlign = 'left'; c.textBaseline = 'top';
    const lineH = fs * 1.25;
    if (obj.bg){
      c.save();
      c.fillStyle = resolveColor(obj.bg);
      c.fillRect(p.x, p.y, (obj.w||0)*camv.zoom, (obj.h||0)*camv.zoom);
      c.restore();
    }
    c.fillStyle = color;
    const layout = textLayout(obj);
    if (layout.math) bxDrawLayout(c,layout.math,p.x,p.y,camv.zoom,layout.maxW);
    else layout.lines.forEach((line, i) => {
      const ly = p.y + i*lineH;
      c.fillText(line, p.x, ly);
      if (obj.underline || obj.strike){
        const lw = c.measureText(line).width;
        c.save();
        c.strokeStyle = color;
        c.lineWidth = Math.max(1, fs*0.06);
        if (obj.underline){ const uy = ly + fs*0.92; c.beginPath(); c.moveTo(p.x, uy); c.lineTo(p.x+lw, uy); c.stroke(); }
        if (obj.strike){ const sy = ly + fs*0.55; c.beginPath(); c.moveTo(p.x, sy); c.lineTo(p.x+lw, sy); c.stroke(); }
        c.restore();
      }
    });
  }
  c.restore();
}

/* дуга + подпись градусов угла — используется и для уже построенного объекта
   (renderObject), и для живого превью во время постановки третьей точки
   (drawDraftPreview), поэтому вынесена в отдельную функцию */
function drawAngleArcAndLabel(c, v, a, b, camv, width){
  const v1 = { x: a.x-v.x, y: a.y-v.y };
  const v2 = { x: b.x-v.x, y: b.y-v.y };
  const ang1 = Math.atan2(v1.y, v1.x), ang2 = Math.atan2(v2.y, v2.x);
  let deg = Math.abs((ang2-ang1) * 180/Math.PI); if (deg > 180) deg = 360-deg;
  const arcR = 28*camv.zoom;
  c.save(); c.setLineDash([]); c.lineWidth = Math.max(1, (width||2)*0.6)*camv.zoom;
  c.beginPath(); c.arc(v.x, v.y, arcR, ang1, ang2, false); c.stroke();
  c.restore();
  const midAng = ang1 + (ang2-ang1)/2;
  const lx = v.x + Math.cos(midAng)*(arcR+16*camv.zoom), ly = v.y + Math.sin(midAng)*(arcR+16*camv.zoom);
  c.save();
  c.font = (13*Math.max(0.7,Math.min(1.4,camv.zoom))) + 'px ' + UI_FONT_FAMILY;
  c.textAlign='center'; c.textBaseline='middle'; c.setLineDash([]);
  c.fillText(Math.round(deg) + '°', lx, ly);
  c.restore();
}

function getHandles(obj){
  // Промпт №97: рамка с 8 ручками и поворотом (board-boxes.js)
  if (typeof bxHandles === 'function'){ const bh = bxHandles(obj); if (bh) return bh; }
  // Промпт №17 «фигуры»: у готовой фигуры свои ручки — вершины с
  // сохранением вида, поворот и масштаб (board-figures.js)
  if ((obj.fig || obj.solid) && typeof figHandles === 'function'){ const fh = figHandles(obj); if (fh) return fh; }
  // Промпт №69: у прямой с центром первая ручка — центр (её ищут первой,
  // чтобы на короткой прямой центр не перехватывался концами)
  if (obj.type === 'line' && obj.pivot){
    const a = obj.points[0], b = obj.points[1];
    return [{role:'pc',x:(a.x+b.x)/2,y:(a.y+b.y)/2},{role:'p0',x:a.x,y:a.y},{role:'p1',x:b.x,y:b.y}];
  }
  // Промпт №81: у координатной прямой ещё ручка нуля. Последней — чтобы,
  // когда ноль стоит на самом конце, конец всё равно можно было потянуть
  if (obj.type === 'line' && obj.axis){
    const z = axisZeroPoint(obj);
    return [{role:'p0',x:obj.points[0].x,y:obj.points[0].y},{role:'p1',x:obj.points[1].x,y:obj.points[1].y},{role:'az',x:z.x,y:z.y}];
  }
  if (obj.type === 'line') return [{role:'p0',x:obj.points[0].x,y:obj.points[0].y},{role:'p1',x:obj.points[1].x,y:obj.points[1].y}];
  if (obj.type === 'curve'){
    if (obj.ctrl) return [{role:'p0',x:obj.points[0].x,y:obj.points[0].y},{role:'p1',x:obj.points[1].x,y:obj.points[1].y},{role:'ctrl',x:obj.ctrl.x,y:obj.ctrl.y}];
    // новый формат — произвольное число точек, ручка на каждой (как у многоугольника)
    return obj.points.map((p,i)=>({role:'pt'+i,x:p.x,y:p.y}));
  }
  if (obj.type === 'quad' || obj.type === 'poly' || obj.type === 'angle') return obj.points.map((p,i)=>({role:'pt'+i,x:p.x,y:p.y}));
  if (obj.type === 'ellipse'){
    const c = obj.points[0];
    return [
      {role:'center',x:c.x,y:c.y},
      {role:'e',x:c.x+obj.rx,y:c.y},
      {role:'w',x:c.x-obj.rx,y:c.y},
      {role:'n',x:c.x,y:c.y-obj.ry},
      {role:'s',x:c.x,y:c.y+obj.ry},
    ];
  }
  if (obj.type === 'circle'){
    const c = obj.points[0];
    return [{role:'center',x:c.x,y:c.y},{role:'r',x:c.x+obj.r,y:c.y}];
  }
  if (obj.type === 'text'){
    // Промпт №69: края рамки текста — тянуть ширину (перенос строк по ней)
    const p = obj.points[0], w = obj.boxW || obj.w || 10, my = p.y + (obj.h || 20)/2;
    return [{role:'tw',x:p.x,y:my},{role:'te',x:p.x+w,y:my}];
  }
  if (obj.type === 'image'){
    // маркеры изменения размера доступны и у закреплённых картинок —
    // закрепление защищает только от ластика, двигать и тянуть за угол
    // можно всегда, пока картинка в фокусе (выделена/только что вставлена)
    const p = obj.points[0];
    const hs = [
      {role:'nw',x:p.x,y:p.y},
      {role:'ne',x:p.x+obj.w,y:p.y},
      {role:'se',x:p.x+obj.w,y:p.y+obj.h},
      {role:'sw',x:p.x,y:p.y+obj.h},
    ];
    // Промпт №70: у задания с тренажёра ещё и боковые — ширина с переносом
    // строк (углы — пропорциональный масштаб вместе с текстом)
    if (taskCanReflow(obj) || variantGroup(obj) && obj.css){
      const pv = taskWidthPreview.get(obj.id);
      const w = pv?.w || obj.w, h=pv?.h || obj.h;
      const x0=leftResize(pv?.side) ? p.x+obj.w-w : p.x, y0=topResize(pv?.side) ? p.y+obj.h-h : p.y;
      hs.push({role:'iw',x:x0,y:y0+h/2}, {role:'ie',x:x0+w,y:y0+h/2});
      if (variantGroup(obj)){
        hs.push({role:'in',x:x0+w/2,y:y0},{role:'is',x:x0+w/2,y:y0+h});
        for (const handle of hs.slice(0,4)){
          handle.x=x0+(handle.role.endsWith('e')?w:0);
          handle.y=y0+(handle.role.startsWith('s')?h:0);
        }
      }
    }
    // Промпт №97: ручка поворота над картинкой
    if (typeof bxImageRotHandle === 'function'){ const rh = bxImageRotHandle(obj); if (rh) hs.push(rh); }
    return hs;
  }
  return [];
}
function applyHandle(obj, role, pt){
  const rawPt = pt;
  const name = obj.axis ? (obj.axis.label ? 'plane' : 'axis') : obj.pivot ? 'pivot' : obj.type;
  // «Рука» и «Выделение» используют привязку того инструмента, которым правят фигуру.
  const snap = name === 'table' && B.kind !== 'deck' ? bxTableSnap()
    : name === tool ? curSnap : (boardToolPrefs[name]?.snap ?? curSnap);
  pt = maybeSnap(pt, snap);
  if ((obj.fig || obj.solid) && typeof figApplyHandle === 'function' && figApplyHandle(obj, role, pt, rawPt)) return;   // Промпт №17
  if (typeof bxApplyHandle === 'function' && bxApplyHandle(obj, role, pt, rawPt)) return;   // Промпт №97
  // Промпт №69: прямая с закреплённым центром. Центр переносит прямую
  // целиком; конец только задаёт направление — длина и центр не меняются.
  // Для поворота берём точку курсора без прилипания к клеткам: прилипание
  // дёргало бы прямую рывками по узлам сетки возле центра
  if (obj.type === 'line' && obj.pivot && (role === 'pc' || role === 'p0' || role === 'p1')){
    const a = obj.points[0], b = obj.points[1];
    const cx = (a.x+b.x)/2, cy = (a.y+b.y)/2;
    if (role === 'pc'){
      const dx = pt.x - cx, dy = pt.y - cy;
      obj.points = [ {x:a.x+dx, y:a.y+dy}, {x:b.x+dx, y:b.y+dy} ];
      return;
    }
    const half = dist(a, b) / 2;
    let vx = rawPt.x - cx, vy = rawPt.y - cy;
    const len = Math.hypot(vx, vy);
    if (len < 1e-6 || half < 1e-6) return;
    vx /= len; vy /= len;
    const end = { x: cx + vx*half, y: cy + vy*half }, opp = { x: cx - vx*half, y: cy - vy*half };
    obj.points = role === 'p0' ? [end, opp] : [opp, end];
    return;
  }
  // Промпт №81: координатная прямая. Ноль едет только вдоль прямой. За
  // концы — как у обычной прямой, но ноль держится за противоположный конец:
  // тянешь начало — деления не «уплывают» под неподвижным концом
  if (obj.type === 'line' && obj.axis && (role === 'az' || role === 'p0' || role === 'p1')){
    const a = obj.points[0], b = obj.points[1];
    const L = dist(a, b);
    if (role === 'az'){
      if (L < 1e-6) return;
      const t = ((pt.x - a.x) * (b.x - a.x) + (pt.y - a.y) * (b.y - a.y)) / L;
      obj.axis.z = Math.max(0, Math.min(L, t));
      return;
    }
    const z = Math.max(0, Math.min(L, obj.axis.z || 0));
    if (role === 'p0'){
      obj.points[0] = pt;
      const L2 = dist(obj.points[0], b);
      obj.axis.z = Math.max(0, Math.min(L2, L2 - (L - z)));
    } else {
      obj.points[1] = pt;
      obj.axis.z = Math.max(0, Math.min(dist(a, obj.points[1]), z));
    }
    return;
  }
  // Промпт №69: ширина рамки текста. Правый край — просто ширина, левый —
  // сдвиг начала при неподвижном правом крае; перенос строк сразу по новой ширине
  if (obj.type === 'text' && (role === 'te' || role === 'tw')){
    const p = obj.points[0];
    const minW = Math.max(16, (obj.fontSize || 22) * 1.2);
    const curW = obj.boxW || obj.w || minW;
    if (role === 'te') obj.boxW = Math.max(minW, pt.x - p.x);
    else {
      const right = p.x + curW;
      const nx = Math.min(pt.x, right - minW);
      obj.points[0] = { x: nx, y: p.y };
      obj.boxW = right - nx;
    }
    measureTextObj(obj);
    return;
  }
  // Промпт №69: угол прямоугольника — противоположный угол на месте, два
  // соседних пересчитываются так, чтобы углы остались прямыми
  if (obj.type === 'quad' && obj.rect && role && role.indexOf('pt') === 0 && obj.points.length === 4){
    const i = +role.slice(2), o = (i+2)%4, n = (i+1)%4, m = (i+3)%4;
    const O = obj.points[o], P = pt;
    const pts = obj.points.slice();
    pts[i] = { x:P.x, y:P.y };
    // ребро k→k+1 горизонтальное при чётном k (так строит shapeFromDrag)
    if (i % 2 === 0){ pts[n] = { x:O.x, y:P.y }; pts[m] = { x:P.x, y:O.y }; }
    else            { pts[n] = { x:P.x, y:O.y }; pts[m] = { x:O.x, y:P.y }; }
    obj.points = pts;
    return;
  }
  if (role === 'p0') obj.points[0] = pt;
  else if (role === 'p1') obj.points[1] = pt;
  else if (role === 'ctrl') obj.ctrl = pt;
  else if (role && role.indexOf('pt') === 0){ obj.points[+role.slice(2)] = pt; }
  else if (obj.type === 'ellipse'){
    const c = obj.points[0];
    if (role === 'center') obj.points[0] = pt;
    else if (role === 'e') obj.rx = Math.max(4, Math.abs(pt.x - c.x));
    else if (role === 'w') obj.rx = Math.max(4, Math.abs(c.x - pt.x));
    else if (role === 'n') obj.ry = Math.max(4, Math.abs(c.y - pt.y));
    else if (role === 's') obj.ry = Math.max(4, Math.abs(pt.y - c.y));
  } else if (obj.type === 'circle'){
    if (role === 'center') obj.points[0] = pt;
    else if (role === 'r') obj.r = Math.max(4, dist(obj.points[0], pt));
  } else if (variantCanReflow(obj) && variantResizeRole(role)){
    const p=obj.points[0],scale=obj.w/obj.css.w;
    const changeW=role!=='in' && role!=='is', changeH=role!=='iw' && role!=='ie';
    const w=changeW ? clamp(leftResize(role)?p.x+obj.w-rawPt.x:rawPt.x-p.x,TASK_MIN_CW*scale,TASK_MAX_CW*scale) : obj.w;
    const h=changeH ? clamp(topResize(role)?p.y+obj.h-rawPt.y:rawPt.y-p.y,40*scale,Math.max(obj.h,4*sheetHpx())) : null;
    taskWidthPreview.set(obj.id,{w,h,side:role,busy:false});
  } else if (variantGroup(obj) && obj.css && ['ie','iw','in','is'].includes(role)){
    // У архивного снимка без исходного текста доступен масштаб целой карточки.
    const p=obj.points[0], vertical=role==='in' || role==='is';
    const ratio=obj.natW/obj.natH;
    const size=vertical ? (role==='in' ? p.y+obj.h-rawPt.y : rawPt.y-p.y)*ratio :
      (role==='iw' ? p.x+obj.w-rawPt.x : rawPt.x-p.x);
    const w=clamp(size,TASK_MIN_S*obj.css.w,TASK_MAX_S*obj.css.w), h=w/ratio;
    if (role==='iw') p.x+=obj.w-w;
    if (role==='in') p.y+=obj.h-h;
    obj.w=w; obj.h=h;
  } else if (obj.type === 'image' && (role === 'ie' || role === 'iw')){
    // Промпт №70: ширина задания — пока тянут, только черновик (см.
    // reflowTaskWidth); сам объект меняется после отпускания
    const p = obj.points[0], s = obj.w / obj.css.w;
    const minW = TASK_MIN_CW * s, maxW = TASK_MAX_CW * s;
    const w = role === 'ie' ? rawPt.x - p.x : p.x + obj.w - rawPt.x;
    taskWidthPreview.set(obj.id, { w: Math.max(minW, Math.min(maxW, w)), side: role, busy: false });
  } else if (obj.type === 'image' && (role === 'se' || role === 'sw' || role === 'ne' || role === 'nw')){
    // сохраняем исходные пропорции — тянуть можно только по диагонали;
    // противоположный угол остаётся неподвижным «якорем»
    const p = obj.points[0];
    const ratio = obj.natW / obj.natH;
    const anchors = {
      se: { x: p.x,          y: p.y          },
      sw: { x: p.x + obj.w,  y: p.y          },
      ne: { x: p.x,          y: p.y + obj.h  },
      nw: { x: p.x + obj.w,  y: p.y + obj.h  },
    };
    const anchor = anchors[role];
    // ширина — со знаком: протянули угол за противоположный — картинка не
    // «выворачивается» и не растёт обратно, а упирается в минимум
    const dxs = (role === 'se' || role === 'ne') ? pt.x - anchor.x : anchor.x - pt.x;
    let w = Math.max(20, dxs);
    // Промпт №70: задание с тренажёра — не мельче и не крупнее разумного,
    // иначе текст станет нечитаемым (масштаб — на CSS-пиксель тренажёра)
    if (obj.css && obj.css.w) w = Math.max(TASK_MIN_S * obj.css.w, Math.min(TASK_MAX_S * obj.css.w, w));
    const h = Math.max(20, w / ratio);
    let x0, y0;
    if (role === 'se'){ x0 = anchor.x; y0 = anchor.y; }
    else if (role === 'sw'){ x0 = anchor.x - w; y0 = anchor.y; }
    else if (role === 'ne'){ x0 = anchor.x; y0 = anchor.y - h; }
    else { x0 = anchor.x - w; y0 = anchor.y - h; } // nw
    obj.points[0] = { x: x0, y: y0 };
    obj.w = w; obj.h = h;
  }
}

function drawSelection(c, obj, camv){
  if ((obj.fig || obj.solid) && typeof figDrawSelection === 'function' && figDrawSelection(c, obj, camv)) return;   // Промпт №17
  if (typeof bxDrawSelection === 'function' && bxDrawSelection(c, obj, camv)) return;   // Промпт №97
  const handles = getHandles(obj);
  if (obj.type === 'text'){
    // Промпт №69: рамка текста — видно, где он будет переноситься
    const p = worldToScreen(obj.points[0]);
    c.save();
    c.strokeStyle = themeVar('--ink'); c.lineWidth = 1; c.setLineDash([5,3]);
    c.strokeRect(p.x - 3, p.y - 3, (obj.boxW || obj.w || 10)*camv.zoom + 6, (obj.h || 20)*camv.zoom + 6);
    c.restore();
  }
  c.save();
  c.fillStyle = themeVar('--ink');
  c.strokeStyle = '#fff'; c.lineWidth = 1.5;
  handles.forEach(h => {
    const s = worldToScreen(h);
    if (h.role === 'az'){
      // Промпт №81: ноль координатной прямой — полым кружком, чтобы не
      // путать с концами: за него деления сдвигаются, а не прямая
      c.save(); c.fillStyle = '#fff'; c.strokeStyle = themeVar('--ink'); c.lineWidth = 2;
      c.beginPath(); c.arc(s.x, s.y, 5, 0, Math.PI*2); c.fill(); c.stroke(); c.restore();
      return;
    }
    if (h.role === 'bx-rot') return;   // ручку поворота картинки рисует board-boxes.js
    c.beginPath(); c.arc(s.x, s.y, 5, 0, Math.PI*2); c.fill(); c.stroke();
  });
  c.restore();
  if (obj.type === 'image' && typeof bxDrawImageRotKnob === 'function') bxDrawImageRotKnob(c, obj);   // №97
}

function drawDraftPreview(c, camv){
  c.save();
  c.strokeStyle = resolveColor(curColorTok);
  c.fillStyle = resolveColor(curColorTok);
  c.lineWidth = Math.max(0.5, curWidth) * camv.zoom;
  c.lineCap='round'; c.lineJoin='round';
  c.setLineDash(curDash ? [curWidth*3.4*camv.zoom, curWidth*2.4*camv.zoom] : []);
  if (curOpacity) c.globalAlpha = SEMI_OPACITY;

  if (draft && draft.pts.length){
    const pts = draft.pts.slice();
    if (draft.preview) pts.push(draft.preview);
    const wp = pts.map(p=>worldToScreen(p));
    c.beginPath(); c.moveTo(wp[0].x, wp[0].y);
    for (let i=1;i<wp.length;i++) c.lineTo(wp[i].x, wp[i].y);
    if (draft.type === 'quad' && pts.length >= 3) c.closePath();
    c.stroke();
    if (draft.type === 'line' && wp.length === 2 && (curArrowEnd || curArrowBoth)){
      c.save(); c.setLineDash([]);
      drawArrowHead(c, wp[0], wp[1], c.lineWidth);
      if (curArrowBoth) drawArrowHead(c, wp[1], wp[0], c.lineWidth);
      c.restore();
    }
    // угол: вершина — вторая поставленная точка. Пока наводим третью точку
    // (после второго клика, ещё без третьего) — первые два отрезка уже видны
    // выше как обычная ломаная (draft.pts[0]→draft.pts[1]→preview), а здесь
    // дополнительно рисуем дугу и живое значение градуса, не дожидаясь клика
    if (draft.type === 'angle' && draft.pts.length === 2 && draft.preview){
      drawAngleArcAndLabel(c, wp[1], wp[0], wp[2], camv, curWidth);
    }
  }
  if (curvePts && curvePts.pts.length){
    const pts = curvePts.pts.slice();
    if (curvePts.preview) pts.push(curvePts.preview);
    strokeSmoothThroughPoints(c, pts.map(p=>worldToScreen(p)));
    // точки уже поставленные — маленькими маркерами, чтобы видеть, где кликнули
    pts.slice(0, curvePts.pts.length).forEach(p => {
      const s = worldToScreen(p);
      c.beginPath(); c.arc(s.x, s.y, 2.5, 0, Math.PI*2); c.fill();
    });
  }
  if (circleState){
    const cxy = worldToScreen(circleState.center);
    const r = (circleState.r != null ? circleState.r : (circleState.previewR||0)) * camv.zoom;
    c.beginPath(); c.arc(cxy.x, cxy.y, Math.max(1,r), 0, Math.PI*2); c.stroke();
    c.beginPath(); c.arc(cxy.x, cxy.y, 2, 0, Math.PI*2); c.fill();
  }
  if (polyState && polyState.pts.length){
    const pts = polyState.pts.slice();
    if (polyState.preview) pts.push(polyState.preview);
    const wp = pts.map(p=>worldToScreen(p));
    c.beginPath(); c.moveTo(wp[0].x, wp[0].y);
    for (let i=1;i<wp.length;i++) c.lineTo(wp[i].x, wp[i].y);
    c.stroke();
  }
  if (penStroke){
    strokePolyline(c, penStroke.points.map(p=>worldToScreen(p)), true);
  }
  if (shapeDrag) drawShapeDragPreview(c, shapeDrag, worldToScreen, camv.zoom);
  c.restore();
}

// Полная отрисовка: так рисуется выгрузка в PNG/PDF, миниатюры, презентации,
// доска у ученика и эталон в проверках. На экране обычной доски кадр идёт
// через renderScreen (кеш готовых объектов + живой слой, шаг 3 «„скорость
// досок“»), но собран из тех же двух половин — renderBase и renderOverlay,
// поэтому выгрузка и экран рисуют объекты одним и тем же кодом
function render(c, w, h, camv, isScreen, renderDpr){
  if (renderDpr === undefined) renderDpr = dpr;
  if (!renderBase(c, w, h, camv, isScreen, renderDpr, null)) return;
  if (isScreen) renderOverlay(c, camv, renderDpr);
}
// фон, лист с сеткой и объекты. opts (только для кеша экрана): list — что
// рисовать (по умолчанию B.objects), skip — кого пропустить (стёртое
// ластиком до отпускания); жест ластика тогда рисует не она, а живой слой.
// false — рисовать нечего (листают презентацию)
function renderBase(c, w, h, camv, isScreen, renderDpr, opts){
  activeCam = camv;
  verticalAdoptPaper();
  // дорисовка новых объектов поверх готового кеша — без фона и сетки
  const noBg = !!(opts && opts.noBg);
  c.save();
  c.setTransform(renderDpr,0,0,renderDpr,0,0);
  if (!noBg) c.clearRect(0,0,w,h);
  // Промпт №85в: у презентации на экране вне слайда холст прозрачный — позади
  // него слой #deckDepth с соседними слайдами (deck-core.js)
  // у ученика (доска учителя, board-stage.js) слой глубины живёт только пока
  // идёт анимация листания, а в покое фон обычный и соседей не видно
  const deckScreen = isScreen && B.kind === 'deck' && typeof deckDepthSync === 'function' && (!window.deckViewerMode || deckSlideHidden());
  if (!deckScreen && !noBg){
    const bg = themeVar('--bg');
    c.fillStyle = bg; c.fillRect(0,0,w,h);
  }
  c.restore();
  // пока листают, текущий слайд — картинка в слое, холст его не рисует
  if (deckScreen && deckSlideHidden()){ deckDepthSync(); deckScrubSync(); deckUpdateNav(); deckStripUpdate(); return false; }

  c.save();
  c.setTransform(renderDpr,0,0,renderDpr,0,0);
  const isDeck = B.kind === 'deck' && typeof deckDrawBackground === 'function';
  if (noBg){ /* фон и сетка уже в кеше */ }
  else if (isDeck) deckDrawBackground(c, camv, w, h, isScreen);
  else drawSheetsAndGrid(c, camv, w, h, opts && opts.region, true, isScreen);
  if (!isDeck && verticalLayout()){
    const { left, right } = verticalEdges();
    const x = worldToScreen({ x: left, y: 0 }).x;
    c.beginPath(); c.rect(x, 0, (right - left) * camv.zoom, h); c.clip();
  }
  const deckClip = isDeck && deckClipSlide(c, camv);
  // раньше рисовали ВСЕ объекты доски на каждый кадр, даже те, что на других
  // страницах далеко за пределами экрана — при доске из десятков рисунков
  // это означало сотни лишних c.stroke()/fillText() на каждое движение пера.
  // Отсекаем по прямоугольнику видимой области (с небольшим запасом, чтобы
  // объект не мигал у самого края) — рисуем только то, что реально попадает в кадр
  const cullPad = 80 / camv.zoom;
  const visMinX = camv.x - cullPad, visMinY = camv.y - cullPad;
  const visMaxX = camv.x + w / camv.zoom + cullPad, visMaxY = camv.y + h / camv.zoom + cullPad;
  // правят уже готовый текст — сам объект на экране не рисуем: до «Подтвердить»
  // он живёт в поле ввода поверх доски, а старая версия под полем давала
  // наложение двух текстов (у ученика так же прячет board-stage.js). Только на
  // экране — в экспорт/миниатюры текст попадает как есть
  const editingId = (isScreen && textEditSession && textEditSession.objId) || null;
  // жест ластика (шаг 1 «„скорость досок“»): доска ещё не менялась —
  // задетое «Объектом» рисуем бледным, разрезанное «Областью» — кусками
  const eg = (isScreen && !opts) ? eraseGesture : null;
  const skip = opts && opts.skip;
  // рамка — из кеша (шаг 2): раньше её пересчитывали по всем точкам каждого
  // штриха на каждом кадре
  const vis = (o) => { const b = objectBBoxRef(o); return !(b.maxX < visMinX || b.minX > visMaxX || b.maxY < visMinY || b.minY > visMaxY); };
  // «„анимации по щелчку“» (deck-core.js): закрытый шаг на экране не рисуем;
  // миниатюры, выгрузка и PNG — всегда целиком (там isScreen ложь)
  const animHide = isDeck && isScreen && typeof deckAnimHidden === 'function' && deckAnimOn();
  ((opts && opts.list) || B.objects).forEach(o => {
    if (editingId && o.id === editingId) return;
    if (animHide && o.step && deckAnimHidden(o)) return;
    if (skip && skip.has(o)) return;
    if (eg){
      if (eg.mode === 'object' && eg.hit.has(o.id)){ if (vis(o)) drawErasedFaded(c, o, camv); return; }
      const w = eg.mode === 'area' && eg.work.get(o.id);
      if (w){ w.pieces.forEach(p => { if (vis(p)) renderObject(c, p, camv); }); return; }
    }
    if (!vis(o)) return;
    renderObject(c, o, camv);
  });
  if (deckClip) c.restore();
  c.restore();
  return true;
}
// то, что поверх объектов только на экране: черновик фигуры, рамки
// выделения, рамка и лассо выбора — и то, что идёт за камерой
function renderOverlay(c, camv, renderDpr){
  const editingId = (textEditSession && textEditSession.objId) || null;
  c.save();
  c.setTransform(renderDpr,0,0,renderDpr,0,0);
  drawDraftPreview(c, camv);
  if (typeof bxDrawTablePreview === 'function') bxDrawTablePreview(c, camv);
  // рамку выделения редактируемого текста тоже прячем: она старого размера
  // и с ручками, а у поля ввода свои рамка и ручки ширины
  if (selectedId && selectedId !== editingId){
    const obj = B.objects.find(o=>o.id===selectedId);
    if (obj) drawSelection(c, obj, camv);
  }
  if (multiSelectIds.length){
    multiSelectIds.forEach(id => {
      const obj = B.objects.find(o=>o.id===id);
      if (obj) drawMultiOutline(c, obj, camv);
    });
  }
  if (dragMode === 'marquee' && marqueeStart && marqueeCur) drawMarquee(c, camv);
  if (dragMode === 'lasso' && lassoPts) drawLasso(c);
  if (typeof deckAnimBadges === 'function') deckAnimBadges(c, camv);
  c.restore();
  updateUnlockBtn(); updateContextMenu();
  if (typeof bxEditorSync === 'function') bxEditorSync();   // №97: поле правки блока идёт за камерой
}
// задетое ластиком «Объект» до отпускания — бледное (как в tldraw): видно,
// что сотрётся, и видно, что ещё можно передумать (Escape)
const ERASE_FADE = 0.3;
function drawErasedFaded(c, o, camv){
  c.save();
  c.globalAlpha = ERASE_FADE;
  // у полупрозрачного объекта renderObject ставит свою прозрачность поверх —
  // умножаем, чтобы и он бледнел
  if (o.opacity != null){ const q = Object.assign({}, o, { opacity: o.opacity * ERASE_FADE }); renderObject(c, q, camv); }
  else renderObject(c, o, camv);
  c.restore();
}
function drawMultiOutline(c, obj, camv){
  const b = objectBBox(obj);
  const p0 = worldToScreen({x:b.minX,y:b.minY}), p1 = worldToScreen({x:b.maxX,y:b.maxY});
  c.save();
  c.strokeStyle = themeVar('--ink');
  c.setLineDash([5,3]); c.lineWidth = 1.5;
  c.strokeRect(Math.min(p0.x,p1.x)-4, Math.min(p0.y,p1.y)-4, Math.abs(p1.x-p0.x)+8, Math.abs(p1.y-p0.y)+8);
  c.restore();
}
function drawMarquee(c, camv){
  const x0=Math.min(marqueeStart.x,marqueeCur.x), y0=Math.min(marqueeStart.y,marqueeCur.y);
  const x1=Math.max(marqueeStart.x,marqueeCur.x), y1=Math.max(marqueeStart.y,marqueeCur.y);
  const p0 = worldToScreen({x:x0,y:y0}), p1 = worldToScreen({x:x1,y:y1});
  c.save();
  c.fillStyle = 'rgba(0,120,255,.10)';
  c.strokeStyle = 'rgba(0,120,255,.9)';
  c.lineWidth = 1.4; c.setLineDash([5,4]);
  c.fillRect(p0.x, p0.y, p1.x-p0.x, p1.y-p0.y);
  c.strokeRect(p0.x, p0.y, p1.x-p0.x, p1.y-p0.y);
  c.restore();
}

function drawLasso(c){
  const sp = lassoPts.map(worldToScreen);
  c.save();
  c.fillStyle = 'rgba(0,120,255,.08)';
  c.strokeStyle = 'rgba(0,120,255,.9)';
  c.lineWidth = 1.4; c.setLineDash([5,4]); c.lineJoin = 'round';
  c.beginPath();
  sp.forEach((p,i) => i ? c.lineTo(p.x,p.y) : c.moveTo(p.x,p.y));
  c.closePath();   // заливка — сразу по замкнутому контуру: видно, что попадёт внутрь
  c.fill(); c.stroke();
  c.restore();
}

/* ═══════════════════════════════════════════════════════════════════════
   ИНСТРУМЕНТЫ — точки собираются кликами (без перетаскивания), что даёт
   единый, предсказуемый жест для всех фигур
   ═══════════════════════════════════════════════════════════════════════ */
const FIXED_COUNT = { line: 2, ellipse: 2, angle: 3 };
/* Промпт №69: инструменты-протяжки. Кнопка «Четырёхугольник» стала
   «Прямоугольником» (id инструмента 'quad' оставлен — на нём клавиша 7 и
   старые настройки), объект — тот же 'quad' из четырёх точек, но с флагом
   rect: ручки углов держат прямые углы. Старые четырёхугольники без флага
   правятся как раньше, по точке. «Прямая с закреплённым центром» — обычный
   'line' с флагом pivot: рисуется, выгружается, стирается и едет в общую
   доску как любая прямая, особые у неё только ручки (applyHandle) */
const DRAG_SHAPE_TOOLS = { quad: 'rect', pivot: 'pivot', axis: 'axis', plane: 'plane' };
function startShapeDrag(tool, point){
  const a = maybeSnap(point);
  const sd = { type: DRAG_SHAPE_TOOLS[tool], a, b: a };
  if (tool === 'axis' || tool === 'plane'){
    sd.cells = curAxisCells;
    sd.nums = curAxisNums;
    // На втором экране предпросмотр берёт параметры из жеста учителя.
    sd.cellSize = B.cellSize;
  }
  if (tool === 'plane'){ sd.snap = curSnap; sd.labels = curPlaneLabels; }
  return sd;
}
function shapeFromDrag(sd, zoom){
  if (!sd) return null;
  const a = sd.a, b = sd.b || sd.a;
  if (sd.type === 'rect'){
    // случайный клик без протяжки (или в линию) — не фигура
    if (Math.abs(b.x-a.x)*zoom < 3 || Math.abs(b.y-a.y)*zoom < 3) return null;
    const obj = newBase('quad');
    // порядок обхода важен для applyHandle: ребро 0–1 горизонтальное, 1–2 вертикальное
    obj.points = [ {x:a.x,y:a.y}, {x:b.x,y:a.y}, {x:b.x,y:b.y}, {x:a.x,y:b.y} ];
    obj.rect = true;
    return obj;
  }
  if (sd.type === 'pivot'){
    if (dist(a, b)*zoom < 4) return null;
    const obj = newBase('line');
    obj.points = [ {x:2*a.x-b.x, y:2*a.y-b.y}, {x:b.x, y:b.y} ];
    obj.pivot = true;
    return obj;
  }
  if (sd.type === 'axis'){
    if (dist(a, b)*zoom < 4) return null;
    const obj = newBase('line');
    obj.points = [ {x:a.x,y:a.y}, {x:b.x,y:b.y} ];
    // стрелка у координатной прямой всегда одна — на конце, куда тянули;
    // флаг обычный, поэтому старый код (и ученик со старой страницей)
    // нарисует хотя бы прямую со стрелкой
    delete obj.arrowStart; obj.arrowEnd = true;
    obj.axis = axisFromDrag(sd, dist(a, b));
    return obj;
  }
  return null;
}
/* Промпт №81: координатная прямая — обычный 'line' с полем axis:
     cells — клеток в единичном отрезке (для панели и для правки);
     step  — длина единичного отрезка в мировых единицах. Хранится готовой,
             а не считается из B.cellSize при каждом кадре: точки прямой тоже
             в мировых единицах, и смена размера клетки в настройках листа не
             должна перекраивать уже начерченные деления;
     nums  — подписывать ли деления;
     z     — где ноль: расстояние от начала прямой (points[0]) вдоль неё.
   Ноль по умолчанию — на делении ближе всего к середине: в школе на прямой
   почти всегда есть и отрицательные, и положительные числа. Ноль можно
   перетащить ручкой (applyHandle, роль 'az').
   Параметры живут в самой протяжке (sd.cells/sd.nums), а не берутся из
   общих переменных: board-stage.js шлёт ученику shapeDrag целиком, и его
   предпросмотр рисуется той же разметкой, что у учителя. */
function axisFromDrag(sd, len){
  const cells = Math.max(1, Math.min(AXIS_MAX_CELLS, Math.round(sd.cells) || 1));
  const step = cells * (sd.cellSize || (B && B.cellSize) || 24);
  return { cells, step, nums: sd.nums !== false, z: Math.min(len, Math.round(len / 2 / step) * step) };
}
function planeAxesFromDrag(sd, zoom){
  const left = Math.min(sd.a.x, sd.b.x), right = Math.max(sd.a.x, sd.b.x);
  const top = Math.min(sd.a.y, sd.b.y), bottom = Math.max(sd.a.y, sd.b.y);
  if (Math.min(right - left, bottom - top) * zoom < 12) return [];
  const units = axisFromDrag(sd, 0);
  const cell = units.step / units.cells;
  const center = (lo, hi) => {
    const mid = (lo + hi) / 2;
    return sd.snap && hi - lo >= 2 * cell ? Math.round(mid / cell) * cell : mid;
  };
  const x = center(left, right), y = center(top, bottom);
  units.nums = sd.labels !== 'off';
  if (sd.labels === 'unit') units.unitOnly = true;
  return [
    { points: [{ x: left, y }, { x: right, y }], axis: { ...units, z: x - left, label: 'x' } },
    { points: [{ x, y: bottom }, { x, y: top }], axis: { ...units, z: bottom - y, label: 'y' } },
  ];
}
function drawnPlaneObjects(sd, zoom){
  // Две обычные оси в группе перемещаются, копируются и отменяются вместе.
  const axes = planeAxesFromDrag(sd, zoom);
  if (!axes.length) return [];
  const groupId = uid();
  return axes.map(geometry => {
    const obj = { ...newBase('line'), ...geometry, groupId, arrowEnd: true };
    delete obj.arrowStart;
    return obj;
  });
}
function axisZeroPoint(obj){
  const a = obj.points[0], b = obj.points[1], L = dist(a, b) || 1;
  const t = Math.max(0, Math.min(L, obj.axis.z || 0)) / L;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}
// деления и подписи поверх уже нарисованной прямой (p0, p1 — экранные).
// Вызывается из renderObject — поэтому то же самое попадает и в выгрузку
// PNG/PDF, и в заметки справочной панели, и к ученику
function drawAxisDecor(c, p0, p1, ax, zoom){
  const L = dist(p0, p1);
  const S = (ax.step || 24) * zoom;
  if (L < 1 || S < 4) return;              // так мелко деления сливаются в полосу
  const ux = (p1.x - p0.x) / L, uy = (p1.y - p0.y) / L;
  // подписи — под горизонтальной прямой и левее вертикальной, куда бы её ни тянули
  let nx = -uy, ny = ux;
  if (ny < -1e-6 || (Math.abs(ny) <= 1e-6 && nx > 0)){ nx = -nx; ny = -ny; }
  const cellW = (ax.step || 24) / (ax.cells || 1);
  const half = Math.max(3, Math.min(7, cellW * 0.26)) * zoom * (ax.unitOnly ? 0.75 : 1);
  const fs = Math.max(9, Math.min(16, cellW * 0.56)) * zoom;
  const Z = Math.max(0, Math.min(L, (ax.z || 0) * zoom));
  // под наконечником стрелки делений нет — иначе последнее налезает на неё
  const headLen = Math.max(9, c.lineWidth * 3.2);
  const tMax = L - headLen * 1.15;
  const kMin = Math.ceil(-Z / S - 1e-6), kMax = Math.floor((tMax - Z) / S + 1e-6);
  const from = ax.unitOnly ? Math.max(0, kMin) : kMin;
  const to = ax.unitOnly ? Math.min(1, kMax) : kMax;
  if (to - from > 600) return;              // защита от сотен тысяч делений при сбитых данных
  c.save();
  c.setLineDash([]);
  c.beginPath();
  for (let k = from; k <= to; k++){
    const t = Z + k * S;
    const x = p0.x + ux * t, y = p0.y + uy * t;
    // ноль чуть длиннее остальных — от него отсчитывают
    const hh = k === 0 ? half * 1.45 : half;
    c.moveTo(x - nx * hh, y - ny * hh); c.lineTo(x + nx * hh, y + ny * hh);
  }
  c.stroke();
  if (ax.nums){
    const fontSize = Math.max(1, Math.floor(fs) / (ax.label ? 1.5 : 1));
    c.font = fontSize + 'px ' + UI_FONT_FAMILY;
    c.textAlign = ax.label === 'y' ? 'right' : 'center';
    // На оси x считаем от верхнего края цифры, чтобы деление не задевало текст.
    c.textBaseline = ax.label === 'x' ? 'top' : 'middle';
    const gap = 2 * zoom + c.lineWidth / 2;
    const off = ax.label ? half + gap : half * 1.45 + fs * 0.72;
    for (let k = from; k <= to; k++){
      if (k === 0 && ax.label === 'y') continue;  // У двух осей одна подпись нуля.
      const t = Z + k * S;
      // Общий ноль ставим рядом с пересечением, чтобы его не пересекала ось y.
      const zeroShift = k === 0 && ax.label === 'x' ? c.measureText('0').width / 2 + gap : 0;
      const x = p0.x + ux * t + nx * off - zeroShift, y = p0.y + uy * t + ny * off;
      // настоящий минус, а не дефис: так пишут в тетради и в КИМ
      c.fillText(k < 0 ? '\u2212' + (-k) : String(k), x, y);
    }
  }
  if (ax.label){
    c.font = 'italic ' + Math.max(1, Math.round(fs * 1.2)) + 'px ' + UI_FONT_FAMILY;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const off = half + fs * 0.65;
    c.fillText(ax.label, p1.x - ux * fs * 0.6 - nx * off, p1.y - uy * fs * 0.6 - ny * off);
  }
  c.restore();
}
function drawShapeDragPreview(c, sd, toScreen, zoom){
  if (!sd || !sd.b) return;
  const a = sd.a, b = sd.b;
  if (sd.type === 'rect'){
    const pts = [ {x:a.x,y:a.y}, {x:b.x,y:a.y}, {x:b.x,y:b.y}, {x:a.x,y:b.y} ].map(toScreen);
    c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
    for (let i=1;i<4;i++) c.lineTo(pts[i].x, pts[i].y);
    c.closePath();
    if (curFill){ c.save(); c.globalAlpha *= 0.16; c.fill(); c.restore(); }
    c.stroke();
  } else if (sd.type === 'pivot'){
    const p0 = toScreen({x:2*a.x-b.x, y:2*a.y-b.y}), p1 = toScreen(b), cc = toScreen(a);
    c.beginPath(); c.moveTo(p0.x, p0.y); c.lineTo(p1.x, p1.y); c.stroke();
    drawPivotMark(c, cc, curWidth, zoom);
  } else if (sd.type === 'axis' || sd.type === 'plane'){
    const len = dist(a, b);
    if (len * zoom < 1) return;
    const axes = sd.type === 'plane' ? planeAxesFromDrag(sd, zoom) : [{ points: [a, b], axis: axisFromDrag(sd, len) }];
    for (const { points, axis } of axes){
      const [p0, p1] = points.map(toScreen);
      c.beginPath(); c.moveTo(p0.x, p0.y); c.lineTo(p1.x, p1.y); c.stroke();
      c.save(); c.setLineDash([]); drawArrowHead(c, p0, p1, c.lineWidth); c.restore();
      drawAxisDecor(c, p0, p1, axis, zoom);
    }
  }
}
// отметка центра у прямой с закреплённым центром — заметная точка, в
// экспорте тоже видна: по ней ученик понимает, вокруг чего поворачивается прямая
function drawPivotMark(c, s, width, zoom){
  const r = Math.max(3.2, (width || 2) * 1.35) * zoom;
  c.save(); c.setLineDash([]);
  c.beginPath(); c.arc(s.x, s.y, r, 0, Math.PI*2); c.fill();
  c.restore();
}

function commitObject(obj){
  commitObjects([obj]);
}
function commitObjects(objects){
  verticalMoveObjects(objects, true);
  pushUndo({ ids: [] });   // только добавляет (шаг 4: запись по операциям)
  B.objects.push(...objects);
  objects.forEach(obj => bumpColorUsage(obj.color));
  saveDB();
  boardCacheCommitted(objects); sceneMarkDirty(); requestFrame();   // новые фигуры — поверх кеша
}
function newBase(type){
  const obj = { id: uid(), type, color: curColorTok, width: curWidth, dash: curDash, fill: curFill };
  if (curOpacity) obj.opacity = SEMI_OPACITY;
  if (type === 'line'){
    if (curArrowBoth){ obj.arrowStart = true; obj.arrowEnd = true; }
    else if (curArrowEnd){ obj.arrowEnd = true; }
  }
  return obj;
}
function newPenStroke(point){
  const stroke = { id: uid(), type: 'pen', color: curColorTok, width: curWidth, dash: curDash, points: [maybeSnap(point)] };
  if (curOpacity) stroke.opacity = SEMI_OPACITY;
  return stroke;
}
function appendPenPoint(stroke, point){
  const p = maybeSnap(point);
  const last = stroke.points.at(-1);
  if (!curSnap || p.x !== last.x || p.y !== last.y) stroke.points.push(p);
}
function bumpColorUsage(tok){
  // Промпт №69: палитра — это сохранённые человеком ячейки, а не «недавние».
  // Раньше каждый штрих поднимал свой цвет в начало и резал список до 8:
  // ячейки прыгали, а свежедобавленный цвет выталкивал самый старый. Теперь
  // рисование палитру не трогает вовсе; функция оставлена, потому что её
  // зовут все места создания объектов (и заметки справочной панели)
  void tok;
}

/* ── инструмент «Текст» ──────────────────────────────────────────────────
   Клик по доске открывает всплывающее поле ввода прямо на месте клика;
   галочка (или потеря фокуса полем) фиксирует текст, крестик (или Escape)
   отменяет без изменений. Готовый объект хранит свои w/h (как картинка),
   пересчитываемые в measureTextObj — этим же прямоугольником пользуются
   попадание курсора (hitTestObject) и рамка выделения (objectBBox). ── */
let textEditSession = null; // { objId, isNew, worldPt, textarea, wrap } — пока открыто ровно одно поле редактирования

/* Промпт №69: у текста может быть рамка — ширина boxW (в мировых единицах).
   Строка, упёршаяся в правый край рамки, переносится по словам (слово
   длиннее рамки режется по буквам), как в поле ввода с white-space:pre-wrap.
   Без boxW (тексты до №69) — как раньше, только по явным «\n». Раскладка
   считается в мировых единицах, поэтому не зависит от масштаба и
   кэшируется по объекту (WeakMap — в сохранение доски кэш не попадает) */
const textMeasureCtx = document.createElement('canvas').getContext('2d');
const textLayoutCache = new WeakMap();
function textFontCss(obj, px){ return (obj.italic?'italic ':'') + (obj.bold?'700 ':'') + px + 'px ' + UI_FONT_FAMILY; }
function wrapTextLines(c, content, maxW){
  const out = [];
  const fits = (str) => c.measureText(str.replace(/\s+$/, '')).width <= maxW;
  String(content || '').split('\n').forEach(par => {
    if (!(maxW > 0) || c.measureText(par).width <= maxW){ out.push(par); return; }
    // слово вместе с пробелами после него: пробелы в конце строки «висят» за
    // краем рамки и ширину не занимают — так же ведёт себя textarea
    const tokens = par.match(/\S+\s*|\s+/g) || [''];
    let line = '';
    tokens.forEach(tok => {
      if (fits(line + tok)){ line += tok; return; }
      if (line){ out.push(line.replace(/\s+$/, '')); line = ''; }
      let t = tok;
      while (!fits(t) && t.replace(/\s+$/, '').length > 1){
        let k = 1;
        while (k < t.length && c.measureText(t.slice(0, k+1)).width <= maxW) k++;
        out.push(t.slice(0, k)); t = t.slice(k);
      }
      line = t;
    });
    out.push(line.replace(/\s+$/, ''));
  });
  return out;
}
function textLayout(obj){
  const fs = obj.fontSize || 22;
  const font = textFontCss(obj, fs);
  const candidate = typeof bxMathRanges === 'function' && /[\\$^_=<>≤≥]/.test(obj.content);
  const key = (candidate ? bxFontEpoch : '') + '|' + font + '|' + !!obj.underline + '|' + !!obj.strike + '|' + (obj.boxW || 0) + '|' + (obj.content || '');
  const hit = textLayoutCache.get(obj);
  if (hit && hit.key === key) return hit;
  const ranges = candidate && bxMathRanges(String(obj.content));
  if (ranges && ranges.length){
    const tx = bxTextOf(obj.content,{boardFont:true,sz:fs,b:obj.bold,i:obj.italic,u:obj.underline,s:obj.strike});
    tx[bxFormula] = ranges;
    const math = bxLayout(tx,obj.boxW || 1e6,1);
    const res = {key,math,maxW:math.w,lines:math.lines};
    textLayoutCache.set(obj,res);
    return res;
  }
  textMeasureCtx.font = font;
  const lines = obj.boxW ? wrapTextLines(textMeasureCtx, obj.content, obj.boxW) : String(obj.content || '').split('\n');
  let maxW = 0;
  lines.forEach(l => { const w = textMeasureCtx.measureText(l).width; if (w > maxW) maxW = w; });
  const res = { key, lines, maxW };
  textLayoutCache.set(obj, res);
  return res;
}
function measureTextObj(obj){
  const fs = obj.fontSize || 22;
  const lay = textLayout(obj);
  const lineH = fs * 1.25;
  obj.w = Math.max(4, lay.maxW);
  obj.h = Math.max(lineH, lay.math ? lay.math.h : lay.lines.length * lineH);
}

function openTextEditor(existingObj, worldPt){
  // уже редактируем что-то другое — сначала фиксируем его (как клик мимо)
  if (textEditSession) confirmTextEditor();
  boardCacheReset('правка текста');   // правимый текст в кеше не рисуется
  const isNew = !existingObj;
  const p = existingObj ? existingObj.points[0] : worldPt;

  const wrap = document.createElement('div');
  wrap.className = 'bd-text-editor';

  const ta = document.createElement('textarea');
  ta.className = 'bd-text-editor-input';
  ta.addEventListener('paste', e => { if (typeof bxPasteMath === 'function') bxPasteMath(e); });
  ta.value = existingObj ? existingObj.content : '';
  ta.placeholder = 'Текст…';
  // перенос включается, когда у текста есть рамка (applyTextEditorLiveStyle);
  // без неё — только по «\n», как рисует холст
  ta.setAttribute('wrap', 'off');
  ta.spellcheck = false;
  // Промпт №69: края рамки — тянуть ширину поля
  const gripW = document.createElement('div'); gripW.className = 'bd-text-grip w'; gripW.title = 'Потяните — ширина рамки';
  const gripE = document.createElement('div'); gripE.className = 'bd-text-grip e'; gripE.title = 'Потяните — ширина рамки';

  const btns = document.createElement('div');
  btns.className = 'bd-text-editor-btns';
  const okBtn = document.createElement('button');
  okBtn.type = 'button'; okBtn.className = 'bd-text-editor-ok'; okBtn.title = 'Подтвердить'; okBtn.textContent = '\u2713';
  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button'; cancelBtn.className = 'bd-text-editor-cancel'; cancelBtn.title = 'Отмена'; cancelBtn.textContent = '\u2715';
  btns.appendChild(okBtn); btns.appendChild(cancelBtn);

  wrap.appendChild(ta); wrap.appendChild(gripW); wrap.appendChild(gripE); wrap.appendChild(btns);
  document.body.appendChild(wrap);

  // копия точки: левый край рамки можно сдвинуть, а объект до «Подтвердить»
  // (и до pushUndo) трогать нельзя
  textEditSession = {
    objId: existingObj ? existingObj.id : null, isNew, worldPt: { x: p.x, y: p.y }, textarea: ta, wrap,
    // Промпт №69: ширина рамки. Новый текст сразу получает рамку до правого
    // края видимой области (или листа), чтобы не уходил вправо бесконечно;
    // старый текст без рамки остаётся без переноса, пока рамку не потянут
    boxW: existingObj ? (existingObj.boxW || null) : defaultTextBoxW(p),
    fontSize: (existingObj ? existingObj.fontSize : curFontSize) || 22,
    bold: existingObj ? !!existingObj.bold : curBold,
    italic: existingObj ? !!existingObj.italic : curItalic,
    underline: existingObj ? !!existingObj.underline : curUnderline,
    strike: existingObj ? !!existingObj.strike : curStrike,
    color: existingObj ? existingObj.color : curColorTok,
    bg: existingObj ? (existingObj.bg || null) : curBgTok,
    locked: existingObj ? !!existingObj.locked : false,
  };

  // позиционируем и применяем начальный вид (размер/начертание/цвет/фон) —
  // тем же кодом, который потом синхронизирует поле на каждом кадре, пока
  // двигается камера, так что расхождений между «во время» и «после» нет
  syncTextEditorToCam();
  openTextEditToolbar();
  // перерисовать сразу: правим готовый текст — render() спрячет его старую версию
  if (existingObj) scheduleRedraw();

  // клик по самим кнопкам не должен раньше времени увести фокус с textarea
  // (иначе сработал бы blur ниже и вызвал confirm ещё до клика по кнопке)
  okBtn.addEventListener('mousedown', (e) => e.preventDefault());
  cancelBtn.addEventListener('mousedown', (e) => e.preventDefault());
  okBtn.addEventListener('click', () => confirmTextEditor());
  cancelBtn.addEventListener('click', () => cancelTextEditor());
  [gripW, gripE].forEach(g => wireTextGrip(g, g === gripW ? 'w' : 'e'));
  // клик куда угодно ещё (по доске, по панели инструментов...) — считаем
  // подтверждением, как только поле теряет фокус. Кнопки новой панели
  // редактирования (над доком) гасят mousedown централизованно (см. optbar
  // ниже) и поэтому фокус не отнимают — сюда «естественный» blur прилетает
  // только от кликов ПО-НАСТОЯЩЕМУ мимо (холст, другой инструмент и т.п.)
  ta.addEventListener('blur', () => { if (textEditSession) confirmTextEditor(); });
  ta.addEventListener('input', () => applyTextEditorLiveStyle());   // с рамкой ширина фиксирована — растёт только высота
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Escape'){ e.preventDefault(); cancelTextEditor(); }
    else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)){ e.preventDefault(); confirmTextEditor(); }
  });
  ta.addEventListener('pointerdown', (e) => e.stopPropagation());

  // фокус — со следующего тика: клик по доске (сам canvas не фокусируемый)
  // сам по себе, как часть родного поведения mousedown, снял бы фокус с
  // только что созданного поля, если вызвать focus() прямо тут синхронно —
  // textarea мгновенно получала бы blur и поле закрывалось бы, не успев
  // открыться (blur-обработчик выше принял бы это за подтверждение)
  setTimeout(() => { ta.focus(); if (existingObj) ta.select(); }, 0);
}

// ширина рамки нового текста: до правого края видимой области, но не дальше
// правого края листа (минус клетка поля), если до него есть место
function defaultTextBoxW(worldPt){
  const fs = curFontSize || 22;
  const v = visibleBoardRect();
  let right = v.x + v.w;
  const sw = sheetWpx();
  if (sw > 0){
    const sheetRight = (Math.floor(worldPt.x / sw) + 1) * sw - (B.cellSize || 24);
    if (sheetRight - worldPt.x >= fs * 5) right = Math.min(right, sheetRight);
  }
  return Math.max(fs * 5, right - worldPt.x);
}
function wireTextGrip(grip, side){
  let st = null;
  // и pointerdown, и mousedown гасим: иначе поле теряет фокус, а потеря
  // фокуса — это «подтвердить» (см. blur ниже), и редактор закрылся бы
  grip.addEventListener('mousedown', (e) => e.preventDefault());
  grip.addEventListener('pointerdown', (e) => {
    const s = textEditSession;
    if (!s) return;
    e.preventDefault(); e.stopPropagation();
    grip.setPointerCapture(e.pointerId);
    const w0 = s.boxW || (s.textarea.offsetWidth / cam.zoom);
    st = { x: e.clientX, w0, left0: s.worldPt.x };
  });
  grip.addEventListener('pointermove', (e) => {
    const s = textEditSession;
    if (!st || !s) return;
    const minW = Math.max(16, (s.fontSize || 22) * 1.2);
    const dx = (e.clientX - st.x) / cam.zoom;
    if (side === 'e') s.boxW = Math.max(minW, st.w0 + dx);
    else {
      const right = st.left0 + st.w0;
      const nx = Math.min(st.left0 + dx, right - minW);
      s.worldPt.x = nx; s.boxW = right - nx;
    }
    syncTextEditorToCam();
  });
  const end = () => { st = null; if (textEditSession) textEditSession.textarea.focus(); };
  grip.addEventListener('pointerup', end);
  grip.addEventListener('pointercancel', end);
}

function confirmTextEditor(){
  if (!textEditSession) return;
  const s = textEditSession;
  // снимаем сессию ДО удаления поля из DOM — удаление сфокусированного
  // textarea может само по себе синхронно вызвать 'blur' (см. обработчик
  // выше), и без этого confirmTextEditor() вызвался бы повторно, вложенно
  textEditSession = null;
  closeTextEditToolbar();
  const value = s.textarea.value;
  s.wrap.remove();
  // пустой текст — ничего не создаём и не сохраняем; перерисовка всё равно
  // нужна: пока поле было открыто, старый текст был спрятан (см. render)
  if (!value || !value.trim()){ scheduleRedraw(); return; }
  const fields = { color: s.color, fontSize: s.fontSize, bold: s.bold, italic: s.italic, underline: s.underline, strike: s.strike, bg: s.bg, locked: s.locked };
  if (s.isNew){
    const obj = Object.assign({ id: uid(), type:'text', points:[{ x: s.worldPt.x, y: s.worldPt.y }], content: value }, fields);
    if (s.boxW) obj.boxW = s.boxW;
    if (curOpacity) obj.opacity = SEMI_OPACITY;
    measureTextObj(obj);
    commitObject(obj);
  } else {
    const obj = B.objects.find(o=>o.id===s.objId);
    if (obj){
      pushUndo();
      obj.content = value;
      Object.assign(obj, fields);
      obj.points = [{ x: s.worldPt.x, y: s.worldPt.y }];
      if (s.boxW) obj.boxW = s.boxW; else delete obj.boxW;
      measureTextObj(obj);
      saveDB(); scheduleRedraw();
    }
  }
}

function cancelTextEditor(){
  if (!textEditSession) return;
  const { wrap } = textEditSession;
  textEditSession = null; // тот же порядок, что и в confirmTextEditor — на случай синхронного blur при remove()
  closeTextEditToolbar();
  wrap.remove();
  scheduleRedraw();
}

function shapeClick(kind, pt){
  pt = maybeSnap(pt);
  if (!draft || draft.type !== kind) draft = { type: kind, pts: [] };
  draft.pts.push(pt);
  const need = FIXED_COUNT[kind];
  if (draft.pts.length >= need){
    const obj = newBase(kind);
    if (kind === 'ellipse'){
      const [a,b] = draft.pts;
      obj.points = [{x:(a.x+b.x)/2, y:(a.y+b.y)/2}];
      obj.rx = Math.max(4, Math.abs(a.x-b.x)/2);
      obj.ry = Math.max(4, Math.abs(a.y-b.y)/2);
    } else {
      obj.points = draft.pts.slice();
    }
    draft = null;
    commitObject(obj);
    enterEditLock(obj, kind);
  }
  requestFrame();   // черновик — живой слой; готовую фигуру commitObject уже дорисовал в кеш
}
/* ── «кривая»: произвольное число точек, соединённых одной плавной линией
   (сплайн Катмулла-Рома через все точки — проходит точно через каждую) ── */
function curvePointClick(pt){
  pt = maybeSnap(pt);
  if (!curvePts){ curvePts = { pts: [pt] }; return; }
  curvePts.pts.push(pt);
}
function finishCurve(){
  if (!curvePts || curvePts.pts.length < 2){ curvePts = null; scheduleRedraw(); return; }
  const obj = newBase('curve'); obj.points = curvePts.pts.slice();
  curvePts = null;
  commitObject(obj); enterEditLock(obj, 'curve');
}
function circleClick(pt){
  pt = maybeSnap(pt);
  if (!circleState){
    circleState = { center: pt, r: (radiusSetting>0 ? radiusSetting : null), previewR: 0 };
    if (circleState.r != null){
      const obj = newBase('circle'); obj.points=[pt]; obj.r=circleState.r;
      circleState = null; commitObject(obj); enterEditLock(obj, 'circle');
    }
    return;
  }
  const r = dist(circleState.center, pt);
  const obj = newBase('circle'); obj.points=[circleState.center]; obj.r = Math.max(4,r);
  circleState = null;
  commitObject(obj); enterEditLock(obj, 'circle');
  const input = document.getElementById('bdRadiusInput');
  input.value = Math.round(obj.r);
}
function polyClick(pt){
  pt = maybeSnap(pt);
  if (!polyState){ polyState = { pts: [pt] }; return; }
  if (polyState.pts.length >= 3 && dist(pt, polyState.pts[0]) < 14/cam.zoom){ finishPoly(); return; }
  polyState.pts.push(pt);
}
function finishPoly(){
  if (!polyState || polyState.pts.length < 3){ polyState = null; scheduleRedraw(); return; }
  const obj = newBase('poly'); obj.points = polyState.pts.slice();
  polyState = null;
  commitObject(obj); enterEditLock(obj, 'poly');
}
canvas.addEventListener('dblclick', (e) => {
  if (typeof bxTablePreview !== 'undefined' && bxTablePreview) return;
  if (tool === 'poly' && polyState){
    if (polyState.pts.length) polyState.pts.pop();
    finishPoly();
    return;
  }
  if (tool === 'curve' && curvePts){
    // dblclick — это два подряд click/pointerdown; второй уже добавил лишнюю
    // точку в текущей позиции, её нужно убрать перед завершением кривой
    if (curvePts.pts.length) curvePts.pts.pop();
    finishCurve();
    return;
  }
  if (tool === 'hand'){
    const pt = eventWorld(e);
    let hit = null;
    // «„скорость досок“»: точная проверка — только у кандидатов из индекса
    const HC = sceneHitCandidates(pt, 8/cam.zoom);
    for (let i=HC.length-1;i>=0;i--){ if (hitTestObject(HC[i], pt, 8/cam.zoom)){ hit=HC[i]; break; } }
    if (hit && hit.type === 'text'){
      armedHandId = null; selectedId = hit.id;
      openTextEditor(hit, null);
    } else if (hit && (hit.type === 'box' || hit.type === 'table') && typeof bxOpenEditor === 'function'){
      // Промпт №97: двойной щелчок по блоку или ячейке таблицы — правка текста
      armedHandId = null; selectedId = hit.id;
      bxOpenEditor(hit, pt);
    } else if (hit && hit.type === 'image' && hit.isFormula){
      armedHandId = null; selectedId = hit.id;
      openFormulaEditor(hit);
    } else if (hit && hit.type === 'image' && hit.locked){
      armedHandId = hit.id; selectedId = hit.id;
    } else if (hit){
      armedHandId = null; selectedId = hit.id;
    } else {
      armedHandId = null; selectedId = null;
    }
    scheduleRedraw();
  }
});

function cancelDrafts(){
  if (typeof bxCancelTablePreview === 'function') bxCancelTablePreview();
  // Escape и смена инструмента посреди маха ластика: ничего не применяем
  cancelEraseGesture();
  if (dragMode === 'erase') dragMode = null;
  draft=null; curvePts=null; circleState=null; polyState=null; penStroke=null; shapeDrag=null; armedHandId=null; recentPlane=null;
  marqueeStart=null; marqueeCur=null; marqueeBase=null; lassoPts=null; lassoBase=null; pendingMoveArmed=false; clearEditLock();
  if (dragMode === 'marquee' || dragMode === 'lasso') dragMode = null;
  // расширенное меню выделения обновляем СРАЗУ (не дожидаясь следующего кадра
  // rAF) — иначе при быстрой смене инструмента меню на миг остаётся открытым
  // на старом месте и перехватывает клик, предназначенный холсту под ним
  updateContextMenu();
  scheduleRedraw();
}

/* ── ластик: целиком удаляет фигуру, к которой прикоснулись (векторный,
   без растровой композиции — проще и надёжнее для этой версии) ── */
function distToSeg(p,a,b){
  const dx=b.x-a.x, dy=b.y-a.y;
  const len2 = dx*dx+dy*dy;
  if (len2===0) return dist(p,a);
  let t = ((p.x-a.x)*dx+(p.y-a.y)*dy)/len2;
  t = clamp(t,0,1);
  return dist(p, { x:a.x+t*dx, y:a.y+t*dy });
}
function pointInPolygon(p, pts){
  let inside=false;
  for (let i=0,j=pts.length-1;i<pts.length;j=i++){
    const xi=pts[i].x, yi=pts[i].y, xj=pts[j].x, yj=pts[j].y;
    const intersect = ((yi>p.y)!==(yj>p.y)) && (p.x < (xj-xi)*(p.y-yi)/(yj-yi)+xi);
    if (intersect) inside=!inside;
  }
  return inside;
}
function hitTestObject(obj, pt, tol){
  // Промпт №41: чужой объект просто «не ловится» — ни ластиком, ни выделением,
  // ни за ручки. Одна проверка закрывает сразу все способы его тронуть.
  if (!mayTouch(obj)) return false;
  if (obj.type==='deck') return false;   // список слайдов не ловится ничем (промпт №84)
  // закрытый шаг анимации не виден — значит, и не ловится (deck-core.js)
  if (obj.step && typeof deckAnimHidden === 'function' && deckAnimHidden(obj)) return false;
  if (typeof bxHitTest === 'function'){ const r = bxHitTest(obj, pt, tol); if (r !== undefined) return r; }   // №97
  if (obj.type==='pen' || obj.type==='line'){
    for (let i=0;i<obj.points.length-1;i++) if (distToSeg(pt,obj.points[i],obj.points[i+1])<=tol) return true;
    return obj.points.length===1 && dist(pt,obj.points[0])<=tol;
  }
  if (obj.type==='curve'){
    if (obj.ctrl){
      let prev=obj.points[0];
      for (let t=1;t<=12;t++){
        const s=t/12;
        const x=(1-s)*(1-s)*obj.points[0].x + 2*(1-s)*s*obj.ctrl.x + s*s*obj.points[1].x;
        const y=(1-s)*(1-s)*obj.points[0].y + 2*(1-s)*s*obj.ctrl.y + s*s*obj.points[1].y;
        if (distToSeg(pt,prev,{x,y})<=tol) return true;
        prev={x,y};
      }
      return false;
    }
    // новый формат — произвольное число точек; для попадания достаточно
    // приблизить сплайн отрезками между соседними точками (с запасом по tol)
    for (let i=0;i<obj.points.length-1;i++) if (distToSeg(pt,obj.points[i],obj.points[i+1])<=tol) return true;
    return false;
  }
  if (obj.type==='quad' || obj.type==='poly'){
    // Промпт №17: готовую фигуру берут за любое место внутри — тянуть за
    // тонкий контур на планшете неудобно
    if ((obj.fill || obj.fig || obj.solid) && pointInPolygon(pt,obj.points)) return true;
    for (let i=0;i<obj.points.length;i++){
      const a=obj.points[i], b=obj.points[(i+1)%obj.points.length];
      if (distToSeg(pt,a,b)<=tol) return true;
    }
    return false;
  }
  if (obj.type==='ellipse'){
    const c=obj.points[0];
    const nx=(pt.x-c.x)/obj.rx, ny=(pt.y-c.y)/obj.ry;
    const rr = nx*nx+ny*ny;
    if (obj.fill) return rr<=1;
    return Math.abs(Math.sqrt(rr)-1) <= tol/Math.max(obj.rx,obj.ry);
  }
  if (obj.type==='circle'){
    const c=obj.points[0]; const d=dist(pt,c);
    if (obj.fill) return d<=obj.r;
    return Math.abs(d-obj.r)<=tol;
  }
  if (obj.type==='angle'){
    // вершина — points[1]; лучи идут к points[0] и points[2]
    return distToSeg(pt,obj.points[1],obj.points[0])<=tol || distToSeg(pt,obj.points[1],obj.points[2])<=tol;
  }
  if (obj.type==='text'){
    const p=obj.points[0];
    return pt.x>=p.x-tol && pt.x<=p.x+(obj.w||10)+tol && pt.y>=p.y-tol && pt.y<=p.y+(obj.h||20)+tol;
  }
  if (obj.type==='image'){
    const p=obj.points[0];
    return pt.x>=p.x && pt.x<=p.x+obj.w && pt.y>=p.y && pt.y<=p.y+obj.h;
  }
  return false;
}
/* ── Промпт №22: ластик — размер и два режима ──
   Размер — диаметр в ЭКРАННЫХ пикселях, как в тренажёрах: на любом масштабе
   ластик под рукой одной и той же величины, а кольцо-курсор показывает
   ровно ту область, которую он берёт. 28 — прежний ластик (радиус 14).
   Режимы: «Объект» — прежний, касание удаляет объект целиком; «Область» —
   как растровый ластик тренажёров: стирает только то, что под ним. Доска
   хранит не пиксели, а объекты (и в облаке — построчно), поэтому «Область»
   переводится в геометрию тем же NotesStore.eraseAlong, что и в конспекте:
   у штриха ручки и прямой выбрасываются точки под путём ластика, а остаток
   распадается на новые штрихи. Фигуры, текст и картинки «Область» не режет. */
const ERASER_SIZES = [6, 10, 14, 20, 28, 36, 48, 64, 80, 100, 120];
let eraserMode = 'object';
let eraserSize = 28;
try {
  if (localStorage.getItem('boardsEraserMode') === 'area') eraserMode = 'area';
  const s = parseInt(localStorage.getItem('boardsEraserSize'), 10);
  if (ERASER_SIZES.includes(s)) eraserSize = s;
} catch (e) {}
/* «„скорость досок“», шаг 1: ластик одним жестом (как в tldraw).
   Раньше ластик менял доску прямо на ходу: «Объект» на КАЖДЫЙ задетый
   штрих звал pushUndo() (полный JSON всей доски) и saveDB(), а на общей
   доске каждый стёртый штрих ещё и отдельно сравнивал всю доску и уходил
   отдельным запросом в базу. На большой доске один такой шаг стоил сотни
   миллисекунд — на слабом ноутбуке ластик успевал стереть 2 штриха из 20
   (события мыши слипались, пока шла сериализация).
   Теперь, пока ластик ведут, данные доски НЕ меняются вовсе: задетые
   объекты «Объекта» только бледнеют, а для «Области» копятся вырезанные
   куски, и показываются они поверх (eraseGesture). Всё применяется одной
   правкой при отпускании (commitEraseGesture): один снимок отмены, одно
   сохранение, одна разница в облако. pointercancel, Escape и смена
   инструмента (cancelDrafts) жест просто бросают — бледное возвращается.
   eraseGesture: { mode: 'object'|'area', last, path,
     hit: Map(id → объект) — «Объект»: что стереть;
     work: Map(id → { orig, pieces }) — «Область»: что чем заменить } */
let eraseGesture = null;
let rfAreaErase = null;   // «Область» на заметках справочной панели — по-старому, на ходу

// «Область» на одном списке объектов. Возвращает новый массив (или null,
// если ничего не задето) и id объектов, которые пришлось заменить кусками.
// Через NotesStore.eraseAlong прогоняем объекты ПО ОДНОМУ: так чужие и
// закреплённые остаются на своих местах в порядке слоёв, а куски встают
// ровно на место разрезанного штриха
function eraseAreaIn(objs, path, radius, beforeChange){
  const NS = window.NotesStore;
  if (!NS || !NS.eraseAlong) return null;
  let changed = false;
  const out = [], gone = [];
  for (const o of objs){
    if (o.locked || !mayTouch(o) || (o.type !== 'pen' && o.type !== 'line') || o.axis){ out.push(o); continue; }
    const res = NS.eraseAlong([o], path, radius);
    if (!res.changed){ out.push(o); continue; }
    if (!changed){ beforeChange(); changed = true; }
    gone.push(o.id);
    res.objs.forEach(p => {
      // кусок — новый объект: номер версии облака у него свой, с нуля
      delete p.rv; delete p.rvBy;
      // кусок прямой — тоже прямая: хватит двух концов, а не сотни
      // промежуточных точек, которые eraseAlong насыпал для точности. И тип
      // оставляем «прямая»: иначе следующий шаг того же жеста резал бы кусок
      // уже как штрих ручки и снова насыпал точки (стрелки и центр
      // eraseAlong снял — у обрезка их быть не должно)
      if (o.type === 'line'){ p.type = 'line'; p.points = [p.points[0], p.points[p.points.length - 1]]; }
      out.push(p);
    });
  }
  return changed ? { objs: out, gone } : null;
}
// объекты, которых может коснуться отрезок a→b ластика радиуса r: только по
// рамкам, точная проверка — у вызывающего
function eraseCandidates(a, b, r){
  return sceneQueryRect(Math.min(a.x, b.x) - r, Math.min(a.y, b.y) - r, Math.max(a.x, b.x) + r, Math.max(a.y, b.y) + r);
}
// стереть верхний объект под точкой — одной правкой, без жеста (так было
// до шага 1; осталось для проверок и для кода, которому нужен один объект)
function eraseAt(pt){
  const tol = (eraserSize / 2) / cam.zoom;
  const HC = sceneHitCandidates(pt, tol);
  for (let i = HC.length - 1; i >= 0; i--){
    if (HC[i].locked || !hitTestObject(HC[i], pt, tol)) continue;
    eraseGesture = { mode: 'object', last: pt, path: [pt], hit: new Map([[HC[i].id, HC[i]]]), work: new Map() };
    return commitEraseGesture();
  }
  return false;
}
function startEraseGesture(pt){
  eraseGesture = { mode: eraserMode === 'area' ? 'area' : 'object', last: pt, path: [pt], hit: new Map(), work: new Map() };
  eraseGestureStep(pt, pt);
}
function eraseGestureStep(a, b){
  const g = eraseGesture;
  if (!g) return;
  if (b !== a) g.path.push(b);
  g.last = b;
  // шаг вернул: null — ничего нового; массив — объекты, впервые задетые
  // этим шагом (их нужно вырезать из кеша); пустой массив — поменялись
  // только уже вырезанные куски «Области» (они на живом слое)
  const changed = g.mode === 'area' ? eraseAreaStep(g, a, b) : eraseObjectStep(g, a, b);
  if (changed) eraseGestureChanged(changed);
}
// «Объект»: всё, чего коснулся путь ластика. Раньше проверялась одна точка
// события и стирался один верхний объект за событие — быстрый мах
// перескакивал штрихи. Теперь отрезок между событиями проверяется точками
// с шагом в радиус ластика, и задетым считается всё под ним
function eraseObjectStep(g, a, b){
  const tol = (eraserSize / 2) / cam.zoom;
  const len = dist(a, b), n = Math.max(1, Math.ceil(len / Math.max(tol, 1e-6)));
  const added = [];
  for (const o of eraseCandidates(a, b, tol)){
    if (o.locked || g.hit.has(o.id)) continue; // закреплённое изображение ластик не трогает
    const bb = objectBBoxRef(o);
    for (let k = 0; k <= n; k++){
      const p = { x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n };
      if (p.x < bb.minX - tol || p.x > bb.maxX + tol || p.y < bb.minY - tol || p.y > bb.maxY + tol) continue;
      if (hitTestObject(o, p, tol)){ g.hit.set(o.id, o); added.push(o); break; }
    }
  }
  return added.length ? added : null;
}
// «Область»: куски копятся в g.work, доска не меняется. Уже разрезанный
// объект дальше режется по своим кускам — так же, как раньше следующий шаг
// жеста резал куски, лежавшие в доске
function eraseAreaStep(g, a, b){
  const path = (a.x === b.x && a.y === b.y) ? [a] : [a, b];
  const r = (eraserSize / 2) / cam.zoom;
  const noop = () => {};
  const touched = [];
  for (const o of eraseCandidates(a, b, r)){
    if (g.work.has(o.id)) continue;
    const res = eraseAreaIn([o], path, r, noop);
    if (res){ g.work.set(o.id, { orig: o, pieces: res.objs }); touched.push(o); }
  }
  const x0 = Math.min(a.x, b.x) - r, y0 = Math.min(a.y, b.y) - r, x1 = Math.max(a.x, b.x) + r, y1 = Math.max(a.y, b.y) + r;
  let recut = false;
  g.work.forEach(w => {
    if (touched.includes(w.orig) || !w.pieces.length) return;
    if (!w.pieces.some(p => { const bb = objectBBoxRef(p); return bb.maxX >= x0 && bb.minX <= x1 && bb.maxY >= y0 && bb.minY <= y1; })) return;
    const res = eraseAreaIn(w.pieces, path, r, noop);
    if (res){ w.pieces = res.objs; recut = true; }
  });
  return (touched.length || recut) ? touched : null;
}
// что-то новое задето — перерисовать. Сами данные доски не тронуты
function eraseGestureChanged(objs){
  if (objs.length) boardCacheHide(objs);
  requestFrame();
}
// отпустили — всё стёртое за жест одной правкой.
// Почему это не нарушает правило из HANDOFF (раздел 8: «Ластик зовёт
// pushUndo() на каждый стёртый объект… если оптимизировать до одного
// снимка на жест, стёртое после паузы больше 250 мс у ученика не исчезнет»):
// то правило держалось на том, что ластик МЕНЯЛ доску по ходу жеста, а
// облачный модуль закрывает снимок «как было» через 250 мс после saveDB —
// всё, что стиралось после такой паузы, шло мимо снимка. Теперь до
// отпускания доска не меняется и saveDB не зовётся, закрывать нечего.
// Здесь подряд: pushUndo() (облако снимает «как было» — доска ещё целая),
// правка, saveDB(). Сразу за этим обработчиком срабатывает pointerup на
// window в boards-cloud.js и вызывает cloudFinalizeGesture — уходит ОДНА
// разница со всем стёртым. Механизм 250 мс не тронут и для пера,
// перетаскивания и остального работает как раньше
function commitEraseGesture(){
  const g = eraseGesture;
  eraseGesture = null;
  if (!g) return false;
  const byId = new Map(B.objects.map(o => [o.id, o]));
  const gone = new Set();
  let out = null;
  if (g.mode === 'object'){
    g.hit.forEach((o, id) => { if (byId.has(id)) gone.add(id); });
    if (gone.size) out = B.objects.filter(o => !gone.has(o.id));
  } else {
    const repl = new Map();
    g.work.forEach((w, id) => {
      const cur = byId.get(id);
      if (!cur) return;   // пока вели ластик, собеседник это удалил
      // пока вели ластик, объект сменился (пришла правка из облака) — режем
      // новую версию тем же путём, а не возвращаем старую
      let pieces = w.pieces;
      if (cur !== w.orig){
        const res = eraseAreaIn([cur], g.path, (eraserSize / 2) / cam.zoom, () => {});
        if (!res) return;
        pieces = res.objs;
      }
      repl.set(id, pieces); gone.add(id);
    });
    if (repl.size){
      out = [];
      B.objects.forEach(o => { const p = repl.get(o.id); if (p) out.push(...p); else out.push(o); });
    }
  }
  if (!out){ bcUnhide(); requestFrame(); return false; }
  pushUndo({ ids: Array.from(gone) });   // задетые; куски «Области» — добавленные
  B.objects = out;
  if (selectedId && gone.has(selectedId)) selectedId = null;
  if (armedHandId && gone.has(armedHandId)) armedHandId = null;
  if (editLockId && gone.has(editLockId)) clearEditLock();
  multiSelectIds = multiSelectIds.filter(id => !gone.has(id));
  updateContextMenu();
  saveDB();
  // кеш уже без стёртого (его вырезали по ходу жеста) — остаётся
  // дорисовать куски «Области» на их места; полной перерисовки нет
  boardCacheCommitted(B.objects.filter(o => !byId.has(o.id)));
  sceneMarkDirty();
  requestFrame();
  return true;
}
// бросить жест: доска и так не менялась, бледное просто перестаёт быть бледным
function cancelEraseGesture(){
  if (!eraseGesture) return;
  eraseGesture = null;
  bcUnhide();
  requestFrame();
}
// вернуть в кеш вырезанное ластиком — перерисовкой только его мест
function bcUnhide(){
  const objs = Array.from(bc.hidden);
  bc.hidden.clear();
  if (objs.length && !bcRepaintAround(objs)) boardCacheReset('ластик: жест отменён');
}
function rfEraseAreaAlong(a, b){
  if (!rfAreaErase) return;
  const path = (a.x === b.x && a.y === b.y) ? [a] : [a, b];
  const objs = rfObjects();
  const res = eraseAreaIn(objs, path, (eraserSize / 2) / rfCam.zoom, () => {
    if (!rfAreaErase.undoDone){ rfPushUndo(); rfAreaErase.undoDone = true; }
  });
  if (!res) return;
  // rfObjects() — массив внутри B.refPanel: меняем его содержимое на месте,
  // а не подменяем ссылку, иначе отрисовка и сохранение держали бы старый
  objs.splice(0, objs.length, ...res.objs);
  if (res.gone.includes(rfSelectedId)) rfSelectedId = null;
  if (res.gone.includes(rfArmedHandId)) rfArmedHandId = null;
  if (res.gone.includes(rfEditLockId)) rfClearEditLock();
  rfMultiSelectIds = rfMultiSelectIds.filter(id => !res.gone.includes(id));
  saveDB(); rfScheduleRedraw();
}

// кольцо-курсор ластика — отдельный элемент поверх холста, а не рисунок на
// нём: на каждое движение мыши перерисовывать всю доску (с картинками) ради
// одного кружка дорого, а элемент просто едет за указателем
const eraserRing = document.getElementById('bdEraserRing');
let eraserRingFlashTimer = null;
function placeEraserRing(x, y){
  if (!eraserRing) return;
  eraserRing.style.width = eraserRing.style.height = eraserSize + 'px';
  eraserRing.style.left = x + 'px'; eraserRing.style.top = y + 'px';
  eraserRing.classList.add('show');
}
function hideEraserRing(){ if (eraserRing && !eraserRingFlashTimer) eraserRing.classList.remove('show'); }
// «Курсор-инструмент»: у ластика курсор «none», а видно кольцо — отдельный
// элемент, CSS-курсором его не передать. Совместная сессия спрашивает здесь,
// что дорисовать у ученика поверх курсора учителя: размер кольца в пикселях
// окна (сцена сама переводит в свой масштаб). Только пока указатель над
// доской — вспышка кольца при смене размера идёт не под курсором
window.__tsCursorExtra = function(){
  if (tool !== 'eraser' || !eraserRing || !eraserRing.dataset.hover || !eraserRing.classList.contains('show')) return null;
  return { r: eraserSize };
};
// размер меняют кнопками на панели — курсор в этот момент над панелью, и
// кольца на доске не видно. Поэтому показываем его на миг: там, где мышь
// была на доске в последний раз, а если её там не было — посреди доски
function flashEraserRing(){
  if (!eraserRing || !canvas) return;
  let x, y;
  if (lastBoardPointer){ x = lastBoardPointer.x; y = lastBoardPointer.y; }
  else { const r = canvas.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
  clearTimeout(eraserRingFlashTimer); eraserRingFlashTimer = null;
  placeEraserRing(x, y);
  eraserRing.classList.add('flash');
  eraserRingFlashTimer = setTimeout(() => {
    eraserRingFlashTimer = null;
    eraserRing.classList.remove('flash');
    if (!eraserRing.dataset.hover) eraserRing.classList.remove('show');
  }, 900);
}
function trackEraserRing(el){
  el.addEventListener('pointermove', (e) => {
    if (tool !== 'eraser'){ eraserRing.classList.remove('show'); return; }
    eraserRing.dataset.hover = '1';
    placeEraserRing(e.clientX, e.clientY);
  });
  el.addEventListener('pointerdown', (e) => { if (tool === 'eraser'){ eraserRing.dataset.hover = '1'; placeEraserRing(e.clientX, e.clientY); } });
  el.addEventListener('pointerleave', () => { delete eraserRing.dataset.hover; hideEraserRing(); });
}
function setEraserSize(s){
  eraserSize = s;
  try { localStorage.setItem('boardsEraserSize', String(s)); } catch (e) {}
  syncEraserOptsUI();
  flashEraserRing();
}
function stepEraserSize(dir){
  let i = ERASER_SIZES.indexOf(eraserSize);
  if (i < 0) i = ERASER_SIZES.indexOf(28);
  const j = clamp(i + dir, 0, ERASER_SIZES.length - 1);
  if (j !== i) setEraserSize(ERASER_SIZES[j]); else flashEraserRing();
}
function setEraserMode(m){
  eraserMode = (m === 'area') ? 'area' : 'object';
  try { localStorage.setItem('boardsEraserMode', eraserMode); } catch (e) {}
  syncEraserOptsUI();
}
function syncEraserOptsUI(){
  document.querySelectorAll('#bdEraserOpts [data-eraser-mode]').forEach(b => b.classList.toggle('on', b.dataset.eraserMode === eraserMode));
  const v = document.getElementById('eraserSizeVal'); if (v) v.textContent = eraserSize;
  // кружок на панели — в натуральную величину, пока помещается в строку;
  // крупнее — упирается в потолок, а настоящий размер видно кольцом на доске
  const dot = document.getElementById('eraserDot');
  if (dot){ const d = Math.min(eraserSize, 26); dot.style.width = dot.style.height = d + 'px'; }
  const m = document.getElementById('eraserMinus'), p = document.getElementById('eraserPlus');
  if (m) m.disabled = eraserSize <= ERASER_SIZES[0];
  if (p) p.disabled = eraserSize >= ERASER_SIZES[ERASER_SIZES.length - 1];
  const btn = document.querySelector('.bd-tool[data-tool="eraser"]');
  if (btn){
    btn.dataset.eraserMode = eraserMode;
    btn.title = (eraserMode === 'area' ? 'Ластик: область' : 'Ластик: объект целиком') + ' (4); размер — [ и ]';
  }
}

/* ── выделение и редактирование ── */
function hitTestHandles(obj, pt){
  const tol = 8/cam.zoom;
  const handles = getHandles(obj);
  for (const h of handles) if (dist(pt,h)<=tol) return h.role;
  return typeof bxTableDividerAt === 'function' ? bxTableDividerAt(obj, pt, 4/cam.zoom) : null;
}
/* ── Промпт №22: выделение набором ── */
function currentSelectionIds(){
  if (multiSelectIds.length) return multiSelectIds.slice();
  return selectedId ? [selectedId] : [];
}
// один объект — обычное выделение (с ручками и своим меню), несколько —
// групповое; так ведёт себя и рамка, поэтому любой способ выделить
// приходит к одному и тому же виду
function setSelectionIds(ids){
  const seen = new Set();
  const list = ids.filter(id => !seen.has(id) && seen.add(id) && B.objects.some(o => o.id === id));
  if (list.length === 1){ selectedId = list[0]; multiSelectIds = []; }
  else { selectedId = null; multiSelectIds = list; }
}
// ⌘/Ctrl+щелчок. Объект из сохранённой группы («Объединить в группу»)
// добавляется и убирается всей группой — обычный щелчок тоже берёт её целиком
function toggleInSelection(obj){
  const ids = obj.groupId ? B.objects.filter(o => o.groupId === obj.groupId).map(o => o.id) : [obj.id];
  const cur = currentSelectionIds();
  const all = ids.every(id => cur.includes(id));
  setSelectionIds(all ? cur.filter(id => !ids.includes(id)) : cur.concat(ids));
  updateContextMenu();
  scheduleRedraw();
}
function startSelectGesture(pt, base){
  selectClickHit = null;
  if (selectMode === 'lasso'){ dragMode = 'lasso'; lassoPts = [pt]; lassoBase = base; }
  else { dragMode = 'marquee'; marqueeStart = pt; marqueeCur = pt; marqueeBase = base; }
  updateContextMenu();
  scheduleRedraw();
}
// Точки контура объекта — по ним лассо решает, обведён ли он. Берём именно
// контур, а не рамку-bbox: у косой прямой или круга углы рамки висят в
// пустоте, и аккуратно обведённая фигура иначе считалась бы не обведённой
function lassoOutline(o){
  const P = o.points || [];
  if (o.type === 'pen' || o.type === 'line') return { pts: P, closed: false };
  if (o.type === 'curve'){
    if (!o.ctrl) return { pts: P, closed: false };
    const out = [];
    for (let t=0;t<=16;t++){
      const s=t/16;
      out.push({ x:(1-s)*(1-s)*P[0].x + 2*(1-s)*s*o.ctrl.x + s*s*P[1].x,
                 y:(1-s)*(1-s)*P[0].y + 2*(1-s)*s*o.ctrl.y + s*s*P[1].y });
    }
    return { pts: out, closed: false };
  }
  if (o.type === 'quad' || o.type === 'poly') return { pts: P, closed: true };
  if (o.type === 'angle') return { pts: [P[0], P[1], P[2]], closed: false };
  if ((o.type === 'ellipse' || o.type === 'circle') && P[0]){
    const rx = o.type === 'circle' ? o.r : o.rx, ry = o.type === 'circle' ? o.r : o.ry;
    const out = [];
    for (let k=0;k<32;k++){ const a = k/32*Math.PI*2; out.push({ x:P[0].x + rx*Math.cos(a), y:P[0].y + ry*Math.sin(a) }); }
    return { pts: out, closed: true };
  }
  // текст, картинка и всё прочее — по прямоугольнику объекта
  const b = objectBBox(o);
  return { pts: [{x:b.minX,y:b.minY},{x:b.maxX,y:b.minY},{x:b.maxX,y:b.maxY},{x:b.minX,y:b.maxY}], closed: true };
}
// 48 точек, равномерно по длине контура, — чтобы «бо́льшая часть» значила
// большую часть длины, а не число точек (у штриха ручки они лежат то гуще,
// то реже)
function lassoSamples(o){
  const { pts, closed } = lassoOutline(o);
  const good = pts.filter(p => p && isFinite(p.x) && isFinite(p.y));
  if (good.length <= 1) return good;
  const segs = [];
  for (let i=0;i<good.length-1;i++) segs.push([good[i], good[i+1]]);
  if (closed) segs.push([good[good.length-1], good[0]]);
  const total = segs.reduce((s, sg) => s + dist(sg[0], sg[1]), 0);
  if (!(total > 0)) return [good[0]];
  const N = 48, out = [];
  let si = 0, acc = 0;
  for (let k=0;k<N;k++){
    const want = closed ? (k/N)*total : (k/(N-1))*total;
    while (si < segs.length-1 && acc + dist(segs[si][0], segs[si][1]) < want){ acc += dist(segs[si][0], segs[si][1]); si++; }
    const [a, b] = segs[si];
    const L = dist(a, b), t = L ? Math.min(1, Math.max(0, (want - acc)/L)) : 0;
    out.push({ x: a.x + (b.x-a.x)*t, y: a.y + (b.y-a.y)*t });
  }
  return out;
}
// обведён — если внутри лассо оказалась бо́льшая часть контура: так из
// плотно исписанного места можно забрать одну запись, не прихватив
// соседей, которых лассо лишь задело краем
function lassoCaptures(o, path){
  const smp = lassoSamples(o);
  if (!smp.length) return false;
  let inside = 0;
  smp.forEach(p => { if (pointInPolygon(p, path)) inside++; });
  return inside * 2 > smp.length;
}

function getSelectedObjects(){
  if (multiSelectIds.length) return B.objects.filter(o => multiSelectIds.includes(o.id));
  if (selectedId){ const o = B.objects.find(x=>x.id===selectedId); return o ? [o] : []; }
  return [];
}
function deleteSelected(){
  // закрепление защищает картинку только от ластика — кнопка «Удалить»
  // (и Backspace) удаляют её точно так же, как любой другой объект
  const sel = getSelectedObjects().filter(mayTouch);   // Промпт №41
  if (!sel.length) return;
  const ids = sel.map(o=>o.id);
  pushUndo({ ids });
  B.objects = B.objects.filter(o => !ids.includes(o.id));
  if (armedHandId && ids.includes(armedHandId)) armedHandId=null;
  if (editLockId && ids.includes(editLockId)) clearEditLock();
  selectedId = null; multiSelectIds = [];
  updateContextMenu();
  saveDB(); scheduleRedraw();
}
// доска и заметки справочной панели — два независимых, одновременно видимых
// холста с общей нижней панелью инструментов; «отменить/повторить/удалить»
// применяем к тому из них, где было последнее действие мышью/пером (см.
// lastActiveSurface, обновляется в pointerdown каждого холста)
document.getElementById('deleteBtn').addEventListener('click', () => { if (lastActiveSurface === 'notes') rfDeleteSelected(); else deleteSelected(); });
document.getElementById('undoBtn').addEventListener('click', () => { if (lastActiveSurface === 'notes') rfDoUndo(); else doUndo(); });
document.getElementById('redoBtn').addEventListener('click', () => { if (lastActiveSurface === 'notes') rfDoRedo(); else doRedo(); });

/* ═══════════════════════════════════════════════════════════════════════
   УКАЗАТЕЛЬ (pointer events)
   ═══════════════════════════════════════════════════════════════════════ */
canvas.addEventListener('contextmenu', e => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  if (!boardActive) return;
  lastActiveSurface = 'board';
  if (e.isPrimary){ boardContact = e; finishedContactId = null; }
  canvas.setPointerCapture(e.pointerId);
  const pt = eventWorld(e);
  if (verticalLayout() && e.button === 0 && !e.altKey && tool !== 'hand' && mayDraw()){
    const { left, right } = verticalEdges();
    if (pt.x < left || pt.x > right) return;
  }

  if (e.button === 2 || e.button === 1 || (e.button===0 && e.altKey)){ e.preventDefault(); dragMode='pan'; panStart={x:e.clientX,y:e.clientY}; camStart={x:cam.x,y:cam.y}; canvas.style.cursor='grabbing'; return; }

  // Промпт №41: «только просмотр» — доску можно листать, но не менять
  if (!mayDraw()){
    e.preventDefault(); dragMode='pan'; panStart={x:e.clientX,y:e.clientY};
    camStart={x:cam.x,y:cam.y}; canvas.style.cursor='grabbing'; return;
  }

  if (typeof bxTablePreview !== 'undefined' && bxTablePreview){
    if (!bxStartTablePreviewDrag(e, pt)){
      dragMode = 'pan'; panStart = { x: e.clientX, y: e.clientY };
      camStart = { x: cam.x, y: cam.y }; canvas.style.cursor = 'grabbing';
    }
    return;
  }

  // ── кнопка «Переместить» из расширенного меню: следующий клик где угодно
  // тащит уже выделенный объект/группу, даже если курсор не попадает точно в фигуру
  if (pendingMoveArmed){
    pendingMoveArmed = false;
    const sel = getSelectedObjects();
    if (sel.length === 1){
      pushUndo({ ids: [sel[0].id] }); dragMode='move'; dragObjId=sel[0].id; dragStart=pt; dragOrig=clonePts(sel[0]);
      return;
    } else if (sel.length > 1){
      pushUndo({ ids: sel.map(o=>o.id) }); dragMode='multimove'; dragGroupIds=sel.map(o=>o.id); dragStart=pt;
      dragOrigMap={}; dragGroupIds.forEach(id => { const o=B.objects.find(x=>x.id===id); if (o) dragOrigMap[id]=clonePts(o); });
      return;
    }
  }

  // ── «замок редактирования» сразу после построения фигуры/вставки картинки:
  // пока активен тот же инструмент, которым объект создан, клики по нему
  // двигают/тянут его ручки вместо начала новой фигуры; клик мимо — просто
  // игнорируется (новую фигуру запускает только повторное нажатие кнопки
  // инструмента, см. обработчик .bd-tool)
  if (editLockId){
    const obj = B.objects.find(o=>o.id===editLockId);
    if (!obj){ clearEditLock(); }
    else {
      const role = hitTestHandles(obj, pt);
      if (role){ pushUndo({ ids: [obj.id] }); dragMode='handle'; dragHandleRole=role; dragObjId=obj.id; return; }
      if (hitTestObject(obj, pt, 8/cam.zoom)){
        pushUndo({ ids: [obj.id] }); dragMode='move'; dragObjId=obj.id; dragStart=pt; dragOrig=clonePts(obj); return;
      }
      // У координатной прямой и прямой с центром после правки
      // клик мимо только что построенной сразу начинает следующую — как у
      // обычной прямой; иначе вторую фигуру пришлось бы «разрешать»
      // повторным нажатием кнопки инструмента
      if (editLockTool === tool && DRAG_SHAPE_TOOLS[tool]){ clearEditLock(); selectedId = null; }
      else if (editLockTool === tool) return; // клик мимо тем же инструментом — игнорируем
    }
  }

  if (tool === 'hand'){
    // «Вставка и вид доски»: вставили сразу несколько объектов (с картинкой — значит,
    // включилась «рука») — тащим их вместе, как «Выделение», а не по одному:
    // иначе вставка разъезжалась бы по частям
    if (multiSelectIds.length){
      const hitGroup = multiSelectIds.some(id => {
        const o = B.objects.find(x => x.id === id);
        return o && hitTestObject(o, pt, 8/cam.zoom);
      });
      if (hitGroup){
        pushUndo({ ids: multiSelectIds.slice() });
        dragMode='multimove'; dragGroupIds = multiSelectIds.slice(); dragStart = pt;
        dragOrigMap = {};
        dragGroupIds.forEach(id => { const o=B.objects.find(x=>x.id===id); if (o) dragOrigMap[id]=clonePts(o); });
        return;
      }
      multiSelectIds = [];   // мимо группы — группу отпускаем, клик как обычно
    }
    // закреплённые изображения — единственное исключение из новой модели:
    // пока не «взведены» двойным кликом, одиночный клик их не двигает
    if (armedHandId){
      const obj = B.objects.find(o=>o.id===armedHandId);
      if (obj && obj.locked){
        const role = hitTestHandles(obj, pt);
        if (role){ pushUndo({ ids: [obj.id] }); dragMode='handle'; dragHandleRole=role; dragObjId=obj.id; return; }
        if (hitTestObject(obj, pt, 8/cam.zoom)){
          pushUndo({ ids: [obj.id] }); dragMode='move'; dragObjId=obj.id; dragStart=pt; dragOrig=clonePts(obj); return;
        }
        // клик мимо взведённой картинки — снимаем взвод, обрабатываем клик как обычный ниже
      }
      armedHandId = null;
    }

    // объект в режиме «редактирования» (вошли двойным кликом) — сначала
    // ручки (изменение формы/размера), затем тело (просто подвинуть, не
    // выходя из режима редактирования)
    if (selectedId){
      const obj = B.objects.find(o=>o.id===selectedId);
      if (obj){
        const role = hitTestHandles(obj, pt);
        if (role){ pushUndo({ ids: [obj.id] }); dragMode='handle'; dragHandleRole=role; dragObjId=obj.id; return; }
        if (hitTestObject(obj, pt, 8/cam.zoom)){
          pushUndo({ ids: [obj.id] }); dragMode='move'; dragObjId=obj.id; dragStart=pt; dragOrig=clonePts(obj); return;
        }
      }
      // клик мимо объекта редактирования — выходим из режима, обрабатываем клик как обычный ниже
      selectedId = null;
    }

    // любой другой объект под курсором — одиночный клик+протяжка двигает
    // его сразу, без взвода (кроме закреплённых изображений — им взвод нужен)
    const HC = sceneHitCandidates(pt, 8/cam.zoom);
    for (let i=HC.length-1;i>=0;i--){
      const obj = HC[i];
      if (hitTestObject(obj, pt, 8/cam.zoom)){
        if (obj.type === 'image' && obj.locked){
          armedHandId = obj.id; selectedId = obj.id;
          raiseTaskCard(obj.id);   // задание внахлёст — наверх
          scheduleRedraw();
          return;
        }
        if (obj.type === 'table' && B.kind !== 'deck'){
          selectedId = obj.id;
          scheduleRedraw();
        }
        pushUndo({ ids: [obj.id] }); dragMode='move'; dragObjId=obj.id; dragStart=pt; dragOrig=clonePts(obj);
        return;
      }
    }

    // мимо всех объектов — панорамирование, как и раньше
    requestFrame();   // выделение снимается только в живом слое
    dragMode='pan'; panStart={x:e.clientX,y:e.clientY}; camStart={x:cam.x,y:cam.y}; canvas.style.cursor='grabbing'; return;
  }

  if (tool === 'select'){
    // Промпт №22: ⌘ на Mac, Ctrl на Windows (и Shift — по привычке из других
    // редакторов, в том числе нашего конспекта) — выделение «как в Finder»:
    // щелчок добавляет объект к выделенному или убирает его, соседей не
    // трогая; обводка мимо объектов ДОБАВЛЯЕТ попавшее к уже выделенному.
    // Проверяется раньше всего остального: иначе щелчок по участнику группы
    // начал бы её перетаскивать, а щелчок мимо — сбросил бы выделение
    if (e.metaKey || e.ctrlKey || e.shiftKey){
      const HC = sceneHitCandidates(pt, 8/cam.zoom);
      for (let i=HC.length-1;i>=0;i--){
        if (hitTestObject(HC[i], pt, 8/cam.zoom)){ toggleInSelection(HC[i]); return; }
      }
      startSelectGesture(pt, currentSelectionIds());
      return;
    }
    // групповое выделение (рамкой или через «Объединить в группу») — клик по
    // любому из его участников двигает всю группу разом.
    // Верхний объект под курсором: если это невыделенный объект поверх
    // выделенного (штрих на картинке), тащить выделенное нельзя — щелчок
    // выделит этот штрих, протяжка начнёт обводку
    let clickHit = null;
    const HC = sceneHitCandidates(pt, 8/cam.zoom);
    for (let i=HC.length-1;i>=0;i--){
      if (hitTestObject(HC[i], pt, 8/cam.zoom)){ clickHit = HC[i]; break; }
    }
    const selNow = currentSelectionIds();
    const topIsOther = !!(clickHit && !selNow.includes(clickHit.id));
    if (multiSelectIds.length && !topIsOther){
      for (const gid of multiSelectIds){
        const gobj = B.objects.find(o=>o.id===gid);
        if (gobj && hitTestObject(gobj, pt, 8/cam.zoom)){
          pushUndo({ ids: multiSelectIds.slice() });
          dragMode='multimove'; dragGroupIds = multiSelectIds.slice(); dragStart = pt;
          dragOrigMap = {};
          dragGroupIds.forEach(id => { const o=B.objects.find(x=>x.id===id); if (o) dragOrigMap[id]=clonePts(o); });
          return;
        }
      }
      multiSelectIds = []; // клик мимо всех участников — снимаем групповое выделение
    }
    if (selectedId){
      const obj = B.objects.find(o=>o.id===selectedId);
      if (obj){
        const role = hitTestHandles(obj, pt);
        if (role){ pushUndo({ ids: [obj.id] }); dragMode='handle'; dragHandleRole=role; dragObjId=obj.id; return; }
        // уже выделенный объект тащится за тело
        if (!topIsOther && hitTestObject(obj, pt, 8/cam.zoom)){
          pushUndo({ ids: [obj.id] });
          dragMode='move'; dragObjId=obj.id; dragStart=pt; dragOrig=clonePts(obj);
          updateContextMenu(); scheduleRedraw();
          return;
        }
      }
    }
    // Невыделенный объект под курсором НЕ хватается: нажатие на нём
    // начинает рамку/лассо, как на пустом месте. Иначе на доске, где поверх
    // картинки лежат штрихи, обвести нужное было нельзя — жест цеплял
    // картинку и тащил её. Простой щелчок без протяжки выделяет верхний
    // объект под курсором (см. selectClickHit в pointerup); тащить можно
    // только уже выделенное
    selectedId = null; multiSelectIds = [];
    startSelectGesture(pt, []);
    selectClickHit = clickHit ? { id: clickHit.id, sx: e.clientX, sy: e.clientY } : null;
    return;
  }

  if (tool === 'text'){
    if (textEditSession) return; // поле уже открыто — этот клик его закроет через blur, сам по себе новый текст не начинает
    // Промпт №97: «Текст» по блоку или таблице — правка их текста, а не новая надпись поверх
    const HC = sceneHitCandidates(pt, 8/cam.zoom);
    if (typeof bxOpenEditor === 'function'){
      for (let i=HC.length-1;i>=0;i--){
        const o = HC[i];
        if ((o.type === 'box' || o.type === 'table') && hitTestObject(o, pt, 8/cam.zoom)){ selectedId = o.id; bxOpenEditor(o, pt); return; }
      }
    }
    let hitText = null;
    for (let i=HC.length-1;i>=0;i--){
      if (HC[i].type === 'text' && hitTestObject(HC[i], pt, 8/cam.zoom)){ hitText = HC[i]; break; }
    }
    if (hitText){ selectedId = hitText.id; openTextEditor(hitText, null); }
    else openTextEditor(null, maybeSnap(pt));
    return;
  }

  if (tool === 'pen'){
    pushUndo({ ids: [] });   // штрих только добавляется
    penStroke = newPenStroke(pt);
    return;
  }
  if (tool === 'eraser'){
    dragMode='erase';
    startEraseGesture(pt);
    return;
  }

  if (DRAG_SHAPE_TOOLS[tool]){
    shapeDrag = startShapeDrag(tool, pt);
    scheduleRedraw(); return;
  }
  if (tool === 'curve'){ curvePointClick(pt); scheduleRedraw(); return; }
  if (tool === 'circle'){ circleClick(pt); scheduleRedraw(); return; }
  if (tool === 'poly'){ polyClick(pt); scheduleRedraw(); return; }
  if (FIXED_COUNT[tool]){ shapeClick(tool, pt); return; }
});

canvas.addEventListener('pointermove', (e) => {
  if (!boardActive || finishedContactId === e.pointerId) return;
  if (boardContact?.pointerId === e.pointerId) boardContact = e;
  const pt = (shapeDrag || draft || curvePts || circleState || polyState)
    ? verticalDrawingPoint(eventWorld(e)) : eventWorld(e);

  if (dragMode === 'pan'){
    const dx = (e.clientX-panStart.x)/cam.zoom, dy=(e.clientY-panStart.y)/cam.zoom;
    cam.x = camStart.x - dx; cam.y = camStart.y - dy;
    clampCam();
    requestFrame(); rememberView(); return;
  }
  if (typeof bxMoveTablePreviewDrag === 'function' && bxMoveTablePreviewDrag(e, pt)) return;
  if (dragMode === 'erase'){
    // весь отрезок пути от прошлого события до этого: ластик ведут быстро,
    // и точками между событиями штрих перескакивался бы
    if (eraseGesture) eraseGestureStep(eraseGesture.last, pt);
    return;
  }
  // увели указатель от точки нажатия — это уже обводка, а не щелчок, даже
  // если петля вернулась к началу
  if (selectClickHit && (dragMode === 'marquee' || dragMode === 'lasso')
      && Math.hypot(e.clientX - selectClickHit.sx, e.clientY - selectClickHit.sy) >= 5) selectClickHit = null;
  if (dragMode === 'marquee'){ marqueeCur = pt; requestFrame(); return; }
  if (dragMode === 'lasso'){
    // точку пути берём не на каждое событие, а через 3 экранных пикселя:
    // путь выходит ровный и лёгкий для проверки попадания
    const last = lassoPts[lassoPts.length - 1];
    if (dist(last, pt) * cam.zoom >= 3){ lassoPts.push(pt); requestFrame(); }
    return;
  }
  if (dragMode === 'multimove'){
    const dx = pt.x-dragStart.x, dy = pt.y-dragStart.y;
    dragGroupIds.forEach(id => {
      const obj = B.objects.find(o=>o.id===id);
      const orig = dragOrigMap[id];
      if (obj && orig){
        obj.points = orig.points.map(p=>({x:p.x+dx,y:p.y+dy}));
        if (orig.ctrl) obj.ctrl = {x:orig.ctrl.x+dx, y:orig.ctrl.y+dy};
      }
    });
    if (verticalLayout()) verticalMoveObjects(B.objects.filter(o => dragGroupIds.includes(o.id)), false);
    // перетаскиваемое рисует живой слой (bcLiveFrom) — кеш под ним цел
    sceneMarkDirty(); requestFrame(); return;
  }
  if (dragMode === 'move'){
    const dx = pt.x-dragStart.x, dy = pt.y-dragStart.y;
    const obj = B.objects.find(o=>o.id===dragObjId);
    if (obj){
      obj.points = dragOrig.points.map(p=>({x:p.x+dx,y:p.y+dy}));
      if (dragOrig.ctrl) obj.ctrl = {x:dragOrig.ctrl.x+dx, y:dragOrig.ctrl.y+dy};
      verticalMoveObjects([obj], false);
      sceneMarkDirty(); requestFrame();
    }
    return;
  }
  if (dragMode === 'handle'){
    const obj = B.objects.find(o=>o.id===dragObjId);
    if (obj){ applyHandle(obj, dragHandleRole, pt); sceneMarkDirty(); requestFrame(); }
    return;
  }
  if (penStroke){
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    evs.forEach(ev => {
      const r = canvas.getBoundingClientRect();
      appendPenPoint(penStroke, verticalDrawingPoint(screenToWorld(ev.clientX-r.left, ev.clientY-r.top)));
    });
    // живой штрих — на живом слое поверх кеша; доска не менялась
    requestFrame(); return;
  }
  if (shapeDrag){ shapeDrag.b = maybeSnap(pt); requestFrame(); return; }
  if (draft){ draft.preview = maybeSnap(pt); requestFrame(); return; }
  if (curvePts){ curvePts.preview = maybeSnap(pt); requestFrame(); return; }
  if (circleState && circleState.r==null){ circleState.previewR = dist(circleState.center, pt); requestFrame(); return; }
  if (polyState){ polyState.preview = maybeSnap(pt); requestFrame(); return; }
  if (tool === 'hand' || tool === 'select'){
    const obj = selectedId && B.objects.find(o => o.id === selectedId);
    const role = obj?.type === 'table' ? hitTestHandles(obj, pt) : '';
    const cursor = role?.startsWith('bx-col:') ? 'col-resize' : role?.startsWith('bx-row:') ? 'row-resize' : '';
    if (cursor) canvas.style.cursor = cursor;
    else if (canvas.style.cursor === 'col-resize' || canvas.style.cursor === 'row-resize') updateCursor();
  }
});

canvas.addEventListener('pointerup', e => {
  if (boardContact?.pointerId === e.pointerId) boardContact = null;
  if (finishedContactId === e.pointerId){ finishedContactId = null; return; }
  finishBoardGesture(e);
});
function finishBoardGesture(e){
  if (!boardActive) return;
  if (typeof bxEndTablePreviewDrag === 'function' && bxEndTablePreviewDrag(e)) return;
  // «Прямая»: одно движение — зажал (первая точка уже легла в draft через
  // shapeClick при pointerdown), потянул (превью уже рисуется), отпустил —
  // вторая точка берётся прямо отсюда, без второго отдельного клика.
  // Нарочно НЕ enterEditLock() — иначе сразу после отпускания рядом
  // появлялось бы меню выделения, а нужно уметь тут же, без лишних
  // кликов, зажимать и вести следующую прямую
  if (tool === 'line' && draft && draft.type === 'line' && draft.pts.length === 1){
    const endPt = maybeSnap(verticalDrawingPoint(eventWorld(e)));
    const obj = newBase('line');
    obj.points = [draft.pts[0], endPt];
    draft = null;
    commitObject(obj);
    requestFrame();   // прямая уже дорисована в кеш (commitObject), черновик — живой слой
  }
  // Прямоугольники и плоскости рисуем подряд, правка — через «Выделение».
  if (shapeDrag){
    const sd = shapeDrag;
    sd.b = maybeSnap(verticalDrawingPoint(eventWorld(e)));
    shapeDrag = null;
    if (sd.type === 'plane'){
      const axes = drawnPlaneObjects(sd, cam.zoom);
      if (axes.length){
        recentPlane = { board: B.id, surface: 'board', group: axes[0].groupId };
        commitObjects(axes);
      }
    } else {
      const obj = shapeFromDrag(sd, cam.zoom);
      if (obj){
        commitObject(obj);
        if (sd.type !== 'rect'){ enterEditLock(obj, tool); updateContextMenu(); }
      }
    }
    requestFrame();
  }
  if (dragMode === 'handle' && taskWidthPreview.has(dragObjId)) finishTaskWidthDrag(dragObjId);
  // растянули задание за угол — это и есть выбранный масштаб для следующих
  if (dragMode === 'handle' && /^(se|sw|ne|nw)$/.test(dragHandleRole || '')) noteTaskScale(taskObjById(dragObjId));
  if (dragMode === 'handle' && typeof bxRememberTable === 'function'){
    const obj = B.objects.find(o => o.id === dragObjId);
    if (obj?.type === 'table' && B.kind !== 'deck') bxRememberTable(obj);
  }
  if (dragMode === 'move' || dragMode === 'handle' || dragMode === 'multimove'){
    if (dragMode === 'handle' && verticalLayout()){
      const obj = B.objects.find(o => o.id === dragObjId);
      if (obj) verticalMoveObjects([obj], true);
    }
    saveDB();
  }
  if (dragMode === 'pan'){
    updateCursor(); // вернуть «раскрытую руку» или курсор текущего инструмента
    if (bc.pan) bcScheduleSettle();
  }
  // щелчок (без протяжки) по объекту в «Выделении» — выделить его, а не
  // обводить: рамка нулевого размера взяла бы всех, чья рамка-bbox тут лежит
  if ((dragMode === 'marquee' || dragMode === 'lasso') && selectClickHit){
    const h = selectClickHit; selectClickHit = null;
    const obj = B.objects.find(o => o.id === h.id);
    if (obj){
      const ids = obj.groupId ? B.objects.filter(o => o.groupId === obj.groupId).map(o => o.id) : [obj.id];
      setSelectionIds(ids);
      marqueeStart = null; marqueeCur = null; marqueeBase = null; lassoPts = null; lassoBase = null;
      dragMode = null;
      updateContextMenu();
      scheduleRedraw();
    }
  }
  if (dragMode === 'marquee'){
    const x0=Math.min(marqueeStart.x,marqueeCur.x), x1=Math.max(marqueeStart.x,marqueeCur.x);
    const y0=Math.min(marqueeStart.y,marqueeCur.y), y1=Math.max(marqueeStart.y,marqueeCur.y);
    // считаем «зацепленным» любой объект, чей bbox хоть как-то пересекается с
    // рамкой — не обязательно целиком внутри неё
    // «„скорость досок“»: по индексу — он и так отдаёт только тех, чья
    // рамка пересекает прямоугольник, в порядке слоёв
    const hits = sceneQueryRect(x0, y0, x1, y1).filter(mayTouch);   // Промпт №41
    setSelectionIds((marqueeBase || []).concat(hits.map(o=>o.id)));
    marqueeStart = null; marqueeCur = null; marqueeBase = null;
    updateContextMenu(); // сразу, не дожидаясь кадра — см. комментарий в cancelDrafts()
    scheduleRedraw();
  }
  if (dragMode === 'lasso'){
    // короткий росчерк (по сути щелчок мимо) ничего не обводит — как щелчок
    // мимо в режиме рамки: обычный снимает выделение, с ⌘ оставляет прежнее
    // кандидаты — из индекса по рамке лассо: объект, захваченный больше чем
    // наполовину, рамку лассо обязательно пересекает
    let hits = [];
    if (lassoPts && lassoPts.length >= 3){
      let lx0 = Infinity, ly0 = Infinity, lx1 = -Infinity, ly1 = -Infinity;
      lassoPts.forEach(q => { lx0 = Math.min(lx0, q.x); ly0 = Math.min(ly0, q.y); lx1 = Math.max(lx1, q.x); ly1 = Math.max(ly1, q.y); });
      hits = sceneQueryRect(lx0, ly0, lx1, ly1).filter(o => mayTouch(o) && lassoCaptures(o, lassoPts));
    }
    setSelectionIds((lassoBase || []).concat(hits.map(o=>o.id)));
    lassoPts = null; lassoBase = null;
    updateContextMenu();
    scheduleRedraw();
  }
  // ластик: всё стёртое за жест — одной правкой (до сброса dragMode)
  if (dragMode === 'erase') commitEraseGesture();
  dragMode = null; dragHandleRole=null; dragObjId=null; dragGroupIds=null; dragOrigMap=null;
  if (penStroke){
    const added = [];
    if (penStroke.points.length >= 2){ B.objects.push(penStroke); added.push(penStroke); }
    if (penStroke.points.length >= 1) bumpColorUsage(penStroke.color);
    penStroke = null; saveDB();
    // «„скорость досок“»: готовый штрих дорисовывается в кеш поверх, без
    // полной перерисовки (он верхний — полная нарисовала бы его последним)
    boardCacheCommitted(added); sceneMarkDirty(); requestFrame();
  }
}
canvas.addEventListener('pointercancel', e => {
  if (boardContact?.pointerId === e.pointerId) boardContact = null;
  if (finishedContactId === e.pointerId) finishedContactId = null;
  if (typeof bxEndTablePreviewDrag === 'function' && bxEndTablePreviewDrag(e)) return;
  if (shapeDrag){ shapeDrag = null; scheduleRedraw(); }
  if (dragMode === 'pan'){
    updateCursor();
    if (bc.pan) bcScheduleSettle();
  }
  if (dragMode==='marquee'){ marqueeStart=null; marqueeCur=null; }
  if (dragMode==='lasso'){ lassoPts=null; lassoBase=null; scheduleRedraw(); }
  // прерванный жест ластика ничего не стирает (шаг 1 «„скорость досок“»)
  cancelEraseGesture();
  dragMode=null;
  if (penStroke){ penStroke=null; scheduleRedraw(); }
});

// Цель выбираем в начале щипка. При уменьшении край картинки может уйти
// из-под курсора посреди жеста — оставшиеся события всё ещё относятся к ней.
function boardPinchTarget(pt){
  if (!selectedId || multiSelectIds.length) return null;
  const tol = 6 / cam.zoom;
  const hits = sceneHitCandidates(pt, tol);
  for (let i = hits.length - 1; i >= 0; i--){
    const obj = hits[i];
    if (hitTestObject(obj, pt, tol)) return obj.id === selectedId ? obj : null;
    // У выделенной контурной фигуры щипок внутри тоже меняет размер.
    if (obj.id !== selectedId || !mayTouch(obj) || !obj.points?.length ||
        (obj.step && typeof deckAnimHidden === 'function' && deckAnimHidden(obj))) continue;
    if (['quad', 'poly', 'ellipse', 'circle'].includes(obj.type) &&
        pointInPolygon(pt, lassoOutline(obj).pts)) return obj;
  }
  return null;
}
function startBoardPinch(e){
  const obj = boardPinchTarget(eventWorld(e));
  return { board: B, selected: selectedId, obj, undoStarted: false, x: e.clientX, y: e.clientY };
}

// Одно преобразование для щипка и импорта слайда: у таблиц и блоков
// вместе с рамкой меняются шрифт, отступы, строки и границы ячеек.
function scaleBoardObject(obj, k, cx = 0, cy = 0){
  if (k === 1) return;
  const scalePoint = p => ({ ...p, x: cx + (p.x - cx) * k, y: cy + (p.y - cy) * k });
  obj.points = (obj.points || []).map(scalePoint);
  if (obj.ctrl) obj.ctrl = scalePoint(obj.ctrl);
  for (const f of ['w', 'h', 'rx', 'ry', 'r', 'boxW']){
    if (typeof obj[f] === 'number') obj[f] *= k;
  }
  if (obj.cols) obj.cols = obj.cols.map(v => v * k);
  if (obj.rows) obj.rows = obj.rows.map(v => v * k);
  if (obj.line?.w) obj.line.w *= k;
  if (obj.type === 'pen') obj.width = (obj.width || 1) * k;
  if (obj.type === 'text'){
    obj.fontSize = (obj.fontSize || 22) * k;
    measureTextObj(obj);
  }
  if (obj.axis){
    obj.axis.z = (obj.axis.z || 0) * k;
    obj.axis.step = (obj.axis.step || 24) * k;
  }
  function scaleText(t, defaultPad){
    if (!t) return;
    t.pad = (t.pad || defaultPad).map(v => v * k);
    if (t.def) t.def.sz = (t.def.sz || 24) * k;
    for (const p of t.paras || []){
      for (const f of ['ind', 'fi', 'sb', 'sa', 'lsPx', 'esz']){
        if (typeof p[f] === 'number') p[f] *= k;
      }
      for (const r of p.runs || []) r.sz = (r.sz || 24) * k;
    }
  }
  if (obj.type === 'box') scaleText(obj.text, [10, 5, 10, 5]);
  if (obj.type === 'table'){
    for (const row of obj.cells || []){
      for (const cell of row || []){
        if (!cell) continue;
        scaleText(cell.text, BX_CELL_PAD);
        for (const border of Object.values(cell.bd || {})){
          if (border?.w) border.w *= k;
        }
      }
    }
  }
}

function boardPinchFactor(obj, b, factor){
  const span = Math.max(b.maxX - b.minX, b.maxY - b.minY, obj.width || 1);
  let min = 4 / span, max = 100000 / span;
  if (obj.type === 'image'){
    min = 20 / Math.min(obj.w, obj.h);
    if (obj.css?.w){
      min = Math.max(min, TASK_MIN_S / taskScaleOf(obj));
      max = Math.min(max, TASK_MAX_S / taskScaleOf(obj));
    }
  }
  // Старая или очень узкая картинка уже может быть меньше минимума.
  // Первое движение не должно скачком увеличивать её до границы.
  return clamp(factor, Math.min(1, min), Math.max(1, max));
}
function applyBoardPinch(pinch, e, factor){
  if (!Number.isFinite(factor) || factor <= 0 || factor === 1 || !boardActive || pinch.board !== B) return;
  const obj = pinch.obj;
  if (obj){
    if (selectedId !== obj.id || !mayTouch(obj) || !B.objects.includes(obj)) return;
    const b = objectBBoxRef(obj);
    factor = boardPinchFactor(obj, b, factor);
    if (factor === 1) return;
    // Облако закрывает снимок раньше, чем тачпад завершает серию событий
    // с паузами. Следующая часть щипка тоже должна дойти до собеседника.
    if (!pinch.undoStarted || window.boardsCloudGestureIdle?.()){
      pushUndo({ ids: [obj.id] });
      pinch.undoStarted = true;
    }
    scaleBoardObject(obj, factor, (b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2);
    verticalMoveObjects([obj], true);
    noteTaskScale(obj);
    saveDB(); scheduleRedraw();
    return;
  }
  const r = canvas.getBoundingClientRect();
  const sx = e.clientX - r.left, sy = e.clientY - r.top;
  const w = screenToWorld(sx, sy);
  bcZoomGestureUntil = performance.now() + 250;
  setZoom(cam.zoom * factor, w.x, w.y, sx, sy);
}

let wheelPinch = null, wheelPinchTimer = null, safariPinch = null;
function endWheelPinch(){
  clearTimeout(wheelPinchTimer);
  wheelPinch = null;
}
function boardWheel(e){
  if (!boardActive) return;
  e.preventDefault();
  if (safariPinch) return;
  if (e.ctrlKey || e.metaKey){
    if (!wheelPinch || wheelPinch.board !== B || wheelPinch.selected !== selectedId ||
        Math.hypot(e.clientX - wheelPinch.x, e.clientY - wheelPinch.y) > 8){
      wheelPinch = startBoardPinch(e);
    }
    clearTimeout(wheelPinchTimer);
    wheelPinchTimer = setTimeout(endWheelPinch, 500);
    // Для браузеров с wheel-щипком 100 пикселей дельты соответствуют
    // единице логарифма масштаба. У колеса возможны также строки и страницы.
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? cssH : 1;
    applyBoardPinch(wheelPinch, e, Math.exp(clamp(-e.deltaY * unit * 0.01, -2, 2)));
    return;
  }
  endWheelPinch();
  if (B.kind === 'deck' && typeof deckWheel === 'function' && deckWheel(e)) return;
  bcWheelPanUntil = performance.now() + BC_SETTLE_MS;
  cam.x += e.deltaX/cam.zoom; cam.y += e.deltaY/cam.zoom;
  clampCam(); requestFrame(); rememberView();
}

// У Safari на Mac щипок приходит с общим масштабом от начала жеста.
// Один обработчик для холста и слоёв карточек сохраняет цель и над полем ответа.
function bindBoardTrackpad(el){
  el.addEventListener('wheel', boardWheel, { passive: false });
  el.addEventListener('pointerdown', endWheelPinch);
  el.addEventListener('gesturestart', e => {
    if (!boardActive || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    e.preventDefault();
    endWheelPinch();
    safariPinch = startBoardPinch(e);
    safariPinch.scale = e.scale || 1;
  }, { passive: false });
  el.addEventListener('gesturechange', e => {
    if (!safariPinch) return;
    e.preventDefault();
    if (!(e.scale > 0)) return;
    applyBoardPinch(safariPinch, e, e.scale / safariPinch.scale);
    safariPinch.scale = e.scale;
  }, { passive: false });
}
bindBoardTrackpad(canvas);
// К концу щипка курсор может оказаться за пределами исходного слоя.
window.addEventListener('gestureend', e => {
  if (safariPinch) e.preventDefault();
  safariPinch = null;
}, { passive: false, capture: true });
window.addEventListener('blur', () => { endWheelPinch(); safariPinch = null; });

/* ═══════════════════════════════════════════════════════════════════════
   КУРСОР — у каждого инструмента свой, вместо одного крестика на все;
   у пера кончик подсвечен ровно тем цветом, которым сейчас рисуем
   ═══════════════════════════════════════════════════════════════════════ */
function svgCursorUrl(svg, hx, hy, fallback){
  const encoded = encodeURIComponent(svg);
  return `url("data:image/svg+xml,${encoded}") ${hx} ${hy}, ${fallback}`;
}
function penCursorCSS(){
  const ink = resolveColor(curColorTok);
  // изящная тонкая ручка-«паркер» вместо карандаша: тоньше и чуть длиннее,
  // тёмный лаковый корпус с золотым ободком и клипсой; носик подкрашен в
  // текущий цвет чернил, чтобы было видно, каким цветом рисуем. Белый ореол
  // вокруг всей фигуры держит её читаемой на любом фоне листа (свет/тьма).
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 34 34">
    <g transform="rotate(40 17 18)">
      <rect x="15.3" y="5" width="3.4" height="17" rx="1.7" fill="white" stroke="white" stroke-width="4"/>
      <polygon points="15.3,22 18.7,22 17,31" fill="white" stroke="white" stroke-width="4" stroke-linejoin="round"/>
      <polygon points="18.7,6.2 20.3,7 20.3,12.6 18.7,13.2" fill="white" stroke="white" stroke-width="3"/>
      <rect x="15.3" y="5" width="3.4" height="17" rx="1.7" fill="#22222a" stroke="#0c0c10" stroke-width="1"/>
      <rect x="15.9" y="6.4" width="0.7" height="13" rx="0.35" fill="#ffffff" opacity=".22"/>
      <rect x="15.3" y="19" width="3.4" height="1.5" fill="#dcb24a" stroke="#a9821f" stroke-width=".3"/>
      <polygon points="18.7,6.2 20.3,7 20.3,12.6 18.7,13.2" fill="#3c3c44" stroke="#0c0c10" stroke-width="0.8"/>
      <polygon points="15.3,22 18.7,22 17,31" fill="${ink}" stroke="#0c0c10" stroke-width="1" stroke-linejoin="round"/>
      <line x1="17" y1="24.5" x2="17" y2="30" stroke="#0c0c10" stroke-width="0.6"/>
    </g>
  </svg>`;
  return svgCursorUrl(svg, 9, 28, 'crosshair');
}
function updateCursor(){
  if (!canvas) return;
  if (tool === 'pen') canvas.style.cursor = penCursorCSS();
  else if (tool === 'eraser') canvas.style.cursor = 'none';   // Промпт №22: вместо значка — кольцо размера ластика (#bdEraserRing)
  else if (tool === 'hand') canvas.style.cursor = 'grab';
  else if (tool === 'select') canvas.style.cursor = 'default';
  else if (tool === 'text') canvas.style.cursor = 'text';
  else canvas.style.cursor = 'crosshair';
}

/* ═══════════════════════════════════════════════════════════════════════
   ПАНЕЛЬ ИНСТРУМЕНТОВ
   ═══════════════════════════════════════════════════════════════════════ */
const optbar = document.getElementById('bdOptbar');
optbar.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
const extraTools = document.getElementById('bdExtraTools');
const extraToolsToggle = document.getElementById('bdExtraToolsToggle');
const lineAxisTool = document.getElementById('lineAxisTool');
function syncDrawingToolPrefsUI(){
  document.getElementById('widthVal').textContent = curWidth;
  document.getElementById('fontSizeVal').textContent = curFontSize;
  document.getElementById('bdRadiusInput').value = radiusSetting ?? '';
  const toggles = { toggleDash: curDash, toggleFill: curFill, toggleSnap: curSnap,
    toggleOpacity: curOpacity, toggleArrowEnd: curArrowEnd, toggleArrowBoth: curArrowBoth };
  for (const [id, on] of Object.entries(toggles)){
    const btn = document.getElementById(id);
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', String(on));
  }
}
const TOOLS_WITH_OPTS = ['pen','line','axis','plane','pivot','curve','quad','poly','ellipse','circle','angle','text'];

function layoutExtraTools(){
  if (!extraTools.matches(':popover-open')) return;
  const button = extraToolsToggle.getBoundingClientRect();
  const dock = dockEl.getBoundingClientRect();
  const options = optbar.getBoundingClientRect();
  const width = extraTools.offsetWidth, height = extraTools.offsetHeight;
  const gap = 8, maxX = window.innerWidth - width - gap;
  let x = clamp(button.left + (button.width - width) / 2, gap, maxX);
  let y = dock.top - height - gap;
  if (dockPos === 'bottom'){
    if (options.width && x < options.right && x + width > options.left) y = options.top - height - gap;
  } else {
    x = dockPos === 'left' ? Math.max(dock.right, options.right) + gap
      : Math.min(dock.left, options.width ? options.left : dock.left) - width - gap;
    y = button.top + (button.height - height) / 2;
  }
  extraTools.style.left = clamp(x, gap, maxX) + 'px';
  extraTools.style.top = clamp(y, gap, window.innerHeight - height - gap) + 'px';
}
extraTools.addEventListener('toggle', () => {
  const open = extraTools.matches(':popover-open');
  extraToolsToggle.setAttribute('aria-expanded', String(open));
  if (open) layoutExtraTools();
});
lineAxisTool.addEventListener('click', (e) => {
  extraTools.querySelector('[data-tool="axis"]').click();
  if (!e.detail) document.getElementById('axisCellsPlus').focus();
});
document.getElementById('bdInsertTable').addEventListener('click', () => {
  extraTools.hidePopover();
  if (!B || !boardActive || !mayDraw()) return;
  lastActiveSurface = 'board';
  if (B.kind === 'deck'){ deckInsertAt('table'); return; }
  bxStartTablePreview();
});
document.querySelectorAll('.bd-tool[data-tool]').forEach(btn => {
  btn.addEventListener('click', () => {
    extraTools.hidePopover();
    // Промпт №22: повторное нажатие на уже включённое «Выделение» (или
    // клавиша 2) переключает рамку и лассо — не надо тянуться к панели
    if (tool === 'select' && btn.dataset.tool === 'select'){
      setSelectMode(selectMode === 'lasso' ? 'rect' : 'lasso');
      return;
    }
    // если сейчас рисуется незавершённая кривая (или многоугольник) и
    // снова жмут на ту же кнопку инструмента — это способ ЗАКОНЧИТЬ её
    // на последней точке (как двойной клик или Enter), а не бросить черновик
    if (tool === 'curve' && btn.dataset.tool === 'curve' && curvePts && curvePts.pts.length >= 2){
      finishCurve();
    } else if (tool === 'poly' && btn.dataset.tool === 'poly' && polyState && polyState.pts.length >= 3){
      finishPoly();
    }
    // тот же повторный клик может завершать и незаконченную фигуру в
    // заметках справочной панели — набор инструментов общий на оба холста
    if (tool === 'curve' && btn.dataset.tool === 'curve' && rfCurvePts && rfCurvePts.pts.length >= 2){
      rfFinishCurve();
    } else if (tool === 'poly' && btn.dataset.tool === 'poly' && rfPolyState && rfPolyState.pts.length >= 3){
      rfFinishPoly();
    }
    if (textEditSession) confirmTextEditor(); // Подтверждаем с настройками текста до смены инструмента.
    tool = btn.dataset.tool;
    // «Рука» и «Выделение» не рисуют, но из них можно вставить готовую фигуру.
    if (TOOLS_WITH_OPTS.includes(tool)) restoreBoardToolPrefs(tool);
    cancelDrafts(); // уже снимает editLock/черновики доски
    rfCancelDrafts(); // и черновики заметок — оба холста используют один и тот же инструмент
    if (tool !== 'select' && tool !== 'hand'){ selectedId = null; multiSelectIds = []; rfSelectedId = null; rfMultiSelectIds = []; }
    updateContextMenu(); // синхронно, не дожидаясь кадра — иначе меню на миг перехватывает клик по холсту под ним
    document.querySelectorAll('.bd-tool[data-tool]').forEach(b=>b.classList.toggle('active', b===btn));
    applyOptbarForTool();
    renderSwatches();
    rfUpdateCursor();
  });
});
// обычное состояние доп. панели инструментов — набор полей/переключателей
// зависит от выбранного ИНСТРУМЕНТА. Вынесено отдельной функцией, чтобы её
// же можно было позвать при ЗАКРЫТИИ панели редактирования текста (та
// показывается не по инструменту, а по факту открытой сессии редактирования
// — см. openTextEditToolbar/closeTextEditToolbar ниже)
function applyOptbarForTool(){
  // Промпт №22: у «Выделения» и «Ластика» своя короткая панель — только их
  // режимы (и размер ластика); цвет, толщина и прочее им ни к чему
  const modeOnly = (tool === 'select' || tool === 'eraser');
  optbar.classList.toggle('open', TOOLS_WITH_OPTS.includes(tool) || modeOnly);
  optbar.classList.toggle('mode-only', modeOnly);
  document.getElementById('bdSelectModes').classList.toggle('show', tool === 'select');
  document.getElementById('bdEraserOpts').classList.toggle('show', tool === 'eraser');
  if (tool !== 'eraser' && eraserRing) eraserRing.classList.remove('show');
  optbar.classList.remove('text-editing');
  const axisTool = (tool === 'axis' || tool === 'plane');
  extraToolsToggle.classList.toggle('active', axisTool);
  // Промпт №69: паттерны — только у «Ручки»
  document.getElementById('bdPatterns').classList.toggle('open', tool === 'pen');
  document.getElementById('bdRadiusField').style.display = (tool==='circle') ? 'flex' : 'none';
  const arrowDisplay = (tool==='line') ? 'flex' : 'none';
  document.getElementById('toggleArrowEnd').style.display = arrowDisplay;
  document.getElementById('toggleArrowBoth').style.display = arrowDisplay;
  lineAxisTool.style.display = arrowDisplay;
  const axisDisplay = axisTool ? 'flex' : 'none';
  document.getElementById('bdAxisField').style.display = axisDisplay;
  document.getElementById('toggleAxisNums').style.display = tool === 'axis' ? 'flex' : 'none';
  syncAxisOptsUI();
  const isTextTool = (tool === 'text');
  document.getElementById('bdFontSizeField').style.display = isTextTool ? 'flex' : 'none';
  document.querySelector('.bd-width').style.display = isTextTool ? 'none' : 'flex';
  document.getElementById('toggleDash').style.display = isTextTool ? 'none' : '';
  document.getElementById('toggleFill').style.display = isTextTool || ['pen','line','pivot','axis','plane'].includes(tool) ? 'none' : '';
  syncDrawingToolPrefsUI();
  layoutOptbar();
  layoutRefPanel();
}
// состояние доп. панели ПОКА АКТИВНА сессия редактирования текста — полная
// панель форматирования (f(x), Ж/К/Ч/З, Aa+размер, цвет текста/фона,
// замок), НАД основным доком, независимо от того, каким инструментом
// («рука» через двойной клик или «текст») редактирование было открыто
function openTextEditToolbar(){
  optbar.classList.add('open');
  optbar.classList.remove('mode-only');   // правка текста, открытая «Выделением», — полная панель форматирования
  optbar.classList.add('text-editing');
  document.getElementById('bdPatterns').classList.remove('open');
  document.getElementById('bdFontSizeField').style.display = 'flex';
  document.querySelector('.bd-width').style.display = 'none';
  document.getElementById('toggleDash').style.display = 'none';
  document.getElementById('toggleFill').style.display = 'none';
  document.getElementById('bdRadiusField').style.display = 'none';
  document.getElementById('toggleArrowEnd').style.display = 'none';
  document.getElementById('toggleArrowBoth').style.display = 'none';
  lineAxisTool.style.display = 'none';
  document.getElementById('bdAxisField').style.display = 'none';
  document.getElementById('toggleAxisNums').style.display = 'none';
  document.getElementById('bdPlaneLabels').style.display = 'none';
  optbar.classList.remove('plane-selection', 'plane-label-options');
  document.getElementById('fontSizeVal').textContent = (textEditSession && textEditSession.fontSize) || curFontSize;
  layoutOptbar();
  layoutRefPanel();
  renderSwatches();
  renderBgSwatches();
  updateTextFmtButtons();
}
function closeTextEditToolbar(){
  applyOptbarForTool();
  renderSwatches();
}

/* ── Промпт №22: режимы «Выделения» на панели ── */
const SELECT_ICON_RECT = (document.querySelector('.bd-tool[data-tool="select"] svg') || {}).outerHTML || '';
const SELECT_ICON_LASSO = '<svg viewBox="0 0 24 24" fill="none"><path d="M12.6 3.6c4.7 0 8.2 2.3 8.2 5.3s-3.5 5.3-8.2 5.3c-1.5 0-2.9-.2-4.1-.7-2.4-.9-4.1-2.6-4.1-4.6 0-3 3.5-5.3 8.2-5.3Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 13.5c-1.9 1.3-2 3.3-.5 4.3 1.2.8 1.4 2 .7 3.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle class="ac" cx="8.5" cy="13.5" r="1.6"/></svg>';
function setSelectMode(m){
  selectMode = (m === 'lasso') ? 'lasso' : 'rect';
  try { localStorage.setItem('boardsSelectMode', selectMode); } catch (e) {}
  // обводку, которую ведут прямо сейчас, не переделываем на ходу
  syncSelectModesUI();
}
function syncSelectModesUI(){
  document.querySelectorAll('#bdSelectModes [data-sel-mode]').forEach(b => b.classList.toggle('on', b.dataset.selMode === selectMode));
  const btn = document.querySelector('.bd-tool[data-tool="select"]');
  if (!btn) return;
  // значок кнопки в доке показывает режим — видно, не открывая панель
  const svg = btn.querySelector('svg');
  const want = selectMode === 'lasso' ? SELECT_ICON_LASSO : SELECT_ICON_RECT;
  if (svg && btn.dataset.selMode !== selectMode){ svg.outerHTML = want; btn.dataset.selMode = selectMode; }
  btn.title = selectMode === 'lasso'
    ? 'Выделение: лассо (2) — обведите нужное; ⌘/Ctrl+щелчок — добавить или убрать объект'
    : 'Выделение: рамка (2) — зажмите и тяните; ⌘/Ctrl+щелчок — добавить или убрать объект';
}
document.querySelectorAll('#bdSelectModes [data-sel-mode]').forEach(b => {
  b.addEventListener('click', () => setSelectMode(b.dataset.selMode));
});
document.querySelectorAll('#bdEraserOpts [data-eraser-mode]').forEach(b => {
  b.addEventListener('click', () => setEraserMode(b.dataset.eraserMode));
});
document.getElementById('eraserMinus').addEventListener('click', () => stepEraserSize(-1));
document.getElementById('eraserPlus').addEventListener('click', () => stepEraserSize(+1));
syncSelectModesUI();
syncEraserOptsUI();
trackEraserRing(canvas);

/* ═══════════════════════════════════════════════════════════════════════
   ПОЛОЖЕНИЕ И РАЗМЕР ПАНЕЛИ ИНСТРУМЕНТОВ — можно перетащить целиком к
   низу/левому/правому краю экрана за ручку-«гриппер» с любого конца панели
   (слева или справа, у боковой — сверху или снизу; промпт №9),
   и подстроить размер иконок, потянув за границу панели (как у Dock в
   macOS). Настройка общая для всех досок (это предпочтение по интерфейсу,
   а не данные конкретной доски) — хранится в localStorage, как тема.
   Когда панель уходит влево, левая колонка (экспорт/зум/PDF/фуллскрин)
   переезжает наверх, чтобы не перекрываться с ней.
   ═══════════════════════════════════════════════════════════════════════ */
const dockEl = document.getElementById('bdDock');
const dockGrip = document.getElementById('bdDockGrip');
const dockResizeHandle = document.getElementById('bdDockResize');
const railEl = document.getElementById('bdRail');
let dockPos = 'bottom', dockOffset = 0, dockScale = 1;
try {
  dockPos = localStorage.getItem('boardsDockPos') || 'bottom';
  dockOffset = parseFloat(localStorage.getItem('boardsDockOffset')) || 0;
  dockScale = clamp(parseFloat(localStorage.getItem('boardsDockScale')) || 1, 0.7, 1.6);
} catch(e){}
function saveDockPrefs(){
  try {
    localStorage.setItem('boardsDockPos', dockPos);
    localStorage.setItem('boardsDockOffset', String(dockOffset));
    localStorage.setItem('boardsDockScale', String(dockScale));
  } catch(e){}
}
/* Промпт №69: панель паттернов — левее дока. Места перебираются по
   порядку, берётся первое, где панель целиком на экране и не наезжает ни на
   док, ни на оптбар, ни на левую колонку. Док внизу: слева от него на той же
   высоте; не влезает (узкий экран, док во всю ширину) — над доком у его
   левого края, выше оптбара; дальше — справа от дока. Док сбоку: столбиком
   над доком или под ним; если док во всю высоту — рядом с ним у верхнего
   или нижнего края, а если там оптбар — сразу за оптбаром */
function layoutPatterns(){
  const el = document.getElementById('bdPatterns');
  if (!el || !el.classList.contains('open')) return;
  el.style.setProperty('--dock-scale', dockScale);
  const d = dockEl.getBoundingClientRect();
  const vertical = dockPos !== 'bottom';
  el.classList.toggle('vertical', vertical);
  const pw = el.offsetWidth, ph = el.offsetHeight;
  const W = window.innerWidth, H = window.innerHeight, G = 10;
  const ob = optbar.classList.contains('open') ? optbar.getBoundingClientRect() : null;
  const rail = document.getElementById('bdRail');
  const rr = rail ? rail.getBoundingClientRect() : null;
  const blocks = [d].concat(ob && ob.width ? [ob] : [], rr && rr.width ? [rr] : []);
  const cands = [];
  if (!vertical){
    cands.push([d.left - G - pw, d.top + d.height/2 - ph/2]);
    cands.push([d.left, Math.min(ob ? ob.top : d.top, d.top) - G - ph]);
    cands.push([d.right + G, d.top + d.height/2 - ph/2]);
  } else {
    const side = dockPos === 'left' ? d.right + G : d.left - G - pw;
    cands.push([d.left + d.width/2 - pw/2, d.top - G - ph]);
    cands.push([d.left + d.width/2 - pw/2, d.bottom + G]);
    cands.push([side, d.top]);
    cands.push([side, d.bottom - ph]);
    // оптбар сбоку от дока высокий и занимает середину — тогда за ним
    if (ob && ob.width){
      const beyond = dockPos === 'left' ? ob.right + G : ob.left - G - pw;
      cands.push([beyond, ob.top], [beyond, d.top]);
    }
  }
  const fits = ([x, y]) => x >= 4 + boardInset && y >= 4 && x + pw <= W - 4 && y + ph <= H - 4
    && blocks.every(b => x + pw <= b.left || x >= b.right || y + ph <= b.top || y >= b.bottom);
  const best = cands.find(fits) || cands[0];
  el.style.left = Math.round(clamp(best[0], 4, Math.max(4, W - pw - 4))) + 'px';
  el.style.top = Math.round(clamp(best[1], 4, Math.max(4, H - ph - 4))) + 'px';
}
function layoutOptbar(){
  layoutPatterns();
  if (!optbar.classList.contains('open')) return;
  if (dockPos === 'bottom'){
    optbar.classList.remove('side');
    optbar.style.left = `calc(50% + ${dockOffset}px)`; optbar.style.right = '';
    // отступ от дока считаем по его текущей, уже отмасштабированной высоте
    // (getBoundingClientRect), а не фиксированным числом — иначе при более
    // крупном доке панели наезжали друг на друга, а при мелком расходились
    const dockRect = dockEl.getBoundingClientRect();
    optbar.style.top = ''; optbar.style.bottom = (window.innerHeight - dockRect.top + 10) + 'px';
    optbar.style.transform = 'translateX(-50%)';
  } else {
    optbar.classList.add('side');
    const r = dockEl.getBoundingClientRect();
    optbar.style.bottom = ''; optbar.style.transform = 'translateY(-50%)';
    optbar.style.top = clamp(r.top + r.height/2, 90, window.innerHeight - 90) + 'px';
    if (dockPos === 'left'){ optbar.style.left = (r.right + 10) + 'px'; optbar.style.right = ''; }
    else { optbar.style.right = (window.innerWidth - r.left + 10) + 'px'; optbar.style.left = ''; }
  }
  layoutPatterns();
}
function applyDockLayout(){
  dockEl.classList.remove('pos-bottom','pos-left','pos-right');
  dockEl.classList.add('pos-' + dockPos);
  dockEl.style.setProperty('--dock-offset', dockOffset + 'px');
  dockEl.style.setProperty('--dock-scale', dockScale);
  // доп. панель (цвета/толщина/скругление) — отдельный от дока элемент,
  // css-переменная дока до неё не достаёт («--dock-scale» не наследуется
  // между соседями), поэтому дублируем её сюда явно
  optbar.style.setProperty('--dock-scale', dockScale);
  railEl.style.setProperty('--dock-scale', dockScale);
  railEl.classList.remove('pos-left','pos-top');
  // у презентации (промпт №85б) таблетка всегда в верхней строке: слева
  // от слайда стоит лента миниатюр
  railEl.classList.add(dockPos === 'left' || (B && B.kind === 'deck') ? 'pos-top' : 'pos-left');
  // сохранённое смещение могло остаться от другого края или другого окна —
  // подрезаем, чтобы панель не открылась наполовину за экраном
  clampDockOffset();
  layoutOptbar();
  layoutRefPanel();
}
window.addEventListener('resize', () => { clampDockOffset(); layoutOptbar(); layoutRefPanel(); layoutExtraTools(); });

/* ── Промпт №9: перемещение дока без перескока ──
   Раньше смещение считалось как «курсор минус середина экрана», и в первый
   же миг перетаскивания середина панели прыгала под курсор. Теперь в момент
   нажатия запоминаем, в какой точке ручки её схватили (доля по ширине и
   высоте самой ручки), и на каждом шаге ставим панель так, чтобы эта же
   точка той же ручки оказалась под курсором. Доля, а не пиксели, — потому
   что при переезде к боковому краю ручка меняет форму (была столбиком —
   стала полоской), и точку нужно перенести на новую форму.
   Ручек три: три точки у начала дока, три точки у конца и прямоугольничек
   размера в режиме «вдоль края». Вдоль нижнего края панель едет по
   горизонтали, вдоль бокового — по вертикали; поперёк края её держит CSS. */
const dockGripEnd = document.getElementById('bdDockGripEnd');
// порог «сделал движение к стене» (см. moveDockTo)
const DOCK_SNAP_MIN = 8;
// сколько пикселей движения смотрим, прежде чем решить, что делает тяга за
// прямоугольничек — размер или перемещение
const DOCK_AXIS_LOCK = 5;
let dockDrag = null;

/* Пределы смещения: панель целиком на экране и не залезает под соседние
   неподвижные кнопки. Без второго условия панель, доведённая за правые три
   точки до правого края, уезжала под кнопку справочных материалов в углу
   (та выше по слоям) — и правую ручку уже было не схватить; сбоку так же
   мешают верхняя полоса, тема и колонка инструментов. Препятствием считаем
   только то, что лежит в той же полосе, что и док (для нижнего — по
   высоте, для бокового — по ширине), а сторону стенки — по тому, в какой
   половине экрана препятствие.
   «Естественное» положение (смещение 0) берём из текущего прямоугольника
   минус текущее смещение, а не пересчитываем CSS-формулу руками: в ней
   участвует ширина боковой панели тренажёров, и любая её правка тихо
   разошлась бы с этим кодом */
function dockObstacles(){
  const els = [document.getElementById('bdName')?.closest('.bd-topbar'), railEl,
    document.getElementById('bdRefToggle'),
    // кнопка «⋯» меню (boards.html). Саму кнопку темы — только если меню
    // нет: в меню она спрятана в закрытом списке, но место под него в
    // разметке занимает, и док справа упирался бы в невидимые кнопки
    document.getElementById('lgMenuToggle') || document.getElementById('themeToggle')];
  return els.filter(Boolean).map(el => el.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0);
}
function dockOffsetRange(){
  const r = dockEl.getBoundingClientRect(), M = 8, G = 8;
  const W = window.innerWidth, H = window.innerHeight;
  const bottom = dockPos === 'bottom';
  const size = bottom ? r.width : r.height;
  const base = bottom ? r.left + r.width/2 - dockOffset : r.top + r.height/2 - dockOffset;
  const screenA = bottom ? boardInset + M : M, screenZ = bottom ? W - M : H - M;
  let a = screenA, z = screenZ;
  dockObstacles().forEach(o => {
    if (bottom ? (o.bottom <= r.top || o.top >= r.bottom) : (o.right <= r.left || o.left >= r.right)) return;
    if (bottom) { if (o.left + o.width/2 < W/2) a = Math.max(a, o.right + G); else z = Math.min(z, o.left - G); }
    else { if (o.top + o.height/2 < H/2) a = Math.max(a, o.bottom + G); else z = Math.min(z, o.top - G); }
  });
  // между кнопками панель не помещается (узкий экран) — тогда важнее, чтобы
  // она целиком была на экране: соседей она перекроет и так, где бы ни стояла
  if (z - a < size){ a = screenA; z = screenZ; }
  const lo = a + size/2 - base, hi = z - size/2 - base;
  // шире самого экрана — посередине, без дёрганья к краю
  return lo <= hi ? [lo, hi] : [(lo + hi)/2, (lo + hi)/2];
}
function setDockOffset(v){
  // доска ещё не на экране (список досок) — у дока нулевой прямоугольник,
  // и пределы по нему вышли бы мусорные: сдвинули бы сохранённое смещение
  const r = dockEl.getBoundingClientRect();
  if (!r.width && !r.height){ dockOffset = v; dockEl.style.setProperty('--dock-offset', v + 'px'); return; }
  const [lo, hi] = dockOffsetRange();
  dockOffset = clamp(v, lo, hi);
  dockEl.style.setProperty('--dock-offset', dockOffset + 'px');
}
function clampDockOffset(){ setDockOffset(dockOffset); }

function beginDockMove(handle, e){
  const hr = handle.getBoundingClientRect();
  dockDrag = {
    handle, x0: e.clientX, y0: e.clientY,
    fx: hr.width ? clamp((e.clientX - hr.left) / hr.width, 0, 1) : 0.5,
    fy: hr.height ? clamp((e.clientY - hr.top) / hr.height, 0, 1) : 0.5,
  };
}
function moveDockTo(e){
  const W = window.innerWidth, EDGE = 110, x = e.clientX;
  const grabX = () => { const hr = dockDrag.handle.getBoundingClientRect(); return hr.left + dockDrag.fx * hr.width; };
  const grabY = () => { const hr = dockDrag.handle.getBoundingClientRect(); return hr.top + dockDrag.fy * hr.height; };
  let newPos = dockPos;
  if (dockPos === 'bottom'){
    const want = dockOffset + (x - grabX());
    const [lo, hi] = dockOffsetRange();
    /* К боковому краю — только когда панель уже упёрлась в стенку и её
       продолжают туда давить: курсор у края, дальше, чем панель может
       пойти, и сдвинут к краю от точки захвата. Раньше хватало «курсор ближе
       110 px к краю», но с ручкой у правого конца курсор оказывается там,
       когда панель ещё далеко от края, — её было бы не довести до края по
       низу. А без порога DOCK_SNAP_MIN прижатую к краю панель перебрасывало
       вбок от дрожания руки в момент захвата. */
    if (x < EDGE && want < lo - 0.5 && x <= dockDrag.x0 - DOCK_SNAP_MIN) newPos = 'left';
    else if (x > W - EDGE && want > hi + 0.5 && x >= dockDrag.x0 + DOCK_SNAP_MIN) newPos = 'right';
    else { setDockOffset(want); layoutOptbar(); return; }
  } else if (x >= EDGE && x <= W - EDGE){
    newPos = 'bottom';
  }
  if (newPos !== dockPos){ dockPos = newPos; applyDockLayout(); }
  // после смены края ручка на новом месте и другой формы — ставим панель
  // так, чтобы та же доля ручки снова была под курсором
  if (dockPos === 'bottom') setDockOffset(dockOffset + (x - grabX()));
  else setDockOffset(dockOffset + (e.clientY - grabY()));
  layoutOptbar();
}
function endDockMove(){ if (dockDrag){ dockDrag = null; saveDockPrefs(); } }

[dockGrip, dockGripEnd].forEach(grip => {
  grip.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    grip.setPointerCapture(e.pointerId);
    beginDockMove(grip, e);
  });
  grip.addEventListener('pointermove', (e) => { if (dockDrag && dockDrag.handle === grip) moveDockTo(e); });
  grip.addEventListener('pointerup', endDockMove);
  grip.addEventListener('pointercancel', endDockMove);
});

/* ── прямоугольничек: поперёк края — масштаб иконок, как у Dock в macOS;
   вдоль края — перемещение, как за три точки. Что именно — решают первые
   DOCK_AXIS_LOCK пикселей движения, и до отпускания режим не меняется:
   иначе тяга «вверх и чуть вбок» то росла бы, то ехала. У нижнего дока
   поперёк — это вверх-вниз, у бокового — влево-вправо (прямоугольничек там
   стоит на внутреннем ребре, и размер по-прежнему тянется от ребра). */
let dockResizeStart = null;
dockResizeHandle.addEventListener('pointerdown', (e) => {
  e.preventDefault(); e.stopPropagation();
  dockResizeHandle.setPointerCapture(e.pointerId);
  dockResizeStart = { x:e.clientX, y:e.clientY, scale:dockScale, mode:null, down:e };
});
dockResizeHandle.addEventListener('pointermove', (e) => {
  if (!dockResizeStart) return;
  const st = dockResizeStart;
  if (!st.mode){
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (Math.hypot(dx, dy) < DOCK_AXIS_LOCK) return;
    const across = dockPos === 'bottom' ? Math.abs(dy) : Math.abs(dx);
    const along = dockPos === 'bottom' ? Math.abs(dx) : Math.abs(dy);
    // ничья — в пользу размера: это исходное назначение прямоугольничка
    st.mode = along > across ? 'move' : 'resize';
    if (st.mode === 'move'){
      // точку захвата берём по месту НАЖАТИЯ, а не по месту решения: панель
      // догоняет эти несколько пикселей и дальше идёт ровно за точкой захвата
      beginDockMove(dockResizeHandle, st.down);
      dockResizeHandle.classList.add('moving');
    }
  }
  if (st.mode === 'move'){ moveDockTo(e); return; }
  let delta;
  if (dockPos === 'bottom') delta = st.y - e.clientY; // тянешь вверх от нижней границы — крупнее
  else if (dockPos === 'left') delta = e.clientX - st.x; // тянешь вправо, от левого края — крупнее
  else delta = st.x - e.clientX; // pos-right: тянешь влево, от правого края — крупнее
  dockScale = clamp(st.scale + delta/140, 0.7, 1.6);
  dockEl.style.setProperty('--dock-scale', dockScale);
  optbar.style.setProperty('--dock-scale', dockScale);
  railEl.style.setProperty('--dock-scale', dockScale);
  layoutZoomPop();
  // панель выросла — не даём ей вылезти за край экрана
  clampDockOffset();
  layoutOptbar();
});
function endDockResize(){
  if (!dockResizeStart) return;
  const mode = dockResizeStart.mode;
  dockResizeStart = null;
  dockResizeHandle.classList.remove('moving');
  if (mode === 'move') endDockMove();
  else if (mode === 'resize') saveDockPrefs();
}
dockResizeHandle.addEventListener('pointerup', endDockResize);
dockResizeHandle.addEventListener('pointercancel', endDockResize);

/* ── справочные материалы (см. #bdRefPanel в boards.html): картинка или
   текст, которые всегда под рукой на ЭТОЙ доске — хранится прямо в B.refPanel,
   поэтому переживает переоткрытие доски, но у каждой доски свой набор ── */
const refToggleBtn = document.getElementById('bdRefToggle');
const refPanelEl = document.getElementById('bdRefPanel');
const refResizeHandle = document.getElementById('bdRefResize');
const refResizeHandleN = document.getElementById('bdRefResizeN');
const refResizeHandleW = document.getElementById('bdRefResizeW');
const refFileInput = document.getElementById('bdRefFileInput');
const refTextarea = document.getElementById('bdRefTextarea');
const refImageMode = document.getElementById('bdRefImageMode');
const refTextWrap = document.getElementById('bdRefTextWrap');
const refDrawHost = document.getElementById('bdRefDrawHost');
const refDrawCanvas = document.getElementById('bdRefDrawCanvas');
const refSubType = document.getElementById('bdRefSubType');
const refSubDraw = document.getElementById('bdRefSubDraw');
// применяем сохранённое положение/размер дока только теперь, когда элементы
// панели справочных материалов уже объявлены выше — applyDockLayout зовёт
// layoutRefPanel(), которому они нужны
applyDockLayout();

function defaultRefPanel(){ return { open:false, mode:'image', textMode:'type', text:'', drawObjects:[], imageObjects:[], w:null, h:null }; }

/* когда док внизу и рядом с ним раскрыта панель цвета/толщины (оптбар в
   горизонтальном виде, а не «узкой колонкой» сбоку), она может занимать
   середину и правую часть низа экрана и наехать на плавающую панель
   справочных материалов в углу — в этом случае временно поднимаем панель
   справочных материалов выше оптбара, чтобы они не перекрывались */
function layoutRefPanel(){
  if (!refPanelEl) return;
  const base = 68;
  if (dockPos === 'bottom' && optbar.classList.contains('open') && !optbar.classList.contains('side')){
    const r = optbar.getBoundingClientRect();
    refPanelEl.style.bottom = Math.max(base, window.innerHeight - r.top + 10) + 'px';
  } else {
    refPanelEl.style.bottom = base + 'px';
  }
}

function applyRefPanel(){
  if (!B) return;
  const rp = B.refPanel;
  refToggleBtn.classList.toggle('active', !!rp.open);
  refPanelEl.classList.toggle('open', !!rp.open);
  if (!rp.open) return;
  layoutRefPanel();
  refPanelEl.dataset.mode = rp.mode;
  // data-textmode нужен и панели целиком (CSS-селектор общего холста
  // #bdRefDrawHost, который теперь стоит вне .bd-ref-text-mode-wrap — см.
  // rfVisible ниже), и самой .bd-ref-text-mode-wrap (переключение
  // textarea/подсказки внутри неё) — дублируем на обоих элементах
  refPanelEl.dataset.textmode = rp.textMode;
  refPanelEl.classList.toggle('bd-ref-empty', rp.mode==='image' && !(rp.imageObjects && rp.imageObjects.length));
  document.getElementById('bdRefTabImage').classList.toggle('active', rp.mode==='image');
  document.getElementById('bdRefTabText').classList.toggle('active', rp.mode==='text');
  if (refTextarea.value !== (rp.text||'')) refTextarea.value = rp.text || '';
  refTextWrap.dataset.textmode = rp.textMode;
  refSubType.classList.toggle('active', rp.textMode==='type');
  refSubDraw.classList.toggle('active', rp.textMode==='draw');
  if (rp.w) refPanelEl.style.setProperty('--ref-w', rp.w + 'px'); else refPanelEl.style.removeProperty('--ref-w');
  if (rp.h) refPanelEl.style.setProperty('--ref-h', rp.h + 'px'); else refPanelEl.style.removeProperty('--ref-h');
}

/* виден ли сейчас общий холст заметок (#bdRefDrawCanvas, см. блок rf* ниже) —
   от этого зависит, нужно ли ему реагировать на размеры/события прямо сейчас.
   Он общий для двух мест: вкладки «Изображение» целиком (там на нём и
   рисуют, и держат сами картинки-объекты) и подвкладки «Текст» → «Рисовать» —
   какой именно набор объектов при этом отображается, решает rfObjects() ниже */
function rfVisible(){
  return !!(B && B.refPanel.open && (B.refPanel.mode === 'image' || (B.refPanel.mode === 'text' && B.refPanel.textMode === 'draw')));
}

refToggleBtn.addEventListener('click', () => {
  if (!B) return;
  B.refPanel.open = !B.refPanel.open;
  applyRefPanel();
  if (rfVisible()){ rfResizeCanvas(); rfScheduleRedraw(); }
  saveDB();
});
document.getElementById('bdRefClose').addEventListener('click', () => {
  if (!B) return;
  B.refPanel.open = false;
  applyRefPanel();
  saveDB();
});
document.querySelectorAll('.bd-ref-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    if (!B) return;
    B.refPanel.mode = btn.dataset.mode;
    // у вкладки «Изображение» и подвкладки «Текст→Рисовать» разные наборы
    // объектов (см. rfObjects() ниже) — выделение/черновик/история отмены
    // от одного набора не должны переживать переключение на другой
    rfResetTransient();
    applyRefPanel();
    if (rfVisible()){ rfResizeCanvas(); rfScheduleRedraw(); }
    saveDB();
  });
});
document.querySelectorAll('.bd-ref-subtab').forEach(btn => {
  btn.addEventListener('click', () => {
    if (!B) return;
    B.refPanel.textMode = btn.dataset.textmode;
    applyRefPanel();
    if (rfVisible()){ rfResizeCanvas(); rfScheduleRedraw(); }
    saveDB();
  });
});
function openRefFilePicker(){ refFileInput.click(); }
document.getElementById('bdRefUploadBtn').addEventListener('click', openRefFilePicker);
document.getElementById('bdRefAddImageBtn').addEventListener('click', openRefFilePicker);
refFileInput.addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file || !file.type.startsWith('image/') || !B) return;
  const src = await fileToDataUrl(file);
  rfAddImageFromSrc(src);
});
refTextarea.addEventListener('input', () => {
  if (!B) return;
  B.refPanel.text = refTextarea.value;
  saveDB();
});

/* перетаскивание изображений прямо во вкладку «Изображение» — так же, как
   на саму доску: файл — через fileToDataUrl, картинка с веб-страницы —
   через её URL (с попыткой скачать и перекодировать в data:, иначе просто
   ссылка) */
let refDragDepth = 0;
refImageMode.addEventListener('dragenter', (e) => { if (!B) return; e.preventDefault(); refDragDepth++; refImageMode.classList.add('bd-ref-drag-over'); });
refImageMode.addEventListener('dragover', (e) => { if (!B) return; e.preventDefault(); });
refImageMode.addEventListener('dragleave', () => { refDragDepth = Math.max(0, refDragDepth-1); if (!refDragDepth) refImageMode.classList.remove('bd-ref-drag-over'); });
refImageMode.addEventListener('drop', async (e) => {
  if (!B) return;
  e.preventDefault();
  refDragDepth = 0; refImageMode.classList.remove('bd-ref-drag-over');
  const files = e.dataTransfer && e.dataTransfer.files;
  if (files && files.length && files[0].type.startsWith('image/')){
    const src = await fileToDataUrl(files[0]);
    rfAddImageFromSrc(src);
    return;
  }
  let url = e.dataTransfer && (e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain'));
  if (!url){
    const html = e.dataTransfer && e.dataTransfer.getData('text/html');
    const m = html && /<img[^>]+src=["']([^"']+)["']/i.exec(html);
    if (m) url = m[1];
  }
  if (!url) return;
  let src;
  try {
    const resp = await fetch(url, { mode: 'cors' });
    if (!resp.ok) throw new Error('fetch failed');
    src = await fileToDataUrl(await resp.blob());
  } catch(err){
    src = url;
  }
  rfAddImageFromSrc(src);
});

/* ручки изменения размера панели — как у окон приложений на macOS: угол
   (тянет и ширину, и высоту), верхний край (только высоту) и левый край
   (только ширину); правый нижний угол панели всегда остаётся на месте
   (см. .bd-ref-panel в CSS — right/bottom фиксированы) */
function setupRefResize(handleEl, mode){
  let start = null; // {x,y,w,h}
  handleEl.addEventListener('pointerdown', (e) => {
    if (!B) return;
    e.preventDefault(); e.stopPropagation();
    handleEl.setPointerCapture(e.pointerId);
    const r = refPanelEl.getBoundingClientRect();
    start = { x: e.clientX, y: e.clientY, w: r.width, h: r.height };
  });
  handleEl.addEventListener('pointermove', (e) => {
    if (!start || !B) return;
    // тянем к левому верхнему углу: сдвиг влево/вверх (отрицательная дельта) — панель растёт
    const dx = start.x - e.clientX, dy = start.y - e.clientY;
    const maxW = window.innerWidth - 32, maxH = window.innerHeight - 100;
    if (mode !== 'n'){
      const w = clamp(start.w + dx, 220, maxW);
      B.refPanel.w = w;
      refPanelEl.style.setProperty('--ref-w', w + 'px');
    }
    if (mode !== 'w'){
      const h = clamp(start.h + dy, 170, maxH);
      B.refPanel.h = h;
      refPanelEl.style.setProperty('--ref-h', h + 'px');
    }
    // пока открыта вкладка «Рисовать» — её холст должен подстраивать
    // разрешение под новый размер контейнера прямо во время перетаскивания,
    // а не только после того, как ручку отпустят
    if (rfVisible()) rfResizeCanvas();
  });
  function end(){ if (start){ start = null; saveDB(); } }
  handleEl.addEventListener('pointerup', end);
  handleEl.addEventListener('pointercancel', end);
}
setupRefResize(refResizeHandle, 'nw');
setupRefResize(refResizeHandleN, 'n');
setupRefResize(refResizeHandleW, 'w');

/* ═══════════════════════════════════════════════════════════════════════
   ТРЕНАЖЁРЫ ПРЯМО НА ДОСКЕ (#bdTrainersPanel в разметке) — список всех
   действующих тренажёров, открывается в боковой (растягиваемой) панели, не
   покидая доску. Выбранный тренажёр загружается как обычная страница в
   iframe (тот же домен — доска свободно достаёт iframe.contentDocument;
   ни один файл тренажёра при этом не меняется и не дублируется). Кнопка
   «Добавить на доску» поверх iframe снимает текущее задание — рисует его
   реальную DOM-вёрстку в PNG через html2canvas (нужно рендерить именно
   вёрстку, а не текст: формулы KaTeX, дроби столбиком, таблицы, числовые
   прямые) — и кладёт результат на доску отдельным объектом-картинкой, как
   при обычной вставке изображения (см. openImageModal/imgModalInsert выше).
   Пакет из нескольких заданий (кнопки «+1..+10» на ОГЭ №8) — каждое своей
   отдельной картинкой, так же, как каждое задание — отдельная запись в
   «Подборке» (см. addAllTasksToBasket в oge8.html). ── */

const trainersToggleBtn = document.getElementById('bdTrainersToggle');
const trainersPanelEl = document.getElementById('bdTrainersPanel');
const trainersResizeHandleW = document.getElementById('bdTrainersResizeW');
const trainersBackBtn = document.getElementById('bdTrainersBack');
const trainersCloseBtn = document.getElementById('bdTrainersClose');
const trainersTitleEl = document.getElementById('bdTrainersTitle');
const trainersSearchEl = document.getElementById('bdTrainersSearch');
const trainersGroupsEl = document.getElementById('bdTrainersGroups');
const trainersIframe = document.getElementById('bdTrainersIframe');
const trainersAddBtn = document.getElementById('bdTrainersAddBtn');
const trainersRefreshBtn = document.getElementById('bdTrainersRefreshBtn');
const trainersToastEl = document.getElementById('bdTrainersToast');
let trainersOpenId = null;     // id открытого сейчас тренажёра (null — список)
let trainersInsertOffset = 0;  // запасной каскад, если свободного места на экране нет совсем
let trainersOpenHref = null;   // адрес открытого тренажёра — для «ещё такое же» (промпт №68)
const trainersCollapseBtn = document.getElementById('bdTrainersCollapse');
const trainersStripEl = document.getElementById('bdTrainersStrip');
const trainersStripText = document.getElementById('bdTrainersStripText');

function boardTaskMode(){
  const root = document.documentElement;
  if (B?.kind === 'deck' || root.classList.contains('deck-mode')) return root.dataset.theme === 'dark' ? 'dark' : 'light';
  return root.dataset.taskTheme || window.MathhLinkedTheme.paperMode(root);
}
function linkedTrainerTheme(){
  const root = document.documentElement;
  const canReadProfile = !window.__boardViewer && !root.classList.contains('ts-follower');
  const profile = canReadProfile ? window.MathhThemeProfile?.get('board') : null;
  let mode = root.dataset.theme === 'dark' ? 'dark' : 'light';
  if (window.MathhAppearance?.mobile && profile)
    mode = profile.mode === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : profile.mode;
  return { mode, taskMode: boardTaskMode(), accent: profile ? profile.accent : window.MathhAccent?.get() || null };
}
function applyTrainerTaskTheme(doc){
  const theme = linkedTrainerTheme();
  window.MathhLinkedTheme?.apply(doc, {...theme, mode:theme.taskMode});
}
function themeTrainerFrame(){
  if (trainersOpenId && trainersIframe.contentDocument) applyTrainerTaskTheme(trainersIframe.contentDocument);
}

// ширина панели — предпочтение зрителя (как масштаб/тема), не часть
// содержимого доски, поэтому хранится не в B, а в localStorage
const TRAINERS_PANEL_W_KEY = 'bdTrainersPanel:w';
(function restoreTrainersPanelWidth(){
  try {
    const w = parseFloat(localStorage.getItem(TRAINERS_PANEL_W_KEY));
    if (w) trainersPanelEl.style.setProperty('--tp-w', w + 'px');
  } catch(e){}
})();

const trainersBank = ttMountTrainerBank(trainersPanelEl, trainersGroupsEl, trainersSearchEl, {
  open: openTrainerInPanel,
  toList: () => { if (trainersOpenId) closeTrainerFrame(); },
  busy: () => trainersAddBtn.disabled
});

function openTrainerInPanel(id, href, name){
  trainersBank.showItem(id);
  trainersOpenId = id;
  trainersOpenHref = href;
  trainersInsertOffset = 0;
  trainersTitleEl.textContent = name;
  trainersStripText.textContent = name;
  trainersBackBtn.style.display = '';
  trainersPanelEl.classList.add('bd-trainers-in-frame');
  trainersIframe.dataset.mhFrame = '';
  trainersIframe.src = href;
  hideTrainersToast();
}
function closeTrainerFrame(){
  trainersOpenId = null;
  trainersOpenHref = null;
  trainersTitleEl.textContent = 'Банк заданий';
  trainersStripText.textContent = 'Банк заданий';
  trainersBackBtn.style.display = 'none';
  trainersPanelEl.classList.remove('bd-trainers-in-frame');
  delete trainersIframe.dataset.mhFrame;
  trainersIframe.src = 'about:blank';
}
trainersBackBtn.addEventListener('click', closeTrainerFrame);

/* ── Что открыто в кадре на самом деле ──
   В кадре живёт полноценная страница тренажёра со своей стрелкой «Ко всем
   тренажёрам» — она вела в обычную главную (index.html) прямо внутри кадра.
   Оттуда открывали другой тренажёр, а доска всё ещё считала открытым
   первый: искала на странице деления узел задания ОГЭ, «Добавить на доску»
   отвечала «Не нашли текущее задание», «Обновить пример» — «Сначала
   откройте задание» (а через раз, когда узлы случайно совпадали,
   срабатывало). Теперь:
   — выход из тренажёра в кадре (стрелка, главная по любой ссылке) ведёт в
     список тренажёров самой панели, а не в обычную главную;
   — какой тренажёр открыт, доска берёт из адреса кадра при каждой его
     загрузке и перед каждым нажатием «Добавить» / «Обновить»: стрелки между
     номерами ЕГЭ меняют ?n= без перезагрузки (так же сделано в works.html). */
function trainersFrameLocation(){
  try { return trainersIframe.contentWindow.location; } catch (e) { return null; }
}
const trainersFrameIsHome = ttFrameIsHome;   // общая со вкладкой-панелью (trainer-capture.js)
// → true, если в кадре тренажёр из каталога (и id/адрес/заголовок теперь его)
function syncTrainersFrame(){
  if (!trainersOpenId) return false;
  const loc = trainersFrameLocation();
  if (!loc || loc.href === 'about:blank') return false;
  const it = ttPanelItemForLocation(loc);
  if (!it) return false;
  if (it.id !== trainersOpenId){
    trainersBank.showItem(it.id);
    trainersOpenId = it.id;
    trainersOpenHref = it.href;
    trainersTitleEl.textContent = it.name;
    trainersStripText.textContent = it.name;
  }
  return true;
}
trainersIframe.addEventListener('load', () => {
  delete trainersIframe.dataset.mhFrame;
  if (!trainersOpenId) return;
  const loc = trainersFrameLocation();
  if (!loc || loc.href === 'about:blank') return;
  // в кадре всё же открылась главная (или чужая страница — доски, работы,
  // сцена): панель возвращается к своему списку тренажёров
  if (trainersFrameIsHome(loc) || !syncTrainersFrame()){ closeTrainerFrame(); return; }
  let doc = null;
  try { doc = trainersIframe.contentDocument; } catch (e) {}
  themeTrainerFrame();
  // стрелка «Ко всем тренажёрам», подъём клавиатуры над рядом кнопок и
  // «Добавить теорию на доску» (ОГЭ №1–5) — общие со вкладкой-панелью
  ttHookTrainerFrameDoc(doc, { onHome: closeTrainerFrame, onTheory: addTheoryToBoard });
});

/* ── Промпт №68: открыть / свернуть / закрыть ──
   Три состояния панели: открыта; свёрнута в узкую полосу у левого края
   (тренажёр в кадре живёт дальше — выбранный тип, уровень, набранное
   остаются, развернуть — один клик по полосе); закрыта совсем (крестик —
   как раньше: тренажёр тоже не выгружается, открыть можно кнопкой в
   верхней панели). Кадр при сворачивании не трогаем вовсе: display:none у
   предка iframe страницу внутри не перезагружает. */
function trainersPanelIsOpen(){ return trainersPanelEl.classList.contains('open'); }
function setTrainersPanel(state){          // 'open' | 'collapsed' | 'closed'
  trainersPanelEl.classList.toggle('open', state === 'open');
  trainersToggleBtn.classList.toggle('active', state === 'open');
  trainersStripEl.classList.toggle('show', state === 'collapsed');
  applyBoardInset();
}
trainersToggleBtn.addEventListener('click', () => {
  if (!trainersPanelIsOpen()) setTrainersPanel('open');
  // повторное нажатие сворачивает, если в панели открыт тренажёр (его
  // незачем терять), и закрывает, если там просто список
  else setTrainersPanel(trainersOpenId ? 'collapsed' : 'closed');
});
trainersCollapseBtn.addEventListener('click', () => setTrainersPanel('collapsed'));
trainersStripEl.addEventListener('click', () => setTrainersPanel('open'));
trainersCloseBtn.addEventListener('click', () => setTrainersPanel('closed'));

/* ── отступ доски под панель ──
   На широком экране панель встаёт РЯДОМ с доской: холст, левая панель
   инструментов (масштаб, скриншот…), нижний док и полоса настроек сдвигаются
   вправо на её ширину (CSS-переменная --bd-inset, см. boards.html), и
   кнопки масштаба работают по центру оставшейся части. Раньше панель лежала
   поверх и закрывала собой левую колонку инструментов. На узком экране
   (телефон) места рядом нет — там панель по-прежнему поверх доски, а
   свернуть её можно в полосу.
   Состояние панели читаем с самого элемента, а не из setTrainersPanel:
   класс open ставят и в других местах (тесты, будущие кнопки) — наблюдатель
   ниже ловит любое изменение. */
const BOARD_INSET_MIN_SCREEN = 700;
const screenBoardEl = document.getElementById('screenBoard');
function computeBoardInset(){
  if (trainersPanelIsOpen()){
    if (window.innerWidth < BOARD_INSET_MIN_SCREEN) return 0;
    return Math.round(trainersPanelEl.getBoundingClientRect().width);
  }
  return trainersStripEl.classList.contains('show') ? Math.round(trainersStripEl.getBoundingClientRect().width || 30) : 0;
}
function applyBoardInset(){
  // полоса нужна, только пока панель свёрнута — открытие любым путём её прячет
  if (trainersPanelIsOpen()) trainersStripEl.classList.remove('show');
  const next = computeBoardInset();
  if (next === boardInset) return;
  const d = next - boardInset;
  boardInset = next;
  screenBoardEl.style.setProperty('--bd-inset', next + 'px');
  // док снизу привязан к середине участка правее панели — при её открытии
  // сдвинутый к краю док мог уехать за экран
  clampDockOffset(); layoutOptbar();
  if (B && boardActive){
    // то, что было на экране, остаётся на месте: холст съехал вправо на d,
    // камера — на столько же. Иначе при каждом открытии панели доска
    // прыгала бы вбок. Запомненный вид (точка в середине окна, «вставка и вид доски»)
    // от этого не меняется — это не прокрутка
    cam.x += d / cam.zoom;
    resizeCanvas();
    updateContextMenu();
  }
}
new MutationObserver(applyBoardInset).observe(trainersPanelEl, { attributes: true, attributeFilter: ['class', 'style'] });
if (window.ResizeObserver) new ResizeObserver(() => applyBoardInset()).observe(trainersPanelEl);

// ручка изменения ширины — тянем правый край панели (левый зафиксирован у
// края экрана), тот же приём, что и у справочной панели (см. setupRefResize)
(function setupTrainersResize(){
  let start = null; // {x, w}
  trainersResizeHandleW.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    trainersResizeHandleW.setPointerCapture(e.pointerId);
    const r = trainersPanelEl.getBoundingClientRect();
    start = { x: e.clientX, w: r.width };
  });
  trainersResizeHandleW.addEventListener('pointermove', (e) => {
    if (!start) return;
    const dx = e.clientX - start.x; // тянем вправо — панель растёт
    // рядом с панелью доске нужно хотя бы 300 px (см. applyBoardInset)
    const maxW = window.innerWidth - (window.innerWidth >= BOARD_INSET_MIN_SCREEN ? 300 : 80);
    const w = clamp(start.w + dx, 300, maxW);
    trainersPanelEl.style.setProperty('--tp-w', w + 'px');
  });
  function end(){
    if (!start) return;
    start = null;
    try {
      const w = parseFloat(getComputedStyle(trainersPanelEl).width);
      localStorage.setItem(TRAINERS_PANEL_W_KEY, String(w));
    } catch(e){}
  }
  trainersResizeHandleW.addEventListener('pointerup', end);
  trainersResizeHandleW.addEventListener('pointercancel', end);
})();

function showTrainersToast(msg){
  trainersToastEl.textContent = msg;
  trainersToastEl.classList.add('show');
  clearTimeout(showTrainersToast._t);
  showTrainersToast._t = setTimeout(hideTrainersToast, 2200);
}
function hideTrainersToast(){ trainersToastEl.classList.remove('show'); }

/* ── Промпт №68: куда класть новое задание ──
   Раньше — в центр экрана с каскадом +28 на каждое следующее: задания
   ложились внахлёст, а при открытой поверх доски панели часть картинки
   пряталась под ней. Теперь ищем свободное место внутри того участка доски,
   который сейчас виден (с учётом прокрутки, масштаба, верхней панели, дока и
   панели тренажёров), — ближайшее к его центру. «Занято» — это другие
   картинки (задания): поверх рисунков и надписей класть можно, их легко
   подвинуть, а задание под заданием не видно вовсе. */
const TASK_GAP = 12;          // зазор между заданиями, в единицах доски
function taskObstacles(exceptId){
  if (!B || !Array.isArray(B.objects)) return [];
  const out = [];
  B.objects.forEach(o => {
    if (o.type !== 'image' || o.id === exceptId || !o.points || !o.points[0]) return;
    const bb = objectBBox(o);
    out.push({ x0: bb.minX, y0: bb.minY, x1: bb.maxX, y1: bb.maxY });
  });
  return out;
}
function rectHits(r, obs, gap){
  for (const o of obs){
    if (r.x < o.x1 + gap && r.x + r.w > o.x0 - gap && r.y < o.y1 + gap && r.y + r.h > o.y0 - gap) return o;
  }
  return null;
}
// видимый и не закрытый интерфейсом прямоугольник доски — в единицах доски
function visibleBoardRect(){
  // холст уже начинается правее панели (boardInset); на узком экране панель
  // лежит поверх холста — тогда её ширину вычитаем здесь
  const overlayW = (trainersPanelIsOpen() && !boardInset) ? trainersPanelEl.getBoundingClientRect().width : 0;
  const rail = document.getElementById('bdRail');
  const railW = (rail && rail.classList.contains('pos-left')) ? 64 : 12;
  const sx0 = Math.min(cssW - 80, overlayW + railW), sy0 = 62;
  const sx1 = Math.max(sx0 + 80, cssW - 16), sy1 = Math.max(sy0 + 80, cssH - 84);
  return { x: cam.x + sx0 / cam.zoom, y: cam.y + sy0 / cam.zoom, w: (sx1 - sx0) / cam.zoom, h: (sy1 - sy0) / cam.zoom };
}
// ближайшее к центру области свободное место (перебор по сетке), или null.
// snap — поправка места (раскладка стопки: не поперёк границы листа);
// поправленное место должно остаться внутри области
function nearestFreeSpot(area, w, h, obs, cx, cy, gap, snap){
  const step = Math.max(8, 16 / cam.zoom);
  const G = gap > 0 ? gap : TASK_GAP;
  let best = null, bestD = Infinity;
  for (let x0 = area.x; x0 + w <= area.x + area.w + 0.01; x0 += step){
    for (let y0 = area.y; y0 + h <= area.y + area.h + 0.01; y0 += step){
      let x = x0, y = y0;
      if (snap){
        const s = snap({ x, y, w, h });
        x = s.x; y = s.y;
        if (x + w > area.x + area.w + 0.01 || y + h > area.y + area.h + 0.01) continue;
      }
      const d = (x + w / 2 - cx) ** 2 + (y + h / 2 - cy) ** 2;
      if (d >= bestD) continue;
      if (!rectHits({ x, y, w, h }, obs, G)){ best = { x, y, w, h }; bestD = d; }
    }
  }
  return best;
}
// №117: рамка презентации или null. Листы полотна (sheetWpx/sheetHpx) со
// слайдами не совпадают: раскладка по листам уводила задание за край слайда
function taskFrame(){ return typeof deckTaskFrame === 'function' ? deckTaskFrame() : null; }
// где искать место заданию. В презентации — только свободная часть слайда:
// видимая область доски начинается под верхней полосой, то есть выше слайда,
// и задание ложилось над ним, а его середина попадала в слот предыдущего слайда
function taskViewRect(){
  const fr = taskFrame();
  if (!fr){
    const view = visibleBoardRect();
    if (!verticalLayout()) return view;
    const edge = verticalEdges();
    const left = Math.max(view.x, edge.left), right = Math.min(view.x + view.w, edge.right);
    return right > left ? { ...view, x: left, w: right - left } : { ...view, x: edge.left, w: edge.right - edge.left };
  }
  const a = deckArea();
  const x0 = Math.max(fr.x, cam.x + a.x / cam.zoom), y0 = Math.max(fr.y, cam.y + a.y / cam.zoom);
  const x1 = Math.min(fr.x + fr.w, cam.x + (a.x + a.w) / cam.zoom), y1 = Math.min(fr.y + fr.h, cam.y + (a.y + a.h) / cam.zoom);
  return (x1 - x0 > 1 && y1 - y0 > 1) ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : fr;
}
function findFreeSpotInView(w, h){
  const v = taskViewRect();
  const cx = v.x + v.w / 2, cy = v.y + v.h / 2;
  const obs = taskObstacles();
  const first = { x: cx - w / 2, y: cy - h / 2, w, h };
  if (!rectHits(first, obs, TASK_GAP)) return first;
  const inView = nearestFreeSpot(v, w, h, obs, cx, cy);
  if (inView) return inView;
  // на экране всё занято — ближайшее свободное место рядом с экраном;
  // камера потом подъедет к нему (revealWorldRect в insertTaskImage), чтобы
  // задание всё равно появилось на глазах, а не легло поверх другого
  // (только в пределах самой доски: за её краем камера упирается в
  // clampCam, и задание, положенное туда, так и осталось бы под верхней
  // панелью — поймано на проверке промпта №70)
  const strip = verticalLayout();
  const edge = strip ? verticalEdges() : { left: 0, right: totalW() };
  const ax0 = Math.max(v.x - v.w, edge.left), ay0 = strip ? v.y - v.h : Math.max(v.y - v.h, 0);
  const ax1 = Math.min(v.x + 2 * v.w, edge.right), ay1 = strip ? v.y + 2 * v.h : Math.min(v.y + 2 * v.h, totalH());
  const around = { x: ax0, y: ay0, w: Math.max(0, ax1 - ax0), h: Math.max(0, ay1 - ay0) };
  const near = nearestFreeSpot(around, w, h, obs, cx, cy);
  if (near) return near;
  // задание крупнее экрана или вокруг совсем тесно — в центр с каскадом
  const off = trainersInsertOffset; trainersInsertOffset += 28;
  return { x: cx - w / 2 + off, y: cy - h / 2 + off, w, h };
}

// рядом с заданием src, по направлению dir ('down'|'up'|'left'|'right'),
// вплотную (зазор TASK_GAP); если там уже лежит другое задание — отодвигаемся
// в том же направлении до первого свободного места
function findSpotBeside(src, w, h, dir){
  const bb = objectBBox(src);
  const obs = taskObstacles(src.id);
  // отступ — как у исходного задания (промпт №13 «раскладка заданий»: у заданий
  // стопки он зависит от их размера, у старых — прежний TASK_GAP)
  const G = taskGapOf(src);
  let r;
  if (dir === 'up') r = { x: bb.minX, y: bb.minY - G - h, w, h };
  else if (dir === 'left') r = { x: bb.minX - G - w, y: bb.minY, w, h };
  else if (dir === 'right') r = { x: bb.maxX + G, y: bb.minY, w, h };
  else r = { x: bb.minX, y: bb.maxY + G, w, h };
  for (let guard = 0; guard < 500; guard++){
    const hit = rectHits(r, obs, G - 0.5);
    if (!hit) break;
    if (dir === 'up') r.y = hit.y0 - G - h;
    else if (dir === 'left') r.x = hit.x0 - G - w;
    else if (dir === 'right') r.x = hit.x1 + G;
    else r.y = hit.y1 + G;
  }
  return r;
}
const taskFollowToggle = document.getElementById('bdTaskFollowToggle');
const taskFollowLast = document.getElementById('bdTaskFollowLast');
let followAddedTask = true;
try { followAddedTask = localStorage.getItem('boardsTaskFollow') !== '0'; } catch (e) {}
let taskFollowFrame = 0;

function latestAddedTask(){
  let last = null;
  for (const o of B?.objects || []){
    if (o.type !== 'image' || (!o.task && !o.gen && !(o.variantBatch && o.css))) continue;
    if ((o.addedAt || 0) >= (last?.addedAt || 0)) last = o;
  }
  return last;
}
function syncTaskFollow(){
  taskFollowToggle.checked = followAddedTask;
  taskFollowLast.hidden = followAddedTask;
  if (!followAddedTask) taskFollowLast.disabled = !latestAddedTask();
}
function cancelTaskFollow(){
  cancelAnimationFrame(taskFollowFrame);
  taskFollowFrame = 0;
}
taskFollowToggle.addEventListener('change', () => {
  followAddedTask = taskFollowToggle.checked;
  try { localStorage.setItem('boardsTaskFollow', followAddedTask ? '1' : '0'); } catch (e) {}
  if (!followAddedTask) cancelTaskFollow();
  syncTaskFollow();
});
taskFollowLast.addEventListener('click', () => {
  const last = latestAddedTask();
  if (last){
    document.querySelector('[aria-controls="bdSettingsPop"][aria-expanded="true"]')?.click();
    revealWorldRect({...last.points[0], w:last.w, h:last.h});
  }
});
canvas.addEventListener('pointerdown', cancelTaskFollow);

// Сдвигаем только камеру, ровно настолько, чтобы карточка была видна.
// Начинаем с текущего положения: следующая вставка может прийти до финиша.
function revealWorldRect(r, smooth = true){
  if (guidedView) return;
  const v = visibleBoardRect();
  const dx = r.w > v.w || r.x < v.x ? r.x - v.x : Math.max(0, r.x + r.w - v.x - v.w);
  const dy = r.h > v.h || r.y < v.y ? r.y - v.y : Math.max(0, r.y + r.h - v.y - v.h);
  followTaskView(cam.x + dx, cam.y + dy, cam.zoom, smooth);
}

// Переход по ссылке из чата и кнопка «+» используют один полёт.
// Ручной жест или следующий переход всегда получает управление сразу.
function followTaskView(toX, toY, toZoom, smooth = true){
  cancelTaskFollow();
  if (!boardActive || !B || guidedView || ![toX, toY, toZoom].every(Number.isFinite) || toZoom <= 0) return;
  const board = B, {x, y, zoom} = cam;
  if (x === toX && y === toY && zoom === toZoom) return;
  const move = t => {
    cam.x = t === 1 ? toX : x + (toX - x) * t;
    cam.y = t === 1 ? toY : y + (toY - y) * t;
    if (zoom !== toZoom) cam.zoom = t === 1 ? toZoom : zoom + (toZoom - zoom) * t;
    clampCam();
    if (zoom !== toZoom) updateZoomLabel();
    requestFrame();
  };
  if (!smooth || matchMedia('(prefers-reduced-motion: reduce)').matches){
    move(1);
    rememberView();
    return;
  }
  const start = performance.now();
  let projectedX = x, projectedY = y, projectedZoom = zoom;
  function step(now){
    taskFollowFrame = 0;
    if (B !== board || !boardActive || guidedView || cam.zoom !== projectedZoom ||
        cam.x !== projectedX || cam.y !== projectedY) return;
    const t = clamp((now - start) / 280, 0, 1);
    move((1 - Math.cos(t * Math.PI)) / 2);
    projectedX = cam.x; projectedY = cam.y; projectedZoom = cam.zoom;
    if (t < 1) taskFollowFrame = requestAnimationFrame(step);
    else rememberView();
  }
  taskFollowFrame = requestAnimationFrame(step);
}

// размер картинки задания на доске: предел крупнее, чем у обычной вставленной
// картинки (это не иллюстрация, а само задание — его читают и решают)
async function taskImageSize(dataUrl){
  // через кэш доски (getImg), а не отдельную картинку: задание появляется
  // сразу готовым, без кадра с заглушкой «Загрузка…» (промпт №70)
  const im = getImg(dataUrl);
  if (!(im.complete && im.naturalWidth)) await new Promise(r => { im.addEventListener('load', r, { once: true }); im.addEventListener('error', r, { once: true }); });
  const size = { w: im.naturalWidth || 300, h: im.naturalHeight || 200 };
  const maxDim = 520;
  let w = size.w, h = size.h;
  if (w > maxDim || h > maxDim){ const s = maxDim / Math.max(w, h); w *= s; h *= s; }
  return { w, h, natW: size.w, natH: size.h };
}

/* ── Промпт №13 «размер и раскладка заданий» (после №15 нового списка) ──
   Было (№70): новое задание — в масштабе последнего добавленного, а самое
   первое — до 520 единиц по большей стороне. При сильном приближении доски
   два таких задания закрывали весь экран, и вообще задания выходили крупными.

   Стало — «стопка». Задания, добавленные подряд из панели тренажёров, —
   одна стопка: столбики по три друг под другом (STACK_ROWS), четвёртое
   начинает новый столбик справа от первого, отступы одинаковые.
   - Первое задание новой стопки подбирается под ЭКРАН: высота — чуть меньше
     трети видимой высоты (три задания с отступами помещаются друг под
     другом с запасом), но не больше шестой части листа (2 столбика по 3 на
     листе, taskMaxBox) — поэтому при сильном отдалении задание дальше не
     растёт.
   - Следующие в стопке — в масштабе последнего добавленного в неё, а не
     экрана: масштаб доски между добавлениями мог меняться (приблизили, чтобы
     решить), а стопка должна остаться ровной. Изменили размер последнего
     руками — следующие берут новый.
   - Стопка продолжается, пока хоть одно её задание видно на экране. Ушли в
     другое место доски — там начинается новая стопка: учитель продолжает
     работать там, куда смотрит, а не где-то за краем экрана.
   - «Ещё такое же» («+») — всегда в масштабе и ширине исходного задания: оно
     ставится вплотную к нему, и разный размер соседей выглядел бы ошибкой.
     Такое задание помечается стопкой исходного (без номера), чтобы оно
     считалось её частью для «видна ли стопка» и «последнее добавленное»,
     но в раскладку столбиков не вмешивалось.
   В объекте: stack = { id, i?, x0, y0, c?, b? } (i — место в раскладке,
   x0/y0 — левый верхний угол стопки, c — столбик, b — ряд столбиков),
   gap — отступ между заданиями этой стопки.

   Раскладка по листу (после №13): раньше столбики уходили вправо без конца
   и ложились поперёк границ листов. Теперь стопка начинается в левом
   верхнем углу экрана, но не поперёк границы (тогда — на соседний лист
   справа/снизу), столбики идут вправо только до правого края ЭТОГО листа,
   дальше — новый ряд столбиков ниже от того же левого края, что и первое
   задание; низ листа — продолжение с верха листа под ним. */
const STACK_ROWS = 3;           // заданий в столбике стопки
// «в целом немного меньше»: не впритык три на экран, а с запасом в десятую
// часть — между стопкой и краем экрана остаётся воздух
const TASK_VIEW_K = 0.9;
const TASK_GAP_K = 0.06;        // отступ — доля высоты задания: на любом масштабе он «на глаз» одинаковый
function taskGapFor(h){ return Math.max(4, Math.min(24, Math.round(TASK_GAP_K * h))); }
// задания до этой правки отступа не знают — у них прежний постоянный
function taskGapOf(o){ return (o && o.gap > 0) ? o.gap : TASK_GAP; }
function taskScaleOf(o){ return o.w / o.css.w; }
/* «Последний выбранный масштаб задания» (промпт «сопряжение панели», этап 2):
   B.taskScale — масштаб, который учитель выбрал сам: закрепил задание после
   ручного размещения (призрак) или растянул уже вставленное за угол.
   Ключ лежит в самой доске: масштаб — в единицах доски на CSS-пиксель
   тренажёра, на другой доске с другой клеткой он значил бы другое.
   Новая стопка начинается в этом масштабе, а не «под экран». Внутри стопки
   по-прежнему масштаб последнего задания (taskScaleOf(st.last)) — кроме
   случая, когда выбор сделан позже, чем легло это последнее (растянули
   более раннее задание стопки): выбор учителя главнее. */
function rememberedTaskScale(){
  const s = B && B.taskScale;
  return (Number.isFinite(s) && s > 0) ? Math.max(TASK_MIN_S, Math.min(TASK_MAX_S, s)) : null;
}
function stackTaskScale(st){
  const r = rememberedTaskScale();
  return (r && (B.taskScaleAt || 0) > (st.last.addedAt || 0)) ? r : taskScaleOf(st.last);
}
function noteTaskScale(o){
  if (!B || !o || o.type !== 'image' || !o.css || !(o.css.w > 0)) return;
  // только задания с тренажёра — у обычной картинки «масштаб задания» нет
  if (!o.task && !o.gen && !o.stack) return;
  B.taskScale = taskScaleOf(o);
  B.taskScaleAt = Date.now();
}
// предел размера: шестая часть листа — на листе помещаются 2 столбика по 3
function taskMaxBox(){
  const fr = taskFrame();   // в презентации «лист» — это слайд
  const sw = fr ? fr.w : sheetWpx(), sh = fr ? fr.h : sheetHpx();
  const g = taskGapFor(sh / STACK_ROWS);
  return { w: (sw - 3 * g) / 2, h: (sh - (STACK_ROWS + 1) * g) / STACK_ROWS };
}
// масштаб первого задания новой стопки (css — размер карточки в CSS-пикселях)
function scaleForNewStack(css){
  const v = taskViewRect();
  const max = taskMaxBox();
  // три задания высотой h и четыре отступа (сверху, два между, снизу) по
  // TASK_GAP_K·h — видимая высота (с запасом TASK_VIEW_K). Отдалили так, что
  // видна страница целиком, — упираемся в предел и дальше не растём
  const h = Math.min(TASK_VIEW_K * v.h / (STACK_ROWS + (STACK_ROWS + 1) * TASK_GAP_K), max.h);
  // и по ширине на экран помещается хотя бы один столбик
  const w = Math.min(max.w, v.w - 2 * taskGapFor(h));
  const s = Math.min(h / css.h, w / css.w);
  return Math.max(TASK_MIN_S, Math.min(TASK_MAX_S, s));
}
function bbVisible(bb, v){ return bb.maxX > v.x && bb.minX < v.x + v.w && bb.maxY > v.y && bb.minY < v.y + v.h; }
// стопка, в которую пойдёт новое задание из панели, или null — начать новую.
// «Последнее» — по времени добавления (addedAt), а не по месту в списке:
// порядок в B.objects меняют «на передний план» и отмена
function currentTaskStack(){
  if (!B || !Array.isArray(B.objects)) return null;
  let last = null;
  B.objects.forEach(o => {
    if (o.type !== 'image' || !o.stack || !o.css || !o.css.w || !o.addedAt) return;
    if (!last || o.addedAt > last.addedAt) last = o;
  });
  if (!last) return null;
  const members = B.objects.filter(o => o.type === 'image' && o.stack && o.stack.id === last.stack.id && o.points && o.points[0]);
  const v = taskViewRect();
  if (!members.some(o => bbVisible(objectBBox(o), v))) return null;
  return { id: last.stack.id, last, members, x0: last.stack.x0, y0: last.stack.y0 };
}
// ширина карточки переносится на задание того же тренажёра (ttWidthLike в
// trainer-capture.js — там же почему карточки, а не узла). → ширина карточки
function widthLike(ref, gen){
  return ttWidthLike(ref && ref.gen && ref.gen.tid, ref && ref.css && ref.css.w, gen);
}
// ширина карточки для задания из панели — до снимка (снимок делается сразу нужной ширины)
function widthForNewTask(gen){
  const st = currentTaskStack();
  return st ? widthLike(st.last, gen) : null;
}
// куда в стопке st ложится следующее задание размером w×h.
// Раскладка по листу (см. «Раскладка по листу» выше): столбики по три вправо
// до правого края листа, где стопка началась; дальше — новый ряд столбиков
// под этим от того же левого края; лист кончился — лист ниже
function stackSlot(st, w, h){
  const flow = st.members.filter(o => Number.isFinite(o.stack.i));
  const g = taskGapOf(flow[0] || st.last);
  const i = flow.length ? Math.max(...flow.map(o => o.stack.i)) + 1 : 0;
  // стопки до раскладки по листу не знают c/b: столбик — по номеру, ряд один
  const colOf = o => Number.isFinite(o.stack.c) ? o.stack.c : Math.floor(o.stack.i / STACK_ROWS);
  const bandOf = o => Number.isFinite(o.stack.b) ? o.stack.b : 0;
  const sw = sheetWpx(), sh = sheetHpx();
  const left = st.x0;
  const fr = taskFrame();   // в презентации «лист» — это слайд, и следующего листа нет
  const pageL = fr ? fr.x + g : Math.floor(st.x0 / sw) * sw + g, right = fr ? fr.x + fr.w - g : pageL - g + sw - g;
  const pageBottom = top => fr ? fr.y + fr.h - g : (Math.floor(top / sh) + 1) * sh - g;
  // задание шире, чем осталось от начала стопки до края листа (другой
  // тренажёр крупнее), — новый ряд начинается левее, но в пределах листа
  const bandX = () => (left + w <= right) ? left : Math.max(pageL, right - w);
  let c = 0, b = 0, colX = left, colR = left + w, y = st.y0, k = 0, bandTop = st.y0, bandBot = st.y0;
  if (flow.length){
    const last = flow.reduce((a, o) => o.stack.i > a.stack.i ? o : a);
    c = colOf(last); b = bandOf(last);
    const col = flow.filter(o => colOf(o) === c).map(objectBBox);
    const band = flow.filter(o => bandOf(o) === b).map(objectBBox);
    colX = Math.min(...col.map(q => q.minX)); colR = Math.max(...col.map(q => q.maxX));
    y = Math.max(...col.map(q => q.maxY)) + g; k = col.length;
    bandTop = Math.min(...band.map(q => q.minY)); bandBot = Math.max(...band.map(q => q.maxY));
  }
  const obs = taskObstacles();
  for (let guard = 0; guard < 2000; guard++){
    if (k < STACK_ROWS && y + h <= pageBottom(bandTop)){
      const r = { x: colX, y, w, h };
      // на месте чужое задание (другая стопка, «+») — обходим вниз по столбику
      const hit = rectHits(r, obs, g - 0.5);
      if (!hit) return { slot: r, i, gap: g, c, b };
      y = hit.y1 + g; bandBot = Math.max(bandBot, hit.y1);
      continue;
    }
    // столбик полон или упёрся в низ листа — новый столбик справа, если он
    // помещается до правого края листа: через край на соседний лист не прыгаем
    const nx = colR + g;
    c++; k = 0;
    if (nx + w <= right){ colX = nx; colR = nx + w; y = bandTop; continue; }
    // не помещается — новый ряд под этим, от того же левого края, откуда
    // начали (учитель начал там, где ему удобно, — и продолжаем там же);
    // ниже на листе места нет — с верха листа под ним
    b++;
    let top = bandBot + g;
    if (fr && top + h > pageBottom(bandTop)) break;   // слайд заполнен — место ниже по коду
    if (top + h > pageBottom(bandTop)) top = (Math.floor(bandTop / sh) + 1) * sh + g;
    colX = bandX(); colR = colX + w; y = top; bandTop = top; bandBot = top;
  }
  return { slot: findFreeSpotInView(w, h), i, gap: g, c, b };
}
// задание не ложится поперёк границы листа: пересекает её — переезжает на
// соседний лист справа (снизу), к самому краю с отступом g. Задание крупнее
// листа так не поставить — остаётся как есть
function snapIntoSheet(r, g){
  if (taskFrame()) return r;   // у слайда нет границ листов: сдвиг увёл бы за его край
  const sw = sheetWpx(), sh = sheetHpx();
  let x = r.x, y = r.y;
  if (r.w <= sw - 2 * g){
    const p = Math.floor(x / sw);
    if (x < p * sw + g) x = p * sw + g;
    else if (x + r.w > (p + 1) * sw - g) x = (p + 1) * sw + g;
  }
  if (r.h <= sh - 2 * g){
    const p = Math.floor(y / sh);
    if (y < p * sh + g) y = p * sh + g;
    else if (y + r.h > (p + 1) * sh - g) y = (p + 1) * sh + g;
  }
  return { x, y, w: r.w, h: r.h };
}
// первое задание новой стопки — в левом верхнем углу видимой части (там, где
// учитель сейчас работает, а не в углу листа: угол часто уже занят), но не
// поперёк границы листа (snapIntoSheet). Сначала ищем место, где поместится
// весь столбик, потом — хотя бы задание
function newStackSpot(w, h, g){
  const v = taskViewRect();
  const obs = taskObstacles();
  const area = { x: v.x + g, y: v.y + g, w: Math.max(0, v.w - 2 * g), h: Math.max(0, v.h - 2 * g) };
  const snap = r => snapIntoSheet(r, g);
  const colH = Math.min(area.h, STACK_ROWS * h + (STACK_ROWS - 1) * g);
  let r = nearestFreeSpot(area, w, colH, obs, area.x + w / 2, area.y + colH / 2, g, snap);
  if (r) return { x: r.x, y: r.y, w, h };
  r = nearestFreeSpot(area, w, h, obs, area.x + w / 2, area.y + h / 2, g, snap);
  if (r) return r;
  // на экране не нашлось — как раньше, но тоже на лист, если там свободно
  const f = findFreeSpotInView(w, h);
  const s = snapIntoSheet(f, g);
  return rectHits(s, obs, g - 0.5) ? f : s;
}

// снимок задания с разбором (captureTaskWithSolution) — в trainer-capture.js

// Панель тренажёра и пакетная вставка готовят одну и ту же карточку.
// Место и запись в историю выбирает вызывающая сторона для всего пакета.
function taskImageFromShot({dataUrl, task, gen, shot, cw}, sz, id){
  const card = shot?.card, css = shot?.css;
  // Промпт №66: задание с тренажёра сразу закреплено — ластиком его не
  // стереть и случайным касанием не сдвинуть (двигают его после двойного
  // клика, как любую закреплённую картинку; открепить — из меню)
  const obj = { id: id || uid(), type:'image', src: dataUrl, w: sz.w, h: sz.h, natW: sz.natW, natH: sz.natH, locked: true };
  if (task) obj.task = task;
  if (gen) obj.gen = gen;   // Промпт №68: из чего делать «ещё такое же»
  if (card && card.r > 0) obj.card = card;   // Промпт №70: скругление карточки (renderImageObject)
  if (css) obj.css = Object.assign({}, css, cw ? { cw } : {});
  if (shot && shot.sol) obj.sol = shot.sol;   // «Тренировка»: разбор по кнопке (trainer-tasks.js)
  if (shot && shot.tkey) obj.tkey = shot.tkey;   // ключ задания для журнала кабинета (task-key.js)
  return obj;
}

// вставка одной готовой картинки задания на доску — тот же формат объекта,
// что и у обычной вставленной картинки (см. imgModalInsert выше).
// beside — исходное задание для «ещё такое же» и сторона (src, dir); без
// него задание идёт в стопку (из панели тренажёров).
// shot — результат captureTrainerNode (card, css); cw — заданная ширина узла.
// place = { x, y, w, h } — место и размер выбрал сам учитель (ручное
// размещение с призраком): задание начинает там новую стопку
async function insertTaskImage(dataUrl, task, gen, beside, shot, cw, place){
  const sz = await taskImageSize(dataUrl);
  const css = shot && shot.css;
  if (typeof place === 'function'){
    place = place();
    if (!place) return null;
  }
  let pt, gap, stack = null;
  if (place){
    sz.w = place.w; sz.h = place.h;
    pt = { x: place.x, y: place.y };
    gap = taskGapFor(sz.h);
    stack = { id: 'st' + uid(), i: 0, x0: pt.x, y0: pt.y, c: 0, b: 0 };
  } else if (beside){
    const src = beside.src;
    if (css && src.css && src.css.w){ const s = taskScaleOf(src); sz.w = css.w * s; sz.h = css.h * s; }
    gap = taskGapOf(src);
    const spot = findSpotBeside(src, sz.w, sz.h, beside.dir);
    pt = { x: spot.x, y: spot.y };
    if (src.stack) stack = { id: src.stack.id, x0: src.stack.x0, y0: src.stack.y0 };
  } else {
    const st = currentTaskStack();
    if (css){
      const s = st ? stackTaskScale(st) : (rememberedTaskScale() || scaleForNewStack(css));
      sz.w = css.w * s; sz.h = css.h * s;
    }
    if (st){
      const p = stackSlot(st, sz.w, sz.h);
      pt = { x: p.slot.x, y: p.slot.y }; gap = p.gap;
      stack = { id: st.id, i: p.i, x0: st.x0, y0: st.y0, c: p.c, b: p.b };
    } else {
      gap = taskGapFor(sz.h);
      const spot = newStackSpot(sz.w, sz.h, gap);
      pt = { x: spot.x, y: spot.y };
      stack = { id: 'st' + uid(), i: 0, x0: pt.x, y0: pt.y, c: 0, b: 0 };
    }
  }
  // №117: откуда бы ни пришло место (стопка, «ещё такое же», призрак), в
  // презентации задание целиком на слайде, иначе deckClipSlide его обрежет
  if (taskFrame() || verticalLayout()){
    const rect = { x: pt.x, y: pt.y, w: sz.w, h: sz.h };
    const q = taskFrame() ? deckFitTaskRect(rect, gap) : verticalFitTaskRect(rect);
    pt = { x: q.x, y: q.y }; sz.w = q.w; sz.h = q.h;
    if (stack && stack.i === 0){ stack.x0 = pt.x; stack.y0 = pt.y; }
  }
  const obj = taskImageFromShot({dataUrl, task, gen, shot, cw}, sz, place?.id);
  obj.points = [pt];
  if (stack) obj.stack = stack;
  obj.gap = gap;
  obj.addedAt = Date.now();
  pushUndo();
  B.objects.push(obj);
  // Б3 кабинета: событие «на доске» ученику текущей сессии (board-memory.js);
  // в объект доски о памяти ничего не пишется
  plusRemember(B, obj);
  if (window.BoardMemory) window.BoardMemory.taskAdded(obj);
  if (B.kind === 'deck' || followAddedTask || place?.fromWork) {
    revealWorldRect({ x: pt.x, y: pt.y, w: sz.w, h: sz.h }, B.kind !== 'deck');
  }
  return obj;
}

trainersAddBtn.addEventListener('click', async () => {
  syncTrainersFrame();
  if (!trainersOpenId || !B) return;
  let win;
  try { win = trainersIframe.contentWindow; void win.document; } catch(e){ win = null; }
  if (!win){ showTrainersToast('Не удалось получить доступ к тренажёру'); return; }
  trainersAddBtn.disabled = true;
  // пока снимаем, пример в кадре менять нельзя — снялось бы полузаменённое
  trainersRefreshBtn.disabled = true;
  // цикл снятия — общий со вкладкой-панелью (trainer-capture.js): задание
  // оттуда и отсюда должно получаться одинаковым
  const res = await ttSnapTrainerTasks(win, trainersOpenId, trainersOpenHref, {
    widthFor: widthForNewTask,
    onShot: async (it) => {
      const inserted = await insertTaskImage(it.dataUrl, it.task, it.gen, null, it.shot, it.cw);
      if (inserted && it.source) inserted.variantSource = it.source;
      scheduleRedraw();   // каждое задание — на глазах, не дожидаясь остальных из пакета
    },
  });
  trainersAddBtn.disabled = false;
  trainersRefreshBtn.disabled = false;
  if (res.none){ showTrainersToast('Не нашли текущее задание — попробуйте сгенерировать заново'); return; }
  const added = res.added;
  if (added){
    saveDB(); scheduleRedraw();
    showTrainersToast(added === 1 ? 'Добавлено на доску' : `Добавлено на доску: ${added}`);
  } else {
    showTrainersToast('Не получилось добавить задание');
  }
});

/* ── Промпт №15 нового списка: «Обновить пример» рядом с «Добавить на доску» ──
   Урок идёт так: добавил задание → новый пример → добавил ещё. Кнопка ⟳
   живёт в шапке тренажёра, далеко от «Добавить», — эта кнопка нажимает ту
   же самую, без своей логики: что делает ⟳ в тренажёре (правила сессии,
   уровень, «Экзамен», история примеров), то и здесь. Порядок:
   1) видимая ⟳ самого тренажёра — #refreshBtn (арифметика, уравнения, ОГЭ,
      движки №9) или #mcqRefreshBtn (типы №9 с выбором ответа);
   2) где ⟳ у основного задания нет (деление в столбик, «Проценты»,
      логарифмы, тригонометрия) — __trainerState.newTask(), тот же новый
      пример того же типа, что у «+1» и у «ещё такое же» на доске;
   3) ЕГЭ и ОГЭ ч. 2: задания там — готовые прототипы, новый пример — это
      следующий прототип номера, кнопка «Следующий прототип ▶».
   Во 2) и 3) — только когда в кадре открыто задание: с экрана выбора типа
   newTask() открыл бы задание сам, а это уже не «обновить». */
// сама логика — в trainer-tasks.js (refreshTrainerIn): та же кнопка есть и в
// конструкторе работ (works.html)
function refreshTrainerInPanel(){
  syncTrainersFrame();
  if (!trainersOpenId) return 'notask';
  let win = null;
  try { win = trainersIframe.contentWindow; } catch (e) {}
  return refreshTrainerIn(win, trainersOpenId);
}
/* ── ОГЭ №1–5: «Добавить теорию на доску» ──
   У наборов №1–5 («Шина», тарифы…) под заданием кнопка «Показать теорию»:
   без неё задачу не решить. Раньше теория уезжала на доску довеском к
   КАЖДОМУ заданию — пять заданий набора давали пять одинаковых листов
   теории. Теперь у неё своя кнопка, рядом с «Показать теорию», и задание
   кладётся без неё. Кнопку (и подъём плавающей клавиатуры над рядом кнопок
   панели) кладёт в кадр сама доска — ttHookTrainerFrameDoc в
   trainer-capture.js, общий со вкладкой-панелью; файл тренажёра не трогаем. */
let theoryAdding = false;
async function addTheoryToBoard(btn){
  if (theoryAdding || !B) return;
  let doc = null;
  try { doc = trainersIframe.contentDocument; } catch (e) {}
  theoryAdding = true;
  btn.disabled = true; trainersAddBtn.disabled = true;
  try {
    const shot = await ttSnapTheory(doc);
    if (!shot){ showTrainersToast('У этого задания нет теории'); return; }
    await insertTaskImage(shot.dataUrl, null, null, null, shot, null);
    saveDB(); scheduleRedraw();
    showTrainersToast('Теория добавлена на доску');
  } catch (err) {
    console.error('[trainers panel] theory capture failed', err);
    showTrainersToast('Не получилось добавить теорию');
  } finally {
    btn.disabled = false; trainersAddBtn.disabled = false;
    theoryAdding = false;
  }
}

trainersRefreshBtn.addEventListener('click', () => {
  let res = 'notask';
  try { res = refreshTrainerInPanel(); } catch (err) { console.error('[trainers panel] refresh failed', err); }
  if (res !== 'ok'){
    showTrainersToast(res === 'single' ? 'У этого номера один прототип — другого примера нет' : 'Сначала откройте задание в тренажёре');
    return;
  }
  hideTrainersToast();
  // короткий оборот значка — видно, что нажатие дошло, даже если новый
  // пример похож на старый
  trainersRefreshBtn.classList.remove('spin');
  void trainersRefreshBtn.offsetWidth;
  trainersRefreshBtn.classList.add('spin');
});

/* ═══════════════════════════════════════════════════════════════════════
   СОПРЯЖЕНИЕ ПАНЕЛИ ТРЕНАЖЁРОВ С ДОСКОЙ (board-link.js, boards-panel.html)
   Панель можно вынести в отдельную вкладку, окно или на телефон/планшет:
   снимок задания делает она, а сюда приходит готовая картинка с теми же
   метаданными, что у встроенной панели, и ложится тем же insertTaskImage —
   стопка, масштаб, «ещё такое же», общая доска (session-share) работают
   с ней так же, как с заданием из встроенной панели.
   Здесь только окна доски; протокол, ключи устройств и очередь — в
   board-link.js. У просмотра доски учеником (?s=) приёма нет: это не
   доска учителя. */
const linkModalEl = document.getElementById('linkModalBackdrop');
const linkAskEl = document.getElementById('linkAsk');
const linkQueueEl = document.getElementById('linkQueue');
const linkToastEl = document.getElementById('linkToast');
const LINK_ASK_TIMEOUT_MS = 110000;   // чуть меньше, чем панель ждёт ответа
let linkAskResolve = null;
const linkAllBoards = document.getElementById('linkAllBoards');
function canShareBoardCatalog(){
  return !!B && boardActive && boardAccess === 'full' && (!B.cloudBoardId || B.cloudRole === 'owner');
}
function boardLinkCatalog(){
  if (!linkModalEl.classList.contains('open') || !linkAllBoards.checked || !canShareBoardCatalog()) return null;
  return liveBoards().filter(b => !boardIsDeck(b) && (!b.cloudBoardId || b.cloudRole === 'owner'))
    .map(b => ({ id: b.id, name: b.name || '' }));
}
function boardLinkPanelUrl(code){
  const u = new URL('boards-panel.html', location.href);
  u.search = '';
  // код — в «#», а не в ?: часть после # не уходит на сервер и в его логи
  u.hash = code ? 'pair=' + code : '';
  return u.toString();
}
// доска занята — задание с панели ждёт в очереди, а не ложится поверх
// открытого окна или чужого действия
function boardLinkBusy(){
  if (!B || !boardActive || !sideBoardAllowed(B) || boardAccess === 'view') return true;
  if (document.querySelector('.bd-modal-backdrop.open')) return true;
  if (linkAskEl.classList.contains('show')) return true;
  if (placeGhost) return true;   // идёт ручное размещение — следующее ждёт
  // №117: слайды листают ползунком — неясно, на какой класть; ждём, где остановятся
  if (B.kind === 'deck' && typeof deckFast !== 'undefined' && deckFast) return true;
  return false;
}
// присланное устройством проверяем по форме: ключ знает только своё
// устройство, но кривое сообщение не должно ронять доску
function boardLinkPayload(p){
  if (!p || typeof p.img !== 'string' || !/^data:image\/(png|webp|jpeg);base64,/.test(p.img)) return null;
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v)) ? v : null;
  const css = obj(p.css);
  if (css && !(css.w > 0 && css.h > 0)) return null;
  return { img: p.img, task: obj(p.task), gen: obj(p.gen), source: obj(p.source),
    cw: (typeof p.cw === 'number' && p.cw > 0) ? p.cw : null,
    shot: { card: obj(p.card), css, sol: obj(p.sol),
      // ключ задания для журнала кабинета (А1/Б3); кривой — просто без ключа
      tkey: (typeof p.tkey === 'string' && /^[a-z0-9_]+:[^\s]{1,190}$/.test(p.tkey)) ? p.tkey : undefined } };
}
let workTasksRunning = false, workTasksWake = false, workTasksTimer;
async function receiveWorkTasks(){
  const target = B, owner = window.CURRENT_USER?.id;
  if (!owner || !window.BoardWorkTransfer || window.__boardViewer || guestBoardSession || !viewReady || !boardActive
      || !target || boardIsDeck(target) || isTrashed(target) || boardAccess === 'view' || boardsStorageLocked) return;
  if (workTasksRunning){ workTasksWake = true; return; }
  clearTimeout(workTasksTimer);
  const active = () => boardActive && viewReady && B === target && window.CURRENT_USER?.id === owner
    && !boardIsDeck(target) && !isTrashed(target) && !boardsStorageLocked
    && !boardLinkBusy() && !penStroke && !eraseGesture && !dragMode;
  workTasksRunning = true;
  try {
    const done = await BoardWorkTransfer.receive(owner, target.id, async (id, item) => {
      if (!active()) return false;
      const it = boardLinkPayload(item);
      const hot = it?.task?.hot;
      if (!it || !it.shot.css || !hot || !Array.isArray(hot.fields) || !Array.isArray(hot.opts)
          || !hotIsUsable(it.task, hot)) return 'invalid';
      let card = target.objects.find(o => o.id === id);
      if (!card){
        const src = getImg(it.img);
        try { await src.decode(); } catch (e) { return 'invalid'; }
        card = await insertTaskImage(it.img, it.task, it.gen, null, it.shot, it.cw, () => {
          if (!active()) return null;
          const css = it.shot.css, view = taskViewRect();
          const scale = Math.min(scaleForNewStack(css), .85 * view.w / css.w, .85 * view.h / css.h);
          return { ...findFreeSpotInView(css.w * scale, css.h * scale), id, fromWork: true };
        });
        if (!card) return false;
        if (it.source) card.variantSource = it.source;
        saveDB();
        scheduleRedraw();
      }
      // Оставляем работу в очереди до подтверждённого штатного сохранения.
      if (B !== target) return false;
      cancelPendingSave();
      const saved = await idbSaveDB();
      if (!saved || !target.objects?.some(o => o.id === id)) return false;
      if (B === target) showLinkToast('Задание добавлено из «Работ»');
      return 'added';
    });
    if (!done && B === target && boardActive) workTasksTimer = setTimeout(receiveWorkTasks, 1200);
  } catch (error) {
    console.warn('[доски] вставка задания из работы', error);
  } finally {
    workTasksRunning = false;
    if (workTasksWake){
      workTasksWake = false;
      queueMicrotask(receiveWorkTasks);
    }
  }
}
// У изолированного редактора пометок нет очереди из «Работ».
window.BoardWorkTransfer?.channel?.addEventListener('message', ({data}) => {
  if (data?.type === 'queued' && data.boardId === B?.id) receiveWorkTasks();
});
window.addEventListener('focus', receiveWorkTasks);

function variantGroup(o){
  return o?.variantBatch && (o.variantGroup || o.variantBatch);
}
// На следующем листе сохраняем отступ от края, в том числе после ручного сдвига.
function layoutVariantCards(cards, direction, obstacles, anchor){
  const down = direction !== 'right', sw=sheetWpx(), sh=sheetHpx();
  const gap=Math.min(24,sw/12,sh/12), positions=[];
  const { first, last, top, bottom } = boardSheetLimits();
  const size = (last - first + 1) * (bottom - top + 1);
  let col=clamp(Math.floor(anchor.x/sw),first,last), row=clamp(Math.floor(anchor.y/sh),top,bottom);
  const crossLimit = (down ? sw : sh)-gap-Math.max(...cards.map(o=>down ? o.w : o.h));
  const cross = Math.max(gap,Math.min(down ? anchor.x-col*sw : anchor.y-row*sh,crossLimit));
  let x=col*sw+(down ? cross : Math.max(gap,anchor.x-col*sw));
  let y=row*sh+(down ? Math.max(gap,anchor.y-row*sh) : cross);
  let steps=0;
  function advance(){
    if (++steps>=size) throw Error('Не хватает места для варианта');
    if (down){
      if (++row > bottom){ row=top; col=col===last ? first : col+1; }
    } else if (++col > last){ col=first; row=row===bottom ? top : row+1; }
    x=col*sw+(down ? cross : gap); y=row*sh+(down ? gap : cross);
  }
  for (const card of cards){
    while (true){
      // После правки карточка может быть больше листа. Её размер сохраняем.
      const left=col*sw+gap, top=row*sh+gap;
      const fits=down ? y+card.h<=(row+1)*sh-gap+0.5 || y===top :
        x+card.w<=(col+1)*sw-gap+0.5 || x===left;
      if (!fits){advance();continue;}
      const hit=obstacles.find(b=>b.maxX+gap>x+.5 && b.minX-gap<x+card.w-.5 && b.maxY+gap>y+.5 && b.minY-gap<y+card.h-.5);
      if (hit){ if(down)y=hit.maxY+gap;else x=hit.maxX+gap;continue; }
      positions.push({x,y});
      obstacles.push({minX:x,minY:y,maxX:x+card.w,maxY:y+card.h});
      if (down) y+=card.h+gap; else x+=card.w+gap;
      break;
    }
  }
  return positions;
}
function layoutCompactVariant(cards, obstacles, anchor){
  const sw = sheetWpx(), sh = sheetHpx(), gap = Math.min(24,sw/12,sh/12);
  if (verticalLayout() || sw < sh) return layoutVariantCards(cards, 'down', obstacles, anchor);
  const positions = [];
  let col = clamp(Math.floor(anchor.x/sw),0,SHEET_COLS-1), row = clamp(Math.floor(anchor.y/sh),0,SHEET_ROWS-1);
  let x = Math.max(col*sw+gap,anchor.x), y = Math.max(row*sh+gap,anchor.y);
  let rowBottom = y, visited = 0;
  for (const card of cards){
    while (true){
      if (y+card.h > (row+1)*sh-gap+.5){
        if (++visited >= SHEET_COLS*SHEET_ROWS) throw Error('Не хватает места для варианта');
        if (++col === SHEET_COLS){col=0; row=(row+1)%SHEET_ROWS;}
        x = col*sw+gap; y = row*sh+gap; rowBottom = y;
      }
      if (x+card.w > (col+1)*sw-gap+.5){
        x = col*sw+gap; y = rowBottom+gap; rowBottom = y;
        continue;
      }
      const hit = obstacles.find(b => b.maxX+gap>x+.5 && b.minX-gap<x+card.w-.5 &&
        b.maxY+gap>y+.5 && b.minY-gap<y+card.h-.5);
      if (hit){
        x = hit.maxX+gap;
        rowBottom = Math.max(rowBottom,hit.maxY);
        continue;
      }
      positions.push({x,y});
      x += card.w+gap;
      rowBottom = Math.max(rowBottom,y+card.h);
      break;
    }
  }
  return positions;
}
// Для печати нужен целиком свободный лист, по одному на каждую страницу PDF.
function layoutVariantPages(pages,direction,boxes,anchor){
  const sw=sheetWpx(), sh=sheetHpx(), gap=Math.min(24,sw/12,sh/12);
  const limits = boardSheetLimits();
  const cols = limits.last - limits.first + 1, rows = limits.bottom - limits.top + 1;
  const col = clamp(Math.floor(anchor.x/sw),limits.first,limits.last) - limits.first;
  const row = clamp(Math.floor(anchor.y/sh),limits.top,limits.bottom) - limits.top;
  const vertical=direction==='down';
  const size = cols*rows;
  let index = vertical ? col*rows+row : row*cols+col, visited = 0;
  function nextSheet(){
    while (visited++ < size){
      const n = index++ % size;
      const c = (vertical ? Math.floor(n/rows) : n%cols) + limits.first;
      const r = (vertical ? n%rows : Math.floor(n/cols)) + limits.top;
      const x = c*sw, y = r*sh;
      if (!boxes.some(b => b.maxX >= x && b.minX < x+sw && b.maxY >= y && b.minY < y+sh)) return {x,y};
    }
    throw Error('Не хватает пустых листов');
  }
  return pages.map(o=>{
    const sheet=nextSheet();
    return {x:sheet.x+(sw-o.w)/2,y:sheet.y+gap};
  });
}
function rearrangeVariant(selected,direction){
  const group=variantGroup(selected);
  if (!group || boardAccess==='view') return;
  const cards=B.objects.filter(o=>variantGroup(o)===group);
  if (cards.some(o=>!mayTouch(o))) return;
  if (cards.every(o=>o.variantNumber)) cards.sort((a,b)=>a.variantNumber-b.variantNumber);
  else cards.sort((a,b)=>a.addedAt-b.addedAt);
  const boxes=B.objects.filter(o=>isBoardContent(o) && variantGroup(o)!==group).map(objectBBox);
  const layout=selected.css ? layoutVariantCards : layoutVariantPages;
  const positions=layout(cards,direction,boxes,cards[0].points[0]);
  pushUndo({ids:cards.map(o=>o.id)});
  cards.forEach((o,i)=>{o.points=[positions[i]];});
  saveDB();scheduleRedraw();updateContextMenu();
}
async function insertBoardVariant(p){
  const target = B;
  const active = () => target && B === target && boardActive && boardAccess !== 'view' && B.kind !== 'deck' && target.id === p.boardId;
  if (!active() || !['pages','cards'].includes(p.variant) || typeof p.batch !== 'string' ||
      !Array.isArray(p.items) || !p.items.length) throw Error('Вариант не относится к открытой доске');
  const alreadyAdded = () => target.objects.some(o => o.variantBatch === p.batch);
  if (alreadyAdded()) return;
  const paper = p.variant === 'pages';
  const decoded = [];
  for (const item of p.items){
    const it = boardLinkPayload(item);
    if (!it || !it.shot.css || !Number.isFinite(it.shot.css.w) || !Number.isFinite(it.shot.css.h))
      throw Error('Нет изображения задания или листа');
    const img = new Image();
    img.src = it.img;
    await img.decode();
    const o = {id:uid(),type:'image',src:it.img,natW:img.naturalWidth,natH:img.naturalHeight,
      locked:true,addedAt:Date.now(),variantBatch:p.batch};
    o.variantNumber = Number.isInteger(item.number) && item.number>0 ? item.number : decoded.length+1;
    if (!paper){
      o.css = it.shot.css;
      o.variantGroup = typeof p.group==='string' ? p.group : p.batch;
      if (typeof item.blockId==='string') o.variantBlock=item.blockId;
      if (item.source && typeof item.source==='object') o.variantSource = item.source;
      if (it.task){
        const {hot} = it.task;
        if (!hot || !hotIsUsable(it.task,hot)) throw Error('Нет полей для проверки ответа');
        o.task = it.task;
      }
      if (it.gen) o.gen = it.gen;
      if (it.shot.sol) o.sol = it.shot.sol;
      if (it.shot.card) o.card = it.shot.card;
      if (it.shot.tkey) o.tkey = it.shot.tkey;
    }
    decoded.push(o);
  }
  if (!active()) throw Error('Исходная доска закрыта');
  if (alreadyAdded()) return;
  // Если подтверждение одиночной отправки потерялось, «Все оставшиеся»
  // может включать ту же карточку в другую пачку.
  const present=new Set(target.objects.filter(o=>o.variantGroup===p.group).map(o=>o.variantBlock));
  const objects=decoded.filter(o=>!o.variantBlock || !present.has(o.variantBlock));
  if (!objects.length) return;
  const sw = sheetWpx(), sh = sheetHpx(), vertical = B.pageOrder === 'v';
  const boxes = B.objects.filter(isBoardContent).map(objectBBox);
  const center = viewportCenterWorld();
  const limits = boardSheetLimits();
  const col = clamp(Math.floor(center.x/sw),limits.first,limits.last), row = clamp(Math.floor(center.y/sh),limits.top,limits.bottom);
  const gap = Math.min(24,sw/12,sh/12), innerW = sw-2*gap, innerH = sh-2*gap;
  for (const o of objects){
    const ratio=o.natH/o.natW;
    o.w=Math.min(paper ? innerW : o.css.w,innerW,innerH/ratio); o.h=o.w*ratio;
  }
  if (paper){
    const direction=p.layout || (vertical?'down':'right');
    const positions=layoutVariantPages(objects,direction,boxes,center);
    objects.forEach((o,i)=>{o.points=[positions[i]];});
  }
  if (!paper){
    const group=variantGroup(objects[0]), compact=p.layout==='compact';
    const direction=p.layout==='right' || compact && sw>=sh ? 'right' : 'down';
    const previous=B.objects.filter(o=>variantGroup(o)===group);
    const last=previous.at(-1);
    let anchor={x:col*sw+gap,y:row*sh+gap};
    if (last){
      const pt=last.points[0];
      anchor={x:pt.x+(direction==='right'?last.w+gap:0),y:pt.y+(direction==='down'?last.h+gap:0)};
    }
    const positions = compact
      ? layoutCompactVariant(objects,boxes,last && direction==='right' ? last.points[0] : anchor)
      : layoutVariantCards(objects,direction,boxes,anchor);
    objects.forEach((o,i)=>{o.points=[positions[i]];});
  }
  pushUndo({ids:[]});
  for (const o of objects) B.objects.push(o);
  saveDB(); scheduleRedraw();
  const first = objects[0];
  // Учитель, вернувшись из каталога, сразу увидит начало варианта.
  if (paper || followAddedTask) revealWorldRect({...first.points[0],w:first.w,h:first.h}, !paper);
  if (!paper && window.BoardMemory) objects.forEach(o => BoardMemory.taskAdded(o));
  showLinkToast((paper ? 'Добавлено листов: ' : 'Добавлено заданий: ') + objects.length);
  boardLink.stateChanged();
}
async function boardLinkInsert(p, dev){
  if (p && p.variant) return insertBoardVariant(p);
  const it = boardLinkPayload(p);
  if (!it) throw new Error('задание пришло в неверном виде');
  const inserted = await insertTaskImage(it.img, it.task, it.gen, null, it.shot, it.cw);
  if (inserted && it.source) inserted.variantSource = it.source;
  saveDB(); scheduleRedraw();
  showLinkToast('Задание с «' + dev.name + '» на доске');
  if (boardLink) boardLink.stateChanged();
}
// ширина узла для снимка на панели — та же, что взяла бы встроенная панель
// (widthForNewTask): вид и ширина последнего задания видимой стопки
function boardLinkState(){
  let ref = null;
  if (B && boardActive){
    try {
      const st = currentTaskStack();
      if (st && st.last) ref = { tid: (st.last.gen && st.last.gen.tid) || null, w: (st.last.css && st.last.css.w) || null };
    } catch (e) {}
  }
  // плотность снимка — как у встроенной панели этой доски: задание с
  // телефона не должно весить больше такого же отсюда
  return { ref, board: B ? (B.name || '') : '', student: window.MathhThemeProfile?.info().studentName || '',
    theme: linkedTrainerTheme(), variants: !!B && B.kind !== 'deck' && boardAccess !== 'view', scale: ttCaptureScale() };
}
function boardLinkAsk(dev){
  return new Promise(resolve => {
    document.getElementById('linkAskText').textContent = dev.allBoards
      ? 'Разрешить «' + dev.name + '» отправлять задания на все ваши доски?'
      : 'Подключить «' + dev.name + '»?';
    linkAskEl.classList.add('show');
    // ушли от доски и не ответили — отказ: висящее окошко держало бы все
    // остальные запросы и задания
    const t = setTimeout(() => finish(false), LINK_ASK_TIMEOUT_MS);
    function finish(ok){
      clearTimeout(t);
      linkAskResolve = null;
      linkAskEl.classList.remove('show');
      resolve(ok);
    }
    linkAskResolve = finish;
  });
}
document.getElementById('linkAskAllow').addEventListener('click', () => { if (linkAskResolve) linkAskResolve(true); });
document.getElementById('linkAskDeny').addEventListener('click', () => { if (linkAskResolve) linkAskResolve(false); });
function showLinkToast(msg){
  linkToastEl.textContent = msg;
  linkToastEl.classList.add('show');
  clearTimeout(showLinkToast._t);
  showLinkToast._t = setTimeout(() => linkToastEl.classList.remove('show'), 2400);
}
let linkQrCode = null;
function renderBoardLink(){
  if (!boardLink) return;
  const n = boardLink.queueLength();
  linkQueueEl.textContent = n ? 'Задания с панели: ещё ' + n + ' в очереди' : '';
  linkQueueEl.classList.toggle('show', n > 0);
  if (!linkModalEl.classList.contains('open')) return;
  const code = boardLink.code;
  const canShare = canShareBoardCatalog();
  linkAllBoards.disabled = !canShare;
  if (!canShare) linkAllBoards.checked = false;
  document.getElementById('linkScope').hidden = !canShare;
  document.getElementById('linkScopeHint').hidden = !canShare;
  document.getElementById('linkScopeHint').textContent = linkAllBoards.checked
    ? 'Панель сможет отправлять задания на все ваши доски.'
    : 'Только доски, которые уже разрешены для этой панели.';
  document.getElementById('linkModalTitle').textContent = 'Панель тренажёров для доски «' + ((B && B.name) || 'Без названия') + '»';
  document.getElementById('linkCode').textContent = BoardLink.formatCode(code);
  document.getElementById('linkUrl').textContent = boardLinkPanelUrl('').replace(/^https?:\/\//, '');
  if (linkQrCode !== code){
    linkQrCode = code;
    try { document.getElementById('linkQr').innerHTML = MathhQR.svg(boardLinkPanelUrl(code)); } catch (e) { console.error(e); }
  }
  const list = document.getElementById('linkDevices');
  const devs = boardLink.devices();
  // поле имени, в котором сейчас печатают, не пересобираем — иначе курсор слетит
  if (list.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
  list.innerHTML = '';
  if (!devs.length){
    const e = document.createElement('div');
    e.className = 'bd-link-empty';
    e.textContent = 'Пока ни одного';
    list.appendChild(e);
  }
  devs.forEach(d => {
    const row = document.createElement('div');
    row.className = 'bd-link-dev';
    row.dataset.id = d.id;
    const dot = document.createElement('span');
    dot.className = 'bd-link-dot' + (d.online ? ' on' : '');
    dot.title = d.online ? 'в сети' : 'не в сети';
    const inp = document.createElement('input');
    inp.value = d.name;
    inp.maxLength = 40;
    inp.title = 'Имя устройства — можно поменять';
    inp.addEventListener('change', () => boardLink.rename(d.id, inp.value));
    const off = document.createElement('button');
    off.className = 'bd-link-btn';
    off.textContent = 'Отключить';
    off.addEventListener('click', () => boardLink.disconnect(d.id));
    row.append(dot, inp, off);
    list.appendChild(row);
  });
}
// у каждой доски свой код и свои устройства (board-link.js, setBoard): приём
// следует за доской, открытой в этой вкладке. Зовётся из openBoardReady и
// при выходе в список; boardLink объявлен ниже — до его объявления (ранний
// вызов при загрузке) обращение бросило бы ReferenceError, поэтому try
function linkFollowBoard(){
  try { if (boardLink) boardLink.setBoard(B && boardActive ? B.id : null); } catch (e) {}
}
const boardLink = (window.BoardLink && !window.__boardViewer && !guestBoardSession) ? BoardLink.createHost({
  isBusy: boardLinkBusy,
  insert: boardLinkInsert,
  placeManual: (p, dev) => {
    const it = boardLinkPayload(p);
    if (!it) return Promise.reject(new Error('задание пришло в неверном виде'));
    return placeTaskManually(it, '«' + dev.name + '»');
  },
  state: boardLinkState,
  ask: boardLinkAsk,
  accessCatalog: boardLinkCatalog,
  onChange: renderBoardLink,
}) : null;
linkFollowBoard();
function refreshTrainerTheme(){
  themeTrainerFrame();
  // При переходе между досками профиль уже сменился, а канал прежней доски
  // закрывается следующим шагом. Её панели сохраняют только собственную тему.
  if (boardActive && B && boardLink?.boardId === B.id) boardLink.stateChanged();
}
window.addEventListener('mathh:theme-profile', refreshTrainerTheme);
// При показе доски ученику оформление может прийти прямо из совместной сессии.
new MutationObserver(() => {
  refreshTrainerTheme();
}).observe(document.documentElement, {attributes:true, attributeFilter:['data-theme', 'data-mathh-accent', 'data-task-theme']});
function openLinkModal(){
  linkAllBoards.checked = false;
  linkModalEl.classList.add('open');
  if (boardLink) boardLink.setPairingVisible(true);   // телефон подключают, глядя на это окно
  renderBoardLink();
  clearInterval(openLinkModal._t);
  // точки «в сети» живут по времени, а не по событиям
  openLinkModal._t = setInterval(() => { if (linkModalEl.classList.contains('open')) renderBoardLink(); else clearInterval(openLinkModal._t); }, 2000);
}
function closeLinkModal(){
  linkModalEl.classList.remove('open');
  if (boardLink) boardLink.setPairingVisible(false);
  if (boardLink) boardLink.pump();
}
linkAllBoards.addEventListener('change', renderBoardLink);
const linkBtnEl = document.getElementById('bdTrainersLinkBtn');
if (!boardLink) linkBtnEl.style.display = 'none';
linkBtnEl.addEventListener('click', openLinkModal);
document.getElementById('linkModalClose').addEventListener('click', closeLinkModal);
linkModalEl.addEventListener('click', (e) => { if (e.target === linkModalEl) closeLinkModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && linkModalEl.classList.contains('open')) closeLinkModal(); });
document.getElementById('linkChangeCode').addEventListener('click', () => { if (boardLink) boardLink.changeCode(); });
// своя вкладка или окно этого же браузера подключается без кода (ключ —
// через общий localStorage). Окно открываем сразу по нажатию, до всего
// остального: после паузы браузер счёл бы его всплывающим и не открыл
function openPanelElsewhere(asWindow){
  if (!boardLink) return;
  const launch = boardLink.linkLocalPanel(boardLinkCatalog());
  const panel = new URL(boardLinkPanelUrl(''));
  if (launch) panel.hash = new URLSearchParams({ launch }).toString();
  panel.searchParams.set('board', B.id);
  const href = panel.href;
  const url = window.StudentMemory?.handoffUrl(href) || href;
  // окно — компьютерного размера: на широком панель показывает тренажёр
  // «по-компьютерному» (boards-panel.html, DESKTOP_MIN_W)
  if (asWindow) window.open(url, 'bdTrainersPanelWin-' + B.id, 'popup=yes,width=1100,height=900');
  else window.open(url, '_blank');
  closeLinkModal();
}
document.getElementById('linkOpenTab').addEventListener('click', () => openPanelElsewhere(false));
document.getElementById('linkOpenWin').addEventListener('click', () => openPanelElsewhere(true));

/* ═══════════════════════════════════════════════════════════════════════
   РУЧНОЕ РАЗМЕЩЕНИЕ ЗАДАНИЯ С ПРИЗРАКОМ (промпт «сопряжение панели», этап 2)
   «Добавить вручную» во встроенной панели или на вынесенной: на доске
   появляется само задание — его картинка, полупрозрачная, с пунктиром.
   Масштаб учитель выбирает, глядя на настоящую вёрстку задания (чтобы
   половина примера не уехала на новую строку или лист), а не на рамку.
   Призрак двигают и растягивают за углы с сохранением пропорций — мышью,
   пальцем или пером. За боковые ручки меняется ширина — так же, как у
   вставленного задания (reflowTaskWidth): не растяжением, а перестройкой
   под новую ширину, текст переносится, шрифт прежний; пока тянут — черновик.
   «Закрепить» превращает его в обычное задание
   (insertTaskImage с выбранным местом и размером, новая стопка оттуда),
   выбранный масштаб запоминается (noteTaskScale) для следующих заданий.

   Почему призрак — элемент поверх холста, а не объект доски: его не должно
   быть нигде, кроме экрана того, кто размещает. Объект в B.objects попал бы
   в сохранение, отмену, облако, совместную сессию к ученикам и выгрузку в
   PDF/картинку (они рисуют из B.objects). Отдельный слой не попадает
   никуда сам собой, без исключений в каждом из этих мест. */
let placeGhost = null;   // { board, it, x, y, w, h, ratio, minW, maxW, el, img, resolve, previewW, previewX, reflowing }
const PLACE_GHOST_MIN = 40;   // меньше призрак не сжать — за углы будет не ухватить
function placeGhostLayer(){
  let l = document.getElementById('bdGhostLayer');
  if (l) return l;
  l = document.createElement('div');
  l.id = 'bdGhostLayer';
  canvas.insertAdjacentElement('afterend', l);
  // колесо над призраком — всё равно масштаб и прокрутка доски
  bindBoardTrackpad(l);
  return l;
}
// стартовый размер призрака — тот, с которым задание легло бы само:
// выбранный учителем масштаб, иначе масштаб стопки, иначе «под экран»
async function placeGhostStartSize(it){
  const css = it.shot && it.shot.css;
  if (css && css.w > 0){
    const st = currentTaskStack();
    const s = rememberedTaskScale() || (st ? stackTaskScale(st) : scaleForNewStack(css));
    return { w: css.w * s, h: css.h * s };
  }
  const sz = await taskImageSize(it.img);
  return { w: sz.w, h: sz.h };
}
// → Promise<'placed' | 'cancelled'>; who — откуда задание (подпись на призраке)
async function placeTaskManually(it, who){
  if (placeGhost) throw new Error('уже идёт размещение');
  if (!B || !boardActive) return 'cancelled';
  const sz = await placeGhostStartSize(it);
  const v = taskViewRect();
  const css = it.shot && it.shot.css;
  const g = {
    board: B, it,
    w: sz.w, h: sz.h, ratio: sz.w / sz.h,
    x: v.x + (v.w - sz.w) / 2, y: v.y + Math.max(0, (v.h - sz.h) / 2),
    previewW: null, previewX: null, reflowing: null,
  };
  setPlaceGhostLimits(g);
  // ширину можно менять, только если есть вёрстка задания (gen.html) —
  // как у вставленного (taskCanReflow); у теории её нет
  const canReflow = !!(css?.w && (it.gen?.html != null || window.BoardVariantCard?.isOgeStory?.(it.source)));
  const el = document.createElement('div');
  el.className = 'bd-ghost';
  el.innerHTML = `<div class="bd-ghost-clip"><img alt="" draggable="false"></div>
    <span class="bd-ghost-h" data-c="nw"></span><span class="bd-ghost-h" data-c="ne"></span>
    <span class="bd-ghost-h" data-c="sw"></span><span class="bd-ghost-h" data-c="se"></span>` +
    (canReflow ? `<span class="bd-ghost-s" data-s="w" title="Ширина задания"></span><span class="bd-ghost-s" data-s="e" title="Ширина задания"></span>` : '');
  // кнопки — отдельной плашкой рядом с призраком, а не внутри него: так их
  // можно удержать в пределах экрана, куда бы призрак ни утащили
  const bar = document.createElement('div');
  bar.className = 'bd-ghost-bar';
  bar.innerHTML = `<span class="bd-ghost-who"></span>
    <button type="button" class="bd-ghost-pin">Закрепить</button>
    <button type="button" class="bd-ghost-cancel">Отмена</button>`;
  g.el = el; g.bar = bar;
  g.img = el.querySelector('img');
  g.img.src = it.img;
  bar.querySelector('.bd-ghost-who').textContent = who ? 'Задание с ' + who : 'Задание';
  const layer = placeGhostLayer();
  layer.append(el, bar);
  wirePlaceGhost(g);
  placeGhost = g;
  syncPlaceGhost();
  return new Promise(resolve => { g.resolve = resolve; });
}
// пределы угла — те же, что у растягивания задания за угол (applyHandle)
function setPlaceGhostLimits(g){
  const css = g.it.shot && g.it.shot.css;
  g.minW = Math.max(PLACE_GHOST_MIN / cam.zoom, css && css.w ? TASK_MIN_S * css.w : 0);
  g.maxW = css && css.w ? TASK_MAX_S * css.w : Infinity;
}
function syncPlaceGhost(){
  const g = placeGhost;
  if (!g) return;
  // доску сменили или закрыли посреди размещения — задание не теряем
  // молча: размещение отменяется, панель узнает об этом
  if (B !== g.board || !boardActive){ endPlaceGhost('cancelled'); return; }
  const z = cam.zoom;
  // черновик ширины: рамка новой ширины, прежний снимок в ней обрезан (тянут
  // левый край — снимок прижат к правому), как у вставленного задания
  const gx = g.previewX != null ? g.previewX : g.x, gw = g.previewW != null ? g.previewW : g.w;
  const L = (gx - cam.x) * z, T = (g.y - cam.y) * z, W = gw * z, H = g.h * z;
  Object.assign(g.el.style, { left: L + 'px', top: T + 'px', width: W + 'px', height: H + 'px' });
  const rightAnchored = g.previewX != null && g.previewX !== g.x;
  Object.assign(g.img.style, { width: g.w * z + 'px', height: H + 'px', left: rightAnchored ? 'auto' : '0px', right: rightAnchored ? '0px' : 'auto' });
  // плашка — под призраком по центру; не помещается снизу — над ним; и в
  // любом случае внутри видимой части доски
  const lw = canvas.clientWidth || cssW, lh = canvas.clientHeight || cssH;
  const bw = g.bar.offsetWidth, bh = g.bar.offsetHeight, M = 8;
  let bx = L + W / 2 - bw / 2, by = T + H + 10;
  if (by + bh > lh - 76) by = T - bh - 10;   // снизу — док инструментов
  bx = Math.max(M, Math.min(lw - bw - M, bx));
  by = Math.max(62, Math.min(lh - bh - 76, by));
  g.bar.style.left = bx + 'px'; g.bar.style.top = by + 'px';
}
function endPlaceGhost(result){
  const g = placeGhost;
  if (!g) return;
  placeGhost = null;
  g.el.remove(); g.bar.remove();
  scheduleRedraw();
  g.resolve(result);
  if (boardLink) boardLink.pump();   // очередь с панелей ждала этого
}
async function pinPlaceGhost(){
  const g = placeGhost;
  if (!g || g.pinning) return;
  if (B !== g.board){ endPlaceGhost('cancelled'); return; }
  g.pinning = true;
  // ширину ещё перестраивают — закрепляем уже перестроенное
  if (g.reflowing){ try { await g.reflowing; } catch (e) {} }
  if (placeGhost !== g) return;
  const it = g.it;
  try {
    const obj = await insertTaskImage(it.img, it.task, it.gen, null, it.shot, it.cw, { x: g.x, y: g.y, w: g.w, h: g.h });
    if (it.source) obj.variantSource=it.source;
    noteTaskScale(obj);
    saveDB();
    endPlaceGhost('placed');
  } catch (e) {
    console.error('[доска] не удалось закрепить задание', e);
    g.pinning = false;
    showLinkToast('Не получилось закрепить задание');
  }
}
function wirePlaceGhost(g){
  const el = g.el;
  // точка указателя в единицах доски (холст начинается правее панели)
  const worldAt = (e) => { const r = canvas.getBoundingClientRect(); return screenToWorld(e.clientX - r.left, e.clientY - r.top); };
  let drag = null;
  // правая кнопка не открывает меню браузера на призраке
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    // Призрак двигает и растягивает только левая кнопка. Колесо и правая —
    // всегда панорама доски, как на холсте: отдаём нажатие холсту, он сам
    // захватит указатель и поведёт доску (призрак при этом стоит на месте
    // относительно листа и едет вместе с доской через syncPlaceGhost)
    if (e.button !== 0){
      canvas.dispatchEvent(new PointerEvent('pointerdown', e));
      return;
    }
    if (g.reflowing) return;   // пока перестраивается — не трогаем
    const h = e.target.closest('.bd-ghost-h');
    const sd = e.target.closest('.bd-ghost-s');
    const p = worldAt(e);
    if (sd){
      // ширина: противоположный край стоит на месте
      drag = { side: sd.dataset.s, ax: sd.dataset.s === 'e' ? g.x : g.x + g.w };
    } else if (h){
      // противоположный угол стоит на месте — «якорь», как у картинки на доске
      const c = h.dataset.c;
      drag = { c, ax: c.includes('w') ? g.x + g.w : g.x, ay: c.includes('n') ? g.y + g.h : g.y };
    } else {
      drag = { c: null, dx: p.x - g.x, dy: p.y - g.y };
    }
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    el.classList.add('dragging');
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag) return;
    e.preventDefault();
    const p = worldAt(e);
    if (drag.side){
      const css = g.it.shot.css, s = g.w / css.w;
      // те же пределы ширины карточки, что у вставленного задания
      const lo = TASK_MIN_CW * s, hi = TASK_MAX_CW * s;
      const w = Math.max(lo, Math.min(hi, drag.side === 'e' ? p.x - drag.ax : drag.ax - p.x));
      g.previewW = w;
      g.previewX = drag.side === 'e' ? g.x : drag.ax - w;
    } else if (!drag.c){ g.x = p.x - drag.dx; g.y = p.y - drag.dy; }
    else {
      const sx = drag.c.includes('e') ? 1 : -1, sy = drag.c.includes('s') ? 1 : -1;
      // ширина — по большей из двух проекций: пером по диагонали тянут
      // неровно, и угол должен идти за ним, куда бы тот ни отклонился
      let w = Math.max((p.x - drag.ax) * sx, (p.y - drag.ay) * sy * g.ratio);
      w = Math.max(g.minW, Math.min(g.maxW, w));
      g.w = w; g.h = w / g.ratio;
      g.x = sx > 0 ? drag.ax : drag.ax - g.w;
      g.y = sy > 0 ? drag.ay : drag.ay - g.h;
    }
    syncPlaceGhost();
  });
  const end = () => {
    const d = drag;
    drag = null; el.classList.remove('dragging');
    if (d && d.side) reflowPlaceGhost(g, d.side);
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  g.bar.querySelector('.bd-ghost-pin').addEventListener('click', pinPlaceGhost);
  g.bar.querySelector('.bd-ghost-cancel').addEventListener('click', () => endPlaceGhost('cancelled'));
}
// отпустили боковую ручку — снять задание заново под новую ширину
async function reflowPlaceGhost(g, side){
  const it = g.it, css = it.shot.css;
  const worldW = g.previewW;
  if (worldW == null || Math.abs(worldW - g.w) < 1){ g.previewW = g.previewX = null; syncPlaceGhost(); return; }
  const s = g.w / css.w;
  const cw = taskCwFor(css, s, worldW);
  g.el.classList.add('busy');
  const job = genChain.then(() => it.shot.css.boardTemplate && /^fipi:/.test(it.source?.id || '')
    ? reflowBankTask(it.source, it.task, cw, !!it.shot.sol)
    : shotTaskAtWidth(it.gen, it.task, !!it.shot.sol, cw, it.shot.css.boardTemplate));
  genChain = job.catch(() => {});
  g.reflowing = job;
  try {
    const shot = await job;
    if (placeGhost !== g) return;
    // живые поля обязаны найтись и на перестроенном — иначе оставляем как было
    if (it.task && !shot.hot) throw new Error('на перестроенном задании не нашлось поле ответа');
    const right = g.x + g.w;
    it.img = shot.dataUrl;
    it.cw = cw;
    it.shot = Object.assign({}, it.shot, { css: shot.css, card: (shot.card && shot.card.r > 0) ? shot.card : it.shot.card });
    if (it.task) it.task = Object.assign({}, it.task, { hot: shot.hot });
    if (it.shot.sol && shot.solHot) it.shot.sol = Object.assign({}, it.shot.sol, { hot: shot.solHot });
    g.w = shot.css.w * s; g.h = shot.css.h * s; g.ratio = g.w / g.h;
    if (side === 'w') g.x = right - g.w;
    setPlaceGhostLimits(g);
    await new Promise(r => { g.img.onload = g.img.onerror = r; g.img.src = it.img; });
  } catch (e) {
    console.error('[доска] не удалось перестроить призрак под ширину', e);
    showLinkToast('Не получилось изменить ширину — попробуйте ещё раз');
  } finally {
    g.previewW = g.previewX = null;
    g.reflowing = null;
    g.el.classList.remove('busy');
    syncPlaceGhost();
  }
}
document.addEventListener('keydown', (e) => {
  if (!placeGhost) return;
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  if (e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); endPlaceGhost('cancelled'); }
  else if (e.key === 'Enter'){ e.preventDefault(); e.stopPropagation(); pinPlaceGhost(); }
}, true);

// «Добавить вручную» во встроенной панели: снимок тот же, что у «Добавить
// на доску»; панель на время размещения сворачивается, чтобы не закрывать
// доску, и возвращается, когда задание закреплено или отменено
const trainersManualBtn = document.getElementById('bdTrainersManualBtn');
trainersManualBtn.addEventListener('click', async () => {
  syncTrainersFrame();
  if (!trainersOpenId || !B) return;
  if (placeGhost){ showTrainersToast('Сначала закрепите или отмените задание на доске'); return; }
  let win;
  try { win = trainersIframe.contentWindow; void win.document; } catch(e){ win = null; }
  if (!win){ showTrainersToast('Не удалось получить доступ к тренажёру'); return; }
  const wasOpen = trainersPanelIsOpen();
  trainersAddBtn.disabled = trainersRefreshBtn.disabled = trainersManualBtn.disabled = true;
  let placed = 0, cancelled = 0;
  const res = await ttSnapTrainerTasks(win, trainersOpenId, trainersOpenHref, {
    widthFor: widthForNewTask,
    onShot: async (it) => {
      if (trainersPanelIsOpen()) setTrainersPanel('collapsed');
      const r = await placeTaskManually({ img: it.dataUrl, task: it.task, gen: it.gen, shot: it.shot, cw: it.cw, source: it.source }, 'тренажёра');
      if (r === 'placed') placed++; else cancelled++;
    },
  });
  trainersAddBtn.disabled = trainersRefreshBtn.disabled = trainersManualBtn.disabled = false;
  if (wasOpen) setTrainersPanel('open');
  if (res.none){ showTrainersToast('Не нашли текущее задание — попробуйте сгенерировать заново'); return; }
  if (placed) showTrainersToast(placed === 1 ? 'Задание закреплено на доске' : `Закреплено на доске: ${placed}`);
  else if (cancelled) showTrainersToast('Отменено — на доску ничего не добавлено');
  else showTrainersToast('Не получилось добавить задание');
});

// Журнал ученика объединяет примеры одного типа. Для «+» различаем сами
// условия и помним их после удаления карточки, не меняя формат доски.
function plusTaskKey(g, tkey){
  const key = tkey || window.TaskKey?.fromRecipe(g);
  if (key?.startsWith('fipi:')) return key;
  if (!g) return null;
  if (g.kind === 'ege') return 'pid:' + g.tid + ':' + g.pid;
  const s = g.snap, t = s?.curTask || s?.task;
  const text = t?.prompt || t?.text || t?.expr;
  const condition = text ? [text, t.statements, t.fields, t.correctValue] : t || s?.P || s || g.html;
  if (!condition) return null;
  const str = JSON.stringify(condition);
  let a = 2166136261, b = 5381;
  for (let i = 0; i < str.length; i++){
    a = Math.imul(a ^ str.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ str.charCodeAt(i);
  }
  return 'task:' + g.tid + ':' + (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36);
}

const plusHistory = new Map(), plusRecorded = new WeakMap();
function plusLog(board){
  const name = 'mathh.boardPlus.v1:' + board.id;
  if (!plusHistory.has(name)){
    let entries;
    try { entries = JSON.parse(localStorage.getItem(name)); } catch (_) {}
    plusHistory.set(name, { name, ranks: Object.assign(Object.create(null), entries) });
  }
  return plusHistory.get(name);
}
function plusRemember(board, obj){
  if (!board || !(obj.gen || obj.tkey)) return;
  const rank = obj.task?.st?.res === 'ok' ? 2 : 1;
  const last = plusRecorded.get(obj);
  if (last && last.board === board.id && last.rank >= rank && last.gen === obj.gen && last.key === obj.tkey) return;
  plusRecorded.set(obj, { board: board.id, rank, gen: obj.gen, key: obj.tkey });
  const key = plusTaskKey(obj.gen, obj.tkey);
  if (!key) return;
  const log = plusLog(board);
  if (log.ranks[key] >= rank) return;
  log.ranks[key] = rank;
  // При открытии большой доски записываем все карточки одним пакетом.
  if (log.pending) return;
  log.pending = true;
  queueMicrotask(() => {
    log.pending = false;
    try {
      const other = JSON.parse(localStorage.getItem(log.name) || '{}');
      for (const k in other) log.ranks[k] = Math.max(other[k], log.ranks[k] || 0);
      localStorage.setItem(log.name, JSON.stringify(log.ranks));
    } catch (_) {} // без хранилища история доступна до закрытия страницы
  });
}
function plusPriority(board){
  for (const obj of board.objects) plusRemember(board, obj);
  const { ranks } = plusLog(board);
  const cache = new Map();
  function rank(key){
    if (!key) return 0;
    if (!cache.has(key)){
      let value = ranks[key] || 0;
      if (key.startsWith('fipi:')){
        const s = window.StudentMemory?.summary?.(key);
        if (s?.ok) value = 2;
      }
      cache.set(key, value);
    }
    return cache.get(key);
  }
  function best(list, score){
    let min = Infinity, pool = [];
    for (const item of list){
      const r = score(item);
      if (r < min){ min = r; pool = []; }
      if (r === min) pool.push(item);
    }
    return { min, pool };
  }
  return {
    score: g => rank(plusTaskKey(g)),
    // У связанных вопросов сохраняем порядок банка внутри одного приоритета.
    linked(list, keyOf){
      return list.slice().sort((a,b) => rank(keyOf(a)) - rank(keyOf(b)));
    },
    exam(g, ids, solved){
      const { pool } = best(ids, pid => solved.has(pid) ? 2 : rank(plusTaskKey({ kind:'ege', tid:g.tid, pid })));
      return pool[Math.floor(Math.random() * pool.length)];
    },
    bank(page, list, done, own){
      const solved = new Set(done);
      const { min, pool } = best(list, x => solved.has(x.fipi) ? 2 :
        rank(window.TaskKey?.fromTask(page, { fipi:x.fipi })));
      return min && own ? [] : pool;
    }
  };
}

let genChain = Promise.resolve();   // по одному: кадр у тренажёра один
function makeSimilarTask(srcId, dir){
  const run = async () => {
    const src = taskObjById(srcId);
    if (!src || !B) throw new Error('нет задания');
    const source = src.variantSource;
    const boardAtStart = B;
    const priority = plusPriority(boardAtStart);
    if (source?.slug === 'oge1_5' && source.id?.startsWith('fipi:')) {
      const target = B, id = source.id.slice(5);
      if (!window.OGE1_5_FIPI) await new Promise((resolve,reject)=>{
        const script=document.createElement('script'); script.src='oge1_5-fipi-bank.js';
        script.onload=resolve; script.onerror=()=>reject(Error('Не удалось загрузить банк')); document.head.append(script);
      });
      const records=window.OGE1_5_FIPI.tasks, original=records.find(r=>r.fipi===id);
      const root=src.alternativeRoot || src.id;
      const used=new Set(target.objects.filter(o=>o.id===root || o.alternativeRoot===root).map(o=>o.variantSource?.id));
      const from=window.OgeStories.forTask(id);
      const related=original?.kind && records.filter(r=>r.plot===original.plot && r.n===original.n && r.kind===original.kind && r.fipi!==id && !used.has('fipi:'+r.fipi) && window.OgeStories.forTask(r.fipi)?.document !== from?.document && window.OgeStories.forTask(r.fipi)?.complete);
      const next=related && priority.linked(related, r=>TaskKey.fromTask('oge1_5', r))[0];
      if (!next) throw Error('Других заданий этого типа нет');
      const nextSource={slug:'oge1_5',id:'fipi:'+next.fipi,story:{slug:'oge1_5',id:'fipi:'+next.fipi}};
      const shot=await BoardVariantCard.ogeStoryShot(nextSource,src.css?.w,!!src.sol);
      if (B!==target || !taskObjById(srcId)) throw Error('Доска сменилась');
      shot.tkey=TaskKey.fromTask('oge1_5',{fipi:next.fipi});
      const obj=await insertTaskImage(shot.dataUrl,shot.task,null,{src,dir},shot,null);
      obj.variantSource=nextSource; obj.alternativeRoot=root;
      saveDB(); scheduleRedraw(); return obj;
    }
    if (source?.slug && window.BoardExamGroups){
      const candidates=BoardExamGroups.alternatives(source);
      if (candidates.length){
        const target=B, root=src.alternativeRoot || src.id;
        const used=new Set(target.objects.filter(o=>o.id===root || o.alternativeRoot===root).map(o=>o.variantSource?.id));
        const shape=t=>JSON.stringify({kind:t?.kind,n:t?.n,fields:t?.fields?.map(f=>({type:f.type,unit:f.unit}))});
        let choice=null, card=null;
        const page=source.slug.startsWith('rus_ege') ? 'rus_ege' : 'rus_oge';
        const ranked=priority.linked(candidates, c=>TaskKey.fromTask(page,{fipi:c.id.slice(5)}));
        for (const candidate of ranked){
          if (used.has(candidate.id)) continue;
          const found=await BoardVariantCard.bankCard(candidate);
          if (found?.answer && shape(found.answer)===shape(src.task)){ choice=candidate; card=found; break; }
        }
        if (!choice) throw Error('Других заданий этого типа нет');
        const shot=await BoardVariantCard.shot(choice,card.answer,card.n,src.css?.w || 440,0,card);
        if (B!==target || !taskObjById(srcId)) throw Error('Доска сменилась');
        shot.tkey=TaskKey.fromTask(page,{fipi:choice.id.slice(5)});
        const obj=await insertTaskImage(shot.dataUrl,{...card.answer,hot:shot.hot},null,{src,dir},shot,null);
        obj.variantSource=choice; obj.alternativeRoot=root;
        saveDB(); scheduleRedraw(); return obj;
      }
      if (/^rus_(oge|ege)/.test(source.slug)) throw Error('Других заданий этого типа нет');
    }
    if (!src.gen) throw Error('Других заданий этого типа нет');
    const g = src.gen;
    const frame = await genFrameFor(g.href, g.vw);
    const win = frame.contentWindow;
    applyTrainerTaskTheme(win.document);
    await genNewTaskInFrame(win, g, priority);
    if (g.tid === 'oge1_5' && g.kind === 'state'){
      const root=src.alternativeRoot || src.id;
      const used=new Set(boardAtStart.objects.filter(o=>o.id===root || o.alternativeRoot===root).map(o=>JSON.stringify(o.gen?.snap?.curTask)));
      for (let attempt=0; used.has(JSON.stringify(win.__trainerState?.get()?.curTask)); attempt++){
        if (attempt>=7) throw Error('Других заданий этого типа нет');
        await genNewTaskInFrame(win, g, priority);
      }
    }
    const nodes = collectTrainerCaptureNodes(win.document, g.tid);
    const main = nodes.filter(n => n.el.id !== 'theoryContent' && !(n.el.closest && n.el.closest('.added-task-card')));
    nodes.forEach(n => { if (n !== main[0] && n.restore) n.restore(); });
    if (!main.length) throw new Error('в тренажёре не нашлось задания');
    const { el, restore } = main[0];
    try {
      const info = trainerTaskInfo(win, g.tid, el);
      const gen = trainerGenInfo(win, g.tid, g.href, el) || plainCopy(g);
      // Невидимый тренажёр может быть в «Экзамене», даже если исходник взят из тренировки.
      if (taskHasExtendedPad(src)) gen.mode = g.mode || (src.sol ? 'practice' : 'exam');
      if (g.vw) gen.vw = g.vw;
      // Промпт №13 «раскладка заданий»: ширина и масштаб — исходного задания, а не
      // последнего добавленного на доску (insertTaskImage, beside)
      const cw = ttCwForCard(el, widthLike(src, gen));
      // у исходного был разбор — будет и у нового (режим в невидимом кадре
      // может быть любым, поэтому force)
      const sol = src.sol ? trainerSolutionHTML(win, g.tid, el, true) : null;
      const tkey = trainerTaskKey(win, g.tid, gen);
      const fipi = /^fipi:[a-z]+:([a-z0-9]+)$/i.exec(tkey || '');
      const shot = await captureTaskWithSolution(el, info, cw, sol, undefined,
        fipi ? 'Источник: открытый банк заданий ФИПИ, задание ' + fipi[1] :
          src.css?.boardTemplate ? 'Источник: генератор Mathh' : undefined);
      shot.tkey = tkey;
      // пока снимали, могли уйти с доски или удалить исходное задание
      const srcNow = taskObjById(srcId);
      if (B !== boardAtStart || !srcNow) throw new Error('доска сменилась');
      const task = (info && shot.hot) ? Object.assign({ v: 1 }, info, { hot: shot.hot }) : null;
      const obj = await insertTaskImage(shot.dataUrl, task, gen, { src: srcNow, dir }, shot, cw);
      if (g.tid === 'oge1_5'){
        obj.alternativeRoot=src.alternativeRoot || src.id;
        const theory=win.document.getElementById('theoryContent');
        const markup=theory && BoardVariantCard.snapshot(theory,true);
        if (markup) obj.variantSource={story:{markup}};
      }
      saveDB();
      scheduleRedraw();
      return obj;
    } finally {
      if (restore) restore();
    }
  };
  const p = genChain.then(run, run);
  genChain = p.catch(() => {});
  return p;
}

/* ── Промпт №70: ширина задания — перестройка, а не растяжение ──
   За боковой маркер ширина карточки меняется без масштаба: задание заново
   снимается в невидимом кадре тренажёра с той же вёрсткой (gen.html) и
   новой шириной узла — текст и формулы переносятся по ней, размер шрифта
   прежний. Пока тянут, доска показывает черновик (taskWidthPreview: фон
   карточки новой ширины и прежний снимок, обрезанный по ней) — снимок
   занимает доли секунды, делать его на каждое движение мыши нельзя.
   Отмена — как у любой правки: pushUndo был в начале перетаскивания. */
const TASK_MIN_CW = 220, TASK_MAX_CW = 1400;   // ширина карточки, CSS-пиксели тренажёра
// масштаб: единиц доски на CSS-пиксель. Нижний предел был 0,45 — с
// промпта №13 «раскладка заданий» задание подбирается под экран, и при сильном
// приближении доски (до 400 %) три задания на экране — это масштаб около
// 0,2; с прежним пределом угол маркера «прыгал» бы вверх при первом касании
const TASK_MIN_S = 0.15, TASK_MAX_S = 3.5;
const taskWidthPreview = new Map();            // id → { w (доска), side, busy }
function variantCanReflow(o){
  return !!(o?.css && variantGroup(o) && (o.variantSource?.slug || o.variantSource?.curTask || o.variantSource?.markup || /^fipi:/.test(o.tkey || '')));
}
function taskCanReflow(o){ return !!(o?.type === 'image' && o.css?.w &&
  (o.gen?.html != null || variantCanReflow(o) || window.BoardVariantCard?.isOgeStory?.(o.variantSource) ||
    isAstraProduct(o) || window.MAI?.board?.canReflow?.(o))); }
function variantResizeRole(role){ return ['in','is','iw','ie','nw','ne','sw','se'].includes(role); }
function leftResize(role){ return role==='iw' || role==='nw' || role==='sw'; }
function topResize(role){ return role==='in' || role==='nw' || role==='ne'; }
// ширина карточки на доске worldW при масштабе s → ширина узла cw для снимка
function taskCwFor(css, s, worldW){
  const cardW = Math.max(TASK_MIN_CW, Math.min(TASK_MAX_CW, worldW / s));
  return Math.round(cardW - 2 * (css.pad || 0));
}
// снять то же задание (gen) заново с шириной узла cw — в невидимом кадре
// тренажёра. Общий шаг у ширины вставленного задания и у ширины призрака
// ручного размещения. Зовётся внутри genChain (кадр у тренажёра один)
async function shotTaskAtWidth(g, task, withSol, cw, boardTemplate){
  const frame = await genFrameFor(g.href, g.vw);
  const win = frame.contentWindow;
  applyTrainerTaskTheme(win.document);
  await genShowSameInFrame(win, g);
  const nodes = collectTrainerCaptureNodes(win.document, g.tid);
  const main = nodes.filter(n => n.el.id !== 'theoryContent' && !(n.el.closest && n.el.closest('.added-task-card')));
  nodes.forEach(n => { if (n !== main[0] && n.restore) n.restore(); });
  if (!main.length) throw new Error('в тренажёре не нашлось задания');
  const { el, restore } = main[0];
  try {
    // ряд с кнопкой разбора — заново, под новую ширину; сам разбор прежний
    const fipi = /^fipi:[a-z]+:([a-z0-9]+)$/i.exec(trainerTaskKey(win, g.tid, g) || '');
    const boardSource = boardTemplate ? fipi ? 'Источник: открытый банк заданий ФИПИ, задание ' + fipi[1]
      : 'Источник: генератор Mathh' : undefined;
    return await captureTrainerNode(el, task ? plainCopy(task) : null, { html: g.html, width: cw, solRow: !!withSol, boardTemplate, boardSource });
  } finally {
    if (restore) restore();
  }
}
async function reflowBankTask(source, task, width, withSol, minH = 0, number){
  const card = await BoardVariantCard.bankCard(source);
  if (!card) throw Error('Исходное условие не найдено в банке');
  return BoardVariantCard.shot(source, task, number ?? card.n, width, minH, card,
    withSol ? card.answer?.value ?? task?.fields?.map(field => field.value).join(', ') ?? '' : undefined);
}
function reflowTaskWidth(id, worldW, side, requestedH){
  const run = async () => {
    const obj = taskObjById(id);
    if (!taskCanReflow(obj)) throw new Error('нет вёрстки задания');
    const g = obj.gen, boardAtStart = B;
    const task = obj.task?.hot ? obj.task : null;
    const s = obj.w / obj.css.w;
    const cw = taskCwFor(obj.css, s, worldW);
    const beforeSrc=obj.src, beforeW=obj.w, beforeH=obj.h;
    let source=obj.variantSource, minH=obj.variantMinH || 0, shot;
    if ((obj.css.boardTemplate || window.BoardVariantCard?.isOgeStory?.(source)) && /^fipi:/.test(source?.id || '')){
      if (requestedH!=null) minH=Math.round(requestedH/s);
      shot=await reflowBankTask(source,task,cw,!!obj.sol,minH,obj.variantNumber);
    } else if (variantCanReflow(obj)){
      if (!source) source=await BoardVariantCard.findOld(obj.tkey);
      if (!source) throw Error('Исходное условие не найдено в банке');
      const group=B.objects.filter(o=>variantGroup(o)===variantGroup(obj));
      const number=obj.variantNumber || group.indexOf(obj)+1;
      if (requestedH!=null) minH=Math.round(requestedH/s);
      shot=await BoardVariantCard.shot(source,task,number,cw,minH);
    } else if (isAstraProduct(obj)) {
      if(!window.AstraMonomials)await import('./astra/monomials.js');
      shot=await AstraMonomials.reflow(obj,cw);
    } else if (window.MAI?.board?.canReflow?.(obj)) {
      shot=await window.MAI.board.reflow(obj,cw);
    } else shot=await shotTaskAtWidth(g,task,!!obj.sol,cw,obj.css.boardTemplate);
    // живые поля обязаны найтись и на перестроенном — иначе лучше оставить как было
    if (task && !shot.hot) throw new Error('на перестроенном задании не нашлось поле ответа');
    // картинку грузим в кэш доски заранее: иначе на кадр-другой вместо
    // задания мелькнула бы заглушка «Загрузка…»
    const im = getImg(shot.dataUrl);
    if (!(im.complete && im.naturalWidth)) await new Promise(r => { im.addEventListener('load', r, { once: true }); im.addEventListener('error', r, { once: true }); });
    const o=taskObjById(id);
    if (!o || o!==obj || B!==boardAtStart || o.src!==beforeSrc || o.w!==beforeW || o.h!==beforeH) throw Error('Карточка изменилась');
    const size = { w: im.naturalWidth || 300, h: im.naturalHeight || 200 };
    const nw = shot.css.w * s, nh = shot.css.h * s;
    const x = leftResize(side) ? o.points[0].x + o.w - nw : o.points[0].x;
    const y = topResize(side) ? o.points[0].y + o.h - nh : o.points[0].y;
    if (source){ o.variantSource=source; o.variantMinH=minH; }
    const oldSrc = o.src;
    o.src = shot.dataUrl; o.natW = size.w; o.natH = size.h;
    // прежний снимок в памяти не держим (раскрытая картинка весит много,
    // раздел 6 HANDOFF); понадобится отмене — загрузится заново
    if (!B.objects.some(x => x.src === oldSrc)) delete imgCache[oldSrc];
    o.points[0] = { x, y };
    o.w = nw; o.h = nh;
    if (shot.card && shot.card.r > 0) o.card = shot.card;
    o.css = Object.assign({}, shot.css, { cw });
    if (task) o.task.hot = shot.hot;
    if (o.sol && shot.solHot) o.sol.hot = shot.solHot;
    touchTaskImage(o);
    saveDB(); scheduleRedraw(); updateContextMenu();
    return o;
  };
  const p = genChain.then(run, run);
  genChain = p.catch(() => {});
  return p;
}
// картинку задания подменили — старые живые поля и кэш картинки не годятся
function touchTaskImage(o){
  const rec = taskEls.get(o.id);
  if (rec){ rec.root.remove(); taskEls.delete(o.id); }
}
function finishTaskWidthDrag(id){
  const pv = taskWidthPreview.get(id);
  if (!pv || pv.busy) return;
  const o = taskObjById(id);
  if (!o || (Math.abs(pv.w-o.w)<1 && (pv.h==null || Math.abs(pv.h-o.h)<1))){ taskWidthPreview.delete(id); scheduleRedraw(); return; }
  pv.busy = true; scheduleRedraw();
  reflowTaskWidth(id,pv.w,pv.side,pv.h)
    .catch(err => {
      console.error('[доска] не удалось перестроить задание под ширину', err);
      if (taskEls.get(id)) taskFlash(id, 'Не получилось изменить размер — попробуйте ещё раз');
      else showLinkToast('Не получилось изменить размер задания');
    })
    .finally(() => {
      // Учитель мог уже потянуть другую сторону той же карточки.
      if (taskWidthPreview.get(id)===pv) taskWidthPreview.delete(id);
      scheduleRedraw();
    });
}

/* ── живые элементы поверх заданий ── */
const taskDrafts = new Map();   // id объекта → { vals: {fid: текст}, picks: [номера] }
const taskEls = new Map();      // id объекта → { root, sig, ... }
let taskLayerEl = null;
function taskLayer(){
  if (taskLayerEl) return taskLayerEl;
  const st = document.createElement('style');
  st.textContent = `
    /* Промпт №68: z-index:1 делает слой отдельным контекстом наложения. Без
       него z-index каждого задания (номер в B.objects, до сотен) спорил с
       интерфейсом на равных, и поле с «Проверить» вылезало поверх панели
       тренажёров (z 255), инструментов и окон. Теперь все живые элементы —
       сразу над холстом и под любой панелью */
    /* Слой совмещён с холстом. Фокус на карточке у края экрана не должен
       прокручивать слой отдельно от холста. */
    #bdTaskLayer{position:absolute;inset:0;left:var(--bd-inset,0px);z-index:1;pointer-events:none;overflow:clip;}
    .bd-task{position:absolute;pointer-events:none;}
    .bd-story-toggle,.bd-story-close{pointer-events:auto;font:600 14px/1.2 system-ui,sans-serif;color:#26476d;background:#edf4fd;border:1px solid #c9daee;border-radius:8px;padding:5px 10px;cursor:pointer;}
    .bd-story-toggle{position:absolute;top:10px;left:15px;transform-origin:top left;}
    .bd-story-panel{position:absolute;left:0;box-sizing:border-box;overflow:auto;overscroll-behavior:contain;pointer-events:auto;transform-origin:top left;color:#17253a;background:#fff;border:1px solid #c9daee;border-radius:12px;padding:15px 18px;font:17px/1.45 Onest,system-ui,sans-serif;--card-ink:#17253a;--card-size:17px;}
    .bd-story-panel[hidden]{display:none;}
    .bd-story-panel table{display:block;max-width:100%;overflow-x:auto;}
    .bd-story-panel img{max-width:100%;height:auto;}
    .bd-story-close{display:block;position:sticky;top:0;margin-bottom:12px;}
    .bd-task-face{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);}
    .bd-task-in{position:absolute;box-sizing:border-box;pointer-events:auto;margin:0;padding:0 .35em;
      border:2px solid color-mix(in srgb,var(--pencil) 27%,var(--bg));background:var(--bg);color:var(--pencil);text-align:center;outline:none;
      font-weight:600;font-family:inherit;font-size:inherit;line-height:1;min-width:0;}
    .bd-task[data-source-colors] .bd-task-in:not(.good):not(.bad):not(:focus){
      background:var(--task-input-bg,var(--bg));color:var(--task-input-fg,var(--pencil));
      border-color:var(--task-input-border,var(--muted-2));}
    .bd-task[data-source-colors] .bd-task-btn{
      background:var(--task-check-bg,var(--ink));color:var(--task-check-fg,#fff);}
    .bd-task-in[data-trainer-input]:not(.good):not(.bad):not(:focus){
      background:var(--trainer-task-input);border-color:var(--glass-border);}
    .bd-task-in:focus{border-color:var(--ink);}
    .bd-task-in.good{border-color:var(--ok);background:color-mix(in srgb,var(--ok) 12%,var(--bg));color:var(--ok);}
    .bd-task-in.bad{border-color:var(--teacher);background:color-mix(in srgb,var(--teacher) 10%,var(--bg));color:var(--teacher);}
    .bd-task-btn{position:absolute;box-sizing:border-box;pointer-events:auto;margin:0;padding:0;border:none;
      background:var(--ink);color:#fff;font-weight:700;font-family:inherit;cursor:pointer;white-space:nowrap;overflow:hidden;}
    .bd-task-btn:disabled{cursor:default;}
    .bd-task .mc-split {position:absolute;display:flex;overflow:hidden}
    .bd-task .mc-split .bd-task-btn {position:static;flex:1;min-width:0;height:100%;border-radius:0!important;container-type:inline-size}
    .bd-task .mc-split .bd-task-btn span {font-size:min(1em,16cqw);}
    .bd-task .mc-confirm {box-sizing:border-box;pointer-events:auto;display:grid;place-items:center;
      padding:0;margin:0;height:100%;flex:none;cursor:pointer;background:var(--ink);color:#fff;
      border:none;border-left:1px solid rgba(255,255,255,.48);border-radius:0}
    .bd-task[data-source-colors] .mc-split .mc-confirm{
      background:var(--task-check-bg,var(--ink));color:var(--task-check-fg,#fff);}
    .bd-task .mc-confirm svg {width:49%;height:49%}
    .bd-task .mc-confirm:enabled:hover,.bd-task .mc-split .bd-task-btn:enabled:hover {filter:brightness(1.13)}
    .bd-task .mc-split button:focus-visible {outline:2px solid currentColor;outline-offset:-4px}
    .bd-task .mc-confirm:disabled {cursor:default}
    .bd-task .bd-task-proof-credit{position:absolute;top:8px;right:44px;width:36px;height:36px;
      border:0;border-radius:10px;}
    .bd-task-proof-status{position:absolute;top:8px;right:44px;padding:8px 11px;border-radius:10px;
      background:var(--card);color:var(--ok);font:600 13px/1.3 var(--font-ui,system-ui);}
    .bd-task .bd-task-proof-credit[hidden]{display:none}
    .bd-task-opt{position:absolute;box-sizing:border-box;pointer-events:auto;margin:0;padding:0;cursor:pointer;
      background:transparent;border:2.5px solid transparent;border-radius:.45em;}
    .bd-task-opt:hover{background:var(--hover-1);}
    .bd-task-opt.picked{border-color:var(--ink);background:color-mix(in srgb,var(--ink) 13%,transparent);}
    .bd-task-opt.good{border-color:var(--ok);background:rgba(36,138,61,.18);}
    .bd-task-opt.bad{border-color:var(--teacher);background:rgba(255,59,48,.15);}
    .bd-task-opt.done{cursor:default;}
    .bd-task-reset{position:absolute;pointer-events:auto;width:24px;height:24px;border-radius:12px;border:none;
      background:var(--glass-strong);color:var(--pencil);box-shadow:0 1px 4px rgba(0,0,0,.25);font-size:14px;
      line-height:24px;padding:0;cursor:pointer;display:none;}
    .bd-task.answered .bd-task-reset{display:block;}
    .bd-task-msg{position:absolute;left:0;pointer-events:none;background:#1c1c1e;color:#fff;font-size:12.5px;
      padding:5px 9px;border-radius:8px;white-space:nowrap;opacity:0;transition:opacity .2s;}
    .bd-task-msg.show{opacity:.92;}
    .bd-task-more{position:absolute;left:calc(100% + 8px);top:18px;width:28px;height:28px;border-radius:14px;border:none;
      padding:0;pointer-events:auto;cursor:pointer;background:var(--glass-strong);color:var(--pencil);
      box-shadow:0 1px 5px rgba(0,0,0,.28);font-size:18px;font-weight:700;line-height:28px;opacity:.72;}
    .bd-task-more:hover,.bd-task-more.on{opacity:1;background:var(--ink);color:#fff;}
    .bd-task.more-in .bd-task-more{left:auto;right:8px;top:8px;}
    .bd-task.more-in .bd-task-dirs{left:auto;right:8px;top:42px;}
    .bd-task.more-in.credit-near-top .bd-task-more{top:-13px;}
    .bd-task.more-in.credit-near-top .bd-task-dirs{top:auto;bottom:calc(100% + 17px);}
    .bd-task-more.busy{opacity:1;cursor:progress;animation:bdTaskBusy 1s linear infinite;}
    @keyframes bdTaskBusy{to{transform:rotate(360deg);}}
    .bd-task-dirs{position:absolute;left:calc(100% + 8px);top:52px;display:none;grid-template-columns:repeat(3,30px);
      grid-template-rows:repeat(3,30px);gap:3px;padding:6px;pointer-events:auto;border-radius:12px;
      background:var(--glass-strong);box-shadow:0 3px 14px rgba(0,0,0,.28);font-family:var(--font-ui);}
    .bd-task-dirs.open{display:grid;}
    .bd-task-dirs button{border:none;border-radius:8px;padding:0;cursor:pointer;background:var(--hover-1);
      color:var(--pencil);font-size:16px;font-weight:700;}
    .bd-task-dirs button:hover,.bd-task-dirs button:focus{background:var(--ink);color:#fff;outline:none;}
    .bd-task-dirs button.def{box-shadow:inset 0 0 0 2px var(--ink);}
    .bd-task-dirs .bd-task-dirs-mid{grid-area:2/2;display:flex;align-items:center;justify-content:center;
      font-size:9.5px;line-height:1.1;text-align:center;color:var(--muted-2);}
    .bd-task-solbtn{position:absolute;box-sizing:border-box;pointer-events:auto;margin:0;padding:0 .6em;border:none;
      background:color-mix(in srgb,var(--ink) 10%,var(--bg));color:var(--mathh-accent-text,var(--ink));font-weight:600;font-family:var(--font-ui);cursor:pointer;
      white-space:nowrap;overflow:hidden;}
    .bd-task-solbtn:hover{background:color-mix(in srgb,var(--ink) 16%,var(--bg));}
    .bd-task-solbtn.on{box-shadow:inset 0 0 0 1.5px currentColor;}
    .bd-task-sol{position:absolute;left:0;display:none;pointer-events:auto;border-radius:12px;
      box-shadow:0 6px 24px rgba(0,0,0,.22);}
    .bd-task-sol.open{display:block;}
    .bd-task-sol img{display:block;width:100%;height:auto;border-radius:inherit;user-select:none;-webkit-user-drag:none;}
    [data-access="view"] .bd-task-more,[data-access="view"] .bd-task-dirs{display:none!important;}
    [data-access="view"] .bd-task-in,[data-access="view"] .bd-task-btn,
    [data-access="view"] .bd-task-opt,[data-access="view"] .bd-task-reset,
    [data-access="view"] .bd-task-solbtn{pointer-events:none;}
  `;
  document.head.appendChild(st);
  taskLayerEl = document.createElement('div');
  taskLayerEl.id = 'bdTaskLayer';
  taskLayerEl.dataset.theme = boardTaskMode();
  canvas.insertAdjacentElement('afterend', taskLayerEl);
  // клик по полю или кнопке карточки поднимает её целиком (capture — до
  // обработчиков самих полей, фокус и ввод это не ломает)
  taskLayerEl.addEventListener('pointerdown', (e) => {
    // В режиме выбора касание отмечает карточку без изменения её места в стопке.
    if (e.target.closest?.('.sm-rec-pick-card')) return;
    const r = e.target.closest && e.target.closest('.bd-task');
    if (!window.__boardViewer && e.button === 0 && r && r.dataset.id) raiseTaskCard(r.dataset.id);
  }, true);
  // колесо над полем или вариантом — всё равно масштаб/прокрутка доски
  bindBoardTrackpad(taskLayerEl);
  return taskLayerEl;
}
function taskObjById(id){ return B && Array.isArray(B.objects) ? B.objects.find(o => o.id === id) : null; }
function taskDraft(id){
  let d = taskDrafts.get(id);
  // picks === null — отметок ещё не трогали (берём их из последней проверки)
  if (!d){ d = { vals: {}, picks: null }; taskDrafts.set(id, d); }
  return d;
}
function taskPlace(elm, r){
  elm.style.left = (r.x * 100) + '%'; elm.style.top = (r.y * 100) + '%';
  elm.style.width = (r.w * 100) + '%'; elm.style.height = (r.h * 100) + '%';
}

function taskFieldIsMath(obj, field){
  const catalog = window.MathhCatalog;
  const subject = catalog?.subjectOf(obj.gen?.tid);
  if (subject) return subject === 'math';

  // Некоторые сохранённые карточки содержат только ключ банка или адрес страницы.
  const [kind, source] = String(obj.tkey || '').split(':');
  if (kind === 'fipi') return ['oge', 'ege', 'egeb'].includes(source);
  const page = window.TaskKey?.canonPage(obj.gen?.href || (kind === 'gen' ? source : null));
  if (page && catalog) {
    return Object.values(catalog.trainers).some(t =>
      t.subject === 'math' && t.href && TaskKey.canonPage(t.href) === page);
  }
  // У старых карточек без источника тип «plain» мог означать номера вариантов.
  return ['num', 'nums', 'set', 'pairs'].includes(field.type);
}

function taskHasExtendedPad(obj){
  const [kind, page] = String(obj.tkey || '').split(':');
  const source = obj.gen?.href || obj.gen?.tid || (kind === 'gen' ? page : null);
  return window.TaskKey?.canonPage(source) === 'oge_part2';
}

let openedVariantStory = null;
const storyShowText = 'Теория';
const storyHideText = 'Скрыть теорию';
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !openedVariantStory) return;
  const rec=taskEls.get(openedVariantStory.obj.id);
  rec?.story?.setOpen(false, true);
  rec?.story?.button.focus({preventScroll:true});
  e.preventDefault(); e.stopPropagation();
}, true);

function buildVariantStoryToggle(rec, obj){
  const button = document.createElement('button');
  const panel = document.createElement('section');
  const close = document.createElement('button');
  button.type = close.type = 'button';
  button.className = 'bd-story-toggle'; close.className = 'bd-story-close';
  panel.className = 'bd-story-panel'; panel.hidden = true;
  panel.id = 'bd-story-' + obj.id;
  button.textContent = storyShowText;
  button.setAttribute('aria-controls',panel.id);
  button.setAttribute('aria-expanded','false');
  close.textContent = storyHideText;
  panel.append(close);
  rec.root.append(button,panel);
  rec.story = {button,panel,close};
  async function setOpen(want, local){
    const current = taskObjById(obj.id);
    if (!current || (local && !taskMayAnswer())) return;
    if (local) button.focus({preventScroll:true});
    if (!want){
      if (openedVariantStory?.obj === current) openedVariantStory = null;
      if (local){ current.theoryOpen=false; saveDB(); taskLiveOut(current.id,true); }
      scheduleRedraw();
      return;
    }
    if (openedVariantStory?.obj === current) return;
    if (openedVariantStory?.obj && openedVariantStory.obj !== current){
      const previous=openedVariantStory.obj;
      previous.theoryOpen=false;
      openedVariantStory=null;
      if (local){ saveDB(); taskLiveOut(previous.id,true); }
    }
    const opening = {board:B,obj:current,body:null};
    openedVariantStory = opening;
    button.disabled = true;
    try {
      const body = await BoardVariantCard.story(current.variantSource.story);
      await Promise.all([...body.querySelectorAll('img')].map(img => img.decode()));
      if (openedVariantStory !== opening || opening.board !== B || taskObjById(current.id) !== current) return;
      opening.body = body;
      if (local){ current.theoryOpen=true; saveDB(); taskLiveOut(current.id,true); }
    } catch (e) {
      if (openedVariantStory === opening){
        openedVariantStory = null;
        taskFlash(obj.id, 'Не удалось открыть общее условие');
      }
    } finally {
      button.disabled = false;
      scheduleRedraw();
    }
  }
  rec.story.setOpen=setOpen;
  button.addEventListener('click',()=>setOpen(openedVariantStory?.obj !== obj,true));
  close.addEventListener('click',()=>setOpen(false,true));
  panel.addEventListener('wheel',e => e.stopPropagation(), {passive:true});
}
function syncVariantStory(rec, obj, sw, sh, contentBottom){
  if (!rec.story) return;
  const {button,panel,close} = rec.story;
  const opened = openedVariantStory;
  const open = opened?.board === B && opened.obj === obj && !!opened.body;
  const width = obj.css?.w || obj.w;
  const scale = sw / width;
  button.setAttribute('aria-expanded',String(open));
  button.textContent = open ? storyHideText : storyShowText;
  if (obj.task?.hot?.style?.trainerFace){
    button.style.left = '50%';
    button.style.top = (10 * scale) + 'px';
    button.style.transformOrigin = 'top center';
    button.style.transform = 'translateX(-50%) scale(' + scale + ')';
  } else {
    button.style.transform = 'scale(' + Math.max(.45, scale) + ')';
  }
  panel.hidden = !open;
  if (!open) return;
  if (panel.lastChild !== opened.body) panel.replaceChildren(close,opened.body);
  panel.style.width = width + 'px';
  const gap = Math.max(4, 10 * scale);
  if (!opened.layout){
    // У нижнего края раскрываем вверх. Выбираем сторону один раз, чтобы
    // при движении камеры панель ехала вместе с заданием и не перескакивала.
    const view = visibleBoardRect(), y = obj.points[0].y;
    const above = (y - view.y) * cam.zoom;
    const below = (view.y + view.h - y) * cam.zoom - contentBottom;
    const height = Math.min(560, panel.scrollHeight);
    const opensAbove = below < height * scale + gap && above > below;
    const maxHeight = clamp(((opensAbove ? above : below) - gap) / scale, 140, 560);
    opened.layout = {above:opensAbove, maxHeight};
  }
  panel.style.maxHeight = opened.layout.maxHeight + 'px';
  panel.style.top = opened.layout.above ? 'auto' : (contentBottom + gap) + 'px';
  panel.style.bottom = opened.layout.above ? (sh + gap) + 'px' : 'auto';
  panel.style.transformOrigin = opened.layout.above ? 'bottom left' : 'top left';
  panel.style.transform = 'scale(' + scale + ')';
}

function taskCreditButton(label){
  const button=document.createElement('button');
  button.className='mc-confirm';button.type='button';
  button.title=label;
  button.setAttribute('aria-label',button.title);
  button.setAttribute('data-ts-nomirror','');
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5 9.5 18 20 6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  return button;
}

function mountAuthorCheck(rec,obj,canConfirm,access,answers){
  if(!rec.check || !canConfirm(obj))return;
  const {hot}=obj.task, box=hot.check, wrap=document.createElement('div');
  wrap.className='mc-split';
  // Доступная ширина справа позволяет сохранить исходное место надписи.
  const square=box.h*hot.h/hot.w;
  const room=Math.max(0,1-box.x-box.w-10/hot.w);
  const confirmWidth=Math.min(square,Math.max(room,28/hot.w),box.w/2);
  const width=box.w+Math.min(room,confirmWidth);
  taskPlace(wrap,{...box,w:width});
  const r=hot.style?.btnRadius??10;
  wrap.style.borderRadius=(100*r/(hot.w*width))+'% / '+(100*r/(hot.h*box.h))+'%';
  const button=taskCreditButton('Подставить верный ответ и зачесть');
  button.style.width=(100*confirmWidth/width)+'%';
  const label=document.createElement('span');
  label.textContent=rec.check.textContent;
  rec.check.replaceChildren(label);
  rec.check.replaceWith(wrap);
  for(const name of ['left','top','width','height'])rec.check.style.removeProperty(name);
  wrap.append(rec.check,button);rec.confirm=button;
  button.onclick=e=>{
    if(!e.isTrusted)return;
    const o=taskObjById(obj.id);
    if(!canConfirm(o) || o.variantBlock!==obj.variantBlock || taskEls.get(o.id)!==rec ||
        o.task.st?.res==='ok' || !mayTouch(o))return;
    try {access();} catch(error){return taskFlash(o.id,error.message);}
    // Одночлен вычисляем из самого условия. У ученика нет этой кнопки
    // и не появляется отдельная команда в канале совместной работы.
    const result={res:'ok',tries:(o.task.st?.tries||0)+1};
    if(o.task.kind==='fields'){
      result.vals={};result.marks={};
      for(const [i,field] of o.task.fields.entries()){
        const value=answers==null && field.type==='monomial'
          ? window.MathhMonomial.canonical(field.value) : [].concat(answers)[i];
        if(value==null || !String(value).trim())return;
        if(field.type==='monomial' ? !window.MathhMonomial.check(field.value,String(value)) : String(value)!==field.value)return;
        result.vals[field.id]=String(value);
        result.marks[field.id]=true;
      }
      for(const input of rec.inputs)input.value=result.vals[input.dataset.fid];
    }else if(o.task.kind==='multi'){
      result.picks=o.task.correct.slice().sort((a,b)=>a-b);
    }else return;
    taskDrafts.delete(o.id);
    commitTaskState(o,result);
    taskLiveOut(o.id,true);
  };
}

function isAstraProduct(o){
  return o?.task?.kind==='fields' && o.task.fields?.length===1 && o.task.fields[0].type==='monomial' &&
    o.task.fields[0].id==='ans' && !o.variantBlock && !!o.task.hot?.check;
}
function isOgePart2Task(o){
  if (!o) return false;
  const {gen,variantSource,tkey}=o;
  return /^oge2[0-5]$/.test(gen?.tid || '') ||
    (gen?.n >= 20 && gen.n <= 25 && TaskKey.canonPage(gen.href) === 'oge_part2') ||
    variantSource?.slug === 'oge_part2' || variantSource?.tid === 'oge_part2' ||
    /^gen:oge_part2:/.test(tkey || '');
}
function teacherMayMark(o){
  return !!o && window===top && !window.__boardViewer && boardAccess==='full' && mayTouch(o) &&
    !guestBoardSession && !window.boardsStorageLocked?.() && !window.StudentMemory?.isFollower?.() &&
    !document.documentElement.matches('.ts-follower,.bd-viewer') &&
    ['teacher','owner'].includes(window.mathhRole?.()) && window.CURRENT_USER?.id &&
    (!B.cloudBoardId || B.cloudRole==='owner') && taskMayAnswer();
}
function canCreditTask(o){
  return teacherMayMark(o) && (isAstraProduct(o) ||
    (isOgePart2Task(o) && (!o.task?.hot || (o.task.kind === 'fields' &&
      o.task.hot.check && o.task.fields.length && o.task.fields.every(f => String(f.value ?? '').trim())))));
}
function mountProofCredit(rec,obj,canCredit){
  const status=document.createElement('span');
  status.className='bd-task-proof-status';
  status.setAttribute('role','status');
  status.textContent='Решение зачтено';
  rec.proofStatus=status;
  rec.root.append(status);
  if (!canCredit) return;
  const button=taskCreditButton('Зачесть решение');
  button.classList.add('bd-task-proof-credit');
  rec.root.append(button);
  rec.confirm=button;
  button.onclick=e=>{
    const o=taskObjById(obj.id);
    if (!e.isTrusted || o!==obj || taskEls.get(o.id)!==rec || !canCreditTask(o) || o.task?.hot || o.task?.st?.res==='ok') return;
    commitTaskState(o,{res:'ok',tries:1});
  };
}
function buildTaskOverlay(obj,canCredit=canCreditTask(obj)){
  const root = document.createElement('div');
  root.className = 'bd-task';
  root.dataset.id = obj.id;
  const face = document.createElement('div');
  face.className = 'bd-task-face';
  root.appendChild(face);
  const rec = { root, face, inputs: [], opts: [], check: null, msg: null, sig: null };
  const id = obj.id;
  if (obj.gen || obj.variantSource?.slug === 'oge1_5' || window.BoardExamGroups?.alternatives(obj.variantSource).length) buildMoreButton(rec, id);
  if (obj.sol) buildSolutionToggle(rec, obj);
  if (obj.variantSource?.story) buildVariantStoryToggle(rec, obj);
  // клик по живому элементу не должен начинать жест доски под ним
  root.addEventListener('pointerdown', (e) => e.stopPropagation());
  if (!obj.task || !obj.task.hot){
    const msg = document.createElement('div');
    msg.className = 'bd-task-msg';
    root.appendChild(msg);
    rec.msg = msg;
    if (isOgePart2Task(obj)) mountProofCredit(rec,obj,canCredit);
    taskLayer().appendChild(root);
    return rec;
  }
  const t = obj.task, hot = t.hot, sty = hot.style || {};
  for (const [prop,value] of Object.entries({'--task-input-bg':sty.inBg,'--task-input-fg':sty.inFg,
      '--task-input-border':sty.inBorder,'--task-check-bg':sty.btnBg,'--task-check-fg':sty.btnFg})){
    if (value) root.style.setProperty(prop,value);
  }
  if (sty.font) root.style.fontFamily = sty.font;
  if (t.kind === 'fields'){
    t.fields.forEach((f, i) => {
      const r = hot.fields[i]; if (!r) return;
      const inp = document.createElement('input');
      inp.type = 'text'; inp.className = 'bd-task-in'; inp.autocomplete = 'off'; inp.spellcheck = false;
      if (sty.trainerFace){
        inp.setAttribute('data-trainer-input','');
        inp.style.fontFamily = sty.trainerFace.inFont;
        inp.style.fontWeight = sty.trainerFace.inWeight;
        inp.style.textAlign = 'start';
      }
      // слово, словосочетание, «да/нет» набирают буквами — обычная клавиатура
      // устройства; числа и номера вариантов — цифровая (taFieldIsText)
      const isText = typeof taFieldIsText === 'function' ? taFieldIsText(f) : f.type === 'yesno';
      inp.setAttribute('inputmode', isText ? 'text' : 'decimal');
      if (isText){ inp.setAttribute('autocapitalize', 'off'); inp.setAttribute('autocorrect', 'off'); }
      inp.placeholder = '?';
      inp.setAttribute('aria-label', t.fields.length === 1 ? 'Ответ' : 'Ответ, поле ' + (i + 1));
      inp.dataset.fid = f.id;
      // Порядок полей меняется при движении камеры. На обоих экранах
      // адрес поля должен определяться экземпляром карточки и самим полем.
      inp.id = 'bd-answer:' + encodeURIComponent(id) + ':' + encodeURIComponent(f.id);
      taskPlace(inp, r);
      inp.addEventListener('input', () => {
        if (window.__boardViewer && window.BoardSessionAnswers?.canAnswer() && inp.readOnly) return;
        taskDraft(id).vals[f.id] = inp.value;
        inp.classList.remove('bad');   // исправляет — красное снимаем, пока не проверит
        if (window.__boardViewer) window.BoardSessionAnswers?.edit(id, f.id, inp.value);
        else taskLiveOut(id, false);
      });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing){ e.preventDefault(); taskCheck(id); } });
      if (window.BoardAnswerPad && !isText) {
        // На сцене у карточки может остаться только тип поля. Для списков,
        // множеств и пар всё равно нужны скобки и разделитель.
        const extendedMath = taskHasExtendedPad(obj) ||
          (!!window.__boardViewer && ['nums', 'set', 'pairs'].includes(f.type));
        // У прежних карточек второй части кнопка разбора была только в тренировке.
        const practice = obj.gen?.mode ? obj.gen.mode === 'practice' : !!obj.sol;
        BoardAnswerPad.attach(inp, {
          extras: taskFieldIsMath(obj, f) ? ['-', ','] : [],
          extendedMath,
          template: extendedMath && practice ? taPracticeTemplate(f) : null,
          onCheck: () => rec.localRefresh && rec.check ? rec.check.click() : taskCheck(id)
        });
      }
      face.appendChild(inp);
      rec.inputs.push(inp);
    });
  } else {
    hot.opts.forEach((r, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'bd-task-opt'; b.dataset.i = String(i);
      b.title = t.kind === 'multi' ? 'Отметить' : 'Выбрать этот вариант';
      taskPlace(b, r);
      b.addEventListener('click', () => taskPick(id, i));
      face.appendChild(b);
      rec.opts.push(b);
    });
  }
  if (hot.check && t.kind !== 'choice'){
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'bd-task-btn'; b.textContent = hot.checkText || 'Проверить';
    if (sty.trainerFace) b.style.fontWeight = sty.trainerFace.btnWeight;
    taskPlace(b, hot.check);
    b.addEventListener('click', () => taskCheck(id));
    face.appendChild(b);
    rec.check = b;
  }
  const reset = document.createElement('button');
  reset.type = 'button'; reset.className = 'bd-task-reset'; reset.textContent = '↺';
  reset.title = 'Стереть ответ и решать заново';
  reset.style.right = '-10px'; reset.style.top = '-10px';
  reset.addEventListener('click', () => taskReset(id));
  root.appendChild(reset);
  const msg = document.createElement('div');
  msg.className = 'bd-task-msg';
  root.appendChild(msg);
  rec.msg = msg;
  if(canCredit){
    const answers=isAstraProduct(obj) ? undefined : obj.task.fields.map(f=>f.value);
    mountAuthorCheck(rec,obj,canCreditTask,()=>{},answers);
    rec.localRefresh=(record,o)=>{
      if(record.confirm)record.confirm.disabled=!canCreditTask(o)||o.task.st?.res==='ok';
    };
  }
  if (!window.__boardViewer && obj.variantBlock?.startsWith?.('mc-')) window.MAI?.board?.mount?.(rec, obj);
  if (window.__boardViewer) {
    root.querySelectorAll('button:not(.bd-task-btn,.bd-task-opt)').forEach(button => { button.tabIndex = -1; });
  }
  taskLayer().appendChild(root);
  return rec;
}

/* ── «Тренировка»: «Показать решение и ответ» у задания ──
   Кнопка лежит на ряду, дорисованном внизу карточки (bakeSolutionRow), разбор
   — картинка obj.sol.src — раскрывается под карточкой. Раскрыт ли он — поле
   obj.sol.open, обычная правка доски, как итог проверки (commitTaskState):
   учитель открыл разбор — ученик в общей доске видит его тоже, так же
   общий и раскрытый разбор в самом тренажёре. Разбор — слой поверх холста,
   а не часть картинки: иначе следующее задание стопки, нарисованное позже,
   закрыло бы его собой. */
function buildSolutionToggle(rec, obj){
  const id = obj.id;
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'bd-task-solbtn';
  btn.textContent = 'Показать решение и ответ';
  taskPlace(btn, obj.sol.hot);
  btn.addEventListener('click', () => taskToggleSolution(id));
  const panel = document.createElement('div');
  panel.className = 'bd-task-sol';
  const img = document.createElement('img');
  img.alt = 'Решение и ответ';
  img.draggable = false;
  setImgSrc(img, obj.sol.src);
  panel.appendChild(img);
  rec.face.appendChild(btn);
  rec.root.appendChild(panel);
  rec.solBtn = btn; rec.solPanel = panel; rec.solOpen = null;
}
function syncSolutionToggle(rec, o, sw, sh, cardHeight){
  if (!rec.solBtn) return cardHeight;
  const open = !!o.sol.open;
  if (rec.solOpen !== open){
    rec.solOpen = open;
    rec.solBtn.textContent = open ? 'Скрыть решение и ответ' : 'Показать решение и ответ';
    rec.solBtn.classList.toggle('on', open);
    rec.solPanel.classList.toggle('open', open);
  }
  // шрифт кнопки — как нарисованный под ней (15 CSS-пикселей тренажёра на
  // ряд в 40), разбор — в масштабе самого задания
  rec.solBtn.style.fontSize = Math.max(5, o.sol.hot.h * sh * 0.375) + 'px';
  rec.solBtn.style.borderRadius = (o.sol.hot.h * sh * 0.3) + 'px';
  if (open){
    const k = (o.css && o.css.w) ? sw / o.css.w : 1;
    const pw = o.sol.css.w * k;
    rec.solPanel.style.width = pw + 'px';
    rec.solPanel.style.borderRadius = ((o.sol.card && o.sol.card.r ? o.sol.card.r : 0.02) * pw) + 'px';
    const top = cardHeight + Math.max(4, 10 * k);
    rec.solPanel.style.top = top + 'px';
    return top + (o.sol.css.h || 0) * k;
  }
  return cardHeight;
}
function taskToggleSolution(id){
  const obj = taskObjById(id);
  if (!obj || !obj.sol || !taskMayAnswer()) return;
  pushUndo();
  obj.sol.open = !obj.sol.open;
  saveDB();
  scheduleRedraw();
  taskLiveOut(id, true);
}

/* ── Промпт №68: кнопка «ещё такое же» и выбор, куда поставить ──
   По кнопке — крестик из четырёх стрелок; «вниз» выделена и в фокусе, так
   что Enter (или клик по ней) ставит новое задание вплотную под текущим. */
const DIR_ARROWS = { up: '↑', left: '←', right: '→', down: '↓' };
const DIR_AREAS = { up: '1/2', left: '2/1', right: '2/3', down: '3/2' };
const DIR_NAMES = { up: 'сверху', left: 'слева', right: 'справа', down: 'снизу' };
let openDirsRec = null;
function closeTaskDirs(){
  if (!openDirsRec) return;
  openDirsRec.dirs.classList.remove('open');
  openDirsRec.more.classList.remove('on');
  openDirsRec = null;
}
document.addEventListener('pointerdown', (e) => {
  if (openDirsRec && !openDirsRec.dirs.contains(e.target) && e.target !== openDirsRec.more) closeTaskDirs();
}, true);
function buildMoreButton(rec, id){
  const more = document.createElement('button');
  more.type = 'button'; more.className = 'bd-task-more'; more.textContent = '+';
  more.title = 'Ещё такое же задание (тот же тип и уровень)';
  const dirs = document.createElement('div');
  dirs.className = 'bd-task-dirs';
  const mid = document.createElement('div');
  mid.className = 'bd-task-dirs-mid'; mid.textContent = 'куда?';
  dirs.appendChild(mid);
  ['up', 'left', 'right', 'down'].forEach(dir => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.dir = dir; b.textContent = DIR_ARROWS[dir];
    b.title = 'Поставить ' + DIR_NAMES[dir] + (dir === 'down' ? ' (по умолчанию)' : '');
    b.style.gridArea = DIR_AREAS[dir];
    if (dir === 'down') b.classList.add('def');
    b.addEventListener('click', () => { closeTaskDirs(); runMoreTask(rec, id, dir); });
    dirs.appendChild(b);
  });
  dirs.addEventListener('keydown', (e) => {
    const map = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
    if (map[e.key]){ e.preventDefault(); closeTaskDirs(); runMoreTask(rec, id, map[e.key]); }
    else if (e.key === 'Escape'){ e.preventDefault(); closeTaskDirs(); }
  });
  more.addEventListener('click', () => {
    if (more.classList.contains('busy')) return;
    if (openDirsRec === rec){ closeTaskDirs(); return; }
    closeTaskDirs();
    openDirsRec = rec;
    more.classList.add('on');
    dirs.classList.add('open');
    const def = dirs.querySelector('button.def');
    if (def) def.focus({ preventScroll: true });
  });
  rec.more = more; rec.dirs = dirs;
  rec.root.appendChild(more);
  rec.root.appendChild(dirs);
}
function runMoreTask(rec, id, dir){
  rec.more.classList.add('busy');
  rec.more.disabled = true;
  makeSimilarTask(id, dir)
    .catch(err => {
      console.error('[доска] «ещё такое же» не получилось', err);
      if (rec.msg && rec.root.isConnected) taskFlash(id, err.message === 'Других заданий этого типа нет' ? err.message : 'Не получилось сделать новое задание — попробуйте ещё раз');
    })
    .finally(() => { rec.more.classList.remove('busy'); rec.more.disabled = false; });
}

// привести живые элементы к состоянию объекта (после проверки, отмены,
// правки от собеседника)
// remote — пришло от собеседника: поле с фокусом тоже переписываем (поле
// общее, последний набор побеждает), иначе у того, кто только что нажал
// «Проверить» и остался в поле, не стёрлось бы ↺ и не дошёл бы набор
// собеседника. Своё обновление поле в фокусе не трогает — там человек печатает
function applyTaskState(rec, obj, remote){
  if (!obj.task) return;
  const t = obj.task, st = t.st || null, d = taskDrafts.get(obj.id);
  rec.root.classList.toggle('answered', !!st);
  if (t.kind === 'fields'){
    rec.inputs.forEach(inp => {
      const fid = inp.dataset.fid;
      // набранное после неверной проверки (своё или собеседника) важнее
      // записи той проверки: иначе у собеседника, у которого поле не в
      // фокусе, исправление не показывалось бы вовсе — стояла бы старая
      // неверная запись. После верного ответа поле закрыто, черновика нет
      const val = (d && d.vals[fid] != null && !(st && st.res === 'ok')) ? d.vals[fid]
        : (st && st.vals && st.vals[fid] != null ? st.vals[fid] : '');
      if (document.activeElement !== inp) inp.value = val;
      else if (remote && inp.value !== val){
        const pos = Math.min(inp.selectionStart == null ? val.length : inp.selectionStart, val.length);
        inp.value = val;
        try { inp.setSelectionRange(pos, pos); } catch (e) {}
      }
      const mark = st && st.marks ? st.marks[fid] : null;
      inp.classList.toggle('good', mark === true);
      inp.classList.toggle('bad', mark === false && inp.value === (st.vals || {})[fid]);
      inp.readOnly = !!(st && st.res === 'ok');
    });
    if (rec.check) rec.check.disabled = !!(st && st.res === 'ok');
  } else if (t.kind === 'choice'){
    rec.opts.forEach((b, i) => {
      const picked = !!st && st.pick === i;
      b.classList.toggle('good', picked && st.res === 'ok');
      b.classList.toggle('bad', picked && st.res === 'bad');
      b.classList.toggle('done', !!st && st.res === 'ok');
    });
  } else if (t.kind === 'multi'){
    const picks = st && st.res === 'ok' ? st.picks : ((d && d.picks) ? d.picks : (st ? st.picks : []));
    const checkedPicks = st ? st.picks : [];
    const samePicks = st && JSON.stringify((picks || []).slice().sort()) === JSON.stringify((checkedPicks || []).slice().sort());
    rec.opts.forEach((b, i) => {
      const on = (picks || []).indexOf(i) >= 0;
      b.classList.toggle('picked', on);
      // после проверки: отмеченное верно — зелёным, отмеченное зря — красным
      b.classList.toggle('good', !!(st && samePicks && on && t.correct.indexOf(i) >= 0 && st.res === 'ok'));
      b.classList.toggle('bad', !!(st && samePicks && on && st.res === 'bad' && t.correct.indexOf(i) < 0));
      b.classList.toggle('done', !!st && st.res === 'ok');
    });
    if (rec.check) rec.check.disabled = !!(st && st.res === 'ok');
  }
  if (window.__boardViewer) syncTaskViewerControls(rec, obj);
  else rec.localRefresh?.(rec, obj);
}

function taskMayAnswer(){ return boardAccess !== 'view'; }

function syncTaskViewerControls(rec, obj){
  const enabled = !!window.BoardSessionAnswers?.canAnswer() && obj.task?.st?.res !== 'ok';
  rec.inputs.forEach(inp => {
    inp.readOnly = !enabled;
    inp.tabIndex = enabled ? 0 : -1;
  });
  rec.opts.forEach(button => { button.disabled = !enabled; });
  if (rec.check) rec.check.disabled = !enabled;
}

function taskAnswerValues(obj){
  const rec = taskEls.get(obj.id), draft = taskDrafts.get(obj.id);
  return Object.fromEntries(obj.task.fields.map(f => {
    const inp = rec?.inputs.find(x => x.dataset.fid === f.id);
    return [f.id, String(inp?.value ?? draft?.vals[f.id] ?? obj.task.st?.vals?.[f.id] ?? '').trim()];
  }));
}

function taskFlash(id, text){
  const rec = taskEls.get(id);
  if (!rec) return text;
  rec.msg.textContent = text;
  const anchor = rec.inputs[0] || rec.check;
  rec.msg.style.top = anchor ? 'calc(' + anchor.style.top + ' + ' + anchor.style.height + ' + 6px)' : '100%';
  rec.msg.style.left = anchor ? anchor.style.left : '0';
  rec.msg.classList.add('show');
  clearTimeout(rec.msgTimer);
  rec.msgTimer = setTimeout(() => rec.msg.classList.remove('show'), 2600);
  return text;
}

// записать итог в объект: это обычная правка доски — с отменой, сохранением
// и рассылкой собеседнику, как у любого штриха
function commitTaskState(obj, st){
  const rec = taskEls.get(obj.id);
  if (rec) rec.msg.classList.remove('show');
  const prev = obj.task?.st || null;
  pushUndo();
  // Для доказательства нужен только результат проверки, без полей ответа.
  obj.task ??= { kind:'manual' };
  obj.task.st = st;
  saveDB();
  scheduleRedraw();
  // Б3 кабинета: итог проверки — в память ученика сессии (board-memory.js)
  plusRemember(B, obj);
  if (window.BoardMemory) window.BoardMemory.taskChecked(obj, prev);
}

function taskCheck(id){
  const obj = taskObjById(id);
  if (!obj?.task) return;
  // У ручной карточки нет эталона. Без локального редактора (например, у
  // ученика) не сравниваем введённый ответ с пустой строкой и не ставим ошибку.
  if (obj.task.hot?.checkText === 'На проверку' && obj.task.fields?.length === 1 &&
      obj.task.fields[0].type === 'term' && !obj.task.fields[0].value)
    return taskFlash(id, 'Ответ проверяет преподаватель');
  if (window.__boardViewer) { window.BoardSessionAnswers?.submit(obj); return; }
  if (!taskMayAnswer()) return;
  const t = obj.task, prev = t.st || null;
  if (prev && prev.res === 'ok') return;
  if (t.kind === 'fields'){
    const vals = taskAnswerValues(obj);
    const marks = {};
    if (t.fields.some(f => vals[f.id].includes('□'))){
      return taskFlash(id, 'Впишите числа во все пустые окошки');
    }
    let unparsed = false;
    t.fields.forEach(f => { const r = taCheckField(f, vals[f.id]); if (r === null) unparsed = true; marks[f.id] = r; });
    if (unparsed){
      const empty = t.fields.some(f => !vals[f.id]);
      const f0 = t.fields.find(f => marks[f.id] === null) || t.fields[0];
      return taskFlash(id, empty ? 'Сначала впишите ответ'
        : f0.type === 'monomial' ? 'Запишите одночлен, например −3x^2y'
        : (f0.seq ? (f0.exactLen ? 'Цифры подряд, без запятых: ровно ' + String(f0.value).length : 'Цифры подряд, без запятых — например, 135')
          : f0.type === 'yesno' ? (f0.choices && f0.choices.length ? 'Впишите номер варианта: ' + f0.choices.join(', ') : 'Ответьте «да» или «нет»')
          : (f0.type === 'word' || f0.type === 'term') ? 'Впишите слово'
          : (f0.type === 'nums' ? 'Числа через «;», например: −2; 5' : 'Запишите числом, например 2,5 или 3/4')));
    }
    const ok = t.fields.every(f => marks[f.id] === true);
    commitTaskState(obj, { res: ok ? 'ok' : 'bad', vals, marks, tries: ((prev && prev.tries) || 0) + 1 });
    const d = taskDrafts.get(id); if (d) d.vals = {};
    taskLiveOut(id, true);
    return;
  }
  if (t.kind === 'multi'){
    const d = taskDraft(id);
    const picks = (d.picks || (prev && prev.picks) || []).slice().sort((a, b) => a - b);
    if (!picks.length) return taskFlash(id, 'Отметьте верные утверждения');
    const ok = picks.length === t.correct.length && picks.every(i => t.correct.indexOf(i) >= 0);
    commitTaskState(obj, { res: ok ? 'ok' : 'bad', picks, tries: ((prev && prev.tries) || 0) + 1 });
    d.picks = picks.slice();
    taskLiveOut(id, true);
  }
}

function taskPick(id, i){
  const obj = taskObjById(id);
  const viewer = !!window.__boardViewer;
  if (!obj?.task || !(viewer ? window.BoardSessionAnswers?.canAnswer() : taskMayAnswer())) return;
  const t = obj.task, prev = t.st || null;
  if (prev && prev.res === 'ok') return;
  if (t.kind === 'choice'){
    if (viewer) { window.BoardSessionAnswers.pick(obj, i); return; }
    // как в тренажёре: выбрал — сразу видно, верно ли; неверный можно
    // сменить на другой
    if (prev && prev.pick === i) return;
    commitTaskState(obj, { res: i === t.correct ? 'ok' : 'bad', pick: i, tries: ((prev && prev.tries) || 0) + 1 });
    taskLiveOut(id, true);
    return;
  }
  if (t.kind === 'multi'){
    // отметки — черновик до «Проверить», в доску не пишутся
    const d = taskDraft(id);
    if (!d.picks) d.picks = (prev && prev.picks) ? prev.picks.slice() : [];
    const k = d.picks.indexOf(i);
    if (k >= 0) d.picks.splice(k, 1); else d.picks.push(i);
    const rec = taskEls.get(id);
    if (rec) applyTaskState(rec, obj);
    if (viewer) window.BoardSessionAnswers.select(obj, d.picks);
    else taskLiveOut(id, true);
  }
}

function taskReset(id){
  const obj = taskObjById(id);
  if (!obj || !obj.task || !obj.task.st || !taskMayAnswer()) return;
  const rec = taskEls.get(id);
  if (rec) rec.inputs.forEach(inp => {
    if (!inp.value) return;
    inp.value = '';
    // Зритель хранит незаконченный ввод до проверки. Сброс передаём ему так же, как стирание вручную.
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  });
  taskDrafts.delete(id);
  pushUndo();
  delete obj.task.st;
  saveDB();
  scheduleRedraw();
  taskLiveOut(id, true);
}

/* ── Задание на общей доске: всё видно у обоих сразу ──
   Итог проверки и раскрытый разбор и раньше были обычной правкой доски, но
   доезжали до собеседника вместе со ВСЕЙ картинкой задания: она тяжелее
   предела сообщения, поэтому летит заглушкой, и собеседник забирает объект
   из базы — после записи, с повторами, а если запись ученика в чужой
   (учительский) объект база не пустила — не забирает никогда. Набранное до
   «Проверить» и отметки утверждений не уходили вовсе: они живут в черновике
   taskDrafts. Поэтому состояние задания — черновик, итог, разбор — едет
   отдельным лёгким сообщением (несколько сотен байт) сразу по каждому
   символу и нажатию. Отправляет облачный модуль (boardsTaskLiveSend), здесь —
   только что отправить и как принять. Обычная правка доски с картинкой
   по-прежнему уходит в базу: она нужна, чтобы ответ пережил перезагрузку */
const TASK_LIVE_MS = 90;          // набор: не чаще сообщения в 90 мс на задание
const taskLiveTimers = new Map();
function taskLivePayload(id){
  const obj = taskObjById(id);
  if (!obj) return null;
  const d = taskDrafts.get(id);
  const p = { id, vals: d ? Object.assign({}, d.vals) : {}, picks: d && d.picks ? d.picks.slice() : null };
  if (obj.task) p.st = obj.task.st ? JSON.parse(JSON.stringify(obj.task.st)) : null;
  if (obj.sol) p.sol = !!obj.sol.open;
  if (obj.variantSource?.story) p.theory = !!obj.theoryOpen;
  return p;
}
function taskLiveOut(id, now){
  if (typeof window.boardsTaskLiveSend !== 'function' && !window.BoardSessionAnswers?.canPublish()) return;
  const send = () => {
    taskLiveTimers.delete(id);
    const p = taskLivePayload(id);
    if (!p) return;
    window.boardsTaskLiveSend?.(p);
    window.BoardSessionAnswers?.publish(p);
  };
  if (now){ clearTimeout(taskLiveTimers.get(id)); send(); return; }
  // по символу, но пачкой за 90 мс: быстрый набор не забивает канал, а
  // последнее состояние уходит всегда (таймер не сбрасывается новым символом)
  if (!taskLiveTimers.has(id)) taskLiveTimers.set(id, setTimeout(send, TASK_LIVE_MS));
}
// пришло от собеседника. Возвращает 'state' — поменялся итог или разбор (это
// правка объекта доски), 'draft' — только черновик, '' — задания нет
window.boardsApplyTaskLive = function(p){
  const obj = p && p.id ? taskObjById(p.id) : null;
  if (!obj || (!obj.task && !obj.sol && !obj.variantSource?.story)) return '';
  let changed = false;
  if (obj.task && 'st' in p){
    const was = JSON.stringify(obj.task.st || null), now = JSON.stringify(p.st || null);
    if (was !== now){
      const prevSt = obj.task.st || null;
      if (p.st) obj.task.st = p.st; else delete obj.task.st;
      changed = true;
      // Б3: ученик проверил ответ со своего устройства — сессия идёт здесь,
      // у преподавателя. У ученика сессии нет, record там ничего не пишет
      if (p.st && window.BoardMemory) window.BoardMemory.taskChecked(obj, prevSt);
    }
  }
  if (obj.sol && 'sol' in p && !!obj.sol.open !== !!p.sol){ obj.sol.open = !!p.sol; changed = true; }
  if (obj.variantSource?.story && 'theory' in p && !!obj.theoryOpen !== !!p.theory){
    obj.theoryOpen=!!p.theory; changed=true;
    taskEls.get(p.id)?.story?.setOpen(obj.theoryOpen,false);
  }
  const d = taskDraft(p.id);
  d.vals = p.vals && typeof p.vals === 'object' ? Object.assign({}, p.vals) : {};
  d.picks = Array.isArray(p.picks) ? p.picks.slice() : null;
  const rec = taskEls.get(p.id);
  if (rec && obj.task && obj.task.hot){
    // подпись итога ставим сами: иначе перерисовка решила бы, что итог
    // сменился, и выбросила бы только что пришедшие отметки утверждений
    rec.sig = JSON.stringify(obj.task.st || null);
    applyTaskState(rec, obj, true);
  }
  scheduleRedraw();
  return changed ? 'state' : 'draft';
};

// Промпт №13 «раскладка заданий»: кнопка «ещё такое же» стоит справа от
// задания, за его краем. В стопке столбики идут через небольшой отступ, и
// кнопка левого столбика ложилась на текст правого. Отступ под кнопку не
// заложить: она в экранных пикселях, а задания масштабируются с доской. Поэтому
// когда справа вплотную другое задание — кнопка переезжает в правый верхний
// угол своей карточки (там у заданий пусто).
function taskMoreBlocked(o){
  const z = cam.zoom;
  const bx0 = o.points[0].x + o.w, bx1 = bx0 + 40 / z;
  const by0 = o.points[0].y + 14 / z, by1 = o.points[0].y + 50 / z;
  for (const q of B.objects){
    if (q === o || q.type !== 'image' || !q.points || !q.points[0]) continue;
    const qx = q.points[0].x, qy = q.points[0].y;
    if (qx < bx1 && qx + q.w > bx0 && qy < by1 && qy + q.h > by0) return true;
  }
  return false;
}
// Порядок слоёв, который переживает облако. В базе объекты читаются по obj_id
// (порядка добавления там нет), поэтому «подняли карточку» нельзя записать
// перестановкой в массиве — у собеседника она бы не появилась. Подъём пишется
// числом zr в самом объекте (это обычная правка объекта: версия rv, запись в
// базу и рассылка идут как у любой другой). Карточки с zr переставляются
// между СВОИМИ местами в массиве по возрастанию zr; остальные объекты стоят
// где стояли. Так у всех участников порядок карточек одинаковый, а штрихи и
// фигуры не прыгают. Вызывается на каждом входе чужих объектов (boards-cloud.js)
function applyLayerOrder(arr){
  if (!Array.isArray(arr)) return arr;
  const slots = [], items = [];
  for (let i = 0; i < arr.length; i++){
    if (arr[i] && typeof arr[i].zr === 'number'){ slots.push(i); items.push(arr[i]); }
  }
  if (items.length < 2) return arr;
  const sorted = items.slice().sort((p, q) => p.zr - q.zr);   // сорт устойчивый: равные — как лежали
  for (let k = 0; k < slots.length; k++) arr[slots[k]] = sorted[k];
  return arr;
}
window.boardsApplyLayerOrder = applyLayerOrder;
// Клик по карточке задания (по картинке на холсте или по её полю) поднимает её
// над теми, кто её закрывает. Поднимаем, только если сверху действительно лежит
// другое изображение: пустые подъёмы не нужны. Это то же «Поверх всех», что в
// меню слоёв (moveLayer ниже): раньше подъём писал zr сам, и на общей доске
// Ctrl+Z не опускал карточку без прежнего zr — отмена снимала zr и оставляла
// её наверху. Теперь подготовка и отмена — общие с меню. Чужую карточку
// (mayTouch) записать нельзя — порядок меняется только на этом экране
function raiseTaskCard(id){
  if (!B || !Array.isArray(B.objects)) return false;
  const o = B.objects.find(q => q.id === id);
  if (!o || o.type !== 'image' || !o.points || !o.points[0] || !(o.task || o.gen)) return false;
  return moveLayer('front', [o], true);
}
/* ═══ Порядок слоёв из меню выделения: «Вперёд», «Назад», «Поверх всех»,
   «Под всеми» (как в PowerPoint). Работает только среди изображений и
   заданий: штрихи и фигуры остаются на своих местах, иначе «поверх всех» у
   карточки закрыло бы пометки ручкой, сделанные на ней.
   Порядок пишется тем же числом zr, что и подъём карточки кликом
   (applyLayerOrder): формат хранения не новый, старые вкладки его понимают,
   облако рассылает его как обычную правку объекта.
   Участники — выделенные картинки и картинки, которые их перекрывают
   (по рамке). Картинки, которые с выделенным не пересекаются, не трогаем:
   порядок между ними не виден, а каждая запись картинки в облако тяжёлая.
   Новые zr берутся «между соседями» (дробные), чтобы не переписывать zr у
   всех остальных. ═══ */
function layerParticipant(o){
  // подложка слайда всегда снизу, её место меняет только окно «Слайд»
  return !!(o && o.type === 'image' && o.points && o.points[0] && !o.bgOf);
}
function layerOverlap(a, b){ return a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY; }
function layerSelected(){
  if (!B || !Array.isArray(B.objects)) return [];
  return getSelectedObjects().filter(o => layerParticipant(o) && mayTouch(o));
}
// Новые zr для объектов need так, чтобы в порядке arr значения zr у всех
// объектов с zr шли строго по возрастанию. zrOf — текущее значение (с учётом
// уже намеченных правок). Возвращает Map(объект → zr) или null, если между
// соседями не осталось места (дроби измельчились) — тогда перенумерация
function layerFillZr(arr, need, zrOf){
  const out = new Map();
  let lo, i = 0;
  while (i < arr.length){
    const o = arr[i];
    if (!need.has(o)){ const z = zrOf(o); if (typeof z === 'number') lo = z; i++; continue; }
    const run = [];
    let j = i, hi;
    for (; j < arr.length; j++){
      const q = arr[j];
      if (need.has(q)) run.push(q);
      else { const z = zrOf(q); if (typeof z === 'number'){ hi = z; break; } }
    }
    const k = run.length;
    const vals = run.map((_, t) => {
      if (lo === undefined && hi === undefined) return t + 1;
      if (lo === undefined) return hi - (k - t);
      if (hi === undefined) return lo + t + 1;
      return lo + (hi - lo) * (t + 1) / (k + 1);
    });
    // строго между соседями и по возрастанию — иначе сортировка их перепутает
    let prev = lo;
    for (const v of vals){
      if (!isFinite(v) || (prev !== undefined && !(v > prev))) return null;
      prev = v;
    }
    if (hi !== undefined && !(prev < hi)) return null;
    run.forEach((q, t) => out.set(q, vals[t]));
    lo = vals[k - 1];
    i = j;
  }
  return out;
}
// План перестановки: новый порядок участников на их же местах в B.objects
// и новые zr. null — переставлять нечего (уже сверху / снизу / не с кем)
function layerPlan(dir, own){
  // own — свои объекты вместо выделения (подъём карточки кликом)
  const sel = own ? own.filter(layerParticipant) : layerSelected();
  if (!sel.length) return null;
  const arr = B.objects;
  const selSet = new Set(sel);
  const bbs = new Map();
  const bb = (o) => { let b = bbs.get(o); if (!b){ b = objectBBox(o); bbs.set(o, b); } return b; };
  const part = arr.filter(o => layerParticipant(o) && (selSet.has(o) || sel.some(s => layerOverlap(bb(s), bb(o)))));
  const before = part.slice();
  let order = part.slice();
  if (dir === 'front') order = order.filter(o => !selSet.has(o)).concat(order.filter(o => selSet.has(o)));
  else if (dir === 'back') order = order.filter(o => selSet.has(o)).concat(order.filter(o => !selSet.has(o)));
  else {
    // на шаг: каждую выделенную — за ближайшую невыделенную картинку,
    // которая её перекрывает. Идём от той, что ближе к цели, чтобы
    // выделенные не перепрыгивали друг через друга
    const up = dir === 'up';
    const list = order.filter(o => selSet.has(o));
    if (up) list.reverse();
    list.forEach(s => {
      const i = order.indexOf(s);
      let t = -1;
      if (up){ for (let k = i + 1; k < order.length; k++) if (!selSet.has(order[k]) && layerOverlap(bb(s), bb(order[k]))){ t = k; break; } }
      else { for (let k = i - 1; k >= 0; k--) if (!selSet.has(order[k]) && layerOverlap(bb(s), bb(order[k]))){ t = k; break; } }
      if (t < 0) return;
      order.splice(i, 1);
      // после удаления s вставка на старый номер цели — это сразу за ней
      // (вверх: цель сдвинулась на шаг) или прямо перед ней (вниз)
      order.splice(t, 0, s);
    });
  }
  if (order.every((o, k) => o === before[k])) return null;
  // места участников в массиве — те же, меняется только кто где стоит
  const slots = [];
  arr.forEach((o, i) => { if (part.includes(o)) slots.push(i); });
  const next = arr.slice();
  slots.forEach((s, k) => { next[s] = order[k]; });
  // 1) подготовка: участникам без zr (и выделенным тоже) — zr по их
  // нынешнему месту, видимо ничего не меняется. Выделенным это нужно для
  // отмены на общей доске: она возвращает прежний zr, а без него картинка
  // осталась бы на новом месте. 2) выделенным — zr между соседями на новом месте
  const cur = (o) => o.zr;
  let prep = layerFillZr(arr, new Set(part.filter(o => typeof o.zr !== 'number')), cur);
  const withPrep = (m) => (o) => m.has(o) ? m.get(o) : o.zr;
  let move = prep && layerFillZr(next, selSet, withPrep(prep));
  if (!prep || !move){
    // места между соседями не осталось — перенумеровать по порядку все
    // объекты с zr и участников (разовая большая запись, бывает редко)
    prep = new Map();
    let n = 0;
    arr.forEach(o => { if (typeof o.zr === 'number' || part.includes(o)) prep.set(o, ++n); });
    move = layerFillZr(next, selSet, withPrep(prep));
    if (!move) return null;
  }
  for (const [o, z] of Array.from(prep)) if (o.zr === z) prep.delete(o);
  return { sel, next, prep, move, beforeIds: before.map(o => o.id), afterIds: order.map(o => o.id) };
}
// поставить объекты ids на их же места в arr в заданном порядке (для отмены)
function layerRefill(arr, ids){
  const want = new Set(ids), slots = [], by = new Map();
  arr.forEach((o, i) => { if (o && want.has(o.id)){ slots.push(i); by.set(o.id, o); } });
  const list = ids.map(id => by.get(id)).filter(Boolean);
  if (list.length !== slots.length) return;
  slots.forEach((s, k) => { arr[s] = list[k]; });
}
// own — объекты вместо выделения, quiet — не трогать меню (подъём кликом)
function moveLayer(dir, own, quiet){
  if (!B || !Array.isArray(B.objects)) return false;
  // просмотр: подъём кликом раньше работал и у зрителя (только на экране)
  if (!mayDraw() && !own) return false;
  applyLayerOrder(B.objects);   // массив и zr должны совпадать до расчёта
  const plan = layerPlan(dir, own);
  if (!plan) return false;
  const prepObjs = Array.from(plan.prep.keys());
  if (!mayDraw() || !plan.sel.every(mayTouch) || !prepObjs.every(mayTouch)){
    // чужая карточка или перекрывающая чужая картинка без zr — записать
    // нельзя. Переставляем только на этом экране
    plan.next.forEach((o, i) => { B.objects[i] = o; });
    scheduleRedraw(); if (!quiet) updateContextMenu();
    return true;
  }
  const selIds = plan.sel.map(o => o.id);
  if (B.cloudBoardId && prepObjs.length){
    // общая доска: подготовка — отдельным жестом. Отмена в облаке
    // возвращает объекты как были и сортирует по zr; если бы картинка
    // получила zr и переехала одним жестом, отмена сняла бы zr и оставила
    // её на новом месте. Подготовка порядок не меняет — её шаг отмены
    // невидим
    pushUndo({ ids: prepObjs.map(o => o.id) });
    plan.prep.forEach((z, o) => { o.zr = z; });
    saveDB();
    pushUndo({ ids: selIds });
  } else {
    pushUndo({ ids: selIds.concat(prepObjs.filter(o => !plan.move.has(o)).map(o => o.id)) });
    plan.prep.forEach((z, o) => { o.zr = z; });
    // своя доска: отмена по операциям возвращает объекты на их места в
    // массиве, а не по zr — запоминаем порядок участников до и после
    if (undoOpen && undoStack[undoStack.length - 1] === undoOpen.entry){
      undoOpen.entry.order = { before: plan.beforeIds, after: plan.afterIds };
    }
  }
  plan.move.forEach((z, o) => { o.zr = z; });
  plan.next.forEach((o, i) => { B.objects[i] = o; });
  saveDB();
  scheduleRedraw();
  if (!quiet) updateContextMenu();
  return true;
}
window.boardsMoveLayer = moveLayer;
// вызывается на каждый кадр перерисовки: создать/подвинуть/убрать живые
// элементы у заданий, которые сейчас в кадре
function syncTaskOverlays(){
  syncTaskFollow();
  if (openedVariantStory && (openedVariantStory.board !== B || !boardActive || !B?.objects?.includes(openedVariantStory.obj))) openedVariantStory=null;
  const layer = taskLayer();
  const seen = new Set();
  if (boardActive && B && Array.isArray(B.objects)){
    const pad = 40 / cam.zoom;
    const vx0 = cam.x - pad, vy0 = cam.y - pad, vx1 = cam.x + cssW / cam.zoom + pad, vy1 = cam.y + cssH / cam.zoom + pad;
    const fr = (B.kind === 'deck' && typeof deckCurRect === 'function') ? deckCurRect() : null;
    for (let oi = 0; oi < B.objects.length; oi++){
      const o = B.objects[oi];
      if (o.type !== 'image' || !o.points || !o.points[0]) continue;
      plusRemember(B, o);
      // живые поля — у заданий с ответом; кнопка «ещё такое же» (промпт №68)
      // — у любого задания с тренажёра, даже если ответ доске не известен
      const live = !!(o.task && o.task.hot);
      const hasSol = !!(o.sol && o.sol.hot);
      // метка «уже было у ученика» (board-memory.js) — и у задания без полей и «ещё такое же»
      const mem = !!(o.tkey && window.BoardMemory && window.BoardMemory.marksOn());
      if (!o.variantSource && window.OgeStories){
        const key=o.tkey || (o.gen && TaskKey.fromRecipe(o.gen));
        const match=/^fipi:oge:([A-Za-z0-9]+)$/.exec(key || '');
        if (match && OgeStories.forTask(match[1])){
          const source={slug:'oge1_5',id:'fipi:'+match[1]};
          o.variantSource={...source,story:source};
        }
      }
      // Старые карточки варианта и одиночные снимки восстанавливают только
      // подтверждённую ссылку, не перебирая файлы банка при перерисовке.
      if (!o.variantSource?.story && window.BoardExamGroups){
        const source=o.variantSource;
        let match=/^(rus|soc)_(oge|ege)/.exec(source?.slug || '');
        let subject=match?.[1], exam=match?.[2], id=source?.id?.replace(/^fipi:/,'');
        if (!match){
          const key=/^fipi:(rus|ruse|soc|soce):([A-Za-z0-9]+)$/.exec(o.tkey || '');
          if (key){ subject=key[1].startsWith('rus') ? 'rus' : 'soc'; exam=['ruse','soce'].includes(key[1]) ? 'ege' : 'oge'; id=key[2]; }
        }
        const group=id && BoardExamGroups.resolve({exam,subject,taskId:id});
        if (group?.material) o.variantSource={...(source || group.material),story:group.material};
      }
      const story = o.variantSource?.story;
      const storyOpen = openedVariantStory?.board === B && openedVariantStory.obj === o;
      const picking = window.BoardMemory?.canPickTask?.(o);
      const proof = !live && isOgePart2Task(o);
      if (!live && !o.gen && !hasSol && !mem && !story && !picking && !proof) continue;
      const x = o.points[0].x, y = o.points[0].y;
      if (!storyOpen && !o.theoryOpen && (x + o.w < vx0 || x > vx1 || y + o.h < vy0 || y > vy1)) continue;
      // №117: задание за рамкой слайда обрезано на холсте — поля без него не нужны
      if (fr && (x + o.w <= fr.x || x >= fr.x + fr.w || y + o.h <= fr.y || y >= fr.y + fr.h)) continue;
      seen.add(o.id);
      let rec = taskEls.get(o.id);
      // форма живого слоя: у задания могли смениться места полей (новая
      // ширина, её отмена, правка собеседника) — тогда слой собираем заново
      const credit=canCreditTask(o);
      const shape = (live ? 'L' + JSON.stringify(o.task.hot) : '') + (o.gen ? 'G' : '') +
        (hasSol ? 'S' + JSON.stringify(o.sol.hot) + o.sol.src.length : '') + (story ? 'T' + story.id : '') +
        (proof ? 'P' : '') + (credit ? 'C' : '');
      if (rec && rec.shape !== shape){ rec.root.remove(); taskEls.delete(o.id); rec = null; }
      if (!rec){ rec = buildTaskOverlay(o,credit); rec.shape = shape; taskEls.set(o.id, rec); if (o.theoryOpen && !openedVariantStory) rec.story?.setOpen(true,false); }
      if (rec.proofStatus){
        const marked=o.task?.st?.res==='ok';
        rec.proofStatus.hidden=!marked;
        if (rec.confirm) rec.confirm.hidden=marked;
      }
      const sig = live ? JSON.stringify(o.task.st || null) : '';
      if (live && rec.sig !== sig){
        // итог проверки сменился (своя проверка, отмена, ответ собеседника) —
        // черновые отметки утверждений больше не актуальны
        if (rec.sig !== null){ const d = taskDrafts.get(o.id); if (d) d.picks = null; }
        rec.sig = sig; applyTaskState(rec, o);
      }
      const p0 = worldToScreen(o.points[0]);
      const sw = o.w * cam.zoom, sh = o.h * cam.zoom;
      const root = rec.root;
      const source = o.css?.colors;
      root.toggleAttribute('data-source-colors', !!source && source.mode === boardTaskMode() &&
        source.accent === (window.MathhAccent?.taskAccent()?.color || ''));
      // задания внахлёст: живые элементы верхнего (позже добавленного) — сверху;
      // раскрытый разбор лежит под карточкой поверх соседних заданий стопки —
      // он выше всех
      root.style.zIndex = String((storyOpen ? 2 * B.objects.length : hasSol && o.sol.open ? B.objects.length : 0) + oi + 1);
      root.style.left = p0.x + 'px'; root.style.top = p0.y + 'px';
      // Сама карточка нарисована на холсте, а поле и «Проверить» — DOM-слой
      // над холстом, поэтому z-index не помогает: любой DOM выше любой
      // картинки холста. Чтобы верхняя карточка закрывала живые элементы
      // нижней, вырезаем из нижнего корня прямоугольники карточек выше
      // (clip-path с дырами): вырезанное не рисуется и не ловит клики.
      // z-index полю ввода ставить нельзя — он «выпрыгнет» на уровень слоя
      // и спорит с соседними карточками; порядок один — номер в B.objects.
      // Раскрытый разбор лежит выше всех — его не режем
      let clip = '';
      if (!(storyOpen || hasSol && o.sol.open)){
        let holes = '';
        for (let qi = oi + 1; qi < B.objects.length; qi++){
          const q = B.objects[qi];
          if (q.type !== 'image' || !q.points || !q.points[0]) continue;
          const qp = worldToScreen(q.points[0]);
          const rx = qp.x - p0.x, ry = qp.y - p0.y, rw = q.w * cam.zoom, rh = q.h * cam.zoom;
          if (rx >= sw || ry >= sh || rx + rw <= 0 || ry + rh <= 0) continue;
          holes += 'M' + rx + ' ' + ry + 'h' + rw + 'v' + rh + 'h' + (-rw) + 'Z';
        }
        // внешний прямоугольник большой: кнопка «ещё такое же» и разбор
        // торчат за границы корня и должны остаться видимыми
        if (holes) clip = "path(evenodd,'M-20000 -20000H40000V40000H-20000Z" + holes + "')";
      }
      if (rec.clip !== clip){ rec.clip = clip; root.style.clipPath = clip; }
      // пока тянут ширину, поля старого снимка не на своих местах — прячем
      root.style.visibility = taskWidthPreview.has(o.id) ? 'hidden' : '';
      root.style.width = sw + 'px'; root.style.height = sh + 'px';
      if (o.gen || o.variantSource?.slug === 'oge1_5' || window.BoardExamGroups?.alternatives(o.variantSource).length) root.classList.toggle('more-in', taskMoreBlocked(o));
      // Места ответа и проверки заданы в координатах исходного снимка.
      // При повороте вместе с ним вращается только этот слой, меню остаётся прямым.
      const turns = o.css?.quarterTurns || 0;
      const fw = turns % 2 ? sh : sw, fh = turns % 2 ? sw : sh;
      root.classList.toggle('credit-near-top', !!(credit && live && !turns && o.task.hot.check?.y * fh < 36));
      rec.face.style.width = fw + 'px'; rec.face.style.height = fh + 'px';
      rec.face.style.transform = turns ? 'translate(-50%,-50%) rotate(' + (turns * 90) + 'deg)' : '';
      const contentBottom = hasSol ? syncSolutionToggle(rec, o, fw, fh, sh) : sh;
      if (story) syncVariantStory(rec, o, sw, sh, contentBottom);

      if (window.BoardMemory) window.BoardMemory.markTask(rec.root, o);
      if (picking) window.BoardMemory.markRecoveryPick(root, o, sh);
      // шрифт и скругления — в масштабе картинки: сколько экранных пикселей
      // приходится на один CSS-пиксель тренажёра
      if (!live) continue;
      const k = fw / (o.task.hot.w || fw);
      const sty = o.task.hot.style || {};
      const inputH = (rec.inputs[0] && o.task.hot.fields[0]) ? o.task.hot.fields[0].h * fh : 0;
      root.style.fontSize = Math.max(6, inputH ? inputH * 0.46 : 16 * k) + 'px';
      const trainerFace = sty.trainerFace;
      if (trainerFace) root.style.setProperty('--trainer-task-input',trainerTaskColors().input);
      rec.inputs.forEach(inp => {
        inp.style.borderRadius = ((sty.inRadius != null ? sty.inRadius : 10) * k) + 'px';
        inp.style.borderWidth = Math.max(1, (trainerFace?.inBorder || 2) * k) + 'px';
        if (trainerFace){
          inp.style.fontSize = Math.max(6, trainerFace.inSize * k) + 'px';
          inp.style.paddingInline = trainerFace.inPadding * k + 'px';
        }
      });
      if (rec.check){
        rec.check.style.borderRadius = ((sty.btnRadius != null ? sty.btnRadius : 10) * k) + 'px';
        rec.check.style.fontSize = Math.max(6, trainerFace ? trainerFace.btnSize * k : o.task.hot.check.h * fh * 0.4) + 'px';
      }
      rec.opts.forEach(b => { b.style.borderRadius = (12 * k) + 'px'; b.style.borderWidth = Math.max(1.5, 2.5 * k) + 'px'; });
    }
  }
  taskEls.forEach((rec, id) => {
    if (seen.has(id)) return;
    // поле с фокусом не выдёргиваем посреди набора (кадр мог отсечь его на
    // долю секунды при прокрутке) — оно уберётся, когда фокус уйдёт
    // №108: но и висеть на старом месте экрана ему нельзя — раньше так и
    // было (поле с фокусом «прилипало» к экрану, пока доску листали), а
    // теперь за полем ездит ещё и клавиатура ответа. Прячем; вернётся в
    // кадр — синхронизация выше снимет visibility сама
    if (rec.root.contains(document.activeElement) && boardActive && taskObjById(id)){ rec.root.style.visibility = 'hidden'; return; }
    rec.root.remove();
    taskEls.delete(id);
  });
  layer.style.display = boardActive ? '' : 'none';
  if (typeof deckLiveLayerSync === 'function') deckLiveLayerSync();   // конец полёта — поля снова видны
}

// Для рисунка используем ту же палитру, что и у живых кнопок и полей.
// Рисуем только поверх сохранённых мест управления в снимке задания.
function drawTaskFace(c, obj, x, y, w, h, withState = false){
  const hot = obj.task && obj.task.hot;
  const sol = obj.sol && obj.sol.hot;
  if (!hot && !sol) return;
  c.save();
  const turns = obj.css?.quarterTurns || 0;
  if (turns){
    c.translate(x + w / 2, y + h / 2);
    c.rotate(turns * Math.PI / 2);
    if (turns % 2) [w, h] = [h, w];
    x = -w / 2; y = -h / 2;
  }
  const sty = hot?.style || {};
  const k = w / (hot?.w || w);
  const font = sty.font || UI_FONT_FAMILY;
  const accent = taskVar('--ink'), surface = taskVar('--bg');
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (hot && hot.check && obj.task.kind !== 'choice'){
    const q = hot.check, qx = x + q.x * w, qy = y + q.y * h, qw = q.w * w, qh = q.h * h;
    roundRectPath(c, qx, qy, qw, qh, (sty.btnRadius != null ? sty.btnRadius : 10) * k);
    c.fillStyle = accent; c.fill();
    c.fillStyle = '#fff';
    c.font = '700 ' + Math.max(4, qh * 0.4) + 'px ' + font;
    c.fillText(hot.checkText || 'Проверить', qx + qw / 2, qy + qh / 2, qw * 0.94);
  }
  if (sol){
    const qx = x + sol.x * w, qy = y + sol.y * h, qw = sol.w * w, qh = sol.h * h;
    roundRectPath(c, qx, qy, qw, qh, qh * 0.3);
    c.fillStyle = 'color-mix(in srgb,' + accent + ' 10%,' + surface + ')'; c.fill();
    c.fillStyle = taskVar('--mathh-accent-text') || accent;
    c.font = '600 ' + Math.max(5, qh * 0.375) + 'px ' + UI_FONT_FAMILY;
    c.fillText('Показать решение и ответ', qx + qw / 2, qy + qh / 2, qw * 0.94);
  }
  if (hot && obj.task.kind === 'fields' && !obj.task.st){
    // Черновик виден в анимации показа слайда, в конспект попадает проверенный ответ.
    const d = typeof deckCardFace !== 'undefined' && deckCardFace && taskDrafts.get(obj.id);
    obj.task.fields.forEach((f, i) => {
      const q = hot.fields[i]; if (!q) return;
      const qx = x + q.x * w, qy = y + q.y * h, qw = q.w * w, qh = q.h * h;
      const line = Math.min(qw, qh, 2 * k);
      const radius = (sty.inRadius != null ? sty.inRadius : 10) * k;
      roundRectPath(c, qx + line / 2, qy + line / 2, qw - line, qh - line, Math.max(0, radius - line / 2));
      c.fillStyle = surface; c.fill();
      c.lineWidth = line;
      c.strokeStyle = 'color-mix(in srgb,' + taskVar('--pencil') + ' 27%,' + surface + ')'; c.stroke();
      const val = d && d.vals && d.vals[f.id];
      c.fillStyle = val ? taskVar('--pencil') : taskVar('--muted-2');
      c.font = '600 ' + Math.max(4, qh * 0.46) + 'px ' + font;
      c.fillText(val || '?', qx + qw / 2, qy + qh / 2, qw * 0.92);
    });
  }
  if (withState && hot) drawTaskStateForExport(c, obj, x, y, w, h);
  c.restore();
}
// выгрузка PNG/PDF: живых элементов там нет — рисуем состояние на холсте
function drawTaskStateForExport(c, obj, x, y, w, h){
  const t = obj.task, st = t.st, hot = t.hot;
  if (!st || !hot) return;
  const R = r => ({ x: x + r.x * w, y: y + r.y * h, w: r.w * w, h: r.h * h });
  const OK = taskVar('--ok'), BAD = taskVar('--teacher');
  const surface = taskVar('--bg'), accent = taskVar('--ink');
  c.save();
  if (t.kind === 'fields'){
    t.fields.forEach((f, i) => {
      const r = hot.fields[i]; if (!r) return;
      const q = R(r);
      const good = st.marks && st.marks[f.id] === true;
      c.fillStyle = 'color-mix(in srgb,' + (good ? OK + ' 12%' : BAD + ' 10%') + ',' + surface + ')';
      c.strokeStyle = good ? OK : BAD; c.lineWidth = Math.max(1, q.h * 0.06);
      c.beginPath(); roundRectPath(c, q.x, q.y, q.w, q.h, q.h * 0.2); c.fill(); c.stroke();
      c.fillStyle = good ? OK : BAD;
      c.font = '600 ' + Math.max(6, q.h * 0.46) + 'px ' + UI_FONT_FAMILY;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String((st.vals || {})[f.id] || ''), q.x + q.w / 2, q.y + q.h / 2, q.w * 0.92);
    });
  } else {
    const picked = t.kind === 'choice' ? [st.pick] : (st.picks || []);
    picked.forEach(i => {
      const r = hot.opts[i]; if (!r) return;
      const q = R(r);
      const good = t.kind === 'choice' ? st.res === 'ok' : t.correct.indexOf(i) >= 0 && st.res === 'ok';
      c.fillStyle = good ? 'rgba(36,138,61,.18)' : (st.res === 'bad' ? 'rgba(255,59,48,.15)' : 'color-mix(in srgb,' + accent + ' 13%,transparent)');
      c.strokeStyle = good ? OK : (st.res === 'bad' ? BAD : accent);
      c.lineWidth = Math.max(1.5, q.h * 0.05);
      c.beginPath(); roundRectPath(c, q.x, q.y, q.w, q.h, Math.min(12, q.h * 0.25)); c.fill(); c.stroke();
    });
  }
  c.restore();
}

/* ═══════════════════════════════════════════════════════════════════════
   ХОЛСТ ЗАМЕТОК СПРАВОЧНОЙ ПАНЕЛИ (#bdRefDrawCanvas, вкладка «Текст» →
   «Рисовать»). Это ОТДЕЛЬНЫЙ, независимый от самой доски <canvas> — тот же
   набор инструментов (общая нижняя панель: те же tool/curColorTok/curWidth/
   curDash/curFill/curSnap, что и у доски), но свой список фигур
   (B.refPanel.drawObjects), своя камера и своя история отмены. Специально
   НЕ переиспользуем холст доски и не «переносим» его сюда — тогда бы сама
   доска пропадала из виду, пока открыты заметки, а нужно, чтобы оба были
   видны и доступны для рисования одновременно.
   Сознательно упрощено по сравнению с самой доской: нет рамки группового
   выделения (marquee), объединения фигур в группы и расширенного
   контекстного меню «Переместить/Скопировать» — для небольшого блокнота
   заметок это не нужно; один объект по-прежнему можно выделить кликом,
   подвинуть и потянуть за угловые ручки как обычно.
   ═══════════════════════════════════════════════════════════════════════ */
const rfCtx = refDrawCanvas.getContext('2d');
const rfCam = { x: 0, y: 0, zoom: 1 };
let rfCssW = 0, rfCssH = 0, rfDpr = 1;
let rfRedrawScheduled = false;

let rfSelectedId = null;
let rfMultiSelectIds = [];
let rfArmedHandId = null;
let rfEditLockId = null, rfEditLockTool = null;
function rfEnterEditLock(obj, viaTool){ rfEditLockId = obj.id; rfEditLockTool = viaTool; rfSelectedId = obj.id; rfMultiSelectIds = []; }
function rfClearEditLock(){ rfEditLockId = null; rfEditLockTool = null; }

let rfDragMode = null; // null | 'move' | 'handle' | 'pan' | 'erase'
let rfDragHandleRole = null, rfDragObjId = null, rfDragStart = null, rfDragOrig = null;
let rfPanStart = null, rfCamStart = null;

let rfDraft = null, rfCurvePts = null, rfCircleState = null, rfPolyState = null, rfPenStroke = null;
let rfShapeDrag = null;   // Промпт №69: протяжка прямоугольника/прямой с центром в заметках

const rfUndoStack = [], rfRedoStack = [];
// Какой именно массив объектов сейчас «на холсте», зависит от вкладки:
// у «Изображения» — B.refPanel.imageObjects (картинки + рисование поверх
// них), у «Текст→Рисовать» — B.refPanel.drawObjects (как и раньше). Это
// два независимых блокнота с общим движком, а не общий список — поэтому
// читаем/подменяем ссылку на массив через геттер/сеттер, а не напрямую:
// doUndo/doRedo подменяют саму ссылку целиком (rfSetObjects(JSON.parse(...))),
// закешированная переменная после этого указывала бы на устаревший массив
function rfObjects(){ return B.refPanel.mode === 'image' ? B.refPanel.imageObjects : B.refPanel.drawObjects; }
function rfSetObjects(arr){
  if (B.refPanel.mode === 'image') B.refPanel.imageObjects = arr; else B.refPanel.drawObjects = arr;
}
// сбрасывает всё «сиюминутное» состояние холста заметок (выделение, черновики
// незаконченных фигур, историю отмены) — нужно и при открытии другой доски, и
// при переключении между вкладками «Изображение»/«Текст→Рисовать», потому что
// у них разные наборы объектов (см. rfObjects() выше), и история/выделение от
// одного набора не должны применяться к другому
// Промпт №50: тот же бюджет байт, что и у основного undoStack доски (см.
// комментарий там) — панель заметок хранит те же полные JSON-снимки
// (во вкладке «Изображение» это ещё и картинки), поэтому подвержена той
// же болезни на разросшихся заметках
let rfUndoBytes = 0, rfRedoBytes = 0;
function rfResetTransient(){
  rfUndoStack.length = 0; rfRedoStack.length = 0; rfUndoBytes = 0; rfRedoBytes = 0;
  rfSelectedId = null; rfMultiSelectIds = [];
  rfDraft = null; rfCurvePts = null; rfCircleState = null; rfPolyState = null; rfPenStroke = null;
  rfArmedHandId = null; rfClearEditLock(); rfDragMode = null;
}
function rfPushUndo(){
  const snap = JSON.stringify(rfObjects());
  rfUndoStack.push(snap);
  const ref = { v: rfUndoBytes + snap.length };
  trimStackToBudget(rfUndoStack, ref);
  rfUndoBytes = ref.v;
  rfRedoStack.length = 0; rfRedoBytes = 0;
}
function rfDoUndo(){
  if (!rfUndoStack.length) return;
  const redoSnap = JSON.stringify(rfObjects());
  rfRedoStack.push(redoSnap);
  const rRef = { v: rfRedoBytes + redoSnap.length };
  trimStackToBudget(rfRedoStack, rRef);
  rfRedoBytes = rRef.v;
  const popped = rfUndoStack.pop();
  rfUndoBytes -= popped.length;
  rfSetObjects(JSON.parse(popped));
  rfSelectedId = null; rfMultiSelectIds = []; rfClearEditLock();
  rfScheduleRedraw(); saveDB();
}
function rfDoRedo(){
  if (!rfRedoStack.length) return;
  const undoSnap = JSON.stringify(rfObjects());
  rfUndoStack.push(undoSnap);
  const uRef = { v: rfUndoBytes + undoSnap.length };
  trimStackToBudget(rfUndoStack, uRef);
  rfUndoBytes = uRef.v;
  const popped = rfRedoStack.pop();
  rfRedoBytes -= popped.length;
  rfSetObjects(JSON.parse(popped));
  rfSelectedId = null; rfMultiSelectIds = []; rfClearEditLock();
  rfScheduleRedraw(); saveDB();
}
/* добавляет новую картинку-объект во вкладку «Изображение» — как
   openImageModal() на самой доске, но без модалки: панель заметок задумана
   маленькой и быстрой, поэтому картинка сразу встаёт на холст (чуть по
   диагонали от предыдущей, чтобы несколько подряд не легли ровно друг на
   друга) и сразу же выделена — можно тут же подвинуть/растянуть за угол */
function rfAddImageFromSrc(src){
  if (!B) return;
  B.refPanel.mode = 'image';
  applyRefPanel();
  if (rfVisible()) rfResizeCanvas();
  loadImageSize(src).then(size => {
    if (!B || !B.refPanel.imageObjects) return;
    let w = size.w, h = size.h;
    const maxDim = 220;
    if (w > maxDim || h > maxDim){ const s = maxDim / Math.max(w, h); w *= s; h *= s; }
    const n = B.refPanel.imageObjects.length;
    const pt = rfScreenToWorld(24 + (n % 5) * 22, 24 + (n % 5) * 22);
    const obj = { id: uid(), type: 'image', src, points: [pt], w, h, natW: size.w, natH: size.h };
    rfPushUndo();
    B.refPanel.imageObjects.push(obj);
    rfEnterEditLock(obj, 'image');
    applyRefPanel();
    saveDB(); rfScheduleRedraw();
  });
}

function rfResizeCanvas(){
  rfDpr = Math.max(1, window.devicePixelRatio || 1);
  const r = refDrawHost.getBoundingClientRect();
  rfCssW = Math.max(1, Math.round(r.width)); rfCssH = Math.max(1, Math.round(r.height));
  refDrawCanvas.width = Math.round(rfCssW * rfDpr);
  refDrawCanvas.height = Math.round(rfCssH * rfDpr);
  refDrawCanvas.style.width = rfCssW + 'px';
  refDrawCanvas.style.height = rfCssH + 'px';
  rfScheduleRedraw();
}
function rfScheduleRedraw(){
  if (rfRedrawScheduled) return;
  rfRedrawScheduled = true;
  requestAnimationFrame(() => { rfRedrawScheduled = false; if (rfVisible()) rfRender(); });
}
function rfWorldToScreen(p){ return { x: (p.x - rfCam.x) * rfCam.zoom, y: (p.y - rfCam.y) * rfCam.zoom }; }
function rfScreenToWorld(sx, sy){ return { x: sx / rfCam.zoom + rfCam.x, y: sy / rfCam.zoom + rfCam.y }; }
function rfEventWorld(e){
  const r = refDrawCanvas.getBoundingClientRect();
  return rfScreenToWorld(e.clientX - r.left, e.clientY - r.top);
}

function rfRender(){
  const c = rfCtx, w = rfCssW, h = rfCssH;
  // общие функции рисования (renderObject, drawSelection, ...) переводят
  // мировые координаты в экранные через worldToScreen(), а та берёт камеру
  // из общей переменной activeCam — поэтому на время отрисовки заметок
  // временно указываем её на rfCam (доска делает то же самое в своём render())
  activeCam = rfCam;
  c.save();
  c.setTransform(rfDpr,0,0,rfDpr,0,0);
  c.clearRect(0,0,w,h);
  const bg = themeVar('--bg');
  c.fillStyle = bg; c.fillRect(0,0,w,h);
  c.restore();

  c.save();
  c.setTransform(rfDpr,0,0,rfDpr,0,0);
  drawSheetsAndGrid(c, rfCam, w, h);
  rfObjects().forEach(o => renderObject(c, o, rfCam));
  rfDrawDraftPreview(c);
  if (rfSelectedId){
    const obj = rfObjects().find(o=>o.id===rfSelectedId);
    if (obj) drawSelection(c, obj, rfCam);
  }
  c.restore();
}
function rfDrawDraftPreview(c){
  c.save();
  c.strokeStyle = resolveColor(curColorTok);
  c.fillStyle = resolveColor(curColorTok);
  c.lineWidth = Math.max(0.5, curWidth) * rfCam.zoom;
  c.lineCap='round'; c.lineJoin='round';
  c.setLineDash(curDash ? [curWidth*3.4*rfCam.zoom, curWidth*2.4*rfCam.zoom] : []);

  if (rfDraft && rfDraft.pts.length){
    const pts = rfDraft.pts.slice();
    if (rfDraft.preview) pts.push(rfDraft.preview);
    const wp = pts.map(p=>rfWorldToScreen(p));
    c.beginPath(); c.moveTo(wp[0].x, wp[0].y);
    for (let i=1;i<wp.length;i++) c.lineTo(wp[i].x, wp[i].y);
    if (rfDraft.type === 'quad' && pts.length >= 3) c.closePath();
    c.stroke();
    if (rfDraft.type === 'angle' && rfDraft.pts.length === 2 && rfDraft.preview){
      drawAngleArcAndLabel(c, wp[1], wp[0], wp[2], rfCam, curWidth);
    }
  }
  if (rfCurvePts && rfCurvePts.pts.length){
    const pts = rfCurvePts.pts.slice();
    if (rfCurvePts.preview) pts.push(rfCurvePts.preview);
    strokeSmoothThroughPoints(c, pts.map(p=>rfWorldToScreen(p)));
    pts.slice(0, rfCurvePts.pts.length).forEach(p => {
      const s = rfWorldToScreen(p);
      c.beginPath(); c.arc(s.x, s.y, 2.5, 0, Math.PI*2); c.fill();
    });
  }
  if (rfCircleState){
    const cxy = rfWorldToScreen(rfCircleState.center);
    const r = (rfCircleState.r != null ? rfCircleState.r : (rfCircleState.previewR||0)) * rfCam.zoom;
    c.beginPath(); c.arc(cxy.x, cxy.y, Math.max(1,r), 0, Math.PI*2); c.stroke();
    c.beginPath(); c.arc(cxy.x, cxy.y, 2, 0, Math.PI*2); c.fill();
  }
  if (rfPolyState && rfPolyState.pts.length){
    const pts = rfPolyState.pts.slice();
    if (rfPolyState.preview) pts.push(rfPolyState.preview);
    const wp = pts.map(p=>rfWorldToScreen(p));
    c.beginPath(); c.moveTo(wp[0].x, wp[0].y);
    for (let i=1;i<wp.length;i++) c.lineTo(wp[i].x, wp[i].y);
    c.stroke();
  }
  if (rfPenStroke){
    strokePolyline(c, rfPenStroke.points.map(p=>rfWorldToScreen(p)), true);
  }
  if (rfShapeDrag) drawShapeDragPreview(c, rfShapeDrag, rfWorldToScreen, rfCam.zoom);
  c.restore();
}

function rfCommitObject(obj){
  rfCommitObjects([obj]);
}
function rfCommitObjects(objects){
  rfPushUndo();
  rfObjects().push(...objects);
  objects.forEach(obj => bumpColorUsage(obj.color));
  saveDB(); rfScheduleRedraw();
}
function rfShapeClick(kind, pt){
  pt = maybeSnap(pt);
  if (!rfDraft || rfDraft.type !== kind) rfDraft = { type: kind, pts: [] };
  rfDraft.pts.push(pt);
  const need = FIXED_COUNT[kind];
  if (rfDraft.pts.length >= need){
    const obj = newBase(kind);
    if (kind === 'ellipse'){
      const [a,b] = rfDraft.pts;
      obj.points = [{x:(a.x+b.x)/2, y:(a.y+b.y)/2}];
      obj.rx = Math.max(4, Math.abs(a.x-b.x)/2);
      obj.ry = Math.max(4, Math.abs(a.y-b.y)/2);
    } else {
      obj.points = rfDraft.pts.slice();
    }
    rfDraft = null;
    rfCommitObject(obj);
    rfEnterEditLock(obj, kind);
  }
  rfScheduleRedraw();
}
function rfCurvePointClick(pt){
  pt = maybeSnap(pt);
  if (!rfCurvePts){ rfCurvePts = { pts: [pt] }; return; }
  rfCurvePts.pts.push(pt);
}
function rfFinishCurve(){
  if (!rfCurvePts || rfCurvePts.pts.length < 2){ rfCurvePts = null; rfScheduleRedraw(); return; }
  const obj = newBase('curve'); obj.points = rfCurvePts.pts.slice();
  rfCurvePts = null;
  rfCommitObject(obj); rfEnterEditLock(obj, 'curve');
}
function rfCircleClick(pt){
  pt = maybeSnap(pt);
  if (!rfCircleState){
    rfCircleState = { center: pt, r: (radiusSetting>0 ? radiusSetting : null), previewR: 0 };
    if (rfCircleState.r != null){
      const obj = newBase('circle'); obj.points=[pt]; obj.r=rfCircleState.r;
      rfCircleState = null; rfCommitObject(obj); rfEnterEditLock(obj, 'circle');
    }
    return;
  }
  const r = dist(rfCircleState.center, pt);
  const obj = newBase('circle'); obj.points=[rfCircleState.center]; obj.r = Math.max(4,r);
  rfCircleState = null;
  rfCommitObject(obj); rfEnterEditLock(obj, 'circle');
  const input = document.getElementById('bdRadiusInput');
  if (input) input.value = Math.round(obj.r);
}
function rfPolyClick(pt){
  pt = maybeSnap(pt);
  if (!rfPolyState){ rfPolyState = { pts: [pt] }; return; }
  if (rfPolyState.pts.length >= 3 && dist(pt, rfPolyState.pts[0]) < 14/rfCam.zoom){ rfFinishPoly(); return; }
  rfPolyState.pts.push(pt);
}
function rfFinishPoly(){
  if (!rfPolyState || rfPolyState.pts.length < 3){ rfPolyState = null; rfScheduleRedraw(); return; }
  const obj = newBase('poly'); obj.points = rfPolyState.pts.slice();
  rfPolyState = null;
  rfCommitObject(obj); rfEnterEditLock(obj, 'poly');
}
function rfCancelDrafts(){
  rfDraft=null; rfCurvePts=null; rfCircleState=null; rfPolyState=null; rfPenStroke=null; rfShapeDrag=null; rfArmedHandId=null;
  rfClearEditLock();
  rfScheduleRedraw();
}
function rfHitTestHandles(obj, pt){
  const tol = 8/rfCam.zoom;
  const handles = getHandles(obj);
  for (const h of handles) if (dist(pt,h)<=tol) return h.role;
  return null;
}
function rfEraseAt(pt){
  const tol = (eraserSize / 2) / rfCam.zoom;   // Промпт №22: размер ластика общий на оба холста
  const objs = rfObjects();
  for (let i=objs.length-1;i>=0;i--){
    if (objs[i].locked) continue;
    if (hitTestObject(objs[i], pt, tol)){
      rfPushUndo();
      const goneId = objs[i].id;
      if (rfSelectedId===goneId) rfSelectedId=null;
      rfMultiSelectIds = rfMultiSelectIds.filter(id=>id!==goneId);
      if (rfArmedHandId===goneId) rfArmedHandId=null;
      if (rfEditLockId===goneId) rfClearEditLock();
      objs.splice(i,1);
      saveDB(); rfScheduleRedraw();
      return;
    }
  }
}
function rfGetSelectedObjects(){
  if (rfSelectedId){ const o = rfObjects().find(x=>x.id===rfSelectedId); return o ? [o] : []; }
  return [];
}
function rfDeleteSelected(){
  const sel = rfGetSelectedObjects();
  if (!sel.length) return;
  const ids = sel.map(o=>o.id);
  rfPushUndo();
  rfSetObjects(rfObjects().filter(o => !ids.includes(o.id)));
  if (rfArmedHandId && ids.includes(rfArmedHandId)) rfArmedHandId=null;
  if (rfEditLockId && ids.includes(rfEditLockId)) rfClearEditLock();
  rfSelectedId = null; rfMultiSelectIds = [];
  saveDB(); rfScheduleRedraw();
}
function rfUpdateCursor(){
  if (!refDrawCanvas) return;
  if (tool === 'pen') refDrawCanvas.style.cursor = penCursorCSS();
  else if (tool === 'eraser') refDrawCanvas.style.cursor = 'none';
  else if (tool === 'hand') refDrawCanvas.style.cursor = 'grab';
  else if (tool === 'select') refDrawCanvas.style.cursor = 'default';
  else refDrawCanvas.style.cursor = 'crosshair';
}

refDrawCanvas.addEventListener('contextmenu', e => e.preventDefault());
trackEraserRing(refDrawCanvas);   // Промпт №22: кольцо размера ластика и над заметками
refDrawCanvas.addEventListener('pointerdown', (e) => {
  if (!B) return;
  lastActiveSurface = 'notes';
  refDrawCanvas.setPointerCapture(e.pointerId);
  const pt = rfEventWorld(e);

  if (e.button === 2 || e.button === 1 || (e.button===0 && e.altKey)){
    e.preventDefault(); rfDragMode='pan'; rfPanStart={x:e.clientX,y:e.clientY}; rfCamStart={x:rfCam.x,y:rfCam.y}; refDrawCanvas.style.cursor='grabbing'; return;
  }

  if (rfEditLockId){
    const obj = rfObjects().find(o=>o.id===rfEditLockId);
    if (!obj){ rfClearEditLock(); }
    else {
      const role = rfHitTestHandles(obj, pt);
      if (role){ rfPushUndo(); rfDragMode='handle'; rfDragHandleRole=role; rfDragObjId=obj.id; return; }
      if (hitTestObject(obj, pt, 8/rfCam.zoom)){
        rfPushUndo(); rfDragMode='move'; rfDragObjId=obj.id; rfDragStart=pt; rfDragOrig=clonePts(obj); return;
      }
      if (rfEditLockTool === tool && DRAG_SHAPE_TOOLS[tool]){ rfClearEditLock(); rfSelectedId = null; }
      else if (rfEditLockTool === tool) return;
    }
  }

  if (tool === 'hand'){
    if (rfArmedHandId){
      const obj = rfObjects().find(o=>o.id===rfArmedHandId);
      if (obj){
        const role = rfHitTestHandles(obj, pt);
        if (role){ rfPushUndo(); rfDragMode='handle'; rfDragHandleRole=role; rfDragObjId=obj.id; return; }
        if (hitTestObject(obj, pt, 8/rfCam.zoom)){
          rfPushUndo(); rfDragMode='move'; rfDragObjId=obj.id; rfDragStart=pt; rfDragOrig=clonePts(obj); return;
        }
      }
    }
    rfDragMode='pan'; rfPanStart={x:e.clientX,y:e.clientY}; rfCamStart={x:rfCam.x,y:rfCam.y}; refDrawCanvas.style.cursor='grabbing'; return;
  }

  if (tool === 'select'){
    if (rfSelectedId){
      const obj = rfObjects().find(o=>o.id===rfSelectedId);
      if (obj){
        const role = rfHitTestHandles(obj, pt);
        if (role){ rfPushUndo(); rfDragMode='handle'; rfDragHandleRole=role; rfDragObjId=obj.id; return; }
      }
    }
    for (let i=rfObjects().length-1;i>=0;i--){
      if (hitTestObject(rfObjects()[i], pt, 8/rfCam.zoom)){
        const obj = rfObjects()[i];
        rfSelectedId = obj.id; rfMultiSelectIds = [];
        rfPushUndo();
        rfDragMode='move'; rfDragObjId=rfSelectedId; rfDragStart=pt; rfDragOrig=clonePts(obj);
        rfScheduleRedraw();
        return;
      }
    }
    rfSelectedId = null; rfMultiSelectIds = [];
    rfScheduleRedraw();
    return;
  }

  if (tool === 'pen'){
    rfPushUndo();
    rfPenStroke = newPenStroke(pt);
    return;
  }
  if (tool === 'eraser'){
    rfDragMode='erase';
    if (eraserMode === 'area'){ rfAreaErase = { last: pt, undoDone: false }; rfEraseAreaAlong(pt, pt); }
    else rfEraseAt(pt);
    return;
  }

  if (DRAG_SHAPE_TOOLS[tool]){
    rfShapeDrag = startShapeDrag(tool, pt);
    rfScheduleRedraw(); return;
  }
  if (tool === 'curve'){ rfCurvePointClick(pt); rfScheduleRedraw(); return; }
  if (tool === 'circle'){ rfCircleClick(pt); rfScheduleRedraw(); return; }
  if (tool === 'poly'){ rfPolyClick(pt); rfScheduleRedraw(); return; }
  if (FIXED_COUNT[tool]){ rfShapeClick(tool, pt); return; }
});

refDrawCanvas.addEventListener('pointermove', (e) => {
  if (!B) return;
  const pt = rfEventWorld(e);

  if (rfDragMode === 'pan'){
    const dx = (e.clientX-rfPanStart.x)/rfCam.zoom, dy=(e.clientY-rfPanStart.y)/rfCam.zoom;
    rfCam.x = rfCamStart.x - dx; rfCam.y = rfCamStart.y - dy;
    rfScheduleRedraw(); return;
  }
  if (rfDragMode === 'erase'){
    if (rfAreaErase){ rfEraseAreaAlong(rfAreaErase.last, pt); rfAreaErase.last = pt; }
    else rfEraseAt(pt);
    return;
  }
  if (rfDragMode === 'move'){
    const dx = pt.x-rfDragStart.x, dy = pt.y-rfDragStart.y;
    const obj = rfObjects().find(o=>o.id===rfDragObjId);
    if (obj){
      obj.points = rfDragOrig.points.map(p=>({x:p.x+dx,y:p.y+dy}));
      if (rfDragOrig.ctrl) obj.ctrl = {x:rfDragOrig.ctrl.x+dx, y:rfDragOrig.ctrl.y+dy};
      rfScheduleRedraw();
    }
    return;
  }
  if (rfDragMode === 'handle'){
    const obj = rfObjects().find(o=>o.id===rfDragObjId);
    if (obj){ applyHandle(obj, rfDragHandleRole, pt); rfScheduleRedraw(); }
    return;
  }
  if (rfPenStroke){
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    evs.forEach(ev => {
      const r = refDrawCanvas.getBoundingClientRect();
      appendPenPoint(rfPenStroke, rfScreenToWorld(ev.clientX-r.left, ev.clientY-r.top));
    });
    rfScheduleRedraw(); return;
  }
  if (rfShapeDrag){ rfShapeDrag.b = maybeSnap(pt); rfScheduleRedraw(); return; }
  if (rfDraft){ rfDraft.preview = maybeSnap(pt); rfScheduleRedraw(); return; }
  if (rfCurvePts){ rfCurvePts.preview = maybeSnap(pt); rfScheduleRedraw(); return; }
  if (rfCircleState && rfCircleState.r==null){ rfCircleState.previewR = dist(rfCircleState.center, pt); rfScheduleRedraw(); return; }
  if (rfPolyState){ rfPolyState.preview = maybeSnap(pt); rfScheduleRedraw(); return; }
});

refDrawCanvas.addEventListener('pointerup', (e) => {
  if (!B) return;
  if (rfShapeDrag){
    const sd = rfShapeDrag;
    sd.b = maybeSnap(rfEventWorld(e));
    rfShapeDrag = null;
    if (sd.type === 'plane'){
      const axes = drawnPlaneObjects(sd, rfCam.zoom);
      if (axes.length){
        recentPlane = { board: B.id, surface: 'notes', group: axes[0].groupId };
        rfCommitObjects(axes);
      }
    } else {
      const obj = shapeFromDrag(sd, rfCam.zoom);
      if (obj){
        rfCommitObject(obj);
        if (sd.type !== 'rect') rfEnterEditLock(obj, tool);
      }
    }
    rfScheduleRedraw();
  }
  if (rfDragMode === 'move' || rfDragMode === 'handle'){ saveDB(); }
  if (rfDragMode === 'pan') rfUpdateCursor();
  rfDragMode = null; rfDragHandleRole=null; rfDragObjId=null; rfAreaErase = null;
  if (rfPenStroke){
    if (rfPenStroke.points.length >= 2) rfObjects().push(rfPenStroke);
    if (rfPenStroke.points.length >= 1) bumpColorUsage(rfPenStroke.color);
    rfPenStroke = null; saveDB(); rfScheduleRedraw();
  }
});
refDrawCanvas.addEventListener('pointercancel', () => {
  if (rfShapeDrag){ rfShapeDrag = null; rfScheduleRedraw(); }
  if (rfDragMode==='pan') rfUpdateCursor();
  rfDragMode=null; rfAreaErase=null;
  if (rfPenStroke){ rfPenStroke=null; rfScheduleRedraw(); }
});
refDrawCanvas.addEventListener('dblclick', (e) => {
  if (tool === 'poly' && rfPolyState){ if (rfPolyState.pts.length) rfPolyState.pts.pop(); rfFinishPoly(); return; }
  if (tool === 'curve' && rfCurvePts){ if (rfCurvePts.pts.length) rfCurvePts.pts.pop(); rfFinishCurve(); return; }
  if (tool === 'hand'){
    const pt = rfEventWorld(e);
    let hit = null;
    for (let i=rfObjects().length-1;i>=0;i--){ if (hitTestObject(rfObjects()[i], pt, 8/rfCam.zoom)){ hit=rfObjects()[i]; break; } }
    rfArmedHandId = hit ? hit.id : null;
    rfSelectedId = rfArmedHandId;
    rfScheduleRedraw();
  }
});
refDrawCanvas.addEventListener('wheel', (e) => {
  if (!B) return;
  e.preventDefault();
  const r = refDrawCanvas.getBoundingClientRect();
  const sx = e.clientX-r.left, sy=e.clientY-r.top;
  if (e.ctrlKey || e.metaKey){
    const w = rfScreenToWorld(sx,sy);
    const z = clamp(rfCam.zoom * Math.exp(-e.deltaY*0.0016), ZOOM_MIN, ZOOM_MAX);
    rfCam.zoom = z; rfCam.x = w.x - sx/z; rfCam.y = w.y - sy/z;
    rfScheduleRedraw();
    return;
  }
  rfCam.x += e.deltaX/rfCam.zoom; rfCam.y += e.deltaY/rfCam.zoom; rfScheduleRedraw();
}, { passive:false });

function renderSwatches(){
  if (!B) return;
  const wrap = document.getElementById('bdSwatches');
  const activeColor = textEditSession?.color ?? curColorTok;
  wrap.innerHTML = B.recentColors.map(tok => {
    const bg = resolveColor(tok);
    return `<button class="bd-swatch${tok===activeColor?' active':''}" data-tok="${escHtml(tok)}" style="background:${bg}">
      <span class="bd-swatch-x" data-x="${escHtml(tok)}">×</span>
    </button>`;
  }).join('');
  wrap.querySelectorAll('.bd-swatch').forEach(sw => {
    sw.addEventListener('click', (e) => {
      if (e.target.closest('.bd-swatch-x')){
        e.stopPropagation();
        B.recentColors = B.recentColors.filter(t=>t!==sw.dataset.tok);
        if (curColorTok === sw.dataset.tok && B.recentColors.length){
          curColorTok = B.recentColors[0];
          saveBoardToolPrefs(tool, { color: curColorTok });
        }
        saveDB(); renderSwatches();
        return;
      }
      if (!textEditSession || tool === 'text') curColorTok = sw.dataset.tok;
      saveBoardToolPrefs(textEditSession ? 'text' : tool, { color: sw.dataset.tok });
      if (textEditSession){ textEditSession.color = sw.dataset.tok; applyTextEditorLiveStyle(); }
      renderSwatches();
    });
  });
  // цвет мог смениться — курсор пера должен тут же перекраситься следом
  updateCursor();
  updateSwatchAddState();
  renderPatterns();
}
/* Промпт №69: баг «добавил цвет — вся палитра стала этим цветом».
   <input type="color"> шлёт 'input' на КАЖДОЕ движение по полю выбора, а
   обработчик на каждое такое событие клал новый оттенок в начало списка и
   резал его до 8 — пока человек вёл курсор к нужному цвету, восемь
   промежуточных оттенков вытесняли все сохранённые ячейки. Теперь одно
   открытие пипетки = одна новая ячейка в конце палитры: первый 'input'
   её создаёт, следующие только перекрашивают её же, 'change' закрывает
   выбор (если такой цвет уже был — лишняя ячейка убирается, выбирается
   существующая). Остальные ячейки не трогаются никогда. */
const PALETTE_MAX = 12;
let colorPickSlot = -1;   // индекс ячейки, которую сейчас красит пипетка; -1 — выбор не начат
function updateSwatchAddState(){
  const add = document.getElementById('bdSwatchAdd');
  if (!add || !B) return;
  const full = B.recentColors.length >= PALETTE_MAX;
  add.disabled = full;
  add.title = full ? 'Палитра заполнена — уберите ненужный цвет (×), чтобы добавить новый' : 'Свой цвет';
  // Промпт №76: палитру открывает само поле поверх кнопки — выключать надо его
  const inp = document.getElementById('bdColorInput');
  inp.disabled = full; inp.title = add.title;
}
// Промпт №76: нажимают теперь прямо на поле цвета (оно поверх «+», см.
// .bd-color-over в boards.html) — новое открытие палитры начинается здесь
document.getElementById('bdColorInput').addEventListener('click', (e) => {
  if (B && B.recentColors.length >= PALETTE_MAX){ e.preventDefault(); return; }
  colorPickSlot = -1;
});
document.getElementById('bdColorInput').addEventListener('input', (e) => {
  if (!B) return;
  const hex = e.target.value;
  if (!textEditSession || tool === 'text') curColorTok = hex;
  saveBoardToolPrefs(textEditSession ? 'text' : tool, { color: hex });
  if (textEditSession){ textEditSession.color = hex; applyTextEditorLiveStyle(); }
  if (colorPickSlot < 0 || colorPickSlot >= B.recentColors.length){
    if (B.recentColors.length >= PALETTE_MAX){ renderSwatches(); return; }
    B.recentColors = B.recentColors.concat([hex]);
    colorPickSlot = B.recentColors.length - 1;
  } else {
    B.recentColors[colorPickSlot] = hex;
  }
  saveDB(); renderSwatches();
});
document.getElementById('bdColorInput').addEventListener('change', (e) => {
  if (!B) return;
  const hex = e.target.value;
  if (colorPickSlot >= 0 && colorPickSlot < B.recentColors.length){
    const dup = B.recentColors.findIndex((t, i) => i !== colorPickSlot && String(t).toLowerCase() === String(hex).toLowerCase());
    if (dup >= 0){ B.recentColors.splice(colorPickSlot, 1); saveDB(); }
  }
  colorPickSlot = -1;
  renderSwatches();
});

function stepDrawingWidth(delta){
  curWidth = clamp(curWidth + delta, 1, 20);
  saveBoardToolPrefs(tool, { width: curWidth });
  document.getElementById('widthVal').textContent = curWidth;
  renderPatterns();
}
document.getElementById('widthMinus').addEventListener('click', () => stepDrawingWidth(-1));
document.getElementById('widthPlus').addEventListener('click', () => stepDrawingWidth(1));

/* ═══════════════════════════════════════════════════════════════════════
   Промпт №69: ПАТТЕРНЫ РУЧКИ — до пяти сохранённых наборов «цвет +
   толщина + линия + прозрачность + привязка». Это привычка человека, а не содержимое
   доски, поэтому лежат в localStorage (как положение дока) и одинаковы на
   всех досках. Цвет хранится так же, как у объектов: именем переменной темы
   или hex, поэтому «чёрный/белый» паттерн перекрашивается вместе с темой.
   ═══════════════════════════════════════════════════════════════════════ */
const PATTERNS_KEY = 'boardsPenPatterns';
const PATTERNS_MAX = 5;
let penPatterns = [];
try {
  const raw = JSON.parse(localStorage.getItem(PATTERNS_KEY) || '[]');
  if (Array.isArray(raw)) penPatterns = raw.filter(p => p && p.color).slice(0, PATTERNS_MAX)
    .map(p => ({ color: String(p.color), width: clamp(Math.round(+p.width || 2), 1, 20), dash: !!p.dash, opacity: !!p.opacity, snap: !!p.snap }));
} catch(e){}
function savePatterns(){ try { localStorage.setItem(PATTERNS_KEY, JSON.stringify(penPatterns)); } catch(e){} }
function currentPenPattern(){
  return { color: curColorTok, width: curWidth, dash: !!curDash, opacity: !!curOpacity, snap: !!curSnap };
}
function samePattern(a, b){
  return a && b && String(a.color).toLowerCase() === String(b.color).toLowerCase() &&
    a.width === b.width && !!a.dash === !!b.dash && !!a.opacity === !!b.opacity && !!a.snap === !!b.snap;
}
// цифра на кружке должна читаться на любом цвете заливки — берём белую или
// чёрную по яркости самого цвета
function contrastInk(color){
  const m = /^#?([0-9a-f]{6})$/i.exec(String(color).trim());
  if (!m){
    const rgb = /rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/i.exec(String(color));
    if (!rgb) return '#fff';
    const L = (0.299*rgb[1] + 0.587*rgb[2] + 0.114*rgb[3]) / 255;
    return L > 0.62 ? '#111' : '#fff';
  }
  const n = parseInt(m[1], 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
  return (0.299*r + 0.587*g + 0.114*b) / 255 > 0.62 ? '#111' : '#fff';
}
function applyPenPattern(pt){
  curColorTok = pt.color;
  curWidth = clamp(pt.width, 1, 20);
  curDash = !!pt.dash;
  curOpacity = !!pt.opacity;
  curSnap = !!pt.snap;
  saveBoardToolPrefs('pen', currentPenPattern());
  syncDrawingToolPrefsUI();
  renderSwatches();   // сама перерисует и паттерны (активный кружок) и курсор пера
}
function renderPatterns(){
  const list = document.getElementById('bdPatternList');
  if (!list) return;
  const cur = currentPenPattern();
  list.innerHTML = penPatterns.map((pt, i) => {
    const c = resolveColor(pt.color);
    const ink = contrastInk(c);
    const dot = pt.dash
      ? `<span class="bd-pattern-dot dashed" style="color:${escHtml(c)}"><span class="bd-pattern-num" style="background:${escHtml(c)};color:${ink}">${pt.width}</span></span>`
      : `<span class="bd-pattern-dot" style="background:${escHtml(c)};color:${ink}">${pt.width}</span>`;
    const details = [pt.dash && 'пунктир', pt.opacity && 'полупрозрачная', pt.snap && 'привязка к клеткам'].filter(Boolean);
    return `<button class="bd-pattern${samePattern(pt, cur) ? ' active' : ''}" data-i="${i}" title="Толщина ${pt.width}${details.length ? ', ' + details.join(', ') : ''} — нажмите, чтобы рисовать так">${dot}`
      + `<span class="bd-pattern-x" data-x="${i}" title="Удалить паттерн">×</span>`
      + `<span class="bd-pattern-re" data-re="${i}" title="Заменить текущими настройками ручки">↻</span></button>`;
  }).join('');
  const add = document.getElementById('bdPatternAdd');
  add.style.display = penPatterns.length >= PATTERNS_MAX ? 'none' : '';
  layoutPatterns();
}
document.getElementById('bdPatternList').addEventListener('click', (e) => {
  const x = e.target.closest('[data-x]');
  if (x){ penPatterns.splice(+x.dataset.x, 1); savePatterns(); renderPatterns(); return; }
  const re = e.target.closest('[data-re]');
  if (re){ penPatterns[+re.dataset.re] = currentPenPattern(); savePatterns(); renderPatterns(); return; }
  const btn = e.target.closest('.bd-pattern');
  if (btn && penPatterns[+btn.dataset.i]) applyPenPattern(penPatterns[+btn.dataset.i]);
});
document.getElementById('bdPatternAdd').addEventListener('click', () => {
  if (penPatterns.length >= PATTERNS_MAX) return;
  penPatterns.push(currentPenPattern());
  savePatterns(); renderPatterns();
});
// клик по кружку не должен уводить фокус (как у кнопок оптбара)
document.getElementById('bdPatterns').addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
function setCurFontSize(v){
  v = clamp(Math.round(v), 8, 96);
  curFontSize = v;
  saveBoardToolPrefs('text', { fontSize: v });
  document.getElementById('fontSizeVal').textContent = v;
  if (textEditSession){
    textEditSession.fontSize = v;
    applyTextEditorLiveStyle();
  }
  return v;
}
document.getElementById('fontSizeMinus').addEventListener('click', () => setCurFontSize((textEditSession ? textEditSession.fontSize : curFontSize) - 2));
document.getElementById('fontSizePlus').addEventListener('click', () => setCurFontSize((textEditSession ? textEditSession.fontSize : curFontSize) + 2));

/* ═══════════════════════════════════════════════════════════════════════
   ПАНЕЛЬ РЕДАКТИРОВАНИЯ ТЕКСТА — форматирование (Ж/К/Ч/З), цвет фона,
   замок. Кнопки живут в #bdOptbar постоянно (см. openTextEditToolbar);
   слушатели вешаются один раз здесь и читают/пишут textEditSession.
   ═══════════════════════════════════════════════════════════════════════ */
function updateTextFmtButtons(){
  const s = textEditSession;
  document.getElementById('bdTextBold').classList.toggle('on', !!(s && s.bold));
  document.getElementById('bdTextItalic').classList.toggle('on', !!(s && s.italic));
  document.getElementById('bdTextUnderline').classList.toggle('on', !!(s && s.underline));
  document.getElementById('bdTextStrike').classList.toggle('on', !!(s && s.strike));
  document.getElementById('bdTextLockBtn').classList.toggle('on', !!(s && s.locked));
}
document.getElementById('bdTextBold').addEventListener('click', () => {
  if (!textEditSession) return;
  textEditSession.bold = curBold = !textEditSession.bold;
  saveBoardToolPrefs('text', { bold: curBold });
  applyTextEditorLiveStyle(); updateTextFmtButtons();
});
document.getElementById('bdTextItalic').addEventListener('click', () => {
  if (!textEditSession) return;
  textEditSession.italic = curItalic = !textEditSession.italic;
  saveBoardToolPrefs('text', { italic: curItalic });
  applyTextEditorLiveStyle(); updateTextFmtButtons();
});
document.getElementById('bdTextUnderline').addEventListener('click', () => {
  if (!textEditSession) return;
  textEditSession.underline = curUnderline = !textEditSession.underline;
  saveBoardToolPrefs('text', { underline: curUnderline });
  applyTextEditorLiveStyle(); updateTextFmtButtons();
});
document.getElementById('bdTextStrike').addEventListener('click', () => {
  if (!textEditSession) return;
  textEditSession.strike = curStrike = !textEditSession.strike;
  saveBoardToolPrefs('text', { strike: curStrike });
  applyTextEditorLiveStyle(); updateTextFmtButtons();
});
// замок текста — как и у закреплённых картинок, защищает ТОЛЬКО от ластика
// (см. eraseAt/rfEraseAt: они дженерик и пропускают любой obj.locked), а не
// от перемещения — та строгая «взвод двойным кликом» логика в pointerdown
// завязана именно на type==='image', текста не касается
document.getElementById('bdTextLockBtn').addEventListener('click', () => {
  if (!textEditSession) return;
  textEditSession.locked = !textEditSession.locked;
  updateTextFmtButtons();
});

const BG_SWATCH_PALETTE = ['#FFF59D', '#A5D6A7', '#90CAF9', '#F8BBD0', '#FFCC80', '#CE93D8'];
function renderBgSwatches(){
  const wrap = document.getElementById('bdBgSwatches');
  if (!wrap) return;
  const curBg = textEditSession ? textEditSession.bg : curBgTok;
  const items = [null].concat(BG_SWATCH_PALETTE);
  wrap.innerHTML = items.map(tok => {
    const active = (tok === curBg) ? ' active' : '';
    if (tok === null) return `<button class="bd-swatch bd-swatch-none${active}" data-tok="" title="Без фона"></button>`;
    return `<button class="bd-swatch${active}" data-tok="${escHtml(tok)}" style="background:${tok}"></button>`;
  }).join('');
  wrap.querySelectorAll('.bd-swatch').forEach(sw => {
    sw.addEventListener('click', () => {
      const tok = sw.dataset.tok || null;
      curBgTok = tok;
      saveBoardToolPrefs('text', { bg: tok });
      if (textEditSession) textEditSession.bg = tok;
      renderBgSwatches();
      applyTextEditorLiveStyle();
    });
  });
}
document.getElementById('bdBgColorInput').addEventListener('input', (e) => {
  const hex = e.target.value;
  curBgTok = hex;
  saveBoardToolPrefs('text', { bg: hex });
  if (textEditSession) textEditSession.bg = hex;
  renderBgSwatches();
  applyTextEditorLiveStyle();
});
function toggleToolPref(key, value){
  saveBoardToolPrefs(tool, { [key]: value });
  syncDrawingToolPrefsUI();
  if (tool === 'pen') renderPatterns();
}
document.getElementById('toggleDash').addEventListener('click', () => toggleToolPref('dash', curDash = !curDash));
document.getElementById('toggleFill').addEventListener('click', () => toggleToolPref('fill', curFill = !curFill));
document.getElementById('toggleSnap').addEventListener('click', () => toggleToolPref('snap', curSnap = !curSnap));
document.getElementById('toggleArrowEnd').addEventListener('click', () => toggleToolPref('arrowEnd', curArrowEnd = !curArrowEnd));
document.getElementById('toggleArrowBoth').addEventListener('click', () => toggleToolPref('arrowBoth', curArrowBoth = !curArrowBoth));
document.getElementById('toggleOpacity').addEventListener('click', () => toggleToolPref('opacity', curOpacity = !curOpacity));
/* Промпт №81: настройки координатной прямой. Меняют и следующую прямую, и
   ту, что только что начертили (она ещё в «замке редактирования» — ручки
   видны): обычно разметку подбирают, уже глядя на прямую на доске */
function syncAxisOptsUI(){
  document.getElementById('axisCellsVal').textContent = curAxisCells;
  document.getElementById('toggleAxisNums').classList.toggle('on', curAxisNums);
  syncPlaneOptsUI();
}
function planePair(objects){
  if (objects.length !== 2 || !objects[0].groupId || objects[0].groupId !== objects[1].groupId) return [];
  const labels = objects.map(obj => obj.axis?.label).sort().join('');
  return labels === 'xy' && objects.every(mayTouch) ? objects : [];
}
function selectedPlaneAxes(){
  return B && tool === 'select' && multiSelectIds.length === 2 && mayDraw()
    ? planePair(B.objects.filter(o => multiSelectIds.includes(o.id))) : [];
}
function recentPlaneAxes(){
  if (tool !== 'plane' || !B || recentPlane?.board !== B.id || !mayDraw()) return [];
  const list = recentPlane.surface === 'notes' ? rfObjects() : B.objects;
  return planePair(list.filter(o => o.groupId === recentPlane.group));
}
function planeAxisMode(axis){
  return axis.nums === false ? 'off' : axis.unitOnly ? 'unit' : 'full';
}
function syncPlaneOptsUI(){
  const field = document.getElementById('bdPlaneLabels');
  const editing = optbar.classList.contains('text-editing');
  const selected = editing ? [] : selectedPlaneAxes();
  const visible = !editing && (tool === 'plane' || selected.length > 0);
  const selectedMode = !!selected.length;
  const changed = optbar.classList.contains('plane-label-options') !== visible;
  optbar.classList.toggle('plane-label-options', visible);
  optbar.classList.toggle('plane-selection', selectedMode);
  field.style.display = visible ? 'flex' : 'none';
  if (visible){
    const axis = (selectedMode ? selected : recentPlaneAxes())[0]?.axis;
    const input = document.getElementById('bdPlaneLabelMode');
    const value = axis ? planeAxisMode(axis) : curPlaneLabels;
    if (input.value !== value) input.value = value;
  }
  if (changed) layoutOptbar();
}
function changePlaneAxes(axes, mode, cells){
  if (!axes.length || axes.every(o => planeAxisMode(o.axis) === mode && (cells == null || o.axis.cells === cells))) return;
  const notes = tool === 'plane' && recentPlane?.surface === 'notes';
  if (notes) rfPushUndo(); else pushUndo({ ids: axes.map(o => o.id) });
  for (const { axis } of axes){
    axis.nums = mode !== 'off';
    if (mode === 'unit') axis.unitOnly = true; else delete axis.unitOnly;
    if (cells != null){
      axis.step = (axis.step / (axis.cells || 1)) * cells;
      axis.cells = cells;
    }
  }
  saveDB();
  if (notes) rfScheduleRedraw(); else scheduleRedraw();
}
function applyAxisOptsToLocked(){
  const tryOne = (list, id, redraw) => {
    if (!id || !list) return;
    const obj = list.find(o => o.id === id);
    if (!obj || obj.type !== 'line' || !obj.axis) return;
    const cellW = obj.axis.step / (obj.axis.cells || 1);
    if (obj.axis.cells === curAxisCells && obj.axis.nums === curAxisNums) return;
    pushUndo();
    // ноль остаётся на месте, меняется только шаг делений
    obj.axis.cells = curAxisCells;
    obj.axis.step = curAxisCells * cellW;
    obj.axis.nums = curAxisNums;
    saveDB(); redraw();
  };
  if (B){
    tryOne(B.objects, editLockId, scheduleRedraw);
    if (typeof rfObjects === 'function') tryOne(rfObjects(), rfEditLockId, rfScheduleRedraw);
  }
}
function setAxisOpts(cells, nums){
  curAxisCells = Math.max(1, Math.min(AXIS_MAX_CELLS, cells));
  curAxisNums = !!nums;
  if (tool === 'plane') changePlaneAxes(recentPlaneAxes(), curPlaneLabels, curAxisCells);
  else applyAxisOptsToLocked();
  syncAxisOptsUI();
  saveBoardToolPrefs(tool, { cells: curAxisCells, nums: curAxisNums });
}
document.getElementById('axisCellsMinus').addEventListener('click', () => setAxisOpts(curAxisCells - 1, curAxisNums));
document.getElementById('axisCellsPlus').addEventListener('click', () => setAxisOpts(curAxisCells + 1, curAxisNums));
document.getElementById('toggleAxisNums').addEventListener('click', () => setAxisOpts(curAxisCells, !curAxisNums));
document.getElementById('bdPlaneLabelMode').addEventListener('change', e => {
  const mode = e.target.value;
  if (tool === 'plane'){
    curPlaneLabels = mode;
    saveBoardToolPrefs('plane', { labels: curPlaneLabels });
    changePlaneAxes(recentPlaneAxes(), mode);
  } else {
    changePlaneAxes(selectedPlaneAxes(), mode);
  }
  syncPlaneOptsUI();
});
syncAxisOptsUI();
document.getElementById('bdRadiusInput').addEventListener('input', (e) => {
  const v = parseFloat(e.target.value);
  radiusSetting = (v>0) ? v : null;
  saveBoardToolPrefs('circle', { radius: radiusSetting });
});

/* ── настройки листа ── */
function updateSettingsUI(){
  const pattern = boardGridPattern(B);
  const sizeLabels = { dots: 'Шаг точек', lines: 'Шаг линий', none: 'Базовый шаг' };
  const colorLabels = { dots: 'Цвет точек', lines: 'Цвет линий', none: 'Цвет границ листов' };
  document.getElementById('bdGridSizeLabel').textContent = sizeLabels[pattern] || 'Размер клетки';
  document.getElementById('bdGridColorLabel').textContent = colorLabels[pattern] || 'Цвет клетки';
  document.getElementById('cellVal').textContent = pattern === 'big' ? B.cellSize * 2 : B.cellSize;
  document.getElementById('bdPageNumbersToggle').checked = !!B.showPageNumbers;
  const landscape = B.sheetCols >= B.sheetRows;
  document.getElementById('fmtLandscape').classList.toggle('active', landscape);
  document.getElementById('fmtPortrait').classList.toggle('active', !landscape);
  renderGridSwatches();
  verticalUpdateControls();
}
/* ── цвет клетки: по умолчанию (null) — общий цвет сетки текущей темы;
   иначе — свой цвет, сохранённый прямо в доске ── */
const GRID_PALETTE = [
  { tok: null,      name: 'По теме (авто)' },
];
function renderGridSwatches(){
  // Промпт №76: перерисовываются только готовые цвета; «+» с полем цвета
  // поверх стоит в разметке постоянно — пересоздавать поле, пока у
  // человека открыта палитра (renderGridSwatches зовётся на каждое 'input'),
  // значило бы закрыть ему палитру на первом же движении
  const wrap = document.getElementById('bdGridPresets');
  const add = document.getElementById('bdGridSwatchAdd');
  if (!wrap || !add || !B) return;
  const cur = B.gridColor || null;
  // свой цвет (не входящий в пресеты, т.е. не "по теме") — есть, если
  // B.gridColor вообще задан: показываем его прямо на кнопке палитры
  const customTok = GRID_PALETTE.some(p => p.tok === cur) ? null : cur;
  wrap.innerHTML = GRID_PALETTE.map(p => {
    const bg = p.tok ? p.tok : 'linear-gradient(135deg, #fdfcf7 50%, #232a44 50%)';
    return `<button class="bd-grid-swatch${cur===p.tok?' active':''}" data-tok="${p.tok?escHtml(p.tok):''}" title="${escHtml(p.name)}" style="background:${bg}"></button>`;
  }).join('');
  add.classList.toggle('active', !!customTok);
  add.style.background = customTok ? resolveColor(customTok) : '';
  add.style.color = customTok ? 'transparent' : '';
  add.textContent = customTok ? '' : '+';
  wrap.querySelectorAll('.bd-grid-swatch').forEach(sw => {
    sw.addEventListener('click', () => {
      B.gridColor = sw.dataset.tok || null;
      saveDB(); renderGridSwatches(); scheduleRedraw();
    });
  });
}
document.getElementById('bdGridColorInput').addEventListener('input', (e) => {
  if (!B) return;
  B.gridColor = e.target.value;
  saveDB(); renderGridSwatches(); scheduleRedraw();
});
document.getElementById('bdPageNumbersToggle').addEventListener('change', (e) => {
  if (!B) return;
  B.showPageNumbers = e.target.checked;
  saveDB(); scheduleRedraw();
});
function changeBoardCell(delta){
  const cell = clamp(B.cellSize + delta, 12, 64);
  if (verticalLayout()) return verticalChangePaper({ cell });
  B.cellSize = cell; updateSettingsUI(); saveDB(); scheduleRedraw();
}
document.getElementById('cellMinus').addEventListener('click', () => changeBoardCell(-4));
document.getElementById('cellPlus').addEventListener('click', () => changeBoardCell(4));
// формат листа храним в клетках — свап местами cols/rows сохраняет точное выравнивание по сетке
function changeBoardOrientation(portrait){
  const long = Math.max(B.sheetCols, B.sheetRows), short = Math.round(long * 54 / 76);
  const cols = portrait ? short : long, rows = portrait ? long : short;
  if (verticalLayout()) return verticalChangePaper({ cols, rows });
  B.sheetCols = cols; B.sheetRows = rows; updateSettingsUI(); saveDB(); scheduleRedraw();
}
document.getElementById('fmtLandscape').addEventListener('click', () => changeBoardOrientation(false));
document.getElementById('fmtPortrait').addEventListener('click', () => changeBoardOrientation(true));
// порядок страниц теперь настраивается прямо в окне «Сохранение конспекта» —
// туда же он и относится по смыслу (влияет только на очерёдность страниц в PDF)
function updatePageOrderUI(){
  const pgH = document.getElementById('pageOrderH'), pgV = document.getElementById('pageOrderV');
  if (pgH && pgV){ pgH.classList.toggle('active', B.pageOrder!=='v'); pgV.classList.toggle('active', B.pageOrder==='v'); }
}
function changePageOrder(order){
  if (verticalLayout()) verticalApply({ order });
  else { B.pageOrder = order; saveDB(); }
  updatePageOrderUI(); refreshPdfPagesOrder();
}
document.getElementById('pageOrderH')?.addEventListener('click', () => changePageOrder('h'));
document.getElementById('pageOrderV')?.addEventListener('click', () => changePageOrder('v'));

/* ── левая колонка: зум / масштаб / полноэкранный режим / экспорт ── */
// mousedown preventDefault здесь — чтобы клик по кнопкам зума не «крал»
// фокус у активного текстового редактора на доске (иначе blur сразу же
// подтверждал/закрывал попап редактирования текста при зуме колёсиком —
// см. syncTextEditorToCam(): попап должен просто следовать за камерой,
// оставаясь открытым, а не закрываться из-за смены зума)
document.getElementById('railZoomIn').addEventListener('mousedown', (e) => e.preventDefault());
document.getElementById('railZoomOut').addEventListener('mousedown', (e) => e.preventDefault());
document.getElementById('railZoomIn').addEventListener('click', () => setZoom(cam.zoom*1.25, cam.x+cssW/2/cam.zoom, cam.y+cssH/2/cam.zoom, cssW/2, cssH/2));
document.getElementById('railZoomOut').addEventListener('click', () => setZoom(cam.zoom/1.25, cam.x+cssW/2/cam.zoom, cam.y+cssH/2/cam.zoom, cssW/2, cssH/2));

/* ═══ Промпт №20: точный масштаб — поле с процентами и бегунок ═══
   Шаг кнопок «+/−» в 25 % бывает слишком крупным: нужное «чуть ближе» лежит
   между двумя нажатиями. Одно нажатие на проценты открывает рядом панель
   с бегунком, а сами проценты становятся полем — можно ввести число и Enter.
   Масштабируем всегда вокруг середины видимой части доски, как кнопки «+/−»:
   точка, на которую смотрели, остаётся на месте. */
const zoomLabelEl = document.getElementById('railZoomLabel');
const zoomInputEl = document.getElementById('railZoomInput');
const zoomPopEl = document.getElementById('bdZoomPop');
const zoomSliderEl = document.getElementById('bdZoomSlider');
// Бегунок вертикальный: внизу 10 %, вверху 400 %. Шкала логарифмическая:
// на ровной шкале 100 % оказались бы у самого низа, а всё «мельче обычного» —
// на паре миллиметров. По логарифму каждый миллиметр бегунка — одно и то же
// «во сколько раз», как у щипка двумя пальцами, движение ощущается ровным.
// Положение — доля f от 0 до 1; CSS рисует по ней бегунок, заливку и засечку
const ZOOM_LN_MIN = Math.log(ZOOM_MIN), ZOOM_LN_MAX = Math.log(ZOOM_MAX);
const zoomToFrac = (z) => clamp((Math.log(z) - ZOOM_LN_MIN) / (ZOOM_LN_MAX - ZOOM_LN_MIN), 0, 1);
const fracToZoom = (f) => Math.exp(ZOOM_LN_MIN + clamp(f, 0, 1) * (ZOOM_LN_MAX - ZOOM_LN_MIN));
// На сенсорных экранах двойное касание определяем сами: dblclick ненадёжен.
const ZOOM_DBL_MS = 350;
let zoomPopOpen = false;
let zoomInputDirty = false;
let zoomLastTap = 0;

zoomSliderEl.style.setProperty('--f1', zoomToFrac(1).toFixed(4));
zoomSliderEl.setAttribute('aria-valuemin', String(Math.round(ZOOM_MIN * 100)));
zoomSliderEl.setAttribute('aria-valuemax', String(Math.round(ZOOM_MAX * 100)));
document.getElementById('bdZoomPopMin').textContent = Math.round(ZOOM_MIN * 100) + '%';
document.getElementById('bdZoomPopMax').textContent = Math.round(ZOOM_MAX * 100) + '%';

function zoomAroundCenter(z){
  setZoom(z, cam.x + cssW/2/cam.zoom, cam.y + cssH/2/cam.zoom, cssW/2, cssH/2);
}
function syncZoomPop(){
  if (!zoomPopOpen) return;
  if (!zoomInputDirty) zoomInputEl.value = Math.round(cam.zoom * 100) + '%';
  zoomSliderEl.style.setProperty('--f', zoomToFrac(cam.zoom).toFixed(4));
  zoomSliderEl.setAttribute('aria-valuenow', String(Math.round(cam.zoom * 100)));
  zoomSliderEl.setAttribute('aria-valuetext', Math.round(cam.zoom * 100) + ' %');
}
// Панель — у процентов: рейл слева — справа от него, серединой на уровне
// поля, но не выше нижнего края верхней панели доски; рейл в верхней
// панели — под полем. И всегда целиком в окне
function layoutZoomPop(){
  if (!zoomPopOpen) return;
  const anchor = zoomInputEl.hidden ? zoomLabelEl : zoomInputEl;
  const a = anchor.getBoundingClientRect(), rr = railEl.getBoundingClientRect();
  const pw = zoomPopEl.offsetWidth, ph = zoomPopEl.offsetHeight;
  const W = window.innerWidth, H = window.innerHeight, G = 8;
  let x, y;
  if (railEl.classList.contains('pos-top')){ x = a.left + a.width/2 - pw/2; y = rr.bottom + G; }
  else {
    x = rr.right + G; y = a.top + a.height/2 - ph/2;
    const tb = document.querySelector('.bd-topbar');
    const top = tb ? tb.getBoundingClientRect().bottom + G : G;
    if (y < top) y = top;
  }
  zoomPopEl.style.left = Math.round(clamp(x, G, Math.max(G, W - pw - G))) + 'px';
  zoomPopEl.style.top = Math.round(clamp(y, G, Math.max(G, H - ph - G))) + 'px';
}
function openZoomPop(){
  if (zoomPopOpen) return;
  zoomPopOpen = true;
  zoomInputDirty = false;
  zoomLabelEl.hidden = true;
  zoomInputEl.hidden = false;
  zoomPopEl.classList.add('open');
  syncZoomPop();
  layoutZoomPop();
  // с мышью курсор сразу в поле — можно печатать, не целясь в крошечное поле.
  // На телефоне и планшете — нет: вылезшая клавиатура закрыла бы полэкрана, а
  // пришли, скорее всего, за бегунком. Поле всё равно редактируемое — тапни
  if (!matchMedia('(pointer: coarse)').matches){ zoomInputEl.focus(); zoomInputEl.select(); }
}
// apply — забрать набранное: щелчок мимо и «Готово» на клавиатуре телефона
// (там на цифровой клавиатуре нет Enter) считаются согласием; Escape — отказ
function closeZoomPop(apply){
  if (!zoomPopOpen) return;
  if (apply && zoomInputDirty) applyZoomInput();
  zoomPopOpen = false;
  zoomInputDirty = false;
  zoomPopEl.classList.remove('open');
  // фокус не должен остаться на спрятанном поле: иначе цифры с клавиатуры
  // уходили бы в него, а не переключали инструменты доски
  zoomInputEl.blur(); zoomSliderEl.blur();
  zoomInputEl.hidden = true;
  zoomLabelEl.hidden = false;
  updateZoomLabel();
}
// «150», «150%», «150 %», «87,5» — всё понимаем; за пределами 10–400 %
// берём ближайшую границу (её и подставит setZoom через clamp)
function applyZoomInput(){
  const raw = String(zoomInputEl.value).replace(/[%\s]/g, '').replace(',', '.');
  const pct = parseFloat(raw);
  zoomInputDirty = false;
  if (isFinite(pct) && pct > 0) zoomAroundCenter(pct / 100);
  // и при неверном вводе, и при верном — показать то, что реально стоит
  syncZoomPop();
}
function onZoomTap(){
  const now = performance.now();
  if (zoomLastTap && now - zoomLastTap < ZOOM_DBL_MS){
    zoomLastTap = 0;
    closeZoomPop(false);
    zoomAroundCenter(1);
    return;
  }
  zoomLastTap = now;
  if (!zoomPopOpen) openZoomPop();
}
zoomLabelEl.addEventListener('click', onZoomTap);
zoomInputEl.addEventListener('click', onZoomTap);
zoomInputEl.addEventListener('input', () => { zoomInputDirty = true; });
zoomInputEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter'){ e.preventDefault(); applyZoomInput(); zoomInputEl.select(); }
  else if (e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); closeZoomPop(false); }
});
// телефон: «Готово» над клавиатурой снимает фокус — набранное применяем
zoomInputEl.addEventListener('blur', () => { if (zoomPopOpen && zoomInputDirty) applyZoomInput(); });
// Бегунок пальцем или мышью: нажал — бегунок прыгает в точку нажатия, дальше
// тянется за указателем. setPointerCapture — чтобы тянуть можно было и
// выйдя пальцем за узкую полосу, как у обычного ползунка
function zoomSliderTo(f){
  let z = fracToZoom(f);
  // лёгкий «магнит» у 100 %: попасть пальцем ровно в натуральный размер
  // иначе почти невозможно, а нужен он чаще любого другого
  if (Math.abs(z - 1) < 0.03) z = 1;
  // ввод в поле, начатый и не применённый, бегунком отменяется: двигаю
  // бегунок — проценты в поле показывают бегунок, а не недонабранное
  zoomInputDirty = false;
  zoomAroundCenter(z);
}
function zoomSliderFracAt(clientY){
  const r = zoomSliderEl.getBoundingClientRect();
  const pad = parseFloat(getComputedStyle(zoomSliderEl).getPropertyValue('--pad')) || 9;
  return (r.bottom - pad - clientY) / Math.max(1, r.height - 2 * pad);
}
let zoomSliderPointer = null;
zoomSliderEl.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  e.preventDefault();
  zoomSliderPointer = e.pointerId;
  try { zoomSliderEl.setPointerCapture(e.pointerId); } catch (_) {}
  zoomSliderEl.classList.add('dragging');
  // фокус — полосе, а не полю: стрелки с клавиатуры после щелчка двигают бегунок.
  // На касание фокус не ставим, чтобы не закрывать клавиатуру телефона, если она открыта
  if (e.pointerType === 'mouse') zoomSliderEl.focus({ preventScroll: true });
  zoomSliderTo(zoomSliderFracAt(e.clientY));
});
zoomSliderEl.addEventListener('pointermove', (e) => {
  if (e.pointerId !== zoomSliderPointer) return;
  zoomSliderTo(zoomSliderFracAt(e.clientY));
});
function zoomSliderRelease(e){
  if (e.pointerId !== zoomSliderPointer) return;
  zoomSliderPointer = null;
  zoomSliderEl.classList.remove('dragging');
}
zoomSliderEl.addEventListener('pointerup', zoomSliderRelease);
zoomSliderEl.addEventListener('pointercancel', zoomSliderRelease);
// стрелками — мелкими шагами (сотая шкалы ≈ 4 %), Page Up/Down — крупными,
// Home/End — к краям. Без магнита: стрелкой шагают точно, а не «примерно»
zoomSliderEl.addEventListener('keydown', (e) => {
  const steps = { ArrowUp: 0.01, ArrowRight: 0.01, ArrowDown: -0.01, ArrowLeft: -0.01, PageUp: 0.1, PageDown: -0.1 };
  let f = null;
  if (e.key in steps) f = zoomToFrac(cam.zoom) + steps[e.key];
  else if (e.key === 'Home') f = 0;
  else if (e.key === 'End') f = 1;
  if (f === null) return;
  e.preventDefault();
  e.stopPropagation();
  zoomInputDirty = false;
  zoomAroundCenter(fracToZoom(f));
});
// Escape, когда фокус уже не в поле (подвигали бегунок, щёлкнули по доске
// колёсиком) — тоже закрывает; в фазе захвата, чтобы общий обработчик доски
// не снял заодно выделение
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !zoomPopOpen) return;
  e.stopPropagation();
  closeZoomPop(false);
}, true);
// щелчок мимо закрывает. «+/−» и сами проценты — не «мимо»: ими удобно
// докрутить масштаб при открытой панели, и бегунок пойдёт следом
document.addEventListener('pointerdown', (e) => {
  if (!zoomPopOpen) return;
  const t = e.target;
  if (zoomPopEl.contains(t) || t === zoomInputEl || t === zoomLabelEl) return;
  // набранное, но не применённое число «+/−» отменяют: после нажатия поле
  // должно показывать масштаб, который стал, а не недонабранное
  if (t.closest && t.closest('#railZoomIn, #railZoomOut')){ zoomInputDirty = false; return; }
  closeZoomPop(true);
}, true);
window.addEventListener('resize', layoutZoomPop);
/* Выгрузка открытой доски в файл — прямо отсюда, не выходя из доски.
   Раньше это жило только в меню «⋯» у доски в списке: чтобы спасти работу,
   надо было сначала выйти из доски — а именно в момент сбоя сохранения
   выходить опаснее всего, несохранённое просто терялось. */
document.getElementById('railPaste')?.addEventListener('click', () => pasteClipboard());
document.getElementById('railBackup').addEventListener('click', () => {
  try {
    if (boardActive && B) exportBoardToFile(B);
    else exportAllBoardsArchive();
  } catch (e) { alert('Не удалось выгрузить доску: ' + (e && e.message || e)); }
});
document.getElementById('railFullscreen').addEventListener('click', () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
});
document.getElementById('railExport').addEventListener('click', () => {
  // печатаем не всё 200×200-полотно (оно огромное), а тот единственный
  // лист, что сейчас в центре экрана — как «текущая страница» в тетради
  let sw = sheetWpx(), sh = sheetHpx();
  const col = Math.floor(((cam.x+cssW/2/cam.zoom)) / sw);
  const row = Math.floor(((cam.y+cssH/2/cam.zoom)) / sh);
  const scale = 2;
  let fx = col*sw, fy = row*sh;
  // Промпт №84: у презентации «текущая страница» — текущий слайд
  const dr = (B.kind === 'deck' && typeof deckCurRect === 'function') ? deckCurRect() : null;
  if (dr){ sw = dr.w; sh = dr.h; fx = dr.x; fy = dr.y; }
  const off = document.createElement('canvas');
  off.width = Math.round(sw*scale); off.height = Math.round(sh*scale);
  const octx = off.getContext('2d');
  const fakeCam = { x: fx, y: fy, zoom: scale };
  try {
    render(octx, off.width, off.height, fakeCam, false, 1);
    activeCam = cam; // вернуть боевую камеру для следующей обычной перерисовки
    off.toBlob(blob => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (B.name || 'доска') + '.png';
      a.click();
    });
  } catch(err){
    activeCam = cam;
    alert('Не удалось сохранить PNG: на доске есть изображение с другого сайта, которое браузер запрещает экспортировать. Попробуйте вставить его через «вставить файл» или Ctrl+V вместо перетаскивания.');
  }
});

/* ── экспорт в PDF («конспект») — только те листы, где есть хоть что-то нарисованное ── */
// рамка объекта как есть, без кеша. Снаружи зовут objectBBox (копия из
// кеша) или objectBBoxRef (сам кешированный объект — только читать!)
function computeObjectBBox(obj){
  // Промпт №97: блок, таблица, повёрнутая картинка — рамка с учётом поворота
  if (typeof bxBBox === 'function'){ const bb = bxBBox(obj); if (bb) return bb; }
  if (obj.type === 'text'){
    const p = obj.points[0];
    return { minX:p.x, minY:p.y, maxX:p.x+(obj.w||10), maxY:p.y+(obj.h||20) };
  }
  if (obj.type === 'image'){
    const p = obj.points[0];
    return { minX:p.x, minY:p.y, maxX:p.x+obj.w, maxY:p.y+obj.h };
  }
  if (obj.type === 'ellipse'){
    const c = obj.points[0];
    return { minX:c.x-obj.rx, minY:c.y-obj.ry, maxX:c.x+obj.rx, maxY:c.y+obj.ry };
  }
  if (obj.type === 'circle'){
    const c = obj.points[0];
    return { minX:c.x-obj.r, minY:c.y-obj.r, maxX:c.x+obj.r, maxY:c.y+obj.r };
  }
  const pts = obj.points.slice();
  if (obj.type === 'curve' && obj.ctrl) pts.push(obj.ctrl);
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  pts.forEach(p => { minX=Math.min(minX,p.x); minY=Math.min(minY,p.y); maxX=Math.max(maxX,p.x); maxY=Math.max(maxY,p.y); });
  return { minX,minY,maxX,maxY };
}
function findContentSheets(){
  // служебный объект презентации стоит на (-1e7, -1e7) — с ним рамка
  // «всего нарисованного» растягивалась на ~100 млн листов: в PDF лишний
  // пустой лист, а перебор ниже идёт по всем объектам для каждого листа —
  // на сотне штрихов это минуты, вкладка висит (промпт №88а)
  const boxes = B.objects.filter(isBoardContent).map(objectBBox);
  if (!boxes.length) return [];
  if (verticalLayout()) return verticalContentSheets(boxes);
  const sw = sheetWpx(), sh = sheetHpx();
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  boxes.forEach(b => { minX=Math.min(minX,b.minX); minY=Math.min(minY,b.minY); maxX=Math.max(maxX,b.maxX); maxY=Math.max(maxY,b.maxY); });
  const colFrom = Math.floor(minX/sw), colTo = Math.floor(maxX/sw);
  const rowFrom = Math.floor(minY/sh), rowTo = Math.floor(maxY/sh);
  const sheets = [];
  for (let row=rowFrom; row<=rowTo; row++){
    for (let col=colFrom; col<=colTo; col++){
      const rx0=col*sw, ry0=row*sh, rx1=rx0+sw, ry1=ry0+sh;
      const has = boxes.some(b => b.maxX > rx0 && b.minX < rx1 && b.maxY > ry0 && b.minY < ry1);
      if (has) sheets.push({ col, row });
    }
  }
  // порядок страниц: «по ширине» — слева направо, ряд за рядом; «по высоте» — сверху вниз, столбец за столбцом
  if (B.pageOrder === 'v') sheets.sort((a,b) => a.col-b.col || a.row-b.row);
  else sheets.sort((a,b) => a.row-b.row || a.col-b.col);
  return sheets;
}
function sheetKey(s){ return s.col + '_' + s.row; }

let pdfPages = [], pdfIndex = 0, pdfIncluded = {};
function renderSheetThumb(container, s){
  const sw = sheetWpx(), sh = sheetHpx();
  const scale = Math.min(2, 360/sw, 280/sh);
  const off = document.createElement('canvas');
  off.width = Math.max(1, Math.round(sw*scale)); off.height = Math.max(1, Math.round(sh*scale));
  const octx = off.getContext('2d');
  const fakeCam = { x: s.col*sw, y: s.row*sh, zoom: scale };
  octx.fillStyle = boardIsDeck(B) ? themeVar('--paper') || '#fff' : boardPaperColor();
  octx.fillRect(0, 0, off.width, off.height);
  try { render(octx, off.width, off.height, fakeCam, false, 1); } catch(e){}
  activeCam = cam;
  container.innerHTML = '';
  container.appendChild(off);
}
function updatePdfModalUI(){
  const wrap = document.querySelector('.bd-modal-pdf-page');
  const emptyMsg = document.getElementById('pdfEmptyMsg');
  const dlBtn = document.getElementById('pdfDownloadBtn');
  if (!pdfPages.length){
    wrap.style.display = 'none'; emptyMsg.style.display = 'block';
    dlBtn.disabled = true; dlBtn.style.opacity = .5;
    return;
  }
  wrap.style.display = 'block'; emptyMsg.style.display = 'none';
  dlBtn.disabled = false; dlBtn.style.opacity = 1;
  pdfIndex = clamp(pdfIndex, 0, pdfPages.length-1);
  const s = pdfPages[pdfIndex];
  document.getElementById('pdfPageInfo').textContent = `Страница ${pdfIndex+1} из ${pdfPages.length}`;
  document.getElementById('pdfPageInclude').checked = pdfIncluded[sheetKey(s)] !== false;
  document.getElementById('pdfPagePrev').disabled = pdfIndex === 0;
  document.getElementById('pdfPageNext').disabled = pdfIndex === pdfPages.length-1;
  renderSheetThumb(document.getElementById('pdfPagePreview'), s);
}
function openPdfModal(){
  // №100: у презентации «PDF» — по слайду на страницу (deck-io.js), а не
  // листы А4 бесконечной доски
  if (B && B.kind === 'deck' && typeof deckIoEnsure === 'function'){
    deckIoEnsure().then(() => deckIoExportPdf(), () => alert('Не удалось загрузить выгрузку — проверьте связь'));
    return;
  }
  pdfPages = findContentSheets();
  pdfIncluded = {};
  pdfPages.forEach(s => { pdfIncluded[sheetKey(s)] = true; });
  pdfIndex = 0;
  updatePageOrderUI();
  updatePdfModalUI();
  document.getElementById('pdfModalBackdrop').classList.add('open');
}
function closePdfModal(){ document.getElementById('pdfModalBackdrop').classList.remove('open'); }
function refreshPdfPagesOrder(){
  // порядок страниц поменяли прямо в открытом окне «Сохранение конспекта» —
  // пересобираем список, но стараемся остаться на том же листе, что и был
  if (!document.getElementById('pdfModalBackdrop').classList.contains('open')) return;
  const curKey = pdfPages[pdfIndex] ? sheetKey(pdfPages[pdfIndex]) : null;
  const prevIncluded = pdfIncluded;
  pdfPages = findContentSheets();
  pdfIncluded = {};
  pdfPages.forEach(s => { const k = sheetKey(s); pdfIncluded[k] = (k in prevIncluded) ? prevIncluded[k] : true; });
  const newIdx = curKey ? pdfPages.findIndex(s => sheetKey(s) === curKey) : -1;
  pdfIndex = newIdx >= 0 ? newIdx : 0;
  updatePdfModalUI();
}
document.getElementById('railPdf').addEventListener('click', openPdfModal);
document.getElementById('pdfModalClose').addEventListener('click', closePdfModal);
document.getElementById('pdfCloseBtn').addEventListener('click', closePdfModal);
document.getElementById('pdfModalBackdrop').addEventListener('click', (e) => { if (e.target.id==='pdfModalBackdrop') closePdfModal(); });
document.getElementById('pdfPagePrev').addEventListener('click', () => { if (pdfIndex>0){ pdfIndex--; updatePdfModalUI(); } });
document.getElementById('pdfPageNext').addEventListener('click', () => { if (pdfIndex<pdfPages.length-1){ pdfIndex++; updatePdfModalUI(); } });
document.getElementById('pdfPageInclude').addEventListener('change', (e) => {
  if (!pdfPages.length) return;
  pdfIncluded[sheetKey(pdfPages[pdfIndex])] = e.target.checked;
});
document.getElementById('pdfDownloadBtn').addEventListener('click', async () => {
  const toExport = pdfPages.filter(s => pdfIncluded[sheetKey(s)] !== false);
  if (!toExport.length) return;
  const btn = document.getElementById('pdfDownloadBtn');
  const origText = btn.textContent;
  btn.textContent = 'Сохраняем…'; btn.disabled = true;
  // jsPDF догружается в фоне (lazy-libs.js); нажали раньше — дожидаемся.
  // Отдельно от try ниже: там сообщение про картинки с чужих сайтов
  if (!window.jspdf) {
    try { await window.MathhLibs.load('jspdf'); }
    catch (e) {
      btn.textContent = origText; btn.disabled = false;
      alert('Не загрузилась библиотека PDF — проверьте интернет и попробуйте ещё раз.');
      return;
    }
  }
  try {
    const sw = sheetWpx(), sh = sheetHpx();
    const scale = 2;
    const { jsPDF } = window.jspdf;
    let pdf = null;
    for (const s of toExport){
      const off = document.createElement('canvas');
      off.width = Math.round(sw*scale); off.height = Math.round(sh*scale);
      const octx = off.getContext('2d');
      const fakeCam = { x: s.col*sw, y: s.row*sh, zoom: scale };
      // фон листа — сплошная бумага + тонкая сетка, поэтому JPEG сжимает его
      // в разы компактнее PNG почти без потери видимой чёткости, а конспект
      // из полусотни листов не должен весить сотни мегабайт; заливаем «бумагой»
      // заранее — иначе редкий выступ рисунка за пределы 0..totalW/H даст
      // на JPEG чёрные пиксели вместо прозрачных
      octx.fillStyle = boardIsDeck(B) ? themeVar('--paper') || '#fff' : boardPaperColor();
      octx.fillRect(0, 0, off.width, off.height);
      render(octx, off.width, off.height, fakeCam, false, 1);
      activeCam = cam;
      const imgData = off.toDataURL('image/jpeg', 0.88);
      const orient = sw >= sh ? 'landscape' : 'portrait';
      if (!pdf) pdf = new jsPDF({ orientation: orient, unit: 'pt', format: [sw, sh] });
      else pdf.addPage([sw, sh], orient);
      pdf.addImage(imgData, 'JPEG', 0, 0, sw, sh);
    }
    pdf.save((B.name || 'доска') + '.pdf');
    closePdfModal();
  } catch(err){
    activeCam = cam;
    alert('Не удалось сохранить PDF: на доске есть изображение с другого сайта, которое браузер запрещает экспортировать. Попробуйте вставить его через «вставить файл» или Ctrl+V вместо перетаскивания.');
  } finally {
    btn.textContent = origText; btn.disabled = false;
  }
});

/* ═══════════════════════════════════════════════════════════════════════
   ИЗОБРАЖЕНИЯ — вставка файлом, буфером обмена (Ctrl+V) или перетаскиванием;
   можно закрепить (не трогать ластиком/перетаскиванием), привязать к сетке
   и сохранить в локальную «библиотеку» этой доски для повторной вставки
   ═══════════════════════════════════════════════════════════════════════ */
function updateUnlockBtn(){
  const btn = document.getElementById('unlockBtn');
  if (!btn || !B) return;
  const obj = selectedId ? B.objects.find(o=>o.id===selectedId) : null;
  const isImg = obj && obj.type==='image';
  btn.style.display = isImg ? 'flex' : 'none';
  if (isImg){
    // тёмный фон — изображение закреплено; без фона — свободно (тот же приём,
    // что и подсветка активного инструмента в доке)
    btn.classList.toggle('active', !!obj.locked);
    btn.title = obj.locked ? 'Открепить изображение' : 'Закрепить изображение';
  }
}
document.getElementById('unlockBtn').addEventListener('click', () => {
  const obj = selectedId ? B.objects.find(o=>o.id===selectedId) : null;
  if (obj){ pushUndo(); obj.locked = !obj.locked; saveDB(); scheduleRedraw(); updateUnlockBtn(); }
});

let pendingImage = null; // {src, natW, natH, worldPt}
/* ── сжатие картинки при вставке ──
   Скриншот с экрана ноутбука — это несколько мегабайт: в доске он хранится
   строкой прямо в данных, и десяток таких вставок раздувает всё хранилище.
   Для доски столько подробностей не нужно: ужимаем до разумного размера по
   длинной стороне и пережимаем. Прозрачность (PNG со скриншотом окна,
   логотип) сохраняем — такие картинки оставляем PNG, остальное уводим в
   JPEG, он для фотографий и скриншотов в разы легче. */
const IMG_MAX_SIDE = 1800;      // px по длинной стороне
const IMG_SIZE_LIMIT = 300 * 1024; // меньше этого не трогаем вообще

function loadImageEl(src){
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = reject;
    setImgSrc(im, src);
  });
}
function hasTransparency(canvas, ctx){
  try {
    const d = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    // выборочно: проверять каждый пиксель большого изображения незачем
    const step = Math.max(4, Math.floor(d.length / 4 / 40000) * 4);
    for (let i = 3; i < d.length; i += step) if (d[i] < 250) return true;
    return false;
  } catch (e) { return true; }
}
async function shrinkImageDataUrl(src){
  try {
    if (typeof src !== 'string' || src.indexOf('data:image') !== 0) return src;
    if (src.length < IMG_SIZE_LIMIT) return src;          // и так небольшая
    if (src.indexOf('data:image/gif') === 0) return src;  // анимацию не трогаем
    const im = await loadImageEl(src);
    const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
    if (!w || !h) return src;
    const k = Math.min(1, IMG_MAX_SIDE / Math.max(w, h));
    const cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
    const cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    const cx = cv.getContext('2d');
    cx.drawImage(im, 0, 0, cw, ch);
    const out = hasTransparency(cv, cx) ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.85);
    // если «сжатие» вдруг вышло тяжелее оригинала — оставляем оригинал
    return out.length < src.length ? out : src;
  } catch (e) { return src; }
}

function fileToDataUrl(fileOrBlob){
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(shrinkImageDataUrl(fr.result));
    fr.onerror = reject;
    fr.readAsDataURL(fileOrBlob);
  });
}
function loadImageSize(src){
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => resolve({ w: im.naturalWidth || 300, h: im.naturalHeight || 200 });
    im.onerror = () => resolve({ w: 300, h: 200 });
    setImgSrc(im, src);
  });
}
function viewportCenterWorld(){ return { x: cam.x + cssW/2/cam.zoom, y: cam.y + cssH/2/cam.zoom }; }

/* Проверка места ДО вставки: раньше о том, что картинка не влезла, можно
   было узнать только постфактум — по красному баннеру «не сохранилось»,
   когда работа уже была под угрозой. Теперь, если файл явно не помещается
   в оставшееся место, спрашиваем заранее и показываем конкретные цифры. */
async function imageFitsStorage(src){
  try {
    const imgBytes = (src && src.length) || 0;
    const info = await window.boardsStorageInfo();
    const quota = info.quota;
    if (!quota) return { ok: true };            // браузер оценку не дал — не мешаем
    const used = (info.usage != null ? info.usage : info.boardsBytes) || 0;
    const free = quota - used;
    if (imgBytes < free * 0.8) return { ok: true };
    return { ok: false, imgBytes, free, quota };
  } catch (e) { return { ok: true }; }
}

/* ═══ Промпт №44: обрезка картинки прямо в предпросмотре ═══
   Рамку тянут левой кнопкой мыши по самому предпросмотру. Храним её в долях
   от размера картинки (0..1), а не в пикселях экрана: предпросмотр может
   масштабироваться, а доли — нет. Режем при вставке, один раз, — на доску
   ложится уже обрезанная картинка, и лишние пиксели не занимают место.  */
let cropRect = null;   // {x, y, w, h} в долях от картинки

function setCropUI(){
  const box = document.getElementById('imgCropBox');
  const img = document.querySelector('#imgModalPreview img');
  const reset = document.getElementById('imgCropReset');
  if (!box || !img) return;
  // Промпт №81: подсказка меняется вместе с рамкой — одной длинной строкой
  // она не помещалась в узкий предпросмотр
  const hint = document.getElementById('imgCropHint');
  if (hint) hint.textContent = cropRect ? 'Рамку можно двигать и тянуть за края и углы'
                                        : 'Потяните рамку по картинке, чтобы обрезать';
  if (!cropRect){
    box.style.display = 'none';
    if (reset) reset.style.display = 'none';
    return;
  }
  const host = document.getElementById('imgModalPreview').getBoundingClientRect();
  const r = img.getBoundingClientRect();
  box.style.display = 'block';
  box.style.left   = (r.left - host.left + cropRect.x * r.width) + 'px';
  box.style.top    = (r.top - host.top + cropRect.y * r.height) + 'px';
  box.style.width  = (cropRect.w * r.width) + 'px';
  box.style.height = (cropRect.h * r.height) + 'px';
  if (reset) reset.style.display = '';
}
function previewHTML(src){
  return `<img src="${imgUrl(src)}" alt="">
    <div class="bd-crop-box" id="imgCropBox" style="display:none"><i class="nw"></i><i class="n"></i><i class="ne"></i><i class="e"></i><i class="se"></i><i class="s"></i><i class="sw"></i><i class="w"></i></div>
    <div class="bd-crop-hint" id="imgCropHint">Потяните рамку по картинке, чтобы обрезать</div>`;
}
// вырезаем выбранный кусок в новую картинку
function cropDataUrl(src, rect){
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => {
      try {
        const sx = Math.round(rect.x * im.naturalWidth);
        const sy = Math.round(rect.y * im.naturalHeight);
        const sw = Math.max(1, Math.round(rect.w * im.naturalWidth));
        const sh = Math.max(1, Math.round(rect.h * im.naturalHeight));
        const c = document.createElement('canvas');
        c.width = sw; c.height = sh;
        c.getContext('2d').drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh);
        // PNG сохраняет прозрачность; для фотографий это тяжеловато, поэтому
        // непрозрачные куски отдаём JPEG — так же, как при обычной вставке
        resolve({ src: c.toDataURL(hasAlpha(c) ? 'image/png' : 'image/jpeg', 0.9), w: sw, h: sh });
      } catch (e) { resolve(null); }
    };
    im.onerror = () => resolve(null);
    setImgSrc(im, src);
  });
}
function hasAlpha(canvas){
  try {
    const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] !== 255) return true;
    return false;
  } catch (e) { return true; }
}
// поворот картинки на 90° — крутим сами пиксели, а не рисуем повёрнуто:
// доска умеет только прямые прямоугольники, а так поворот переживает и
// сохранение, и передачу ученику, и экспорт в PDF
function rotateDataUrl(src, dir){
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = im.naturalHeight; c.height = im.naturalWidth;
        const ctx2 = c.getContext('2d');
        if (dir > 0){ ctx2.translate(c.width, 0); ctx2.rotate(Math.PI / 2); }
        else { ctx2.translate(0, c.height); ctx2.rotate(-Math.PI / 2); }
        ctx2.drawImage(im, 0, 0);
        resolve({ src: c.toDataURL(hasAlpha(c) ? 'image/png' : 'image/jpeg', 0.92), w: c.width, h: c.height });
      } catch (e) { resolve(null); }
    };
    im.onerror = () => resolve(null);
    setImgSrc(im, src);
  });
}

// Настройку привязки запоминаем в браузере, закрепление — отдельно
// для каждого аккаунта, чтобы на общий компьютер не переходил чужой выбор.
const IMG_OPTS_KEY = 'boardsImgInsertOpts';
function imageLockKey(){
  const owner = window.CURRENT_USER?.id;
  return owner ? IMG_OPTS_KEY + ':lock:' + owner : IMG_OPTS_KEY + ':lock';
}
function loadImgInsertOpts(){
  try {
    const v = JSON.parse(localStorage.getItem(IMG_OPTS_KEY) || 'null');
    return { lock: localStorage.getItem(imageLockKey()) !== '0', snap: !!v?.snap };
  } catch (e) { return { lock: true, snap: false }; }
}
function saveImgInsertOpts(lock, snap){
  try {
    localStorage.setItem(imageLockKey(), lock ? '1' : '0');
    localStorage.setItem(IMG_OPTS_KEY, JSON.stringify({ snap: !!snap }));
  } catch (e) {}
}

async function openImageModal(src, worldPt){
  const fit = await imageFitsStorage(src);
  if (!fit.ok) {
    const go = confirm('Этот файл весит ' + fmtMB(fit.imgBytes)
      + ', а свободного места в браузере осталось примерно ' + fmtMB(fit.free)
      + ' (всего около ' + fmtMB(fit.quota) + ').\n\n'
      + 'Скорее всего, доска после вставки перестанет сохраняться. Лучше сначала '
      + 'выгрузить доски в файлы (кнопка ⤓ слева) и удалить ненужные, либо вставить '
      + 'картинку поменьше.\n\nВсё равно вставить?');
    if (!go) return;
  }
  const size = await loadImageSize(src);
  pendingImage = { src, natW: size.w, natH: size.h, worldPt: worldPt || viewportCenterWorld() };
  cropRect = null;
  document.getElementById('imgModalPreview').innerHTML = previewHTML(src);
  setCropUI();
  // По умолчанию изображение закреплено. Явный выбор при прошлой вставке
  // пригодится при добавлении серии. Библиотека пополняется только явно.
  const imgOpts = loadImgInsertOpts();
  document.getElementById('imgOptLock').checked = imgOpts.lock;
  document.getElementById('imgOptSnap').checked = imgOpts.snap;
  document.getElementById('imgOptLib').checked = false;
  renderImageLibrary();
  document.getElementById('imgModalBackdrop').classList.add('open');
}
function closeImageModal(){
  document.getElementById('imgModalBackdrop').classList.remove('open');
  pendingImage = null;
}
function renderImageLibrary(){
  const wrap = document.getElementById('imgModalLibRow');
  const box = document.getElementById('imgModalLib');
  const lib = (B && B.imageLib) || [];
  if (!lib.length){ box.style.display='none'; wrap.innerHTML=''; return; }
  box.style.display = 'block';
  wrap.innerHTML = lib.slice().reverse().map(it => `<img src="${imgUrl(it.src)}" data-id="${it.id}" title="Вставить снова">`).join('');
  wrap.querySelectorAll('img').forEach(img => {
    img.addEventListener('click', async () => {
      const it = lib.find(x=>x.id===img.dataset.id);
      if (!it || !pendingImage) return;
      const size = await loadImageSize(it.src);
      pendingImage.src = it.src; pendingImage.natW = size.w; pendingImage.natH = size.h;
      cropRect = null;
      document.getElementById('imgModalPreview').innerHTML = previewHTML(it.src);
      setCropUI();
    });
  });
}

/* тянем рамку по предпросмотру.
   Промпт №81: готовую рамку можно править, как обрезку в редакторе фото:
   зажал внутри — рамка едет целиком, за край или угол — тянется только
   эта сторона, мимо рамки — рисуется новая. Раньше любое нажатие стирало
   рамку и начинало заново, и чуть промахнувшись приходилось обводить
   кусок картинки с нуля. Попадание считаем в пикселях экрана, а не в
   долях: у вытянутой картинки доля по одной оси в разы «толще» другой */
const CROP_MIN = 0.02;   // меньше этого — не обрезка, а случайный клик
function cropHitZone(r, cx, cy, tol){
  if (!cropRect) return null;
  const x0 = r.left + cropRect.x * r.width, x1 = x0 + cropRect.w * r.width;
  const y0 = r.top + cropRect.y * r.height, y1 = y0 + cropRect.h * r.height;
  if (cx < x0 - tol || cx > x1 + tol || cy < y0 - tol || cy > y1 + tol) return null;
  // у маленькой рамки края съели бы всю середину — оставляем внутри место,
  // за которое её можно взять и подвинуть
  const t = Math.min(tol, (x1 - x0) / 3, (y1 - y0) / 3);
  let z = '';
  if (Math.abs(cy - y0) <= t) z += 'n'; else if (Math.abs(cy - y1) <= t) z += 's';
  if (Math.abs(cx - x0) <= t) z += 'w'; else if (Math.abs(cx - x1) <= t) z += 'e';
  if (z) return z;
  return (cx > x0 && cx < x1 && cy > y0 && cy < y1) ? 'move' : null;
}
const CROP_CURSORS = { move: 'move', n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize',
  nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize' };
(function initCropDrag(){
  const host = document.getElementById('imgModalPreview');
  if (!host) return;
  // drag: { mode: 'new'|'move'|зона края, start, orig }
  let drag = null;
  const imgRect = () => { const im = host.querySelector('img'); return im ? im.getBoundingClientRect() : null; };
  const frac = (e, r) => ({
    x: clamp((e.clientX - r.left) / r.width, 0, 1),
    y: clamp((e.clientY - r.top) / r.height, 0, 1),
  });
  // пальцем точно в тонкий край не попасть — зона шире, чем у мыши
  const tolFor = (e) => (e.pointerType === 'touch' ? 16 : 9);
  host.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const r = imgRect(); if (!r) return;
    host.setPointerCapture(e.pointerId);
    const zone = cropHitZone(r, e.clientX, e.clientY, tolFor(e));
    const p = frac(e, r);
    if (zone){
      drag = { mode: zone, start: p, orig: Object.assign({}, cropRect) };
    } else {
      drag = { mode: 'new', start: p };
      cropRect = null; setCropUI();
    }
    e.preventDefault();
  });
  host.addEventListener('pointermove', (e) => {
    const r = imgRect(); if (!r) return;
    if (!drag){
      // без нажатия только подсказываем курсором, что под ним можно сделать
      const zone = cropHitZone(r, e.clientX, e.clientY, tolFor(e));
      host.style.cursor = zone ? CROP_CURSORS[zone] : '';
      return;
    }
    const p = frac(e, r);
    if (drag.mode === 'new'){
      cropRect = { x: Math.min(drag.start.x, p.x), y: Math.min(drag.start.y, p.y),
                   w: Math.abs(p.x - drag.start.x), h: Math.abs(p.y - drag.start.y) };
    } else if (drag.mode === 'move'){
      // рамка упирается в край картинки, а не съёживается о него
      const o = drag.orig;
      cropRect = { x: clamp(o.x + p.x - drag.start.x, 0, 1 - o.w),
                   y: clamp(o.y + p.y - drag.start.y, 0, 1 - o.h), w: o.w, h: o.h };
    } else {
      // тянем только названные стороны; противоположная стоит на месте и
      // через неё рамка не «выворачивается» — упирается в минимум
      const o = drag.orig, m = drag.mode;
      let x0 = o.x, y0 = o.y, x1 = o.x + o.w, y1 = o.y + o.h;
      if (m.indexOf('w') >= 0) x0 = Math.min(p.x, x1 - CROP_MIN);
      if (m.indexOf('e') >= 0) x1 = Math.max(p.x, x0 + CROP_MIN);
      if (m.indexOf('n') >= 0) y0 = Math.min(p.y, y1 - CROP_MIN);
      if (m.indexOf('s') >= 0) y1 = Math.max(p.y, y0 + CROP_MIN);
      cropRect = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }
    setCropUI();
  });
  const end = () => {
    const wasNew = drag && drag.mode === 'new';
    drag = null;
    // случайный клик без протяжки — это не обрезка, а промах
    if (wasNew && cropRect && (cropRect.w < CROP_MIN || cropRect.h < CROP_MIN)){ cropRect = null; setCropUI(); }
  };
  host.addEventListener('pointerup', end);
  host.addEventListener('pointercancel', end);
  host.addEventListener('pointerleave', () => { if (!drag) host.style.cursor = ''; });
  window.addEventListener('resize', setCropUI);
  const reset = document.getElementById('imgCropReset');
  if (reset) reset.addEventListener('click', () => { cropRect = null; setCropUI(); });
})();

document.getElementById('imgModalClose').addEventListener('click', closeImageModal);
document.getElementById('imgModalBackdrop').addEventListener('click', (e) => { if (e.target.id==='imgModalBackdrop') closeImageModal(); });
document.getElementById('imgModalInsert').addEventListener('click', async () => {
  if (!pendingImage || !B) return;
  // Промпт №44: обрезаем ОДИН раз, прямо здесь — на доску ложится уже
  // обрезанная картинка, а не полная с невидимыми полями
  if (cropRect && cropRect.w > 0.02 && cropRect.h > 0.02){
    const cut = await cropDataUrl(pendingImage.src, cropRect);
    if (cut){ pendingImage.src = cut.src; pendingImage.natW = cut.w; pendingImage.natH = cut.h; }
    cropRect = null;
  }
  // масштаб при вставке: пропорции сохраняем как у реального файла, но
  // крупные картинки сразу ужимаем, чтобы не занимали весь экран — точную
  // подгонку размера можно сделать щипком над только что вставленной картинкой
  const maxDim = 320;
  let w = pendingImage.natW, h = pendingImage.natH;
  if (w > maxDim || h > maxDim){ const s = maxDim / Math.max(w,h); w *= s; h *= s; }
  let pt = { x: pendingImage.worldPt.x - w/2, y: pendingImage.worldPt.y - h/2 };
  if (document.getElementById('imgOptSnap').checked){
    pt = maybeSnap(pt);
    // подгоняем и размер под клетки, чтобы правый/нижний край тоже лёг ровно на сетку — без люфта
    const cs = B.cellSize;
    w = Math.max(cs, Math.round(w / cs) * cs);
    h = Math.max(cs, Math.round(h / cs) * cs);
  }
  const currentImage = pendingImage;
  const fitChoice = verticalWideChoice(w);
  if (fitChoice && (!await fitChoice || pendingImage !== currentImage)) return;
  const obj = {
    id: uid(), type: 'image', src: pendingImage.src,
    points: [pt], w, h, natW: pendingImage.natW, natH: pendingImage.natH,
    locked: document.getElementById('imgOptLock').checked,
  };
  // запоминаем только при вставке: открыл окно, пощёлкал и закрыл — это
  // не выбор, следующую картинку не трогаем
  saveImgInsertOpts(obj.locked, document.getElementById('imgOptSnap').checked);
  verticalMoveObjects([obj], true);
  pushUndo();
  B.objects.push(obj);
  if (document.getElementById('imgOptLib').checked){
    B.imageLib = B.imageLib || [];
    B.imageLib.push({ id: uid(), src: pendingImage.src, createdAt: nowTs() });
  }
  /* Промпт №44: сразу после вставки картинку почти всегда двигают и
     подгоняют по месту — поэтому включаем «руку» и «взводим» именно эту
     картинку: первый же клик по ней её потащит. Чтобы начать писать
     поверх, достаточно нажать ручку, как обычно. */
  switchToHandTool();
  selectedId = obj.id; multiSelectIds = [];
  armedHandId = obj.id;
  enterEditLock(obj, 'image');
  saveDB(); scheduleRedraw(); updateContextMenu();
  closeImageModal();
});

/* ═══ Промпт №44: поворот картинки на 90° ═══
   Ученик прислал фотографию боком — разворачиваем на месте, не выходя с
   доски. Габариты меняются местами вокруг центра, чтобы картинка осталась
   там же, где лежала, а не уехала. */
async function rotateSelectedImage(dir){
  const sel = getSelectedObjects();
  if (sel.length !== 1 || sel[0].type !== 'image') return;
  const obj = sel[0];
  const res = await rotateDataUrl(obj.src, dir);
  if (!res) return;
  pushUndo();
  const p = obj.points[0];
  const cx = p.x + obj.w / 2, cy = p.y + obj.h / 2;
  const nw = obj.h, nh = obj.w;
  obj.src = res.src;
  if (obj.task || obj.sol){
    obj.css ??= {};
    obj.css.quarterTurns = ((obj.css.quarterTurns || 0) + dir + 4) % 4;
    // У повернувшегося рисунка старые координаты уже неверны. У карточки
    // только с текстом пустая карта подходит для любой ориентации.
    if (obj.css.paperRects?.length !== 0) delete obj.css.paperRects;
    obj.css.frameInset = 0;
  }
  obj.natW = res.w; obj.natH = res.h;
  obj.w = nw; obj.h = nh;
  obj.points = [{ x: cx - nw / 2, y: cy - nh / 2 }];
  verticalMoveObjects([obj], true);
  saveDB(); scheduleRedraw(); updateContextMenu();
}

/* ═══════════════ «Добавить из Подборки» — вставка задания прямо с
   тренажёра на доску. Подборка (Basket, см. basket-core.js) — общее,
   межстраничное хранилище (localStorage 'ogeBasket:v1'), которое уже
   подключено на всех ~20 страницах тренажёров кнопкой «В подборку» —
   поэтому ни один из них трогать не нужно, доска просто читает тот же
   список. HTML-снимок задания (дроби, таблицы, числовая прямая — уже
   безопасная разметка своими классами, не живой DOM тренажёра) сначала
   превращается в обычную PNG-картинку через SVG-foreignObject, а дальше
   идёт через тот же openImageModal, что и вставка любой другой картинки —
   с тем же выбором позиции, масштаба и закрепления ═══════════════ */
const TRAINER_NAMES = {
  oge1_5:'№1–5. Практические задачи', oge6:'№6. Числа и вычисления', oge7:'№7. Сравнение и оценка чисел',
  oge8:'№8. Выражения и формулы', oge9:'№9. Уравнения и неравенства', oge10:'№10. Теория вероятности',
  oge11:'№11. Графики функций', oge12:'№12. Вычисления по формулам', oge13:'№13. Неравенства',
  oge14:'№14. Прогрессии', oge15_18:'№15–18. Геометрия', oge19:'№19. Верные утверждения',
  add_col:'Сложение в столбик', sub_col:'Вычитание в столбик', mul_col:'Умножение в столбик', div_col:'Деление в столбик',
  linear:'Линейные уравнения', quadratic:'Квадратные уравнения',
  frac_mul:'Умножение дробей', frac_div:'Деление дробей', neg_pos:'Положительные и отрицательные числа',
  powers:'Действия со степенями', gcd:'Наибольший общий делитель (НОД)', lcm:'Наименьшее общее кратное (НОК)', percent:'Проценты',
  logarithms:'Свойства логарифмов', trig_equations:'Тригонометрические уравнения',
};
// подписи для «Подборки» — берём из списка панели тренажёров, чтобы название
// ЕГЭ-задания было записано на доске один в один как в реестре на главной
EGE_PROF_PANEL.forEach((title, i) => { TRAINER_NAMES['ege' + (i + 1)] = 'ЕГЭ профиль №' + (i + 1) + '. ' + title; });
EGE_BASE_PANEL.forEach((title, i) => { TRAINER_NAMES['egeb' + (i + 1)] = 'ЕГЭ база №' + (i + 1) + '. ' + title; });
Object.keys(OGE_PART2_PANEL).forEach(n => { TRAINER_NAMES['oge' + n] = '№' + n + '. ' + OGE_PART2_PANEL[n]; });
// остальные предметы — подпись с предметом и экзаменом из каталога
// (subjects-catalog.js): «№5» без «Обществознание ОГЭ» в «Подборке» не различить
if (window.MathhCatalog) Object.keys(MathhCatalog.trainers).forEach(id => {
  const t = MathhCatalog.trainers[id];
  if (!TRAINER_NAMES[id] && t.full) TRAINER_NAMES[id] = t.full;
});
function escapeHtmlBd(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

function renderBasketPicker(){
  const list = document.getElementById('basketModalList');
  if (typeof Basket === 'undefined'){
    list.innerHTML = '<div class="bd-basket-empty">Подборка сейчас недоступна.</div>';
    return;
  }
  const items = Basket.all().slice().reverse(); // сначала недавно добавленные
  if (!items.length){
    list.innerHTML = '<div class="bd-basket-empty">Пока пусто. Откройте любой тренажёр и нажмите «В подборку» под заданием — оно появится здесь.</div>';
    return;
  }
  list.innerHTML = items.map(it => {
    const base = TRAINER_NAMES[it.trainerId] || it.trainerId || '';
    const src = (it.modeTitle && it.modeTitle !== base) ? (base + ' · ' + it.modeTitle) : base;
    return `
      <div class="basket-item">
        <div class="basket-item-head">
          <span class="basket-item-src">${escapeHtmlBd(src)}</span>
          <button class="basket-item-add" data-id="${it.id}">Добавить на доску</button>
        </div>
        <div class="basket-item-text">${it.html ? it.html : escapeHtmlBd(it.text)}</div>
      </div>
    `;
  }).join('');
  if (typeof resolveBasketTex === 'function') resolveBasketTex(list);
  list.querySelectorAll('.basket-item-add').forEach(btn => {
    btn.addEventListener('click', async () => {
      const it = items.find(x => x.id === btn.dataset.id);
      if (!it) return;
      btn.disabled = true; btn.textContent = 'Готовим…';
      try {
        const dataUrl = await rasterizeBasketItem(it);
        closeBasketModal();
        openImageModal(dataUrl);
      } catch(err){
        btn.disabled = false; btn.textContent = 'Добавить на доску';
        alert('Не удалось подготовить картинку задания. Попробуйте ещё раз.');
      }
    });
  });
}

/* Текст стилей KaTeX для картинок через SVG foreignObject. SVG-картинка не
   может подгрузить ничего внешнего — ни файл стилей, ни шрифт по адресу, —
   поэтому стили KaTeX вклеиваются в неё текстом, а шрифты в katex-*.css
   лежат внутри файла (base64), а не отдельными файлами. Раньше этот текст
   брали из встроенного <style id="katexCssBlock">; с выносом KaTeX в общий
   файл (чтобы браузер кэшировал его один раз на все страницы) читаем
   правила уже загруженного файла — он с того же сайта, доступ к правилам
   открыт. Кэшируем: формул на доске бывает много, а текст — 370 КБ */
let katexCssCache = '';
function katexCssText(){
  if (katexCssCache) return katexCssCache;
  const link = document.getElementById('katexCss');
  try {
    const rules = link && link.sheet && link.sheet.cssRules;
    if (rules && rules.length) katexCssCache = Array.from(rules, r => r.cssText).join('\n');
  } catch (e) { /* файл ещё не загружен — вернём пусто, попробуем в следующий раз */ }
  return katexCssCache;
}

/* HTML-снимок задания → PNG data:URL. foreignObject рендерится как
   отдельный, независимый от страницы документ — поэтому нужные классы
   заданий и реальные цвета текущей темы встраиваются прямо в svg своим
   <style>, а не берутся из подключённых на странице стилей */
function rasterizeBasketItem(item){
  return new Promise((resolve, reject) => {
    const rawHtml = item.html ? item.html : escapeHtmlBd(item.text || '');
    // формулы KaTeX ещё не отрисованы (basket-core.js откладывает их до показа) —
    // дорисовываем их в настоящую разметку до замера высоты и до сборки SVG,
    // иначе на картинке доски вместо формулы окажется пустое место
    const html = (typeof resolveBasketTexInHtml === 'function') ? resolveBasketTexInHtml(rawHtml) : rawHtml;
    const W = 480;
    // высоту сначала меряем в настоящем DOM страницы (там уже действуют
    // все её стили) — сам foreignObject без явной высоты не разложится
    const measure = document.createElement('div');
    measure.className = 'basket-item-text';
    measure.style.cssText = `position:fixed;left:-99999px;top:0;width:${W}px;padding:16px;box-sizing:border-box;`;
    measure.innerHTML = html;
    document.body.appendChild(measure);
    const H = Math.max(40, Math.ceil(measure.getBoundingClientRect().height));
    document.body.removeChild(measure);

    const cs = getComputedStyle(document.documentElement);
    const pencil = cs.getPropertyValue('--pencil').trim() || '#1D1D1F';
    const paper = cs.getPropertyValue('--paper').trim() || '#FDFCF7';

    const embeddedCss = katexCssText() + `
      .katex{visibility:visible;}
      .basket-item-text{font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text',Arial,sans-serif;font-size:15px;line-height:1.5;white-space:pre-line;color:${pencil};}
      .basket-frac{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;vertical-align:middle;margin:0 4px;line-height:1.2;position:relative;top:.12em;white-space:nowrap;}
      .bf-n,.bf-d{padding:0 2px;}
      .bf-bar{display:block;width:100%;border-top:1.5px solid currentColor;margin:2px 0;}
      .basket-frac .basket-frac{font-size:.82em;margin:0 3px;}
      .basket-opt-list{margin-top:8px;display:flex;flex-direction:column;gap:5px;}
      .basket-opt-list-inline{flex-direction:row;flex-wrap:wrap;gap:8px 26px;justify-content:center;}
      .basket-opt{padding:1px 0;}
      .basket-block{margin:4px 0;}
      .basket-block:first-child{margin-top:0;}
      .basket-block:last-child{margin-bottom:0;}
      .basket-img{display:inline-block;width:160px;max-width:42%;height:auto;margin:6px 10px 6px 0;vertical-align:top;border-radius:4px;}
      .basket-fig-row{margin-bottom:8px;}
      .basket-table{border-collapse:collapse;margin:10px 0;font-size:14px;}
      .basket-table td,.basket-table th{border:1px solid currentColor;padding:6px 10px;text-align:center;}
      .basket-table th{font-weight:700;}
      .basket-numline-row{margin:14px 0;text-align:center;}
      .basket-numline{position:relative;display:inline-block;vertical-align:middle;width:220px;max-width:80%;height:44px;margin:8px 6px;}
      .bnl-line{position:absolute;left:2px;right:2px;top:22px;height:2px;background:currentColor;}
      .bnl-tick{position:absolute;top:14px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;}
      .bnl-tickmark{width:2px;height:16px;background:currentColor;}
      .bnl-ticklabel{font-size:13px;margin-top:2px;white-space:nowrap;}
      .bnl-point{position:absolute;top:23px;transform:translate(-50%,-50%);}
      .bnl-dot{display:block;width:9px;height:9px;border-radius:50%;background:currentColor;}
      .bnl-plabel{position:absolute;left:50%;bottom:100%;transform:translateX(-50%);margin-bottom:5px;font-size:13px;font-weight:700;white-space:nowrap;}
    `;
    const totalH = H + 32;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${totalH}">
      <foreignObject width="100%" height="100%">
        <div xmlns="http://www.w3.org/1999/xhtml" style="width:${W}px;height:${totalH}px;box-sizing:border-box;padding:16px;background:${paper};">
          <style>${embeddedCss}</style>
          <div class="basket-item-text">${html}</div>
        </div>
      </foreignObject>
    </svg>`;
    const svgUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    const im = new Image();
    im.onload = () => {
      const scale = 2; // чуть выше плотность пикселей, чтобы текст не размывался при увеличении на доске
      const canvas = document.createElement('canvas');
      canvas.width = W * scale; canvas.height = totalH * scale;
      const ctx = canvas.getContext('2d');
      ctx.scale(scale, scale);
      ctx.fillStyle = paper; ctx.fillRect(0, 0, W, totalH);
      ctx.drawImage(im, 0, 0, W, totalH);
      try { resolve(canvas.toDataURL('image/png')); }
      catch(err){ reject(err); }
    };
    im.onerror = reject;
    im.src = svgUrl;
  });
}

/* ═══════════════════════════════════════════════════════════════════════
   ФОРМУЛЫ (f(x)) — тот же приём, что и rasterizeBasketItem() выше: LaTeX
   рисуется движком KaTeX, уже встроенным в страницу (см. tex() в
   boards.html), в SVG <foreignObject>, а тот перерисовывается в PNG через
   canvas — получается обычная картинка на доске (type:'image'), поэтому
   перетаскивание/ресайз/ластик/замок/выделение достаются бесплатно от уже
   существующей инфраструктуры картинок; своё у формулы — только пометка
   isFormula:true и исходный latex (для повторного редактирования).
   ═══════════════════════════════════════════════════════════════════════ */
function rasterizeFormula(latex, fontSizePx){
  return new Promise((resolve, reject) => {
    let html;
    try { html = tex(latex); } catch(e){ html = escapeHtmlBd(latex); }
    const measure = document.createElement('div');
    measure.style.cssText = `position:fixed;left:-99999px;top:0;display:inline-block;font-size:${fontSizePx}px;line-height:1.25;`;
    measure.innerHTML = html;
    document.body.appendChild(measure);
    const w = Math.max(10, Math.ceil(measure.getBoundingClientRect().width));
    const h = Math.max(10, Math.ceil(measure.getBoundingClientRect().height));
    document.body.removeChild(measure);

    const pad = Math.max(2, Math.round(fontSizePx * 0.15));
    const W = w + pad*2, H = h + pad*2;
    const cs = getComputedStyle(document.documentElement);
    const pencil = cs.getPropertyValue('--pencil').trim() || '#1D1D1F';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
      <foreignObject width="100%" height="100%">
        <div xmlns="http://www.w3.org/1999/xhtml" style="width:${W}px;height:${H}px;box-sizing:border-box;padding:${pad}px;font-size:${fontSizePx}px;line-height:1.25;color:${pencil};">
          <style>${katexCssText()}.katex{visibility:visible;}</style>
          ${html}
        </div>
      </foreignObject>
    </svg>`;
    const svgUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    const im = new Image();
    im.onload = () => {
      const scale = 2; // повыше плотность пикселей — иначе формула размывается при увеличении на доске
      const c = document.createElement('canvas');
      c.width = W * scale; c.height = H * scale;
      const cx = c.getContext('2d');
      cx.scale(scale, scale);
      cx.drawImage(im, 0, 0, W, H); // фон намеренно НЕ заливаем — формула, как и текст, должна быть прозрачной поверх доски
      try { resolve({ dataUrl: c.toDataURL('image/png'), w: W, h: H }); }
      catch(err){ reject(err); }
    };
    im.onerror = reject;
    im.src = svgUrl;
  });
}

let formulaEditState = null; // { objId, anchor, fontPx } — id редактируемого объекта-формулы (либо null для новой), точка вставки и размер шрифта — снимаются СРАЗУ при открытии, а не при подтверждении
function openFormulaEditor(existingObj){
  const editor = document.getElementById('bdFormulaEditor');
  const input = document.getElementById('bdFormulaInput');
  input.value = existingObj ? (existingObj.latex || '') : '';
  const fontPx = (textEditSession ? textEditSession.fontSize : curFontSize) || 22;
  // якорь для НОВОЙ формулы снимаем прямо сейчас, пока сессия редактирования
  // текста ещё точно жива — фокус вот-вот уйдёт в поле формулы, и это само
  // закроет/подтвердит открытый текст (как и смена инструмента), обнулив
  // textEditSession ещё до нажатия «подтвердить» в попапе формулы
  const anchor = (!existingObj && textEditSession)
    ? { x: textEditSession.worldPt.x, y: textEditSession.worldPt.y + fontPx*1.6 }
    : null;
  formulaEditState = { objId: existingObj ? existingObj.id : null, anchor, fontPx };
  editor.style.display = 'flex';
  updateFormulaPreview();
  setTimeout(() => { input.focus(); input.select(); }, 0);
}
function closeFormulaEditor(){
  document.getElementById('bdFormulaEditor').style.display = 'none';
  formulaEditState = null;
}
function updateFormulaPreview(){
  const input = document.getElementById('bdFormulaInput');
  const prev = document.getElementById('bdFormulaPreview');
  const v = input.value.trim();
  if (!v){ prev.innerHTML = ''; return; }
  try { prev.innerHTML = tex(input.value); } catch(e){ prev.textContent = input.value; }
}
function confirmFormulaEditor(){
  const state = formulaEditState;
  const input = document.getElementById('bdFormulaInput');
  const latex = input.value.trim();
  if (!latex || !state){ closeFormulaEditor(); return; }
  rasterizeFormula(latex, state.fontPx).then(({dataUrl, w, h}) => {
    if (state.objId){
      const obj = B.objects.find(o=>o.id===state.objId);
      if (obj){
        pushUndo();
        obj.src = dataUrl; obj.w = w; obj.h = h; obj.natW = w; obj.natH = h; obj.latex = latex;
        saveDB(); scheduleRedraw();
      }
    } else {
      // новая формула — рядом с текстом, который редактировался в момент
      // открытия попапа (якорь снят заранее в openFormulaEditor); если его
      // не было — просто в центре видимой области доски
      const pt = state.anchor || (() => { const c = screenToWorld(cssW/2, cssH/2); return { x: c.x - w/2, y: c.y - h/2 }; })();
      const obj = { id: uid(), type:'image', src: dataUrl, points:[pt], w, h, natW:w, natH:h, isFormula:true, latex };
      commitObject(obj);
    }
    closeFormulaEditor();
  }).catch(() => { closeFormulaEditor(); });
}
document.getElementById('bdFxBtn').addEventListener('click', () => openFormulaEditor(null));
document.getElementById('bdFormulaInput').addEventListener('input', updateFormulaPreview);
document.getElementById('bdFormulaOk').addEventListener('mousedown', (e) => e.preventDefault());
document.getElementById('bdFormulaCancel').addEventListener('mousedown', (e) => e.preventDefault());
document.getElementById('bdFormulaOk').addEventListener('click', () => confirmFormulaEditor());
document.getElementById('bdFormulaCancel').addEventListener('click', () => closeFormulaEditor());
document.getElementById('bdFormulaInput').addEventListener('keydown', (e) => {
  if (e.key === 'Escape'){ e.preventDefault(); closeFormulaEditor(); }
  else if (e.key === 'Enter'){ e.preventDefault(); confirmFormulaEditor(); }
});

function openBasketModal(){
  renderBasketPicker();
  document.getElementById('basketModalBackdrop').classList.add('open');
}
function closeBasketModal(){
  document.getElementById('basketModalBackdrop').classList.remove('open');
}
document.getElementById('bdBasketBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  openBasketModal();
});
document.getElementById('basketModalClose').addEventListener('click', closeBasketModal);
document.getElementById('basketModalBackdrop').addEventListener('click', (e) => { if (e.target.id === 'basketModalBackdrop') closeBasketModal(); });

/* кнопка вставки изображения открывает выбор источника: буфер обмена
   (через navigator.clipboard.read()) или обычный выбор файла */
async function pasteImageFromClipboardButton(){
  if (!navigator.clipboard || !navigator.clipboard.read){
    alert('Этот браузер не умеет читать буфер обмена по кнопке — воспользуйтесь Ctrl+V прямо на доске.');
    return;
  }
  try {
    const items = await navigator.clipboard.read();
    for (const item of items){
      const type = item.types.find(t => t.startsWith('image/'));
      if (type){
        const blob = await item.getType(type);
        openImageModal(await fileToDataUrl(blob));
        return;
      }
    }
    alert('В буфере обмена сейчас нет изображения.');
  } catch(err){
    alert('Не удалось прочитать буфер обмена — возможно, браузер не дал разрешения. Попробуйте Ctrl+V.');
  }
}
document.getElementById('imageBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  clearEditLock(); selectedId = null; multiSelectIds = [];
  updateContextMenu();
  const pop = document.getElementById('bdImgSrcPop');
  const r = e.currentTarget.getBoundingClientRect();
  pop.style.left = Math.max(6, Math.min(r.left, window.innerWidth - 230)) + 'px';
  pop.style.bottom = (window.innerHeight - r.top + 8) + 'px';
  pop.style.top = 'auto';
  pop.classList.toggle('open');
});
document.getElementById('bdImgSrcPop').addEventListener('click', async (e) => {
  const src = e.target.dataset.src;
  if (!src) return;
  document.getElementById('bdImgSrcPop').classList.remove('open');
  if (src === 'file') document.getElementById('imageFileInput').click();
  else if (src === 'clipboard') await pasteImageFromClipboardButton();
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('#bdImgSrcPop') && !e.target.closest('#imageBtn')) document.getElementById('bdImgSrcPop').classList.remove('open');
});
document.getElementById('imageFileInput').addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file || !file.type.startsWith('image/')) return;
  openImageModal(await fileToDataUrl(file));
});

// вставка из буфера обмена — Ctrl+V где угодно, пока открыта доска
document.addEventListener('paste', async (e) => {
  if (!boardActive) return;
  const tag = (document.activeElement && document.activeElement.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (document.activeElement && document.activeElement.isContentEditable) return;   // №97: вставка в текст блока
  const items = (e.clipboardData && e.clipboardData.items) || [];
  for (const item of items){
    if (item.type && item.type.startsWith('image/')){
      const file = item.getAsFile();
      if (!file) continue;
      openImageModal(await fileToDataUrl(file));
      return;
    }
  }
  // Промпт №38: картинки в системном буфере нет — значит Ctrl+V относится к
  // нашему собственному буферу, и это тот самый перенос с доски на доску
  if (clipboardObjs && clipboardObjs.length){ e.preventDefault(); pasteClipboard(lastBoardPointer); }
});

// перетаскивание — локальный файл с компьютера или картинка, схваченная
// прямо с веб-страницы в соседней вкладке
const dropOverlay = document.getElementById('bdDropOverlay');
let dragDepth = 0;
canvas.addEventListener('dragenter', (e) => { if (!boardActive) return; e.preventDefault(); dragDepth++; dropOverlay.classList.add('show'); });
canvas.addEventListener('dragover', (e) => { if (!boardActive) return; e.preventDefault(); });
canvas.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth-1); if (!dragDepth) dropOverlay.classList.remove('show'); });
canvas.addEventListener('drop', async (e) => {
  if (!boardActive) return;
  e.preventDefault();
  dragDepth = 0; dropOverlay.classList.remove('show');
  const pt = eventWorld(e);
  const files = e.dataTransfer && e.dataTransfer.files;
  if (files && files.length && files[0].type.startsWith('image/')){
    openImageModal(await fileToDataUrl(files[0]), pt);
    return;
  }
  // картинку перетащили не файлом, а прямо со страницы — сперва пробуем
  // скачать её байты (тогда экспорт доски в PNG потом не сломается из-за
  // чужого источника), а если сайт это запрещает — вставляем как есть по ссылке
  let url = e.dataTransfer && (e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain'));
  if (!url){
    const html = e.dataTransfer && e.dataTransfer.getData('text/html');
    const m = html && /<img[^>]+src=["']([^"']+)["']/i.exec(html);
    if (m) url = m[1];
  }
  if (!url) return;
  try {
    const resp = await fetch(url, { mode: 'cors' });
    if (!resp.ok) throw new Error('fetch failed');
    openImageModal(await fileToDataUrl(await resp.blob()), pt);
  } catch(err){
    openImageModal(url, pt);
  }
});

/* ═══════════════════════════════════════════════════════════════════════
   ГОРЯЧИЕ КЛАВИШИ
   ═══════════════════════════════════════════════════════════════════════ */
// цифры вместо букв: физическая клавиша с цифрой даёт один и тот же символ
// независимо от того, какая раскладка сейчас включена (RU/EN) — в отличие
// от буквенных мнемоник (P, E, L…), которые на кириллической раскладке
// превращались в другой символ. Порядок — как в панели инструментов слева
// направо. Цифровых клавиш всего 10 (1–9 и 0), а инструментов — 11
// («угол» и «вставка изображения» остаются только по клику мышью)
const KEY_TOOL = { '1':'hand', '2':'select', '3':'pen', '4':'eraser', '5':'line', '6':'curve', '7':'quad', '8':'poly', '9':'ellipse', '0':'circle' };
document.addEventListener('keydown', (e) => {
  if (!boardActive) return;
  if (e.key === 'Escape' && extraTools.matches(':popover-open')) return;  // Браузер закрывает меню и возвращает фокус.
  if (e.key === 'Escape' && document.getElementById('imgModalBackdrop').classList.contains('open')){ closeImageModal(); return; }
  if (e.key === 'Escape' && document.getElementById('pdfModalBackdrop').classList.contains('open')){ closePdfModal(); return; }
  if (e.key === 'Escape' && typeof bxCancelTablePreview === 'function' && bxCancelTablePreview()){
    e.preventDefault();
    extraToolsToggle.focus();
    return;
  }
  const tag = (document.activeElement && document.activeElement.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  // №97: в поле правки блока (contenteditable) клавиши — его: Backspace
  // стирает букву, а не выделенный объект; Ctrl+Z — отмена набора
  if (document.activeElement && document.activeElement.isContentEditable) return;
  if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='z'){
    e.preventDefault();
    if (lastActiveSurface === 'notes'){ if (e.shiftKey) rfDoRedo(); else rfDoUndo(); }
    else { if (e.shiftKey) doRedo(); else doUndo(); }
    return;
  }
  if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='y'){ e.preventDefault(); if (lastActiveSurface === 'notes') rfDoRedo(); else doRedo(); return; }
  /* Промпт №38: копирование и вырезание с клавиатуры. Вставка (Ctrl+V) не
     здесь, а в обработчике события 'paste' ниже — иначе на одно нажатие
     сработали бы оба и вставилось бы дважды. */
  if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='c'){
    const sel = getSelectedObjects();
    if (sel.length){ e.preventDefault(); setClipboard(sel, B && B.name); }
    return;
  }
  if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='x'){
    const sel = getSelectedObjects();
    if (sel.length){ e.preventDefault(); setClipboard(sel, B && B.name, true); deleteSelected(); }
    return;
  }
  if (e.key === 'Escape'){
    if (bxTableActionButton()?.getAttribute('aria-expanded') === 'true'){ bxSetTableActions(false); return; }
    cancelDrafts(); selectedId=null; multiSelectIds=[]; updateContextMenu(); scheduleRedraw();
    rfCancelDrafts(); rfSelectedId=null; rfMultiSelectIds=[]; rfScheduleRedraw();
    return;
  }
  if (e.key === 'Enter' && tool==='poly'){ if (polyState) finishPoly(); if (rfPolyState) rfFinishPoly(); return; }
  if (e.key === 'Enter' && tool==='curve'){ if (curvePts) finishCurve(); if (rfCurvePts) rfFinishCurve(); return; }
  if ((e.key==='Backspace' || e.key==='Delete')){
    if (lastActiveSurface === 'notes' && rfSelectedId){ rfDeleteSelected(); return; }
    // Промпт №22: и групповое выделение (рамкой, лассо, ⌘+щелчками) — раньше
    // Delete срабатывал только на одиночный объект
    if (selectedId || multiSelectIds.length){ deleteSelected(); return; }
  }
  // порядок слоёв, как в PowerPoint: Ctrl+] / Ctrl+[ — на шаг, с Shift —
  // поверх всех / под всеми. По e.code: на русской раскладке там «ъ» и «х»
  if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.code === 'BracketLeft' || e.code === 'BracketRight') && layerSelected().length){
    e.preventDefault();
    const fwd = e.code === 'BracketRight';
    moveLayer(e.shiftKey ? (fwd ? 'front' : 'back') : (fwd ? 'up' : 'down'));
    return;
  }
  // Промпт №22: размер ластика — [ и ], как кисть в Фотошопе. По e.code —
  // физической клавише: на русской раскладке там «х» и «ъ»
  if (tool === 'eraser' && !e.ctrlKey && !e.metaKey && !e.altKey && (e.code === 'BracketLeft' || e.code === 'BracketRight')){
    e.preventDefault(); stepEraserSize(e.code === 'BracketRight' ? 1 : -1); return;
  }
  // e.key бывает пустым (автозаполнение браузера шлёт keydown без клавиши)
  const t = KEY_TOOL[(e.key || '').toLowerCase()];
  if (t){ const btn = document.querySelector(`.bd-tool[data-tool="${t}"]`); if (btn) btn.click(); }
});

/* ═══════════════════════════════════════════════════════════════════════
   РАСШИРЕННОЕ МЕНЮ ВЫДЕЛЕНИЯ — появляется у объекта(ов) как сразу после
   постройки (пока активен «замок редактирования»), так и при любом более
   позднем повторном выделении через инструмент «выделение»
   ═══════════════════════════════════════════════════════════════════════ */
function updateContextMenu(){
  const menu = document.getElementById('bdCtxMenu');
  if (!menu || !B) return;
  if (tool === 'select' || tool === 'plane') syncPlaneOptsUI();
  if (dragMode === 'marquee' || dragMode === 'lasso' || dragMode === 'pan'){ menu.classList.remove('open'); return; }
  const sel = getSelectedObjects();
  const isBoardTable = B.kind !== 'deck' && sel.length === 1 && sel[0].type === 'table';
  const tableAction = isBoardTable ? bxTableActionButton() : null;
  const tableActionOpen = tableAction?.getAttribute('aria-expanded') === 'true';
  menu.classList.toggle('table-actions', tableActionOpen);
  if (!sel.length){ menu.classList.remove('open'); if (typeof figOnSelection === 'function') figOnSelection(sel); return; }
  if (isBoardTable && !tableActionOpen){ menu.classList.remove('open'); if (typeof figOnSelection === 'function') figOnSelection(sel); return; }

  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  sel.forEach(o => { const b=objectBBox(o); minX=Math.min(minX,b.minX); minY=Math.min(minY,b.minY); maxX=Math.max(maxX,b.maxX); maxY=Math.max(maxY,b.maxY); });
  const p0 = worldToScreen({x:minX,y:minY}), p1 = worldToScreen({x:maxX,y:maxY});
  menu.classList.add('open');
  document.getElementById('bdVariantLayout').hidden = sel.length!==1 || !variantGroup(sel[0]) || boardAccess==='view';
  const menuW = menu.offsetWidth || 200, menuH = menu.offsetHeight || 300;
  // меню стоит на экране (position:fixed), а p0/p1 — в координатах холста;
  // с промпта №68 холст может начинаться правее панели тренажёров
  p0.x += boardInset; p1.x += boardInset;
  let left = p1.x + 14;
  if (left + menuW > boardInset + cssW - 8) left = Math.max(boardInset + 8, p0.x - menuW - 14);
  let top = clamp(p0.y, 8, Math.max(8, cssH - menuH - 8));
  if (tableActionOpen){
    const r = tableAction.getBoundingClientRect();
    left = clamp(r.right - menuW, 8, Math.max(8, innerWidth - menuW - 8));
    top = Math.max(8, r.top - menuH - 12);
  }
  menu.style.left = left + 'px';
  menu.style.top = top + 'px';

  const isSingleImage = sel.length===1 && sel[0].type==='image';
  document.getElementById('bdCtxGroup').disabled = sel.length < 2;
  document.getElementById('bdCtxSaveLib').disabled = !isSingleImage;
  document.getElementById('bdCtxSaveLib').style.display = (sel.length===1 && sel[0].type!=='image') ? 'none' : '';
  const rot = document.getElementById('bdCtxRotate');
  if (rot) rot.style.display = isSingleImage ? 'flex' : 'none';   // Промпт №44
  const pinBtn = document.getElementById('bdCtxPin');
  pinBtn.style.display = isSingleImage ? '' : 'none';
  pinBtn.textContent = (isSingleImage && sel[0].locked) ? 'Открепить' : 'Закрепить';
  // порядок слоёв — только если в выделенном есть картинка или задание;
  // кнопка гаснет, когда двигать в эту сторону некуда (нет перекрытий)
  const lay = document.getElementById('bdCtxLayers');
  if (lay){
    const can = layerSelected().length > 0;
    lay.style.display = can ? 'grid' : 'none';
    if (can){
      [['bdCtxLayerFront','front'],['bdCtxLayerUp','up'],['bdCtxLayerBack','back'],['bdCtxLayerDown','down']].forEach(([id, dir]) => {
        const btn = document.getElementById(id);
        if (btn) btn.disabled = !layerPlan(dir);
      });
    }
  }
  document.getElementById('bdCtxZoomLabel').textContent = Math.round(cam.zoom*100) + '%';
  if (typeof figOnSelection === 'function') figOnSelection(sel);   // Промпт №17
}
document.getElementById('bdCtxMenu').addEventListener('click', (e) => {
  const act = e.target.closest('button') && e.target.closest('button').dataset.act;
  if (!act) return;
  const sel = getSelectedObjects();
  if (act==='variant-down' || act==='variant-right'){
    try { rearrangeVariant(sel[0],act==='variant-down'?'down':'right'); }
    catch(e){ showLinkToast(e.message); }
  } else if (act === 'move'){
    if (sel.length) pendingMoveArmed = true;
  } else if (act === 'delete'){
    deleteSelected();
  } else if (act === 'copy'){
    if (sel.length) setClipboard(sel, B && B.name);
  } else if (act === 'cut'){
    if (sel.length){ setClipboard(sel, B && B.name, true); deleteSelected(); }
  } else if (act === 'paste'){
    pasteClipboard({ x: e.clientX, y: e.clientY });
  } else if (act === 'savelib'){
    if (sel.length===1 && sel[0].type==='image' && B){
      B.imageLib = B.imageLib || [];
      B.imageLib.push({ id: uid(), src: sel[0].src, createdAt: nowTs() });
      saveDB();
    }
  } else if (act === 'group'){
    if (multiSelectIds.length >= 2){
      pushUndo();
      const gid = uid();
      multiSelectIds.forEach(id => { const o=B.objects.find(x=>x.id===id); if (o) o.groupId = gid; });
      saveDB(); scheduleRedraw();
    }
  } else if (act === 'layer-front' || act === 'layer-up' || act === 'layer-back' || act === 'layer-down'){
    moveLayer(act.slice(6));
  } else if (act === 'rotl'){
    rotateSelectedImage(-1);
  } else if (act === 'rotr'){
    rotateSelectedImage(1);
  } else if (act === 'fig'){
    if (sel.length === 1 && (sel[0].fig || sel[0].solid) && typeof figOpenPanel === 'function') figOpenPanel(sel[0].id);
  } else if (act === 'pin'){
    if (sel.length===1 && sel[0].type==='image'){
      pushUndo(); sel[0].locked = !sel[0].locked; saveDB(); scheduleRedraw();
    }
  }
});
/* Промпт №69: где стоит курсор над доской. Нужен вставке по Ctrl+V: у
   события 'paste' своих координат нет. pointerleave срабатывает и при уходе
   из окна, и при наведении на панели поверх холста (док, колонка, меню) —
   тогда курсор «вне доски» и вставка идёт в центр видимой области */
let lastBoardPointer = null;
canvas.addEventListener('pointermove', (e) => { lastBoardPointer = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerdown', (e) => { lastBoardPointer = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerleave', () => { lastBoardPointer = null; });
// точка вставки в координатах доски: точка на экране, если она над холстом,
// иначе центр видимого участка (без панелей — visibleBoardRect)
function pasteAnchorWorld(clientPt){
  if (clientPt){
    const r = canvas.getBoundingClientRect();
    if (clientPt.x >= r.left && clientPt.x <= r.right && clientPt.y >= r.top && clientPt.y <= r.bottom){
      return screenToWorld(clientPt.x - r.left, clientPt.y - r.top);
    }
  }
  const v = visibleBoardRect();
  return { x: v.x + v.w/2, y: v.y + v.h/2 };
}
/* «Вставка и вид доски»: «рука» после вставки картинки — нажатием её кнопки, а не
   присваиванием tool: обработчик кнопки заодно закрывает недорисованное,
   редактор текста, панель настроек и меняет курсор. Нажатие снимает
   выделение, поэтому выделять вставленное — уже после этого вызова */
function switchToHandTool(){
  const handBtn = document.querySelector('.bd-tool[data-tool="hand"]');
  if (handBtn) handBtn.click();
}
async function pasteClipboard(clientPt){
  if (!mayDraw()) return;                             // Промпт №41
  if (!clipboardObjs || !clipboardObjs.length || !B) return;
  // Промпт №69: копия ложится туда, где сейчас пользователь: в точку
  // курсора (Ctrl+V) или клика (пункт меню), а если курсор не над доской —
  // в центр видимой области. Раньше при выделении (а после «Скопировать»
  // исходник так и остаётся выделенным) копия центрировалась на нём и
  // сдвигалась на полклетки — то есть появлялась у оригинала, даже если
  // человек давно ушёл в другую часть доски
  const anchor = pasteAnchorWorld(clientPt);
  // центр самой копируемой группы в её исходных координатах — сдвигаем всю
  // группу целиком так, чтобы её центр оказался в anchor, сохраняя взаимное
  // расположение объектов друг относительно друга
  let cMinX=Infinity,cMinY=Infinity,cMaxX=-Infinity,cMaxY=-Infinity;
  clipboardObjs.forEach(o => { const b=objectBBox(o); cMinX=Math.min(cMinX,b.minX); cMinY=Math.min(cMinY,b.minY); cMaxX=Math.max(cMaxX,b.maxX); cMaxY=Math.max(cMaxY,b.maxY); });
  const srcCenter = { x:(cMinX+cMaxX)/2, y:(cMinY+cMaxY)/2 };
  let dx = anchor.x - srcCenter.x, dy = anchor.y - srcCenter.y;
  // вставляем туда же, откуда копировали (сдвиг ~0) — сдвигаем на полклетки,
  // чтобы новая копия была видна поверх исходника, а не легла точно на него
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1){ const off=(B.cellSize||20)/2; dx+=off; dy+=off; }
  const newIds = [];
  const addedTasks = [];
  const pasted = [];
  // В старом буфере нет ID исходной доски. Для него безопаснее начать с пустого ответа.
  const freshCopy = !clipboardCut && (clipboardBoardId === null || clipboardBoardId !== B.id);
  clipboardObjs.forEach(src => {
    const obj = JSON.parse(JSON.stringify(src));
    obj.id = uid();
    obj.points = obj.points.map(p => ({ x:p.x+dx, y:p.y+dy }));
    if (obj.ctrl) obj.ctrl = { x:obj.ctrl.x+dx, y:obj.ctrl.y+dy };
    delete obj.groupId; // вставленная копия — самостоятельный объект, а не часть старой группы
    // и не часть стопки заданий (промпт №13 «раскладка заданий»): иначе копия
    // заняла бы чужое место в раскладке столбиков
    delete obj.stack;
    // Копия — новое задание. При переносе через «Вырезать» сохраняем выбор учителя.
    if (!clipboardCut && (obj.task || obj.gen || obj.tkey || obj.variantBatch)) obj.locked = true;
    if (freshCopy && (obj.task || obj.gen || obj.tkey)){
      if (obj.task) delete obj.task.st;
      if (obj.sol) obj.sol.open = false;
      obj.addedAt = Date.now();
      addedTasks.push(obj);
    }
    pasted.push(obj);
    newIds.push(obj.id);
  });
  const fitChoice = verticalWideChoice(cMaxX - cMinX);
  if (fitChoice && !await fitChoice) return;
  verticalMoveObjects(pasted, true);
  pushUndo();
  B.objects.push(...pasted);
  // «Вставка и вид доски»: среди вставленного есть картинка — включаем «руку», как
  // после окна вставки (промпт №44). Картинку с другой доски почти всегда
  // сразу двигают по месту, а прежний инструмент (ручка, прямая…) первым же
  // касанием начинал рисовать поверх неё
  const hasImage = pasted.some(o => o.type === 'image');
  if (hasImage) switchToHandTool();
  if (newIds.length === 1){ selectedId = newIds[0]; multiSelectIds = []; }
  else { selectedId = null; multiSelectIds = newIds; }
  // закреплённую картинку (задание с тренажёра) «взводим», как свежевставленную:
  // иначе «рука» потащила бы её только после двойного клика
  if (hasImage && newIds.length === 1) armedHandId = newIds[0];
  saveDB(); scheduleRedraw(); updateContextMenu();
  if (window.BoardMemory) addedTasks.forEach(o => BoardMemory.taskAdded(o));
}
document.getElementById('bdCtxZoomIn').addEventListener('click', () => setZoom(cam.zoom*1.25, cam.x+cssW/2/cam.zoom, cam.y+cssH/2/cam.zoom, cssW/2, cssH/2));
document.getElementById('bdCtxZoomOut').addEventListener('click', () => setZoom(cam.zoom/1.25, cam.x+cssW/2/cam.zoom, cam.y+cssH/2/cam.zoom, cssW/2, cssH/2));

/* ═══════════════════════════════════════════════════════════════════════
   Небольшой набор точек входа для boards-cloud.js (общая доска с учеником).
   B и DB — обычные `let`-переменные этого файла, снаружи (из другого
   <script>) недоступны напрямую, поэтому даём наружу только эти несколько
   функций-геттеров/помощников. Сам движок доски ничего не знает про
   облако — если boards-cloud.js не подключён, ничего этого не вызывается.
   ═══════════════════════════════════════════════════════════════════════ */
window.getDB = function(){ return DB; };
window.__w2s = function(p){ return worldToScreen(p); };   // для проверок
// «Найти участника» (boards-cloud.js, кнопки с именами в верхней панели).
// Середина вида считается по ВИДИМОЙ части холста — под верхней панелью
// (53 px) он тоже лежит, и точка ровно посередине окна казалась бы сдвинутой
// вверх, под панель
const BOARD_TOPBAR_H = 53;
function visibleCenterPx(){ return { x: cssW / 2, y: (BOARD_TOPBAR_H + cssH) / 2 }; }
window.boardsViewCenter = function(){
  if (!B || !cssW || !cssH) return null;
  const c = visibleCenterPx();
  return { x: cam.x + c.x / cam.zoom, y: cam.y + c.y / cam.zoom, zoom: cam.zoom };
};
// Камера плавно (а не скачком) едет к точке: скачок на другой конец доски
// теряет ориентацию — непонятно, в какую сторону тебя унесло. Масштаб свой
// не меняем: человек выбрал его под свой экран. Если посреди полёта камеру
// сдвинул сам человек (тянет доску, колесо, щипок) — полёт молча
// прекращается, а не дерётся с его жестом: так проще, чем ловить все
// способы двигать камеру
let camFlyRaf = null;
window.boardsSetGuidedView = function(view){
  if (!view){
    guidedView = null;
    return;
  }
  if (!boardActive || !B || !Number.isFinite(view.x) || !Number.isFinite(view.y) ||
      !Number.isFinite(view.zoom) || view.zoom < ZOOM_MIN || view.zoom > ZOOM_MAX) return;
  if (camFlyRaf){ cancelAnimationFrame(camFlyRaf); camFlyRaf = null; }
  const previous = window.boardsViewCenter();
  if (boardContact && previous && (Math.abs(previous.x - view.x) * view.zoom > 0.01 ||
      Math.abs(previous.y - view.y) * view.zoom > 0.01 || previous.zoom !== view.zoom)){
    // До переноса заканчиваем начатый жест в его последних координатах.
    // Ученик сразу увидит показ, а штрих не соединит разные участки доски.
    finishedContactId = boardContact.pointerId;
    finishBoardGesture(boardContact);
    boardContact = null;
  }
  guidedView = view;
  clampCam(); updateZoomLabel(); requestFrame();
};
window.boardsFlyTo = function(wx, wy){
  if (guidedView) return false;
  if (!B || !cssW || !cssH || !isFinite(wx) || !isFinite(wy)) return false;
  if (camFlyRaf) cancelAnimationFrame(camFlyRaf);
  const c = visibleCenterPx();
  const from = { x: cam.x, y: cam.y };
  const to = { x: wx - c.x / cam.zoom, y: wy - c.y / cam.zoom };
  const t0 = performance.now(), DUR = 420;
  let last = { x: cam.x, y: cam.y };
  const step = (now) => {
    if (Math.abs(cam.x - last.x) > 0.01 || Math.abs(cam.y - last.y) > 0.01 || !boardActive) { camFlyRaf = null; return; }
    const k = Math.min(1, (now - t0) / DUR), e = 1 - Math.pow(1 - k, 3);
    cam.x = from.x + (to.x - from.x) * e;
    cam.y = from.y + (to.y - from.y) * e;
    clampCam();
    last = { x: cam.x, y: cam.y };
    requestFrame();   // только камера
    if (k < 1) camFlyRaf = requestAnimationFrame(step);
    else { camFlyRaf = null; rememberView(); }
  };
  camFlyRaf = requestAnimationFrame(step);
  return true;
};
// Промпт №48: для проверки, что unloadBoard() реально чистит decoded-картинки,
// а не только obj/imageLib — сам imgCache наружу не отдаём (незачем), только
// булев ответ по конкретному src
window.__imgCacheHas = function(src){ return Object.prototype.hasOwnProperty.call(imgCache, src); };
// Промпт №50: для проверки, что бюджет байт реально ограничивает вес
// истории отмены на тяжёлых досках, а не только на глаз по .length стека
window.__undoStackInfo = function(){ return { count: undoStack.length, bytes: undoBytes, limit: UNDO_LIMIT, budget: UNDO_BYTES_BUDGET }; };
window.getCurrentBoard = function(){ return B; };
window.__applyDrop = function(st, t){ return applyDrop(st, t); };   // для проверок: перенос в папку без мыши
window.__blSelection = function(){ return [...blSel]; };   // для проверок: что сейчас выделено в списке
window.__purgeExpiredTrash = function(){ return purgeExpiredTrash(); };   // для проверок: уборка корзины без ожидания часа
window.boardsRedraw = function(){
  if (boardActive && !window.__boardViewer && verticalLayout()){
    verticalAdoptPaper();
    const { left, right } = verticalEdges(), center = viewportCenterWorld();
    if (!guidedView && center.x > right && Math.abs(center.y / sheetHpx() - SHEET_ROWS / 2) < 1){
      // При первом открытии с другого устройства геометрия может доехать
      // позже списка. Первоначальный вид обычной доски здесь неприменим.
      verticalFit(true, 0);
    } else clampCam();
    verticalUpdateControls();
  }
  boardCacheReset('облако'); scheduleRedraw(); updateContextMenu();
};
window.boardsClearSelection = function(){ selectedId = null; multiSelectIds = []; clearEditLock(); };
// Промпт №10 (новый список): записать на диск содержимое общей доски, которое
// пришло из базы или от собеседника. Это не правка — rev и updatedAt не
// трогаем (иначе при переносе файлом каждая общая доска выглядела бы спорной),
// только метим доску «грязной», чтобы её штрихи дописались. Раньше пришедшее
// из облака на диск не попадало вовсе, и локальная копия общей доски
// застревала в прошлом — при входе мелькала она, а не то, что в базе
let quietSaveTimer = null;
window.boardsPersistQuiet = function(board){
  if (!board || board.objects === undefined) return;
  markBoardDirty(board.id);
  clearTimeout(quietSaveTimer);
  quietSaveTimer = setTimeout(() => { quietSaveTimer = null; idbSaveDB().catch(() => {}); }, 1500);
};

/* ═══════════════════════════════════════════════════════════════════════
   СТАРТ
   ═══════════════════════════════════════════════════════════════════════ */
// точка входа приложения. Если подключён boards-cloud.js (вход по email
// для общей доски с учеником) — он сам вызовет boardsAppBoot() после
// подтверждения входа; если boards-cloud.js на странице нет вообще —
// вызываем сразу же, как и раньше, чтобы обычная локальная работа никак
// не зависела от облака.
/* Промпт №16: «Сохранить как доску» в конспекте (notes.html) не пишет в
   нашу базу сам — он оставляет готовую доску в ogeNotesDB (outbox) и
   открывает boards.html#board=<id>. Забираем её здесь, обычным saveDB со
   слиянием вкладок (idbSaveMerged), — так её не затрёт другая открытая
   вкладка досок и не потеряется отметка «грязная» */
async function importNotesOutbox(){
  if (!window.NotesStore || !window.NotesStore.takeOutbox) return 0;
  // Замок: takeOutbox забирает доски из конспектов насовсем, а записать их
  // к себе мы не сможем — пусть дождутся вкладки с новым кодом
  if (boardsStorageLocked) return 0;
  let items = [];
  try { items = await window.NotesStore.takeOutbox(); } catch (e) { return 0; }
  let n = 0;
  items.forEach(it => {
    const b = it && it.board;
    if (!b || !b.id || !Array.isArray(b.objects) || DB.boards.some(x => x.id === b.id)) return;
    b.folderId = null;
    b.recentColors = PALETTE.map(p => p.tok);
    b.colorUsage = {};
    b.imageLib = [];
    DB.boards.push(b);
    touchBoard(b);
    n++;
  });
  if (n) saveDB();
  return n;
}
// Список досок дочитан из хранилища. Облачный модуль ждёт этого перед
// импортом (cloudImportSharedBoards): вход и запрос к серверу бывают
// быстрее IndexedDB, и тогда импорт видел пустой стартовый DB — без
// карточек и следов удаления — и заводил удалённые доски заново
// новыми карточками, а слияние при записи добавляло их к настоящему списку
let resolveBoardsBootReady;
window.boardsBootReady = new Promise(r => { resolveBoardsBootReady = r; });
window.boardsAppBoot = function(){
  if (window.__boardsBooted) return;
  window.__boardsBooted = true;
  if (guestBoardSession){
    if (/^#decks\b/.test(location.hash)) listKind = 'decks';
    renderList();
    resolveBoardsBootReady();
    openBoardFromHash();
    return;
  }
  // сначала дочитываем доски из IndexedDB (и, если надо, переносим туда
  // старые), и только потом рисуем список — иначе на экране мелькнул бы
  // пустой список или устаревшее содержимое
  rebuildResume().then(() => idbLoadDB()).then(() => checkQuotaForCloudOnly()).then(() => importNotesOutbox()).then(() => {
    if (DB.sortMode && sortLabels[DB.sortMode]){
      sortMode = DB.sortMode;
      const lbl = document.getElementById('blSortLabel');
      if (lbl) lbl.textContent = sortLabels[sortMode];
    }
    loadClipboard();
    purgeExpiredTrash(true);
    if (/^#decks\b/.test(location.hash)) listKind = 'decks';   // №96
    renderList();
    resolveBoardsBootReady();
    if (window.onBoardsBooted) { try { window.onBoardsBooted(); } catch (e) { console.warn(e); } }
    // Промпт №49: если открытие ИМЕННО этой доски роняет вкладку (браузер
    // сам её перезагружает после краша), в адресе остаётся #board=<id> — и
    // код ниже тут же открыл бы её снова, получая бесконечный цикл
    // крах → перезагрузка → снова открытие той же доски → снова крах, из
    // которого обычными действиями в интерфейсе не выбраться (человек не
    // успевает даже посмотреть на список досок). sessionStorage переживает
    // такую перезагрузку (это та же вкладка) — если в прошлый раз уже
    // начинали открывать эту доску через хэш и не успели пометить это как
    // «пережито», второй раз не повторяем попытку, а просто остаёмся на
    // списке и убираем хэш из адреса
    const m = /board=([^&]+)/.exec(location.hash);
    const hb = m ? boardByRef(m[1]) : null;
    if (hb) {
      let prevAttempt = null;
      try { prevAttempt = sessionStorage.getItem(AUTO_OPEN_GUARD_KEY); } catch(e){}
      if (prevAttempt === m[1]) {
        try { sessionStorage.removeItem(AUTO_OPEN_GUARD_KEY); } catch(e){}
        location.hash = '';
      } else {
        try { sessionStorage.setItem(AUTO_OPEN_GUARD_KEY, m[1]); } catch(e){}
        openBoard(hb.id);
        // Обычное обновление страницы тоже может случиться в эти четыре
        // секунды. При штатном уходе снимаем метку, при крахе она останется.
        const clearAttempt = () => {
          clearTimeout(timer);
          window.removeEventListener('pagehide', clearAttempt);
          try {
            if (sessionStorage.getItem(AUTO_OPEN_GUARD_KEY) === m[1]){
              sessionStorage.removeItem(AUTO_OPEN_GUARD_KEY);
            }
          } catch(e){}
        };
        const timer = setTimeout(clearAttempt, 4000);
        window.addEventListener('pagehide', clearAttempt);
      }
    }
  });
};
if (!window.__hasCloudGate || guestBoardSession) window.boardsAppBoot();
// сохранение «на всякий случай» при уходе со страницы и при сворачивании
// вкладки — теперь тоже в IndexedDB (обычное сохранение и так идёт на каждое
// изменение, это лишь подстраховка)
// «Вставка и вид доски»: rememberView(true) — вид сразу в localStorage, синхронно: запись
// в IndexedDB при закрытии вкладки браузер дождаться не обязан. pagehide —
// для Safari и закрытия на телефоне, где beforeunload приходит не всегда
// ссылка «на доску» из плашки сессии ведёт на boards.html#board=<id>; если мы уже
// на списке досок, страница не перезагружается, старт приложения не срабатывает —
// без этого слушателя показывался бы просто список
// В кабинете к ученику привязаны ОБЛАЧНЫЕ id досок (boards.id в Supabase), а карточка
// в списке живёт под локальным id (b.id) с cloudBoardId — ищем по любому из двух
function boardByRef(ref){
  return DB && DB.boards ? DB.boards.find(b => !b.trashedAt && (b.id === ref || b.cloudBoardId === ref)) || null : null;
}
function openBoardFromHash(){
  if (boardActive) return;
  const m = /board=([^&]+)/.exec(location.hash);
  const b = sideBoardRef ? boardByRef(sideBoardRef) : m ? boardByRef(m[1]) : null;
  if (b) openBoard(b.id);
}
window.openBoardFromHash = openBoardFromHash;
window.addEventListener('hashchange', openBoardFromHash);
window.addEventListener('beforeunload', () => { if (B) { rememberView(true); idbSaveDB(); } });
window.addEventListener('pagehide', () => {
  if (!B) return;
  rememberView(true);
  restoreDemoExample(B.id);
});
document.addEventListener('visibilitychange', () => { if (document.hidden && B) { rememberView(true); idbSaveDB(); } });

// Кнопка комплекта доступна только при подтверждённой связи открытого вопроса.
const linkedSetButton = document.querySelector('[data-linked-set-add]');
setInterval(()=>{ if (!trainersAddBtn.disabled) { try { ttLinkedButton(linkedSetButton,trainersIframe.contentWindow,trainersOpenId); } catch(e) { linkedSetButton.hidden=true; } } },500);
linkedSetButton.addEventListener('click',async()=>{
  const target=B;
  if (!target || !boardActive || boardAccess==='view') return;
  linkedSetButton.disabled=true; trainersAddBtn.disabled=true; trainersRefreshBtn.disabled=true;
  try {
    const items=await ttLinkedItems(trainersIframe.contentWindow,trainersOpenId,trainersOpenHref);
    if (B!==target) throw Error('Исходная доска закрыта');
    const batch=crypto.randomUUID();
    await insertBoardVariant({variant:'cards',boardId:target.id,batch,group:batch,layout:'compact',items});
    showTrainersToast('Добавлено заданий: '+items.length);
  } catch(e) { showTrainersToast(e.message || 'Не удалось подготовить комплект'); }
  finally { linkedSetButton.disabled=false; trainersAddBtn.disabled=false; trainersRefreshBtn.disabled=false; }
});
