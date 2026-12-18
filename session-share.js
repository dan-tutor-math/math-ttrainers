/* ═══════════════════════════════════════════════════════════════════════
   session-share.js — «Совместный доступ» (Промпт №19): общий, не привязанный
   к конкретному тренажёру слой для лёгкой анонимной совместной сессии —
   код/ссылка, без входа по email (в отличие от совместных досок,
   boards-cloud.js, где это часть полноценной системы аккаунтов).

   Модель: при заходе на тренажёр у пользователя всегда есть «своя»
   сессия (код хранится в localStorage под конкретный тренажёр — так
   обновление страницы не начинает её заново). Кнопкой «Обновить» можно
   отбросить её и начать новую, пустую. Кто-то другой присоединяется по
   этому же коду или по ссылке вида ?s=КОД — с этого момента оба видят
   изменения друг друга в реальном времени (Supabase Realtime broadcast)
   и оба могут их вносить; последний снимок состояния также сохраняется
   в таблицу trainer_sessions — если кто-то перезайдёт/подключится позже,
   он получит актуальную картину, а не пустоту.

   Подключается на страницу ПОСЛЕ supabase-config.js и supabase-js.umd.js
   (тот же порядок, что уже используется в boards.html), но НЕ требует
   входа/authGate — работает анонимным (публичным) ключом напрямую.

   Публичный API (window.TrainerSession):
     init({ trainer, getState, applyState }) -> Promise<void>
       trainer     — слаг тренажёра ('oge8' и т.п.), только для метки записи
       getState()  — вернуть текущее «структурное» состояние тренажёра
                     (обычный JSON-объект: режим, текущее задание, список
                     добавленных заданий и т.п.) — вызывается изнутри push()
       applyState(state) — применить ПРИШЕДШЕЕ состояние к странице
                     (обновить переменные, перерисовать DOM); во время
                     этого вызова push() автоматически «глушится», так что
                     можно спокойно менять локальные переменные и дёргать
                     обычные функции рендера, не боясь эха на всю сеть
     push()        — вызвать после любого структурного изменения: заберёт
                     getState(), разошлёт остальным участникам и сохранит
     registerField(fieldId, inputEl) — включить посимвольную синхронизацию
                     одного текстового поля (например, поля ответа)
     unregisterField(fieldId)        — выключить (например, карточку убрали)
     getCode() / getShareUrl()       — код и ссылка текущей сессии
     resetSession()                  — «Обновить»: начать новую пустую сессию
     joinByCode(code)                — присоединиться к чужому коду
     mountShareButton()              — добавить стандартную плавающую кнопку
                     «Совместный доступ» с всплывающей панелью (код, ссылка,
                     копирование, «Обновить», поле для ввода чужого кода)
     broadcastEvent(name, data)      — разослать лёгкое «эфемерное» событие
                     (не сохраняется в БД, не идёт через getState/applyState) —
                     используется, например, для живой трансляции рисования на
                     доске поверх тренажёра, где полное состояние слишком
                     тяжело слать на каждую точку
     onEvent(name, cb)               — подписаться на такие события от
                     собеседника (свои собственные не приходят — фильтруются
                     по uid, как и во всех остальных каналах)
     openNewSessionTab()             — Промпт №75: новая независимая сессия
                     в новой вкладке (своя у каждой вкладки, см. ниже)
     goToSession(code)               — перейти к сессии из списка: открытая —
                     переключиться на её вкладку, закрытая — переоткрыть
     getSessionName() / renameSession(name) — имя сессии этой вкладки
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  // Общая анимация двух панелей. Этот скрипт есть и у тренажёров без меню «⋯».
  // Регистрируем её до проверки подключения: настройки работают и без совместной сессии.
  window.MathhFlyout = function (panel, trigger) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let slide;
    return function move(open, animate, finish) {
      const glass = window.MathhGlass;
      const motion = animate && !reduced.matches;
      if (!motion || glass?.mode() === 'full') {
        slide?.cancel();
        slide = null;
        if (glass?.genie) glass.genie(panel, motion ? trigger : null, open, finish);
        else finish();
        return;
      }

      // Режим эффектов можно сменить в открытой панели.
      glass?.genie(panel, null, open);
      if (!slide) {
        const menu = trigger.closest('.lg-menu');
        const gap = menu ? menu.getBoundingClientRect().left - panel.getBoundingClientRect().right : -1;
        // На узкой доске панель открывается под кнопкой. Сбоку ход ограничен зазором до меню.
        const offset = gap >= 0 ? 'translateX(' + Math.min(gap, 16) + 'px)' : 'translateY(-16px)';
        slide = panel.animate([
          { transform: offset, opacity: 0 },
          { transform: 'translate(0)', opacity: 1 }
        ], { duration: 180, easing: 'cubic-bezier(.23,1,.32,1)' });
        slide.currentTime = open ? 0 : 180;
      }
      slide.onfinish = () => { slide = null; finish(); };
      slide.playbackRate = open ? 1 : -1;
      slide.play();
    };
  };

  const cfg = window.SUPABASE_CONFIG || {};
  /* Промпт №68: ?bdgen=1 — страницу открыла доска в невидимом кадре, чтобы
     сделать «ещё такое же задание» (boards-core.js, genFrame). Такому кадру
     совместная сессия не нужна и вредна: у учителя с открытой сессией кадр
     при старте записал бы в trainer_sessions свой слаг и разослал бы своё
     задание ученику. Поэтому — та же пустышка, что и без настроек Supabase */
  const BD_GEN = /[?&]bdgen=1(&|$)/.test(location.search);
  /* Промпт №11 нового списка: и вообще любой кадр нашего же сайта, кроме
     сцены ученика. Главный случай — панель тренажёров на доске: тренажёр в
     ней открыт кадром, и он подключался к сессии как ещё один «учитель» —
     переписывал в базе страницу группы на свою, слал свой размер окна и
     свои снимки. Ученик, смотревший доску, уезжал на этот тренажёр, а сцена
     сжималась до размера панели. Карточки «+» глушит trainer-multi.js,
     кадр «ещё такое же» — BD_GEN, этот случай — здесь. Кадр на чужом сайте
     (страницу тренажёра встроили куда-то) — обычная страница: туда наш
     родитель не заглянет, и мешать там некому */
  let OWN_FRAME = false;
  try {
    OWN_FRAME = window.top !== window.self && window.name !== 'tsStageFrame'
      && window.parent.location.origin === location.origin;
  } catch (e) { OWN_FRAME = false; }
  if (BD_GEN || OWN_FRAME || !cfg.url || !cfg.anonKey || !window.supabase) {
    if (!BD_GEN && !OWN_FRAME) console.warn('[session-share] SUPABASE_CONFIG или supabase-js не подключены — совместный доступ недоступен на этой странице.');
    window.TrainerSession = {
      init: async () => {}, push(){}, registerField(){}, unregisterField(){}, unregisterFieldsWithPrefix(){}, mountShareButton(){},
      broadcastEvent(){}, onEvent(){}, getCode(){ return null; }, getShareUrl(){ return ''; },
      resetSession: async () => {}, joinByCode: async () => ({ ok: false, reason: 'unavailable' }), isLeader(){ return true; },
      navigateTo: async (urlOrSlug) => { try { location.href = /^[a-z0-9_]+$/i.test(urlOrSlug) && !urlOrSlug.includes('.') ? urlOrSlug + '.html' : urlOrSlug; } catch (e) {} },
      guardStudentAction(action, fn){ return fn; }, studentRestricted(){ return false; }, flashRestrictedHint(){},
      getConnState(){ return 'online'; },
      getPermissions(){ return { switchTask: true, refreshOne: true, refreshAll: true, showSolution: true, deleteTask: true, board: true }; },
      setPermission(){}, onPermissionsChange(){},
      getAutosaveHistory(){ return true; }, setAutosaveHistory(){}, onAutosaveHistoryChange(){},
      registerHistoryUI(){}, notifyHistoryChanged(){},
      isStageFrame(){ return false; }, stageFocus(){},
      hasViewers(){ return false; }, holdStageReady(){}, releaseStageReady(){}, socketBacklog(){ return 0; },
      mirrorActions(){}, kickDevice(){}, leaveSession(){}, studentDevices(){ return []; },
      reloadStudent(){}, reloadOwnPage(){ try { location.reload(); } catch (e) {} },
      openNewSessionTab(){ return null; }, goToSession(){}, getSessionName(){ return ''; }, renameSession(){}, endSession: async () => false,
      isShared(){ return false; },
    };
    return;
  }
  /* ═══ Промпт №37: убираем ограничитель, а не обходим его ═══
     Настоящая причина «сообщение просто не дошло» оказалась не на сервере, а
     в самой библиотеке: у supabase-js есть СВОЙ ограничитель, по умолчанию 10
     сообщений в секунду, и всё сверх него он молча выбрасывает, отвечая
     «rate limited». Живая трансляция штрихов одна даёт больше двадцати — вот
     штрихи, нажатия «Проверить» и стирание и пропадали.
     Раньше я пробовал подстроиться под этот предел собственной очередью — от
     неё только росли задержки, а на живом сервере она же и убила штрихи.
     Поэтому просто поднимаем предел до 100 в секунду. Нам нужно от силы 40
     (штрихи 25 мс + перемещение + снимки), так что запас двойной, а до квот
     самого Supabase отсюда как до луны. */
  /* Промпт №11 нового списка: живучесть на скачущем интернете и VPN.
     По умолчанию библиотека проверяет сокет раз в 30 секунд — столько и
     длилась «тишина», когда связь уже умерла (сменился IP после VPN, моргнул
     Wi-Fi), а по виду всё на месте. Проверка раз в 10 секунд замечает
     смерть сокета втрое быстрее, и библиотека сама переподключается.
     worker — проверки идут из фонового потока: у ученика вкладка с уроком
     часто в фоне (рядом звонок), а браузер душит таймеры фоновых вкладок,
     и сервер закрывал канал «за молчание». heartbeatCallback — о смерти
     сокета узнаём сразу и показываем это в панели, не дожидаясь статуса
     канала. */
  const SB = window.supabase.createClient(cfg.url, cfg.anonKey, {
    // Промпт №11 нового списка (доска учителя): на странице досок у учителя
    // есть вход по email (boards-cloud.js, свой клиент). Совместной сессии
    // вход не нужен — она анонимная, — а второй клиент с настройками по
    // умолчанию подхватил бы тот же сохранённый вход и стал бы сам его
    // обновлять наперегонки с первым: одноразовый ключ обновления сгорает у
    // одного, и учителя выкидывает из аккаунта. Поэтому здесь вход не
    // читаем, не храним и не обновляем
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'ts-session-share-anon' },
    realtime: {
      params: { eventsPerSecond: 100 },
      heartbeatIntervalMs: 10000,
      worker: typeof Worker !== 'undefined',
      heartbeatCallback: (status) => { try { onSocketHeartbeat(status); } catch (e) {} },
    },
  });
  // без связи сообщения не копятся в очередях библиотеки (supabase-config.js)
  if (window.rtGuard) window.rtGuard(SB);

  // код читается «безопасным для устной диктовки» алфавитом — без 0/O/1/I/L,
  // чтобы не путать при звонке (см. комментарий в trainer_sessions.sql)
  const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  function generateCode(len) {
    len = len || 8;
    let s = '';
    const arr = new Uint32Array(len);
    (window.crypto || window.msCrypto).getRandomValues(arr);
    for (let i = 0; i < len; i++) s += CODE_ALPHABET[arr[i] % CODE_ALPHABET.length];
    return s;
  }

  /* ═══ Промпт №75: несколько независимых сессий в одном браузере ═══
     Учитель ведёт параллельные занятия с одного компьютера: Ваня в одной
     вкладке, Петя в другой. Раньше код сессии был один на весь браузер
     (trainerSession:global), и вторая вкладка просто подключалась к той же
     сессии, а «Начать новую» в ней перебивала код первой.
     Теперь код и роль живут ВО ВКЛАДКЕ (sessionStorage). Браузер держит это
     хранилище за вкладкой, пока она открыта: переходы между страницами
     сайта (ОГЭ → ЕГЭ → основы → доски и обратно) и перезагрузка его не
     сбрасывают — поэтому сессия держится на любых переходах, как и раньше,
     и при этом не видна соседней вкладке. Общий ключ trainerSession:global
     остался: по нему вкладка, у которой своей сессии ещё нет, продолжает
     последнюю (если та не открыта в другой вкладке), а ученик, открывший
     сайт сам, возвращается на сцену учителя. */
  const TAB_CODE_KEY = 'tsTab:code';
  const TAB_ROLE_KEY = 'tsTab:role';
  // «семья» вкладок: те, что открыты нашими кнопками друг из друга. Только
  // в пределах семьи браузер даёт переключиться на вкладку по её имени
  // окна — по этой метке решаем, пробовать ли переключение (см. goToSession)
  const TAB_GROUP_KEY = 'tsTab:group';
  // время ухода прошлой страницы ЭТОЙ вкладки (см. pagehide ниже)
  const TAB_LEFT_KEY = 'tsTab:leftAt';
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  function ssDel(k) { try { sessionStorage.removeItem(k); } catch (e) {} }

  // ?tsnew=КОД — вкладку открыла кнопка «Новая сессия», ?tsresume=КОД —
  // строка списка сессий (переоткрыть закрытую). Разбираем сразу при
  // загрузке: браузер копирует в открытую так вкладку хранилище той, что её
  // открыла (код, роль, номер участника), и их надо заменить раньше, чем
  // кто-то успеет их прочитать — подборка, номер участника чуть ниже
  let TAB_NEW_CODE = null, TAB_RESUME_CODE = null;
  (function takeTabParams() {
    let u;
    try { u = new URL(location.href); } catch (e) { return; }
    const n = u.searchParams.get('tsnew'), r = u.searchParams.get('tsresume');
    if (!n && !r) return;
    const clean = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16) || null;
    TAB_NEW_CODE = clean(n);
    TAB_RESUME_CODE = TAB_NEW_CODE ? null : clean(r);
    // метку из адреса убираем: перезагрузка такой вкладки — это уже обычная
    // перезагрузка своей сессии, а не «создать ещё одну»
    u.searchParams.delete('tsnew'); u.searchParams.delete('tsresume');
    try { history.replaceState(history.state, '', u.toString()); } catch (e) {}
    const c = TAB_NEW_CODE || TAB_RESUME_CODE;
    if (!c) return;
    ssSet(TAB_CODE_KEY, c);
    ssSet(TAB_ROLE_KEY, 'leader');
    ssDel(TAB_LEFT_KEY);
    ssDel('tsClientId'); // номер участника — свой, а не скопированный у соседней вкладки
  })();
  if (!ssGet(TAB_GROUP_KEY)) ssSet(TAB_GROUP_KEY, generateCode(10));

  function myClientId() {
    let id = sessionStorage.getItem('tsClientId');
    if (!id) { id = generateCode(12); sessionStorage.setItem('tsClientId', id); }
    return id;
  }

  let trainerSlug = null;
  let code = null;
  let channel = null;
  let getStateCb = () => ({});
  let applyStateCb = () => {};
  let applyingRemote = false;
  let saveTimer = null;
  const fields = new Map(); // fieldId -> {el, onInput}
  const eventListeners = new Map(); // name -> Set<cb>
  // let, а не const: вкладка-дубль получает новый номер (см. freshTabIdentity)
  let CLIENT_ID = myClientId();
  // На сцене группы вместо публичного кода используется локальная метка.
  // Адрес личного канала приходит из допуска, в URL и снимке его нет.
  const lessonAlias = urlJoinCode();
  const personal = /^GROUP[A-F0-9]{11}$/.test(lessonAlias || '') && window.name === 'tsStageFrame';
  const ticket = personal && ssGet('mathh:ticket:' + lessonAlias);
  const links = new Map();
  const safeRequests = new Set(['hb','bye','bd_hello','bd_need','bd_need_chunks','bd_vsize','board_notes_v1']);
  function sendPersonal(data){
    if (!personal || !channel || stageRetired || applyingRemote || mirrorReplay || mirrorApplying) return;
    if(!data.board){
      const state=getStateCb() || {};
      const selection=state.picked ?? state.pick;
      if(data.event && Array.isArray(selection)) data={...data,value:selection.map(i=>Number(i)+1).join(', ')};
      data={...data,taskTag:taskTag()};
    }
    channel.send({ type:'broadcast', event:'answer', payload:{ ...data, page:trainerSlug } });
  }
  function answerNotice(value, label='Ответ учителя'){
    if (!personal || !document.body || !value) return;
    let el = byId('lessonTeacherAnswer');
    if (!el) {
      el = document.createElement('div');
      el.id = 'lessonTeacherAnswer';
      el.setAttribute('role','status');
      el.style.cssText = 'position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:2147483640;padding:10px 18px;font:600 16px var(--font-ui,system-ui);background:var(--card,#fff);color:var(--pencil,#222);border-radius:16px;box-shadow:0 4px 24px #0003;max-width:80%;overflow-wrap:anywhere;pointer-events:none';
      document.body.append(el);
    }
    el.textContent = label + ' · ' + String(value).slice(0,240);
    clearTimeout(el.timer);
    el.timer = setTimeout(()=>el.remove(),8000);
  }
  // Никакие поля, клики и снимки ученика не пересылаются другим участникам.
  function lessonLinks(people, receive) {
    if (!isLeaderFlag || personal) return;
    const keep = new Set(people.map(p=>p.ticket));
    for (const [id, link] of links) {
      if (keep.has(id) && !['closed','errored'].includes(link.ch.state)) continue;
      links.delete(id);
      if (link.uid) forgetPeer(link.uid);
      if (!keep.has(id)) link.ch.send({type:'broadcast',event:'ev',payload:{uid:CLIENT_ID,name:'lesson_closed',data:{}}});
      SB.removeChannel(link.ch);
    }
    for (const member of people) {
      if (!member.ticket || links.has(member.ticket)) continue;
      const ch = SB.channel('lesson:' + member.ticket, {config:{private:true}});
      const link = {ch, uid:null, member};
      links.set(member.ticket,link);
      const current = () => links.get(member.ticket)===link && isLeaderFlag;
      ch.on('broadcast',{event:'answer'},({payload:d})=>{
        if (!current() || d?.page!==trainerSlug) return;
        // Личный ответ с доски проверяем по устройству из допуска к уроку.
        if (d.board ? window.BoardSessionNotes?.acceptsAnswer(link.uid,d.lease) : d.taskTag===taskTag()) receive(member,d);
      }).on('broadcast',{event:'sync_request'},()=>{
        if (current()) pushFull();
      }).on('broadcast',{event:'ev'},({payload:p})=>{
        if (!current() || !p?.uid || !safeRequests.has(p.name)) return;
        link.uid = p.uid;
        if (p.name==='bye') { forgetPeer(p.uid); return; }
        touchPeer(p.uid,{leader:false,stage:true,dv:p.data?.dv});
        const peer=peers.get(p.uid);
        if(peer) peer.name=member.name;
        if (p.name==='hb') {
          if (p.data?.ask) { sendHeartbeat(false); pushFull(); }
          return;
        }
        eventListeners.get(p.name)?.forEach(f=>f(p.data,p.uid));
      }).subscribe(status=>{
        if (!current() || status!=='SUBSCRIBED') return;
        sendHeartbeat(true);
        pushFull();
      });
    }
  }
  // Старый код в групповом уроке даёт только разовый вход в приёмную.
  // В доступной по коду строке нет ни постоянного адреса, ни заданий.
  function lessonGate(){
    return isLeaderFlag && code && ssGet('mathh:gate:'+code);
  }
  function guardLesson(invite){
    if (!isLeaderFlag || !code || !invite || invite===lessonGate()) return;
    ssSet('mathh:gate:'+code,invite);
    push();
    upsertState(code,trainerSlug,{__lessonGate:invite});
  }
  function sendToClass(msg) {
    if (!links.size || !isLeaderFlag) return;
    for (const {ch} of links.values()) {
      if (ch.state && ch.state!=='joined') continue;
      let packet = msg;
      if (msg.payload?.name==='navigate') {
        const url = new URL(msg.payload.data.url,location.href);
        url.searchParams.delete('s');
        packet = {...msg,payload:{...msg.payload,data:{url:url.href}}};
      }
      if (['session_end','kick','reload','student_label'].includes(msg.payload?.name)) continue;
      try { ch.send(packet); } catch {}
    }
  }
  function localTask(){
    const s = getStateCb() || {};
    const t = s.curTask || s.task || s.P || s.cards?.[0]?.task;
    return JSON.stringify([trainerSlug,s.curMode,s.egePid,s.n,t]).slice(0,10000);
  }
  function taskTag(){
    const text=localTask();
    let hash=0;
    for(let i=0;i<text.length;i++) hash=(Math.imul(hash,31)+text.charCodeAt(i))|0;
    return hash;
  }
  const ownFields = new Map();
  function privateDraft(id,el){
    const value = el.value;
    ownFields.set(id,{task:localTask(),value});
    sendPersonal({field:id,value:value.slice(0,2048)});
  }
  function receiveField(id,el,value) {
    if (personal) {
      const own = ownFields.get(id);
      if (own && own.task===localTask() && !el.disabled) {
        if (value && value!==el.value) answerNotice(value);
        el.value=own.value;
        return;
      }
    }
    el.value=value;
  }


  // ── Промпт №23: права ученика и переключатель автосохранения истории —
  // общие для ЛЮБОГО тренажёра (не завязаны на конкретную структуру getState
  // тренажёра), поэтому живут прямо здесь и всегда входят в fullState() под
  // отдельными ключами __permissions/__autosaveHistory, независимо от того,
  // умеет ли конкретный tsGetState() что-то о них знать
  const DEFAULT_PERMISSIONS = { switchTask: true, refreshOne: true, refreshAll: true, showSolution: true, deleteTask: true, board: true };
  let permissions = Object.assign({}, DEFAULT_PERMISSIONS);
  let permissionsChangeCb = null;
  let autosaveHistory = true; // по умолчанию включено — история пишется, пока явно не выключат
  let autosaveChangeCb = null;

  function getPermissions() { return Object.assign({}, permissions); }
  function setPermission(key, val) {
    // менять права может только «главный» (Учитель) — у присоединившегося
    // эта функция просто не должна вызываться из UI (см. mountShareButton),
    // но на всякий случай подстраховываемся и здесь
    if (!isLeaderFlag) return;
    permissions = Object.assign({}, permissions, { [key]: !!val });
    if (permissionsChangeCb) { try { permissionsChangeCb(getPermissions()); } catch (e) {} }
    push();
  }
  function onPermissionsChange(cb) { permissionsChangeCb = cb; }

  function getAutosaveHistory() { return autosaveHistory; }
  function setAutosaveHistory(val) {
    autosaveHistory = !!val;
    if (autosaveChangeCb) { try { autosaveChangeCb(autosaveHistory); } catch (e) {} }
    push();
  }
  function onAutosaveHistoryChange(cb) { autosaveChangeCb = cb; }

  /* ═══ Промпт №25/№30: права присоединившегося — общая проверка для ЛЮБОЙ
     страницы платформы (раньше это жило отдельной копией внутри каждого
     тренажёра — oge8.html, oge12.html; теперь одна реализация здесь, чтобы
     работало одинаково и на index.html, и на любом тренажёре без интеграции
     вручную). 'switchTask' — переключение типа/задания внутри тренажёра,
     'navigate' — уход со страницы вообще (на другой тренажёр или на
     главную): оба всегда только у «главного» (Учителя), без исключений и
     без переключателя в панели — иначе присоединившийся может сам сбить
     синхронизацию всей группы. */
  function studentRestricted(action) {
    if (isLeaderFlag) return false;
    // Промпт №11 нового списка: сцена сама повторяет у ученика то, что открыл
    // учитель (калькулятор, колонку «+», доску) — это не действие ученика
    if (mirrorApplying) return false;
    // Промпт №31: 'boardPan' — перемещение/масштаб доски и прокрутка
    // страницы. Тоже всегда только у главного: если ученик уедет по доске
    // сам, учитель будет писать в одном месте, а ученик смотреть в другое.
    if (personal && ['refreshOne','refreshAll','deleteTask','switchTask','navigate','boardPan'].includes(action)) return true;
    if (action === 'switchTask' || action === 'navigate' || action === 'boardPan') return true;
    return !!permissions && permissions[action] === false;
  }
  let restrictedHintTimer = null;
  let restrictedHintStyleInjected = false;
  function ensureRestrictedHintStyle() {
    if (restrictedHintStyleInjected) return;
    restrictedHintStyleInjected = true;
    try {
      const style = document.createElement('style');
      style.textContent = `#tsRestrictedHint{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);
        z-index:9999;background:var(--glass-strong,rgba(30,30,30,.85));backdrop-filter:blur(20px) saturate(160%);
        -webkit-backdrop-filter:blur(20px) saturate(160%);border:1px solid var(--glass-border,rgba(255,255,255,.2));
        border-radius:12px;padding:9px 16px;font-size:12.5px;color:var(--pencil,#fff);
        box-shadow:var(--shadow,0 4px 20px rgba(0,0,0,.35));opacity:0;transition:opacity .2s;pointer-events:none;
        font-family:system-ui,-apple-system,sans-serif;}`;
      document.head.appendChild(style);
    } catch (e) {}
  }
  function flashRestrictedHint() {
    try {
      ensureRestrictedHintStyle();
      let el = document.getElementById('tsRestrictedHint');
      if (!el) {
        el = document.createElement('div');
        el.id = 'tsRestrictedHint';
        el.textContent = 'Учитель ограничил это действие';
        document.body.appendChild(el);
      }
      clearTimeout(restrictedHintTimer);
      el.style.opacity = '1';
      restrictedHintTimer = setTimeout(() => { el.style.opacity = '0'; }, 1400);
    } catch (e) {}
  }
  // оборачивает обработчик клика: если действие ограничено для
  // присоединившегося — просто показываем подсказку и ничего не делаем;
  // иначе выполняем как обычно. Используется как для внутритренажёрных
  // действий ('switchTask'), так и для любых ссылок/кнопок перехода между
  // страницами платформы ('navigate') — на index.html в том числе.
  function guardStudentAction(action, fn) {
    return function (...args) {
      if (studentRestricted(action)) { flashRestrictedHint(); return; }
      return fn.apply(this, args);
    };
  }

  // ── «История/конспект урока» сама по себе устроена по-разному в каждом
  // тренажёре (нужно знать структуру его DOM, чтобы делать снимки) — поэтому
  // здесь только слот регистрации: конкретный тренажёр (см. lesson-history.js)
  // подставляет сюда getCount()/onDownload(), а панель «Совместный доступ»
  // просто их вызывает, не зная деталей ──
  let historyUI = null; // { getCount(), onDownload() }
  function registerHistoryUI(api) { historyUI = api; if (uiEls) renderPanel(); }
  // вызывается снаружи (lesson-history.js) при каждом новом снимке — обновляет
  // счётчик «История: N снимков» в уже открытой панели, не дожидаясь её
  // повторного открытия
  function notifyHistoryChanged() { if (uiEls) renderPanel(); }

  // ── тема оформления сайта — тоже общая для любого тренажёра вещь: сама
  // применяем data-theme/localStorage, не дожидаясь, пока конкретный
  // tsApplyState() тренажёра об этом узнает ──
  // тема учителя — последняя, что пришла от него (см. followerThemeTick)
  let leaderTheme = null;
  // Тему сменили в другой вкладке или страница вернулась кнопкой «Назад»
  // из кэша браузера (на телефоне так почти всегда) — скрипт в <head> тогда
  // не выполняется заново, и страница оставалась в старой теме. Ученик
  // держит тему учителя (followerThemeTick), его не трогаем
  function syncLocalTheme() {
    if (IN_STAGE || (!isLeaderFlag && code) || window.mathhLinkedAppearance || window.MathhThemeProfile) return;
    let t = null;
    try { t = localStorage.getItem('theme'); } catch (e) {}
    if (t === 'dark' || t === 'light') applyRemoteTheme(t);
  }
  window.addEventListener('pageshow', e => { if (e.persisted) syncLocalTheme(); });
  window.addEventListener('storage', e => { if (e.key === 'theme') syncLocalTheme(); });
  function applyRemoteTheme(theme) {
    if (!theme || window.mathhLinkedAppearance) return;
    try {
      if (document.documentElement.getAttribute('data-theme') === theme) return;
      document.documentElement.setAttribute('data-theme', theme);
      // Тема открытого занятия и его просмотра действует внутри этой вкладки.
      if (!window.__boardViewer && !window.MathhThemeProfile && !IN_STAGE) localStorage.setItem('theme', theme);
      const btn = document.getElementById('themeToggle');
      if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
    } catch (e) {}
  }

  // Промпт №30: раньше код сессии хранился ОТДЕЛЬНО под каждый тренажёр
  // ('trainerSession:oge8', 'trainerSession:oge12', ...) — из-за этого переход
  // на другой тренажёр незаметно заводил учителю совсем другой, новый код, и
  // сессия «терялась». Теперь код один на всю платформу, под общим ключом —
  // переход между тренажёрами (и обычная перезагрузка страницы) больше не
  // сбрасывает его. Старые ключи ниже читаются один раз как аварийный
  // источник (чтобы уже открытая сессия не потерялась при обновлении сайта).
  const GLOBAL_CODE_KEY = 'trainerSession:global';
  function storageKey() { return GLOBAL_CODE_KEY; }

  function readStoredCode() {
    try {
      const own = localStorage.getItem(GLOBAL_CODE_KEY);
      if (own) return own;
      // миграция со старой, посттренажёрной схемы хранения — берём первый
      // найденный код от старой версии платформы, если общий ещё не заведён
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        // роль и «последний введённый код» — тоже trainerSession:…, но не код
        // сессии: без этой проверки ученик, у которого завершили сессию (общий
        // ключ стёрт, а роль ещё лежит), получил бы «кодом» слово follower
        if (k && k.indexOf('trainerSession:') === 0 && k !== GLOBAL_CODE_KEY
            && k !== 'trainerSession:global:role' && k !== 'trainerSession:lastJoinCode') {
          const v = localStorage.getItem(k);
          if (v) return v;
        }
      }
      return null;
    } catch (e) { return null; }
  }
  // Промпт №75: код — и во вкладку (главное: по нему живёт эта вкладка), и в
  // общий ключ (по нему новая вкладка без своей сессии продолжит последнюю)
  function storeCode(c) {
    if (personal) return;
    ssSet(TAB_CODE_KEY, c);
    try { localStorage.setItem(GLOBAL_CODE_KEY, c); } catch (e) {}
  }
  // последний код, который вводили в поле «Подключиться по коду» — не сам
  // код активной сессии (он в GLOBAL_CODE_KEY), а просто чтобы после
  // перезагрузки/потери связи не пришлось вспоминать код заново: как
  // договорились, в худшем случае достаточно нажать «Подключиться» ещё раз
  // с тем же кодом — а он уже будет стоять в поле.
  const LAST_JOIN_KEY = 'trainerSession:lastJoinCode';
  function readLastJoinCode() { try { return localStorage.getItem(LAST_JOIN_KEY) || ''; } catch (e) { return ''; } }
  function storeLastJoinCode(c) { try { localStorage.setItem(LAST_JOIN_KEY, c); } catch (e) {} }

  // Промпт №30: код теперь один на всю платформу и переживает переход между
  // тренажёрами и перезагрузку — но роль («главный»/«присоединившийся») тоже
  // нужно помнить отдельно от кода. Без этого ученик, чей браузер просто
  // открыл какую-то страницу платформы БЕЗ ?s= в адресе (например, вручную
  // набрал адрес, или вернулся на главную не по ссылке учителя), был бы по
  // старой логике объявлен «главным» для уже сохранённого у него общего
  // кода — и мог бы своей перезаписью строки в БД увести всю группу «туда,
  // где сейчас он», хотя реально сессией управляет учитель на другом
  // устройстве. Роль фиксируется один раз — при создании своего кода
  // («главный») или при подключении по чужому коду/ссылке
  // («присоединившийся») — и дальше читается на каждой обычной загрузке
  // страницы без ?s=, вместо того чтобы каждый раз считать себя главным.
  const ROLE_KEY = 'trainerSession:global:role';
  function readStoredRole() { try { return localStorage.getItem(ROLE_KEY); } catch (e) { return null; } }
  function storeRole(role) {
    if (personal) return;
    ssSet(TAB_ROLE_KEY, role);
    try { localStorage.setItem(ROLE_KEY, role); } catch (e) {}
  }

  function urlJoinCode() {
    try {
      const p = new URLSearchParams(location.search);
      return cleanJoinCode(p.get('s')) || null;
    } catch (e) { return null; }
  }
  // Промпт №21 нового списка: код из ссылки и из поля «Подключиться» — одной
  // меркой. Код диктуют голосом и пересылают в мессенджерах: туда попадают
  // пробелы, дефисы, точка в конце предложения, а иногда в поле кода
  // вставляют всю ссылку целиком. В самом коде только буквы и цифры
  function cleanJoinCode(raw) {
    let s = String(raw || '').trim();
    const m = s.match(/[?&]s=([^&#\s]+)/i);
    if (m) { try { s = decodeURIComponent(m[1]); } catch (e) { s = m[1]; } }
    return s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
  }

  /* ═══ Промпт №21 нового списка: ссылка-приглашение ═══
     Раньше переход по ссылке сразу уводил на сцену, а если код не подходил
     (опечатка, учитель сменил код, урок закончился) — молча возвращал на
     обычную страницу со СВОЕЙ новой сессией. Снаружи это выглядело как
     «ссылка ничего не делает»: ни подключения, ни объяснения.
     Теперь ссылка сначала проверяет код и спрашивает: «Подключиться к
     сессии?» с названием того, что открыто у учителя. Завершённое занятие и
     неверный код — понятной надписью, с полем, куда можно ввести код
     вручную. Вход в аккаунт для этого не нужен ни на тренажёрах, ни на
     досках: сессия анонимная (см. createClient выше), а доски по ссылке
     открываются просмотром без экрана входа (window.__boardViewer). */
  // Не спрашивать вовсе — внутренний ключ для тестов, как tsStage:direct;
  // кнопки нет. Имя нарочно не «trainerSession:…» (см. readStoredCode)
  const INVITE_AUTO_KEY = 'tsInvite:auto';
  // sessionStorage: к какому коду в этой вкладке уже согласились подключиться.
  // Нужен страницам, на которые подключение уводит само (группа на другом
  // тренажёре, переход учителя у ученика без сцены): у них в адресе тот же
  // ?s=, и второй раз спрашивать незачем
  const INVITE_OK_KEY = 'tsInvite:ok';
  function inviteAutoOn() { try { return localStorage.getItem(INVITE_AUTO_KEY) === '1'; } catch (e) { return false; } }
  // ask — показать окно; join — подключать, как раньше; own — это сессия
  // самого учителя в этой же вкладке
  function inviteDecision(c) {
    if (IN_ANY_FRAME || inviteAutoOn()) return 'join';
    const tabCode = ssGet(TAB_CODE_KEY), tabRole = ssGet(TAB_ROLE_KEY);
    if (tabCode === c && tabRole === 'follower') return 'join';
    if (ssGet(INVITE_OK_KEY) === c) return 'join';
    if (tabCode === c && (tabRole || 'leader') === 'leader') return 'own';
    return 'ask';
  }
  function urlWithoutJoin() {
    const u = new URL(location.href);
    u.searchParams.delete('s');
    return u.toString();
  }
  function dropJoinParam() {
    try { history.replaceState(history.state, '', urlWithoutJoin()); } catch (e) {}
  }
  // что открыто у учителя — для окна у пришедшего по ссылке. Доски
  // подставляют название открытой доски сами (board-stage.js)
  function inviteTitleHere() {
    try {
      if (typeof window.__tsInviteTitle === 'function') {
        const t = window.__tsInviteTitle();
        if (t) return String(t).slice(0, 140);
      }
    } catch (e) {}
    try { return baseTitle(); } catch (e) { return document.title || ''; }
  }
  // строка сессии — с признаком «не дочитали» (сеть), а не только null:
  // окну надо отличать «такого кода нет» от «не смогли спросить»
  async function fetchRowChecked(c) {
    try {
      const { data, error } = await SB.from('trainer_sessions').select('code, state, trainer').eq('code', c).maybeSingle();
      if (error) return { row: null, failed: true };
      return { row: data || null, failed: false };
    } catch (e) { return { row: null, failed: true }; }
  }
  // название страницы по её слагу. В строке сессии его пишет учитель
  // (__title), но строка бывает старой — от версии без этого поля; тогда
  // берём заголовок самой страницы: он и так есть у каждой, отдельная
  // таблица названий разошлась бы с ними при первой же правке
  async function pageTitleOf(slug) {
    if (!slug || !/^[a-z0-9_]+$/i.test(slug)) return '';
    if (slug === trainerSlug) return document.title || '';
    try {
      const r = await fetch(new URL(slug + '.html', location.href).toString(), { credentials: 'same-origin' });
      if (!r.ok) return '';
      const m = (await r.text()).match(/<title>([^<]*)<\/title>/i);
      if (!m) return '';
      return (new DOMParser().parseFromString(m[1], 'text/html').documentElement.textContent || '').trim();
    } catch (e) { return ''; }
  }
  async function titleForRow(row) {
    const slug = row.trainer || '', st = row.state || {};
    // заголовок главной — название сайта, ученику он ничего не скажет
    if (slug === 'index') return 'Главная страница тренажёров';
    // снимок с другой страницы (учитель уже ушёл, строка ещё не догнала) —
    // его название было бы чужим
    if (st.__title && (!st.__trainer || st.__trainer === slug)) return String(st.__title).slice(0, 140);
    if (slug === 'boards') return 'Доски';
    return pageTitleOf(slug);
  }
  async function inspectInvite(c) {
    // «учитель на связи?» — параллельно с базой: для живой сессии без
    // строки (см. probeLiveSession) это единственный ответ, а для обычной —
    // подсказка в окне, что экран появится, когда учитель вернётся
    // 6 с, а не 2,5, как у probeLeader в init(): здесь сокет холодный —
    // страница только открылась, и подключение к серверу плюс вход в канал
    // на живом сайте сами съедают пару секунд (проверено: с 2,5 с окно у
    // ученика писало «учитель не на связи» при учителе на месте)
    const live = probeLeader(c, 6000);
    let res = await fetchRowChecked(c);
    if (!res.failed && !res.row) {
      for (const delay of JOIN_RETRY_DELAYS_MS) {
        await new Promise(r => setTimeout(r, delay));
        res = await fetchRowChecked(c);
        if (res.failed || res.row) break;
      }
    }
    if (res.row && res.row.state && res.row.state.__ended) return { kind: 'ended', live };
    if (res.row) return { kind: 'ok', title: await titleForRow(res.row), live };
    // строки нет — ответ даёт только канал. Ждём его не все 6 с: код с
    // опечаткой не должен держать «Проверяем ссылку…» так долго
    const quick = await Promise.race([live, new Promise(r => setTimeout(() => r(false), 4000))]);
    if (quick) return { kind: 'ok', title: '', live: Promise.resolve(true) };
    return { kind: (res.failed || navigator.onLine === false) ? 'error' : 'not_found', live };
  }

  // Окно приглашения. Обещание выполняется кодом, к которому согласились
  // подключиться; «Отмена» перезагружает страницу без ?s=, и обещание так и
  // не выполняется — дальше страница грузится заново обычной. Именно
  // перезагрузка, а не «продолжить тут»: доски по ссылке открыты просмотром
  // без движка (window.__boardViewer), продолжить их обычными нельзя
  function inviteFlow(c) {
    return new Promise((resolve) => {
      const ui = inviteUi();
      let token = 0, current = c, probing = Promise.resolve();
      const finish = async (k) => {
        ssSet(INVITE_OK_KEY, k);
        storeLastJoinCode(k);
        ui.busy();
        // проба «учитель на связи?» держит свой канал с тем же именем, а
        // supabase-js на повторный channel() с тем же именем отдаёт уже
        // открытый. Подключись мы прямо сейчас на этой же странице — проба,
        // закрываясь, сняла бы и наш канал. На сцену уходим другой
        // страницей, там ждать нечего
        if (!canEnterStage()) await probing;
        ui.close();
        resolve({ code: k });
      };
      async function check(k, typed) {
        const my = ++token;
        current = k;
        ui.render('checking', { code: k });
        const info = await inspectInvite(k);
        probing = info.live || Promise.resolve();
        if (my !== token) return;
        // код набрали руками и нажали «Подключиться» — второй раз не спрашиваем
        if (info.kind === 'ok' && typed) { finish(k); return; }
        ui.render(info.kind, { code: k, title: info.title });
        if (info.kind === 'ok') info.live.then((on) => { if (my === token && !on) ui.teacherAway(); });
      }
      ui.bind({
        join: () => finish(current),
        cancel: () => { ui.busy(); location.replace(urlWithoutJoin()); },
        home: () => { ui.busy(); location.href = new URL('index.html', location.href).toString(); },
        retry: () => check(current, false),
        typed: (raw) => { const k = cleanJoinCode(raw); if (!k) return false; check(k, true); return true; },
      });
      check(c, false);
    });
  }

  function inviteUi() {
    const st = document.createElement('style');
    st.textContent = `
      #tsInvite{position:fixed;inset:0;z-index:100002;display:flex;align-items:center;justify-content:center;
        padding:16px;box-sizing:border-box;background:rgba(20,22,26,.46);
        backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);font-family:var(--font-ui,system-ui,-apple-system,sans-serif);}
      #tsInvite .ts-inv-card{max-width:400px;width:100%;box-sizing:border-box;text-align:center;padding:26px 22px 18px;
        border-radius:20px;background:var(--glass-strong,#fff);border:1px solid var(--glass-border,rgba(0,0,0,.1));
        box-shadow:var(--shadow,0 12px 40px rgba(0,0,0,.25));color:var(--pencil,#1f2126);
        backdrop-filter:blur(24px) saturate(170%);-webkit-backdrop-filter:blur(24px) saturate(170%);
        max-height:calc(100vh - 32px);overflow-y:auto;}
      #tsInvite .ts-inv-icon{font-size:34px;line-height:1;margin-bottom:10px;}
      #tsInvite .ts-inv-spin{width:30px;height:30px;margin:2px auto 12px;border-radius:50%;
        border:3px solid var(--glass-border,rgba(0,0,0,.12));border-top-color:var(--ink,#2f6fed);animation:tsInvSpin .8s linear infinite;}
      @keyframes tsInvSpin{to{transform:rotate(360deg)}}
      #tsInvite h2{margin:0 0 8px;font-size:21px;font-weight:700;line-height:1.25;}
      #tsInvite .ts-inv-name{margin:0 0 10px;padding:10px 12px;border-radius:12px;font-size:16px;font-weight:600;line-height:1.35;
        background:var(--glass,rgba(0,0,0,.04));border:1px solid var(--glass-border,rgba(0,0,0,.08));overflow-wrap:anywhere;}
      #tsInvite p{margin:0 0 16px;font-size:14.5px;color:var(--muted-2,#6b7280);line-height:1.45;}
      #tsInvite .ts-inv-code-val{font-weight:700;letter-spacing:.05em;color:var(--pencil,#1f2126);white-space:nowrap;}
      #tsInvite .ts-inv-away{margin:-6px 0 14px;font-size:13px;color:#b7791f;}
      #tsInvite .ts-inv-main{display:block;width:100%;min-height:46px;padding:11px 14px;border-radius:12px;border:none;cursor:pointer;
        background:var(--ink,#2f6fed);color:#fff;font:inherit;font-size:16px;font-weight:600;}
      #tsInvite .ts-inv-main:hover{background:var(--ink-active,var(--ink,#2f6fed));}
      #tsInvite .ts-inv-second{display:block;width:100%;margin-top:6px;min-height:40px;background:none;border:none;
        color:var(--muted-2,#6b7280);font:inherit;font-size:14px;cursor:pointer;padding:8px;}
      #tsInvite .ts-inv-second:hover{color:var(--pencil,#1f2126);}
      #tsInvite [hidden]{display:none !important;}
      #tsInvite button:focus{outline:none;}
      #tsInvite button:focus-visible{outline:2px solid var(--ink,#2f6fed);outline-offset:2px;}
      #tsInvite .ts-inv-form{margin:4px 0 16px;padding-top:14px;border-top:1px solid var(--glass-border,rgba(0,0,0,.1));text-align:left;}
      #tsInvite .ts-inv-form label{display:block;font-size:13px;font-weight:600;margin-bottom:6px;color:var(--pencil,#1f2126);}
      #tsInvite .ts-inv-form .row{display:flex;gap:6px;}
      #tsInvite .ts-inv-form input{flex:1;min-width:0;font:inherit;font-size:16px;letter-spacing:.05em;text-transform:uppercase;
        padding:9px 11px;border-radius:10px;border:1px solid var(--glass-border,rgba(0,0,0,.15));
        background:var(--glass,#fff);color:var(--pencil,#1f2126);outline:none;}
      #tsInvite .ts-inv-form input:focus{border-color:var(--ink,#2f6fed);}
      #tsInvite .ts-inv-form input.bad{border-color:var(--teacher,#d9534f);}
      #tsInvite .ts-inv-form button{font:inherit;font-size:14px;font-weight:600;padding:9px 12px;border-radius:10px;border:none;
        cursor:pointer;background:var(--ink,#2f6fed);color:#fff;white-space:nowrap;}
    `;
    document.head.appendChild(st);
    const el = document.createElement('div');
    el.id = 'tsInvite';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'tsInvH');
    el.innerHTML = `<div class="ts-inv-card">
      <div class="ts-inv-spin" id="tsInvSpin"></div>
      <div class="ts-inv-icon" id="tsInvIcon" hidden></div>
      <h2 id="tsInvH"></h2>
      <div class="ts-inv-name" id="tsInvName" hidden></div>
      <p id="tsInvText"></p>
      <p class="ts-inv-away" id="tsInvAway" hidden>Учитель сейчас не на связи — его экран появится, как только он вернётся.</p>
      <form class="ts-inv-form" id="tsInvForm" hidden>
        <label for="tsInvInput">Есть другой код?</label>
        <div class="row">
          <input id="tsInvInput" type="text" inputmode="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="код сессии">
          <button type="submit" id="tsInvInputBtn">Подключиться</button>
        </div>
      </form>
      <button type="button" class="ts-inv-main" id="tsInvMain" hidden></button>
      <button type="button" class="ts-inv-second" id="tsInvSecond"></button>
    </div>`;
    const mount = () => document.body.appendChild(el);
    if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
    const $ = (id) => el.querySelector('#' + id);
    let acts = {}, mainAct = null, secondAct = null;
    const codeHtml = (k) => `<span class="ts-inv-code-val">${String(k).replace(/[^A-Z0-9]/g, '')}</span>`;
    const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    // У завершённого занятия и неверного кода — только «На главную» (и поле
    // для другого кода): «Остаться на этой странице» оставляло ученика на
    // странице, которая уже ничего не показывает, и он не понимал, что дальше
    const TEXTS = {
      checking: { h: 'Проверяем ссылку…', t: (k) => 'Код сессии ' + codeHtml(k), second: ['Отмена', 'cancel'] },
      ok: { icon: '🔗', h: 'Подключиться к сессии?',
        t: (k) => 'Вы увидите экран учителя — задания, ответы и записи — в реальном времени. Код сессии ' + codeHtml(k) + '.',
        main: ['Подключиться', 'join'], second: ['Отмена', 'cancel'] },
      ended: { icon: '👋', h: 'Это занятие уже завершено',
        t: (k) => 'Учитель завершил сессию ' + codeHtml(k) + '. Если урок продолжается — попросите у него новую ссылку.',
        form: true, main: ['На главную', 'home'] },
      not_found: { icon: '🔍', h: 'Сессия не найдена',
        t: (k) => 'По коду ' + codeHtml(k) + ' сейчас нет занятия: в ссылке опечатка или урок уже закончился. Проверьте код или попросите у учителя новую ссылку.',
        form: true, main: ['На главную', 'home'] },
      error: { icon: '📡', h: 'Не удалось проверить ссылку',
        t: () => 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.',
        main: ['Повторить', 'retry'], second: ['Отмена', 'cancel'] },
    };
    function render(kind, info) {
      const T = TEXTS[kind] || TEXTS.not_found;
      el.dataset.state = kind;
      $('tsInvSpin').hidden = kind !== 'checking';
      $('tsInvIcon').hidden = !T.icon;
      $('tsInvIcon').textContent = T.icon || '';
      $('tsInvH').textContent = T.h;
      const name = kind === 'ok' ? (info.title || 'Занятие учителя') : '';
      $('tsInvName').hidden = !name;
      $('tsInvName').innerHTML = name ? esc(name) : '';
      $('tsInvText').innerHTML = T.t(info.code || '');
      $('tsInvAway').hidden = true;
      $('tsInvForm').hidden = !T.form;
      $('tsInvInput').classList.remove('bad');
      mainAct = T.main ? T.main[1] : null;
      secondAct = T.second ? T.second[1] : null;
      $('tsInvMain').hidden = !T.main;
      $('tsInvMain').textContent = T.main ? T.main[0] : '';
      $('tsInvSecond').hidden = !T.second;
      $('tsInvSecond').textContent = T.second ? T.second[0] : '';
      // кнопку «Подключиться» — под палец и под Enter сразу
      if (kind === 'ok') setTimeout(() => { try { $('tsInvMain').focus({ preventScroll: true }); } catch (e) {} }, 30);
    }
    $('tsInvMain').addEventListener('click', () => { if (mainAct && acts[mainAct]) acts[mainAct](); });
    $('tsInvSecond').addEventListener('click', () => { if (secondAct && acts[secondAct]) acts[secondAct](); });
    $('tsInvForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = $('tsInvInput');
      if (!acts.typed || !acts.typed(inp.value)) { inp.classList.add('bad'); inp.focus(); }
    });
    // клавиши — окну, а не странице под ним (у досок и тренажёров свои
    // горячие клавиши). Esc — как «Отмена», пока она есть
    el.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape' && secondAct === 'cancel') { e.preventDefault(); acts.cancel(); }
    });
    return {
      render,
      bind(a) { acts = a; },
      teacherAway() { if (el.dataset.state === 'ok') $('tsInvAway').hidden = false; },
      busy() { $('tsInvMain').disabled = true; $('tsInvSecond').disabled = true; },
      close() { el.remove(); st.remove(); },
    };
  }

  async function fetchRow(c) {
    if (personal) return { code:c, trainer:trainerSlug, state:{} };
    // 'trainer' здесь читается не только «для метки записи» (как раньше), а
    // как «на какой странице сейчас находится группа» — Промпт №30 использует
    // это, чтобы новый/переподключившийся участник автоматически попадал на
    // ТОТ ЖЕ тренажёр, что и остальные, а не оставался на своей исходной странице.
    const { data, error } = await SB.from('trainer_sessions').select('code, state, trainer').eq('code', c).maybeSingle();
    if (error) { console.error('[session-share] ошибка чтения сессии:', error.message); return null; }
    return data;
  }
  async function insertRow(c, trainer, state) {
    if (lessonGate()) state={__lessonGate:lessonGate()};
    const { error } = await SB.from('trainer_sessions').insert({ code: c, trainer: trainer, state: state || {} });
    if (error) console.error('[session-share] не удалось создать сессию:', error.message);
  }
  async function upsertState(c, trainer, state) {
    if (personal) return;
    if (c===code && lessonGate() && !state?.__ended) state={__lessonGate:lessonGate()};
    const { error } = await SB.from('trainer_sessions')
      .upsert({ code: c, trainer: trainer, state: state, last_active_at: new Date().toISOString() }, { onConflict: 'code' });
    if (error) console.error('[session-share] не удалось сохранить состояние:', error.message);
  }

  function fullState() {
    const s = getStateCb() || {};
    const fieldValues = {};
    fields.forEach((entry, id) => { fieldValues[id] = entry.el.value; });
    let theme = 'light';
    try { theme = document.documentElement.getAttribute('data-theme') || 'light'; } catch (e) {}
    return Object.assign({}, s, {
      __fields: fieldValues,
      __permissions: permissions,
      __autosaveHistory: autosaveHistory,
      __theme: theme,
      __trainer: trainerSlug, // Промпт №30 — какая страница прислала этот снимок
    }, isLeaderFlag ? {
      __stage: stageSize(), __ui: uiSnapshot(),
      __scroll: { x: Math.round(window.scrollX), y: Math.round(window.scrollY) },
      // Промпт №21 нового списка: название того, что открыто у учителя, —
      // его показывает окно «Подключиться к сессии?» у пришедшего по ссылке
      __title: inviteTitleHere(),
    } : {});
  }

  function applyIncomingState(state) {
    if (!state) return;
    if (state.__lessonGate){
      if (!personal && !isLeaderFlag && /^[0-9a-f-]{36}$/.test(state.__lessonGate)) {
        const url=new URL('lesson.html#'+state.__lessonGate,location.href);
        forgetSessionCode(code);
        if(IN_STAGE) window.parent.location.replace(url.href);
        else location.replace(url.href);
      }
      return;
    }
    // Промпт №31: отправитель мог выкинуть из рассылки тяжёлые поля (см.
    // trimForBroadcast). Их отсутствие означает «не менялось / прислать не
    // смогли», а НЕ «стало пустым», поэтому подставляем на их место то, что
    // сейчас есть у нас: иначе доска или список добавленных заданий
    // очистились бы сами собой на принимающей стороне.
    if (Array.isArray(state.__trimmed) && state.__trimmed.length) {
      let localNow = {};
      try { localNow = getStateCb() || {}; } catch (e) {}
      state = Object.assign({}, state);
      state.__trimmed.forEach(k => {
        if (typeof localNow[k] !== 'undefined') state[k] = localNow[k];
      });
    }
    // права/автосохранение/тема — общие для ВСЕЙ платформы (не завязаны на
    // конкретный тренажёр), применяем их всегда, независимо от того, с какой
    // страницы пришло состояние — Промпт №30 (переход между тренажёрами) не
    // должен сбрасывать эти общие настройки
    if (state.__permissions) {
      permissions = Object.assign({}, DEFAULT_PERMISSIONS, state.__permissions);
      if (permissionsChangeCb) { try { permissionsChangeCb(getPermissions()); } catch (e) {} }
    }
    if (typeof state.__autosaveHistory === 'boolean' && state.__autosaveHistory !== autosaveHistory) {
      autosaveHistory = state.__autosaveHistory;
      if (autosaveChangeCb) { try { autosaveChangeCb(autosaveHistory); } catch (e) {} }
    }
    // тему из снимка берёт только ученик. У учителя (главного) выбор на этом
    // устройстве важнее: при переходе на тренажёр activate() применяет
    // снимок из базы, сохранённый ещё до смены темы на главной, — и тёмная
    // тема молча возвращалась в светлую. По той же причине тема ученика из
    // его рассылки не должна перекрашивать экран учителя
    if (state.__theme && !isLeaderFlag) applyRemoteTheme(state.__theme);
    // снимок с размером сцены кладёт только учитель — его тема и есть «правильная»
    if (state.__theme && state.__stage) leaderTheme = state.__theme;
    // Промпт №11 нового списка: размер окна учителя — до проверки «чей снимок»: он нужен
    // сцене на любой странице, даже если снимок пришёл с соседнего тренажёра
    if (state.__stage) { stageFromLeader(state.__stage); lastLeaderTrainer = state.__trainer || lastLeaderTrainer; }
    if (state.__ui) uiFromLeader(state.__ui);
    // прокрутка страниц без доски (на тренажёрах её ведёт доска, board_view)
    if (state.__scroll && IN_STAGE && !isLeaderFlag && !window.__boardBroadcastView) {
      try { window.scrollTo(state.__scroll.x || 0, state.__scroll.y || 0); } catch (e) {}
    }

    // а вот СТРУКТУРНУЮ часть состояния (задания, режимы и т.п.) применяем
    // только если она реально принадлежит ЭТОЙ странице — иначе, в момент
    // перехода между тренажёрами, можно на долю секунды получить чужое
    // состояние (например, снимок oge8 попадёт в applyState тренажёра oge12,
    // структуры не совпадают) и либо сломать разметку, либо просто намусорить.
    // Если метки нет вовсе (старый снимок/другая версия) — применяем как
    // раньше, по умолчанию считая её «своей».
    const belongsHere = !state.__trainer || state.__trainer === trainerSlug;
    if (!belongsHere) { followLeaderPage(state); return; }

    applyingRemote = true;
    try {
      // Версия локального ответа ученика не может отменить следующее задание учителя.
      if(personal && typeof state.__tsRev==='number'){
        const {__tsRev, ...remote}=state;
        applyStateCb(remote);
      }else applyStateCb(state);
    } finally {
      applyingRemote = false;
    }
    // поля — уже ПОСЛЕ структурного применения: если applyState пересоздал
    // карточки с полями ввода, они успели зарегистрироваться заново внутри
    // applyStateCb, и теперь можно проставить в них последние значения
    if (state.__inputs && (!state.__g || !currentSig() || state.__g === currentSig())) {
      Object.keys(state.__inputs).forEach(k => setMirroredInput(k, String(state.__inputs[k])));
    }
    if (state.__fields) {
      Object.keys(state.__fields).forEach(id => {
        const entry = fields.get(id);
        if (entry && personal) receiveField(id,entry.el,state.__fields[id]);
        else if (entry && !recentlyEditedLocally(entry)) entry.el.value = state.__fields[id];
      });
    }
  }

  // «кто печатает сейчас — тот и владеет полем»: проверяем не просто фокус
  // (после применения чужого состояния поле может оказаться programmatically
  // сфокусировано самим тренажёром — например, renderCurrentTask() всегда
  // ставит фокус в поле ответа нового задания — а это не то же самое, что
  // «человек прямо сейчас печатает»), а недавний СОБСТВЕННЫЙ ввод в это
  // поле: если он был совсем недавно, придержим входящее обновление, чтобы
  // не выдернуть напечатанное прямо из-под пальцев
  const LOCAL_EDIT_GRACE_MS = 1200;
  function recentlyEditedLocally(entry) {
    return (Date.now() - (entry.lastLocalInputAt || 0)) < LOCAL_EDIT_GRACE_MS;
  }

  /* ═══ Промпт №31: живучесть соединения ═══
     Раньше подписка обрабатывала ровно один статус — SUBSCRIBED, — а
     CHANNEL_ERROR / TIMED_OUT / CLOSED не ловились вообще. Любой обрыв
     вебсокета (моргнула сеть, вкладка/ноутбук ушли в сон, Supabase закрыл
     простаивающее соединение) означал, что сессия ТИХО умирала: код в
     панели на месте, всё выглядит рабочим, а на самом деле ни штрихи, ни
     задания больше никуда не летят. Именно так и выглядело «синхронизация
     слетела сама по себе, без перезагрузок».
     Теперь: ловим все статусы, переподключаемся с нарастающей паузой,
     дополнительно проверяем канал по таймеру (бывает, что он умирает
     совсем молча, без единого статуса), реагируем на возврат сети и на
     возврат к вкладке — и после КАЖДОГО восстановления просим у остальных
     участников актуальное состояние, чтобы догнать всё пропущенное. */
  const CONN = { ONLINE: 'online', RECONNECTING: 'reconnecting', OFFLINE: 'offline' };
  let connState = CONN.RECONNECTING;
  let reconnectAttempt = 0;
  let reconnectTimer = null;
  let keepaliveTimer = null;
  let everSubscribed = false;      // был ли хоть один успешный SUBSCRIBED на этом коде
  let resubscribing = false;       // защита от гонки переподписок
  const RECONNECT_DELAYS_MS = [700, 1500, 3000, 5000, 8000, 12000];
  const KEEPALIVE_EVERY_MS = 10000;

  function setConnState(s) {
    if (connState === s) return;
    connState = s;
    notifyUi();
    // сцене — сразу, а не по секундному таймеру: короткий обрыв (0,7 с до
    // переподключения) таймер мог и не заметить
    reportConn();
  }
  function getConnState() { return connState; }

  /* Правка «доска не грузится у ученика»: сколько байт лежит в исходящем
     буфере вебсокета, ещё не отправленных. Нужен тому, кто шлёт много сразу
     (доска учителя целиком, board-stage.js): channel.send не ждёт сети, а
     просто кладёт сообщение в буфер сокета. Пачка частей большой доски за
     секунду клала туда мегабайты — у учителя с обычной домашней отдачей они
     уходили десятки секунд, и всё это время за ними в той же очереди стоял
     служебный «пульс» библиотеки. Ответ на пульс не приходил за 10 с
     (heartbeatIntervalMs ниже), библиотека считала сокет мёртвым и рвала
     его — вместе со всем, что не успело уйти. Добираемся до сокета через
     внутренности supabase-js (socketAdapter.socket.conn в сборке 2.112),
     поэтому осторожно: не нашли — считаем, что буфер пуст */
  function socketBacklog() {
    try {
      const rt = SB.realtime;
      const sock = (rt && rt.socketAdapter && rt.socketAdapter.socket) || rt;
      const conn = sock && sock.conn;
      // Правка «доска застряла у учителя»: закрытый сокет так и держит в
      // bufferedAmount то, что не успело уйти, — навсегда. Пока библиотека не
      // завела новый (или отправляет через REST), такой «буфер» держал очередь
      // частей доски вечно, и ученик видел загрузку без конца. Считаем только
      // у открытого сокета
      if (!conn || (typeof conn.readyState === 'number' && conn.readyState !== 1)) return 0;
      const n = conn.bufferedAmount;
      return typeof n === 'number' ? n : 0;
    } catch (e) { return 0; }
  }

  // канал жив? у RealtimeChannel есть .state: joined | joining | closed | errored | leaving
  function channelLooksAlive() {
    if (!channel) return false;
    const st = channel.state;
    if (typeof st !== 'string') return true; // неизвестная реализация (в т.ч. тестовая заглушка) — не мешаем
    return st === 'joined' || st === 'joining';
  }

  function scheduleReconnect() {
    if (!code || reconnectTimer) return;
    const delay = RECONNECT_DELAYS_MS[Math.min(reconnectAttempt, RECONNECT_DELAYS_MS.length - 1)];
    reconnectAttempt++;
    setConnState(reconnectAttempt > 3 ? CONN.OFFLINE : CONN.RECONNECTING);
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      if (!code) return;
      resubscribing = true;
      try { subscribeChannel(code); } catch (e) { scheduleReconnect(); }
      resubscribing = false;
    }, delay);
  }

  // немедленная попытка (сеть вернулась / вкладка снова активна) — не ждём
  // очередную паузу backoff'а, но и не запускаем вторую параллельную попытку
  function reconnectNow() {
    if (!code) return;
    if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
    reconnectAttempt = 0;
    try { subscribeChannel(code); } catch (e) { scheduleReconnect(); }
  }

  function startKeepalive() {
    if (keepaliveTimer) return;
    keepaliveTimer = setInterval(() => {
      if (!code || resubscribing || reconnectTimer) return;
      if (!channelLooksAlive()) {
        // канал отвалился молча — статуса не было, но и живым он уже не выглядит
        setConnState(CONN.RECONNECTING);
        reconnectNow();
      }
    }, KEEPALIVE_EVERY_MS);
  }

  function bindConnectionWatchers() {
    try {
      window.addEventListener('online', () => { if (code) reconnectNow(); });
      window.addEventListener('offline', () => setConnState(CONN.OFFLINE));
      document.addEventListener('visibilitychange', () => {
        // возврат к вкладке — самый частый момент, когда обнаруживается, что
        // соединение давно умерло (ноутбук закрывали, вкладка спала)
        if (document.visibilityState === 'visible' && code && !channelLooksAlive()) reconnectNow();
      });
    } catch (e) {}
  }

  // попросить участников прислать актуальное состояние (после переподключения
  // мы могли пропустить и штрихи, и смену задания — снимок всё это чинит)
  function requestSyncFromPeers() {
    if (!channel) return;
    queueSend({ type: 'broadcast', event: 'sync_request', payload: { uid: CLIENT_ID } });
  }

  function subscribeChannel(c, onSubscribed) {
    // очередь исходящих привязана к каналу: при пересоздании канала копить
    // старые сообщения бессмысленно — состояние всё равно уйдёт заново
    dropQueued();
    if (channel) { try { SB.removeChannel(channel); } catch (e) {} channel = null; }
    channel = (personal ? SB.channel('lesson:' + ticket, {config:{private:true}}) : SB.channel('trainer_session:' + c))
      .on('broadcast', { event: 'state' }, ({ payload }) => {
        if (!payload || payload.uid === CLIENT_ID) return;
        if (lessonGate()) return;
        incomingStateCount++; // Промпт №31 — признак «на этом коде кто-то живой есть»
        // размер сцены в снимке кладёт только учитель — так ученик узнаёт его
        const fromLeader = !!(payload.state && payload.state.__stage);
        touchPeer(payload.uid, fromLeader ? { leader: true, stage: false } : null);
        applyIncomingState(payload.state);
        if (fromLeader) stageLiveStateArrived();
      })
      .on('broadcast', { event: 'field' }, ({ payload }) => {
        if (!payload || payload.uid === CLIENT_ID) return;
        touchPeer(payload.uid, null);
        if (lessonGate()) return;
        const entry = fields.get(payload.fieldId);
        if (!entry) return;
        if (personal) { receiveField(payload.fieldId,entry.el,payload.value); return; }
        if (recentlyEditedLocally(entry)) return; // сейчас печатает локальный пользователь — не перебиваем
        entry.el.value = payload.value;
      })
      .on('broadcast', { event: 'ev' }, ({ payload }) => {
        if (!payload || payload.uid === CLIENT_ID) return;
        if (lessonGate()) return;
        if (payload.name === 'bye') { forgetPeer(payload.uid); return; }
        // Промпт №82: проба «учитель здесь?» от браузера ученика, который
        // решает, вести ли его на сцену (probeLeader). Это не участник —
        // отвечаем, но в «учеников на связи» не считаем
        if (payload.name === 'hb' && payload.data && payload.data.probe) {
          if (isLeaderFlag) setTimeout(() => sendHeartbeat(false), 30);
          return;
        }
        touchPeer(payload.uid, payload.name === 'hb' ? payload.data : null);
        /* Ученик не там, где учитель (после живого урока: учитель на доске, а
           подключившийся ученик остался на главной и видел её, пока учитель не
           ушёл с доски и не вернулся). Ученика переводит событие 'navigate' или
           живой снимок учителя с другой страницы (followLeaderPage). Но на
           досках учитель снимков почти не шлёт (состояния у страницы нет, всё
           идёт событиями доски), строка в базе может помнить прежнюю страницу,
           а 'navigate' ученик мог пропустить или вовсе подключиться позже.
           Поэтому учитель в каждом сигнале «на связи» (раз в 5 с и сразу в
           ответ новому участнику) называет свою страницу, и ученик на чужой
           странице идёт за ним тем же путём, что и за снимком */
        if (payload.name === 'hb' && payload.data && payload.data.leader && payload.data.pg && !isLeaderFlag) {
          lastLeaderTrainer = payload.data.pg;
          if (payload.data.pg !== trainerSlug) followLeaderPage({ __stage: 1, __trainer: payload.data.pg });
        }
        // новый участник спрашивает «кто здесь?» — отвечаем сразу, не через
        // 5 секунд: учителю, только что перешедшему на другую страницу, иначе
        // до следующего сигнала казалось бы, что на сцене никого нет
        if (payload.name === 'hb' && payload.data && payload.data.ask) setTimeout(() => sendHeartbeat(false), 30 + Math.random() * 200);
        const set = eventListeners.get(payload.name);
        if (set) set.forEach(cb => { try { cb(payload.data, payload.uid); } catch (e) { console.error('[session-share] onEvent callback error:', e); } });
      })
      // Промпт №21: кто-то только что подключился (по ссылке/коду) и просит
      // актуальное состояние — отвечаем немедленным push() СВОЕГО текущего
      // состояния. Это подстраховка сверх снимка, который присоединившийся
      // и так получает через fetchRow() при заходе: снимок в БД мог ещё не
      // долететь (сохранение debounce-нное, см. scheduleSave), а вот прямая
      // просьба "пришли, что у тебя сейчас" всегда бьёт по актуальному —
      // отвечает КАЖДЫЙ, у кого уже есть код (не только явно назначенный
      // «главный»), так это работает и при 3+ участниках
      .on('broadcast', { event: 'sync_request' }, ({ payload }) => {
        if (!payload || payload.uid === CLIENT_ID) return;
        touchPeer(payload.uid, null);
        // именно ПОЛНЫЙ снимок, без диеты: у просящего может не быть вообще
        // ничего (только подключился) либо он мог пропустить часть штрихов,
        // пока связи не было — здесь как раз тот случай, когда доску нужно
        // передать целиком (см. trimForBroadcast)
        pushFull();
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          const wasBroken = everSubscribed && connState !== CONN.ONLINE;
          everSubscribed = true;
          reconnectAttempt = 0;
          setConnState(CONN.ONLINE);
          startKeepalive();
          // Промпт №11 нового списка: сразу заявляем о себе — учитель видит
          // ученика «на связи», не дожидаясь очередного сигнала через 5 секунд
          setTimeout(() => sendHeartbeat(true), 30);
          if (onSubscribed) onSubscribed();
          // это переподключение, а не первый вход: пока связи не было, мы
          // могли пропустить и штрихи, и смену задания — просим у остальных
          // участников актуальный снимок, чтобы догнать всё разом
          if (wasBroken) requestSyncFromPeers();
          // Промпт №37: и, симметрично, досылаем СВОЁ — то, что могло не уйти,
          // пока связи не было (нажатый «Проверить», ответ, новое задание)
          if (wasBroken) setTimeout(push, 150);
          // Промпт №79: ученик был без связи, а учитель за это время завершил
          // занятие — событие до него не дошло, но строка в базе помечена
          if (wasBroken && !isLeaderFlag) {
            const forCode = c;
            fetchRow(forCode).then((row) => {
              if (row && row.state && row.state.__ended && code === forCode) sessionEndedHere(forCode);
            }).catch(() => {});
          }
          return;
        }
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          if (!resubscribing) scheduleReconnect();
        }
      });
  }

  // код, который сейчас завершают (endSession): в его строку больше не пишем
  let endingCode = null;
  function scheduleSave() {
    if (personal) return;
    clearTimeout(saveTimer);
    // Промпт №11 нового списка: сохранение пишет в строку ТОГО кода, для
    // которого его заказали. Раньше бралось то, что в code на момент записи:
    // ученик набирал чужой код в панели, и отложенное сохранение его
    // прежней, своей сессии успевало записать в строку учителя «группа на
    // моей странице» — и ученика не уводило к учителю
    const forCode = code;
    saveTimer = setTimeout(() => {
      if (!code || code !== forCode || code === endingCode) return;
      upsertState(code, trainerSlug, fullState());
    }, 400);
  }

  /* ═══ Промпт №31: диета рассылаемого снимка ═══
     Замер на живом тренажёре: снимок состояния тащит в себе ВСЮ доску
     целиком, и весит он 9.7 КБ уже на пяти штрихах, 57 КБ на шестидесяти —
     дальше линейно, примерно 48 байт на точку. За урок с полноценным
     разбором это уверенно уходит за лимит Supabase Realtime (256 КБ на
     сообщение): рассылка начинает молча не доходить, и связь «умирает»
     ровно в тот момент, когда на доске активно пишут.
     Поэтому: если снимок раздулся, выкидываем из РАССЫЛКИ самые тяжёлые
     массивы (это и есть штрихи доски) — их содержимое собеседник и так
     получает живьём, отдельными лёгкими событиями board_stroke. В БД при
     этом продолжает уходить полный снимок, а любой присоединившийся или
     переподключившийся получает полную картину через sync_request. */
  /* Промпт №37: предел одного сообщения — 256 КБ; берём почти всё, оставляя
     запас только на служебную обвязку. Диета включается редко, а когда
     включается — не выбрасывает штрихи, а шлёт хвост (см. ниже). */
  const MAX_BROADCAST_BYTES = 230 * 1024;
  // Штрихи доски получатель склеивает по их опознавательным знакам (sid) и
  // никогда не удаляет по отсутствию — значит, вместо того чтобы выбрасывать
  // массив штрихов целиком, можно послать его ХВОСТ: последние штрихи как раз
  // и есть то новое, чего у собеседника ещё нет. Именно это чинило «стираю, а
  // у ученика не стирается»: ластик — это тоже штрих, он всегда последний, и
  // при старом способе он выпадал из рассылки вместе со всем массивом, а
  // дойти живьём мог не успеть.
  const MERGEABLE_ARRAYS = ['strokes', 'bgStrokes'];
  const TAIL_STEPS = [200, 120, 60, 30, 12, 4];
  let trimWarned = false;

  function jsonSize(v) { try { return JSON.stringify(v).length; } catch (e) { return 0; } }

  function trimForBroadcast(state) {
    let json;
    try { json = JSON.stringify(state); } catch (e) { return state; }
    if (!json || json.length <= MAX_BROADCAST_BYTES) return state;

    const light = Object.assign({}, state);
    let size = json.length;

    // сначала укорачиваем массивы штрихов до хвоста — без потери смысла
    for (const k of MERGEABLE_ARRAYS) {
      if (size <= MAX_BROADCAST_BYTES) break;
      const arr = state[k];
      if (!Array.isArray(arr) || arr.length === 0) continue;
      const full = jsonSize(arr);
      for (const n of TAIL_STEPS) {
        if (arr.length <= n) continue;
        const tail = arr.slice(-n);
        const w = jsonSize(tail);
        light[k] = tail;
        size = size - full + w;
        if (size <= MAX_BROADCAST_BYTES) break;
      }
    }

    // если и этого мало — выкидываем самые тяжёлые оставшиеся массивы
    const weights = Object.keys(light)
      .filter(k => Array.isArray(light[k]))
      .map(k => ({ k, w: jsonSize(light[k]) }))
      .sort((a, b) => b.w - a.w);

    const dropped = [];
    for (const { k, w } of weights) {
      if (size <= MAX_BROADCAST_BYTES) break;
      delete light[k];
      dropped.push(k);
      size -= w;
    }
    if (dropped.length) {
      // получатель по этой метке понимает: отсутствие поля означает «не
      // прислали», а не «стало пустым» (важно, чтобы доска не «стёрлась»
      // сама собой на той стороне)
      light.__trimmed = dropped;
      if (!trimWarned) {
        trimWarned = true;
        console.info('[session-share] снимок велик (' + Math.round(json.length / 1024) + ' КБ) — тяжёлые поля идут только в БД и по запросу синхронизации:', dropped.join(', '));
      }
    }
    return light;
  }

  /* ═══ Промпт №36: очередь исходящих сообщений ═══
     Сервер realtime считает сообщения в секунду и при превышении лимита
     сначала молча их теряет, а потом закрывает соединение. Раньше мы слали
     всё подряд немедленно: во время активного письма на доске это гарантированно
     пробивало лимит. Теперь любое исходящее сообщение проходит через эту
     очередь. Она держит темп заведомо ниже разрешённого, а лишнее не
     выбрасывает, а СКЛЕИВАЕТ: несколько подряд идущих снимков состояния
     сворачиваются в последний (он и так самый свежий), пачки точек одного и
     того же штриха — в одну, перемещения по доске — в последнее. Важное
     (начало и конец штриха, очистка, переход) при этом никуда не девается. */
  /* Промпт №37: отправляем сразу и без посредников. Никаких очередей,
     никаких «бюджетов»: чем меньше слоёв между рукой и экраном собеседника,
     тем меньше задержка. queueSend оставлен как имя (его зовут из нескольких
     мест), но теперь это просто отправка. */
  function queueSend(msg) {
    if (personal && msg.event!=='sync_request' && !(msg.event==='ev' && safeRequests.has(msg.payload.name))) return;
    sendToClass(msg);
    if (lessonGate()){
      if (msg.event==='state') msg={...msg,payload:{uid:CLIENT_ID,state:{__lessonGate:lessonGate()}}};
      else if (msg.payload?.name!=='session_end') return;
    }
    if (!channel) return;
    try { channel.send(msg); } catch (e) {}
  }
  function dropQueued() {}

  function push() {
    if (personal) return;
    if (applyingRemote || !code) return;
    const state = fullState();
    if (channel) {
      const payloadState = trimForBroadcast(state);
      queueSend({ type: 'broadcast', event: 'state', payload: { uid: CLIENT_ID, state: payloadState } });
    }
    scheduleSave();
  }

  // полный снимок, без диеты — только в ответ на прямую просьбу
  // «пришлите, что у вас сейчас» (подключение/переподключение)
  function pushFull() {
    if (personal) return;
    if (applyingRemote || !code || !channel) return;
    const st = fullState();
    // Промпт №82: и что набрано в полях — новый собеседник увидит их сразу
    const inputs = inputsSnapshot();
    if (inputs) { st.__inputs = inputs; st.__g = currentSig(); }
    queueSend({ type: 'broadcast', event: 'state', payload: { uid: CLIENT_ID, state: st } });
  }

  // Промпт №21: тот, кто НЕ переходил по чужой ссылке/коду (т.е. сам открыл
  // тренажёр и сам создал/переиспользовал свой код) — «главный» (Учитель).
  // Это не столько отдельная привилегия, сколько объяснение того, ПОЧЕМУ
  // при подключении по ссылке синхронизация идёт именно к его текущему
  // заданию — обычный флаг для UI («Вы — главный» в панели), см. mountShareButton.
  let isLeaderFlag = true;
  function isLeader() { return isLeaderFlag; }

  // Промпт №25: сколько раз и с какой паузой перепроверять существование
  // кода, прежде чем окончательно признать "такой сессии нет" — реальная
  // сеть иногда чуть отстаёт от факта (запись учителя уже видна ЕМУ самому
  // в панели, но первый select у подключающегося может её ещё не увидеть).
  // Один быстрый повтор почти всегда всё решает; дальше — на случай совсем
  // медленной сети.
  const JOIN_RETRY_DELAYS_MS = [300, 700, 1200];

  /* ═══ Промпт №31: «сессия не найдена» при живой сессии ═══
     Существование сессии проверялось ИСКЛЮЧИТЕЛЬНО по строке в таблице. Но
     строка — не единственная правда: она пишется с задержкой (scheduleSave
     debounce-нут), может не записаться вовсе (сеть/права), а сама сессия при
     этом прекрасно живёт в realtime-канале. В таком случае подключение
     фактически проходило — снимки от учителя приходили, — а панель всё равно
     писала «Сессия с таким кодом не найдена».
     Поэтому, если строки нет, спрашиваем у самого канала: есть ли тут
     кто-нибудь живой? Любой ответивший снимок означает, что сессия
     существует и мы в неё попали. */
  let incomingStateCount = 0;
  const LIVE_PROBE_MS = 1500;

  async function probeLiveSession() {
    const before = incomingStateCount;
    requestSyncFromPeers();
    for (let waited = 0; waited < LIVE_PROBE_MS; waited += 100) {
      await new Promise(r => setTimeout(r, 100));
      if (incomingStateCount > before) return true;
    }
    return incomingStateCount > before;
  }

  // Промпт №30: если код найден, но его 'trainer' не совпадает с текущей
  // страницей — прежде чем считать, что группа реально в другом месте, и
  // уводить туда, даём короткое окно на то, что запись в БД просто ещё не
  // успела подтянуться. Типичная причина — ведущий только что сам
  // переключился сюда через navigateTo(): рассылка 'navigate' уходит
  // подписчикам раньше, чем у ведущего успевает прогрузиться новая
  // страница и обновить строку в БД (см. фикс ниже в activate()), поэтому
  // присоединившегося, идущего следом за той же рассылкой, иначе уводило
  // обратно туда, откуда он только что синхронно пришёл.
  const MISMATCH_RECHECK_DELAYS_MS = [200, 400, 800];

  // Промпт №30: адрес другой страницы тренажёра по её слагу — слаг всегда
  // совпадает с именем файла без расширения (тот же слаг, что передаётся в
  // TrainerSession.init({trainer: ...}) на каждой странице), поэтому
  // отдельная таблица соответствий не нужна.
  function urlForTrainer(slug, c) {
    const u = new URL(slug + '.html', location.href);
    if (c) u.searchParams.set('s', c);
    return u.toString();
  }

  async function activate(c, opts) {
    opts = opts || {};
    const prevCode = code; // на случай отката, если c не найдётся (см. ниже)
    code = c;
    let resolveSubscribed;
    const subscribed = new Promise((res) => { resolveSubscribed = res; });
    subscribeChannel(c, resolveSubscribed);
    let row = await fetchRow(c);
    // Промпт №79: сессию завершили кнопкой — строка в базе помечена __ended
    if (row && row.state && row.state.__ended) {
      if (opts.createIfMissing && !opts.followerFallback) {
        // свой код учителя оказался завершённым (например, его запомнил
        // общий ключ, а завершали в другой вкладке) — заводим новый
        const fresh = generateCode();
        ssSet(TAB_CODE_KEY, fresh);
        return activate(fresh, opts);
      }
      // ученик пришёл в завершённую сессию: забываем код и не подключаемся
      forgetSessionCode(c);
      if (channel) { try { SB.removeChannel(channel); } catch (e) {} channel = null; }
      if (prevCode && prevCode !== c) { await new Promise(resolve => subscribeChannel(prevCode, resolve)); code = prevCode; }
      else code = null;
      notifyUi();
      return { ok: false, reason: 'ended' };
    }
    if (!row && !opts.createIfMissing) {
      // это попытка ПОДКЛЮЧИТЬСЯ к чужому коду (не создать свой) — прежде чем
      // сообщать "не найдено", даём сети ещё несколько шансов досогласоваться
      for (const delay of JOIN_RETRY_DELAYS_MS) {
        await new Promise(r => setTimeout(r, delay));
        row = await fetchRow(c);
        if (row) break;
      }
    }
    if (!row) {
      if (opts.createIfMissing) {
        await insertRow(c, trainerSlug, fullState());
      } else {
        // Промпт №31: строки нет — но, возможно, сессия всё равно живая
        // (см. комментарий у probeLiveSession). Спрашиваем у канала.
        await Promise.race([subscribed, new Promise(r => setTimeout(r, 1200))]);
        const alive = await probeLiveSession();
        if (alive) {
          storeCode(c);
          notifyUi();
          // снимок в БД восстановит ближайшее сохранение любого участника —
          // отдельно писать его отсюда не нужно (и не надо: наше состояние
          // сейчас пустое, мы только что подключились)
          return { ok: true, viaLiveProbe: true };
        }
        // сессии действительно нет — откатываемся к тому, что было ДО попытки
        // подключения, а не остаёмся "подвешенными" на несуществующем коде:
        // subscribeChannel() выше уже отписал от прежнего канала, поэтому
        // для настоящего отката его нужно переподписать заново
        if (prevCode) {
          await new Promise(resolve => subscribeChannel(prevCode, resolve));
          code = prevCode;
        } else {
          // прежнего кода не было вовсе — тогда и подписка на чужой канал
          // здесь лишняя: без этого мы оставались бы слушать код, в котором
          // формально «не состоим» (code = null), и получалась бы половинчатая
          // синхронизация — снимки приходят, свои не уходят
          if (channel) { try { SB.removeChannel(channel); } catch (e) {} channel = null; }
          code = null;
        }
        notifyUi();
        return { ok: false, reason: 'not_found' };
      }
    } else {
      // Промпт №30: код нашёлся — но группа может сейчас быть НЕ на этой
      // странице (учитель уже переключил тренажёр где-то ещё). Подключение
      // «к чужому коду» (не создание своего) — а также обычная загрузка
      // страницы БЕЗ ?s= у того, кто по сохранённой РОЛИ является
      // присоединившимся (opts.followerFallback, см. init()) — в этом
      // случае не остаётся здесь — переходим на актуальную страницу, унося
      // код в ?s= с собой, и не трогаем applyIncomingState здесь: она всё
      // равно относится к другому тренажёру и там будет применена заново
      // после перехода.
      const treatAsFollower = !opts.createIfMissing || opts.followerFallback;
      /* Сюда ученика только что привёл сам учитель — его живой сигнал или
         снимок с этой страницы (followLeaderPage). Строка в базе бывает
         старой: на досках учитель её почти не переписывает. Поверь мы ей —
         ученик уходил бы обратно, сигнал учителя вёл бы сюда снова, и так
         по кругу. Живой учитель важнее строки */
      let ledHere = false;
      try {
        const f = String(ssGet(FOLLOW_KEY) || '').split('|');
        ledHere = f[0] === trainerSlug && Date.now() - (+f[1] || 0) < 20000;
      } catch (e) {}
      if (ledHere) ssSet(FOLLOW_KEY, '');
      if (treatAsFollower && !ledHere && row.trainer && row.trainer !== trainerSlug) {
        // прежде чем окончательно решить "группа сейчас не здесь" — даём
        // БД короткое окно догнать реальность (см. комментарий у
        // MISMATCH_RECHECK_DELAYS_MS выше)
        let mismatchRow = row;
        for (const delay of MISMATCH_RECHECK_DELAYS_MS) {
          if (!mismatchRow.trainer || mismatchRow.trainer === trainerSlug) break;
          await new Promise(r => setTimeout(r, delay));
          const fresh = await fetchRow(c);
          if (fresh) mismatchRow = fresh;
        }
        if (mismatchRow.trainer && mismatchRow.trainer !== trainerSlug) {
          storeCode(c);
          location.href = urlForTrainer(mismatchRow.trainer, c);
          return { ok: true, redirecting: true };
        }
        row = mismatchRow;
      } else if (!treatAsFollower && row.trainer && row.trainer !== trainerSlug) {
        // Промпт №30: сюда попадает только настоящий «главный» (по
        // сохранённой роли, см. init()) — сам оказался здесь с уже
        // существующим (глобальным) кодом, но БД ещё помнит группу на
        // другой странице; типичный случай: «главный» только что
        // переключился сюда через navigateTo(). Актуализируем trainer в
        // БД СРАЗУ, не дожидаясь обычного дебаунса scheduleSave() (400мс) —
        // иначе те, кто подключается прямо сейчас вслед за той же
        // рассылкой 'navigate', ещё какое-то время видели бы здесь старую
        // страницу и ошибочно уводились бы обратно.
        try { await upsertState(c, trainerSlug, fullState()); } catch (e) {}
      }
      if (row.state && Object.keys(row.state).length) {
        applyIncomingState(row.state);
      }
    }
    storeCode(c);
    notifyUi();
    if (isLeaderFlag) onLeaderActivated(c); // Промпт №75: список сессий, имя вкладки, заголовок
    if (opts.requestSyncFromLeader) {
      // догоняем то, что снимок из БД мог не успеть отразить (см. комментарий
      // у обработчика 'sync_request' в subscribeChannel) — как только канал
      // реально подписан, просим текущих участников прислать актуальное
      // состояние ещё раз, напрямую
      subscribed.then(() => { requestSyncFromPeers(); });
    }
    return { ok: true };
  }

  async function init(opts) {
    if (personal && !ticket) { toStageHost({type:'ended'}); return; }
    trainerSlug = opts.trainer;
    getStateCb = opts.getState || (() => ({}));
    applyStateCb = opts.applyState || (() => {});
    bindConnectionWatchers(); // Промпт №31 — следим за сетью/возвратом вкладки

    let joinCode = urlJoinCode();
    // Промпт №21 нового списка: ссылка-приглашение сначала спрашивает
    // «Подключиться к сессии?» и проверяет код — раньше по неверной или
    // старой ссылке человек молча оказывался на обычной странице со своей
    // сессией и не понимал, подключился он или нет. Кадр сцены не спрашивает
    // (согласие уже дали в окне), повторный заход этой же вкладки — тоже
    if (joinCode && !IN_ANY_FRAME) {
      const d = inviteDecision(joinCode);
      if (d === 'own') {
        // учитель открыл СВОЮ ссылку в своей же вкладке (вставил в адресную
        // строку, чтобы проверить). Раньше он становился учеником
        // собственного занятия, и вести урок стало некому. Это его сессия —
        // просто убираем код из адреса и продолжаем учителем
        // Доски с ?s= уже открылись просмотром (window.__boardViewer ставится
        // до движка) — их только перезагрузить обычными
        if (window.__boardViewer) { location.replace(urlWithoutJoin()); return; }
        dropJoinParam();
        joinCode = null;
      } else if (d === 'ask') {
        isLeaderFlag = false;
        const r = await inviteFlow(joinCode);
        joinCode = r.code;
      }
    }
    // Промпт №11 нового списка: пришёл по ссылке учителя в обычном окне — открываем эту
    // же страницу на сцене (stage.html), а сами к каналу не подключаемся:
    // подключится кадр сцены, второй участник от того же ученика не нужен
    if (joinCode && canEnterStage()) {
      isLeaderFlag = false;
      enterStage(joinCode.toUpperCase());
      return;
    }
    if (joinCode) {
      isLeaderFlag = false;
      const res = await activate(joinCode.toUpperCase(), { createIfMissing: false, requestSyncFromLeader: true });
      if (res.ok) { storeRole('follower'); if (!res.redirecting) stageActivated(); return; }
      // Промпт №79: ссылка на завершённое занятие — так и говорим ученику
      if (res.reason === 'ended') {
        if (IN_STAGE) { toStageHost({ type: 'ended' }); return; }
        showEndedScreen(true);
      }
      // ссылка устарела/битая — продолжаем со своей обычной сессией
      isLeaderFlag = true;
      // Промпт №21 нового списка: но уже не молча. Окно ссылки код проверило,
      // так что сюда попадают редкие случаи: учитель сменил код, пока ученик
      // думал, или открыли адрес сцены со старым кодом. Сцена рисует «Сессия
      // не найдена» сама — поверх, с выбором «на главную / остаться»; без
      // сцены — то же окно, что у завершённого занятия
      if (IN_STAGE) { toStageHost({ type: 'leave', reason: res.reason || 'not_found' }); return; }
      if (res.reason !== 'ended') showEndedScreen('missing');
      dropJoinParam();
    }
    // Промпт №75: вкладку открыла кнопка «Новая сессия» или строка списка
    // («открыть закрытую сессию») — код уже лежит во вкладке (takeTabParams)
    if (TAB_NEW_CODE || TAB_RESUME_CODE) {
      let c = TAB_NEW_CODE || TAB_RESUME_CODE;
      if (TAB_RESUME_CODE && await heldByOtherTab(c)) {
        // пока вкладка грузилась, эту сессию уже открыли в другой вкладке —
        // второй «учитель» одной сессии перебивал бы первого. Показываем
        // ту вкладку, эту закрываем (её открыл наш скрипт — браузер разрешит);
        // если закрыть не дали — здесь будет новая, своя сессия
        tabsPost({ t: 'flash', code: c });
        try { window.close(); } catch (e) {}
        await new Promise(r => setTimeout(r, 250));
        if (window.closed) return;
        c = generateCode();
        ssSet(TAB_CODE_KEY, c);
      }
      isLeaderFlag = true;
      await activate(c, { createIfMissing: true });
      storeRole('leader');
      wantPanelOpen = !!TAB_NEW_CODE; // новая сессия — сразу показываем код и ссылку
      maybeOpenPanel();
      return;
    }
    // своя сессия этой вкладки важнее общего ключа: в соседней вкладке может
    // идти другая. Общий — только для вкладки, у которой своей ещё нет
    const tabCode = ssGet(TAB_CODE_KEY);
    const fromTab = !!tabCode;
    // Отдельная доска Mathh Side начинает со своего кода, даже если общий ещё занят.
    let stored = tabCode || (!opts.tabSessionOnly && readStoredCode());
    const storedRole = fromTab ? (ssGet(TAB_ROLE_KEY) || 'leader') : readStoredRole();
    // Промпт №82: браузер ученика помнит код прошлого занятия и при любом
    // заходе на сайт уводил его на сцену — даже когда учитель давно закрыл
    // вкладку (кнопку «Завершить» нажимают не всегда). Теперь сначала
    // спрашиваем канал, на связи ли учитель. Нет — код забываем, и ученик
    // остаётся на обычной странице; позвать его снова можно ссылкой
    if (stored && storedRole === 'follower' && !(await followerSessionLive(stored))) {
      forgetSessionCode(stored);
      stored = null;
    }
    if (stored && storedRole === 'follower' && canEnterStage()) {
      // Промпт №11 нового списка: тот же ученик открыл страницу платформы сам, без ссылки
      isLeaderFlag = false;
      enterStage(stored);
      return;
    }
    if (stored && storedRole === 'follower') {
      // Промпт №30: этот браузер и раньше был присоединившимся к этому же
      // общему коду — обычная загрузка страницы БЕЗ ?s= в адресе (вручную
      // набранный адрес, возврат на главную и т.п.) не должна вдруг сделать
      // его «главным» и не должна перезаписывать в БД, где сейчас реально
      // находится группа. Ведём себя так же, как при подключении по
      // ссылке — если группа сейчас на другой странице, activate() сам
      // уведёт куда нужно (followerFallback).
      isLeaderFlag = false;
      const res = await activate(stored, { createIfMissing: true, followerFallback: true, requestSyncFromLeader: true });
      if (res.ok) return;
      isLeaderFlag = true;
    }
    let own = stored;
    // Промпт №75: этим кодом уже ведёт урок другая вкладка. Так бывает у
    // дубля вкладки (браузер копирует ему хранилище вместе с кодом) и у
    // новой вкладки, открытой вручную, — общий ключ указывает на сессию,
    // которая идёт рядом. Два «учителя» одной сессии перебивали бы друг
    // друга и уводили учеников, поэтому такая вкладка заводит свою сессию.
    // Переход по страницам внутри вкладки и перезагрузку не проверяем: там
    // прежняя страница этой же вкладки только что ушла (см. pagehide)
    if (own && !cameFromSameTab() && await heldByOtherTab(own)) {
      if (fromTab) freshTabIdentity();
      own = null;
    }
    own = own || generateCode();
    isLeaderFlag = true;
    await activate(own, { createIfMissing: true });
    storeRole('leader');
  }

  // Промпт №82: занятие по сохранённому коду ещё идёт? Строка в базе не
  // ответ: учитель мог просто закрыть вкладку, и строка висит как живая.
  // Поэтому спрашиваем сам канал — учитель отвечает на пробу сразу
  async function followerSessionLive(c) {
    let row = null;
    try { row = await fetchRow(c); } catch (e) { row = null; }
    if (row && row.state && row.state.__ended) return false;
    return probeLeader(c, 2500);
  }
  function probeLeader(c, ms) {
    return new Promise((resolve) => {
      let done = false, ch = null;
      const probeId = generateCode(12);
      const finish = (v) => {
        if (done) return;
        done = true;
        try { if (ch) SB.removeChannel(ch); } catch (e) {}
        resolve(v);
      };
      try {
        ch = SB.channel('trainer_session:' + c)
          .on('broadcast', { event: 'ev' }, ({ payload }) => {
            if (payload && payload.name === 'hb' && payload.data && payload.data.leader) finish(true);
          })
          .on('broadcast', { event: 'state' }, ({ payload }) => {
            // размер сцены в снимке кладёт только учитель
            if (payload && payload.state && payload.state.__stage) finish(true);
          })
          .subscribe((status) => {
            if (status !== 'SUBSCRIBED') return;
            // probe — «я не участник»: учитель ответит, но в «на связи» не посчитает
            try { ch.send({ type: 'broadcast', event: 'ev', payload: { uid: probeId, name: 'hb', data: { leader: false, stage: false, ask: 1, probe: 1 } } }); } catch (e) {}
          });
      } catch (e) { finish(false); return; }
      setTimeout(() => finish(false), ms);
    });
  }

  function registerField(fieldId, el) {
    if (!el) return;
    const prev = fields.get(fieldId);
    if (prev && prev.el === el) return; // уже зарегистрировано
    if (prev) prev.el.removeEventListener('input', prev.onInput);
    const entry = { el, onInput: null, lastLocalInputAt: 0 };
    entry.onInput = () => {
      if (applyingRemote) return;
      if (personal) { privateDraft(fieldId,el); return; }
      entry.lastLocalInputAt = Date.now();
      if (channel) {
        queueSend({ type: 'broadcast', event: 'field', payload: { uid: CLIENT_ID, fieldId, value: el.value } });
      }
      scheduleSave();
    };
    el.addEventListener('input', entry.onInput);
    fields.set(fieldId, entry);
  }
  function unregisterField(fieldId) {
    const entry = fields.get(fieldId);
    if (entry) { entry.el.removeEventListener('input', entry.onInput); fields.delete(fieldId); }
  }
  // используется перед полной перерисовкой динамического списка полей
  // (например, карточек добавленных заданий) — снимает регистрацию со ВСЕХ
  // полей, чьи id начинаются с префикса, чтобы не копились ссылки на уже
  // удалённые из DOM элементы
  function unregisterFieldsWithPrefix(prefix) {
    Array.from(fields.keys()).forEach(id => { if (id.indexOf(prefix) === 0) unregisterField(id); });
  }

  async function resetSession() {
    // «Обновить» отвязывает от старого общего канала и заводит новый, пустой —
    // но НЕ трогает то, что сейчас на экране у самого нажавшего: его текущее
    // задание никуда не девается, просто дальше оно уже не расшарено по
    // старому коду. applyIncomingState({}) вызывается на случай, если сам
    // тренажёр захочет как-то отреагировать на «пустую» сессию — у oge8.html
    // это осознанно no-op (см. проверку typeof state.picker в tsApplyState).
    const c = generateCode();
    // Промпт №75: это та же вкладка и, как правило, тот же ученик — новый
    // только код. Имя в списке сессий и подборка переезжают на новый код,
    // а не теряются (подборка теперь своя у каждой сессии)
    const prev = isLeaderFlag ? code : null;
    // код вкладки — сразу, вместе с переездом подборки: activate() запишет
    // его только после запроса к базе, и всё это время подборка читалась бы
    // по старому коду — пустой
    if (prev && lessonGate()){
      ssSet('mathh:gate:'+c,lessonGate());
      await upsertState(prev,trainerSlug,{__ended:Date.now()});
      ssDel('mathh:gate:'+prev);
    }
    if (prev) { regRecode(prev, c); moveBasket(prev, c); ssSet(TAB_CODE_KEY, c); }
    isLeaderFlag = true; // новая своя сессия — снова главный в ней
    await activate(c, { createIfMissing: true });
    storeRole('leader');
    applyIncomingState({});
  }
  /* ═══ Промпт №79: «Завершить сессию» ═══
     Раньше занятие кончалось только закрытой вкладкой: у ученика сцена
     висела с «Учитель не на связи», его браузер помнил код и при следующем
     заходе на сайт снова уводил на сцену старого занятия, а у учителя
     сессия ещё 30 дней лежала в списке сессий.
     Теперь учитель жмёт «Завершить» — ученикам уходит session_end (дважды:
     одно сообщение может потеряться), строка в базе помечается __ended (по
     ней старую ссылку и переподключившегося ученика встречает «занятие
     завершено»), сессия уходит из списка вместе с подборкой, а вкладка
     учителя продолжает уже с новым кодом — как любая страница платформы.
     У ученика — надпись поверх страницы, на которой он был, и кнопка «На
     главную»; код и роль из его браузера стираются. */
  async function endSession() {
    if (!isLeaderFlag || !code) return false;
    if (window.GroupLesson?.active()) await window.GroupLesson.finishAll(true);
    const report = window.StudentMemory?.reportContext?.();
    const reportEndedAt = Date.now();
    const old = code;
    clearTimeout(saveTimer);
    // Промпт №21 нового списка: пока идут паузы ниже, code ещё старый, и
    // любое отложенное сохранение — своё (тренажёр сам отмечает изменения
    // таймером) или ученика, который как раз что-то вводил, — записывало в
    // строку полный снимок поверх __ended. Ссылка завершённого занятия после
    // этого выглядела живой. Свои сохранения для этого кода глушим, а метку
    // ставим ещё раз в конце, когда ученики уже получили session_end
    endingCode = old;
    const endedMark = { __ended: Date.now(), __trainer: trainerSlug };
    broadcastEvent('session_end', { code: old });
    try { await upsertState(old, trainerSlug, endedMark); } catch (e) {}
    await new Promise(r => setTimeout(r, 450));
    broadcastEvent('session_end', { code: old });
    await new Promise(r => setTimeout(r, 250));
    try { await upsertState(old, trainerSlug, endedMark); } catch (e) {}
    tabsPost({ t: 'bye' });
    ssDel('mathh:gate:'+old);
    forgetSessionCode(old);
    const fresh = generateCode();
    ssSet(TAB_CODE_KEY, fresh);
    isLeaderFlag = true;
    await activate(fresh, { createIfMissing: true });
    storeRole('leader');
    regRemove(old);
    dropBasket(old);
    applyTitle();
    window.StudentMemory?.offerReport?.(report, reportEndedAt);
    return true;
  }
  // стереть этот код из браузера: вкладка, общий ключ, роль, последний
  // введённый — чтобы следующая страница не подключилась к нему снова
  function forgetSessionCode(c) {
    // Завершить занятие можно и вне доски, где модуль временных пометок не загружен.
    ssDel('tsBoardNotes:v1:' + c);
    if (ssGet(TAB_CODE_KEY) === c) { ssDel(TAB_CODE_KEY); ssDel(TAB_ROLE_KEY); }
    // согласие «подключиться» по этой ссылке — тоже: ушёл с занятия или его
    // завершили, и та же ссылка снова спросит, а не подключит молча
    if (ssGet(INVITE_OK_KEY) === c) ssDel(INVITE_OK_KEY);
    try {
      if (localStorage.getItem(GLOBAL_CODE_KEY) === c) { localStorage.removeItem(GLOBAL_CODE_KEY); localStorage.removeItem(ROLE_KEY); }
      if (localStorage.getItem(LAST_JOIN_KEY) === c) localStorage.removeItem(LAST_JOIN_KEY);
    } catch (e) {}
  }
  // ученик: учитель завершил занятие
  function sessionEndedHere(c) {
    if (isLeaderFlag || !code || code !== c) return;
    forgetSessionCode(c);
    if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
    clearTimeout(saveTimer);
    if (channel) { try { SB.removeChannel(channel); } catch (e) {} channel = null; }
    code = null;
    notifyUi();
    // на сцене надпись рисует сама сцена — поверх кадра с последним экраном
    if (IN_STAGE) toStageHost({ type: 'ended' });
    else showEndedScreen(false);
  }
  // Завершение должно дойти и до ученика, потерявшего связь в момент выхода.
  if(personal && ticket){
    let checking=false;
    const entry=JSON.parse(ssGet('mathh:entry:'+lessonAlias)||'null');
    const checkMembership=async()=>{
      if(!code || !entry || checking || stageRetired || isLeaderFlag) return;
      checking=true;
      try{
        const client=entry.mode==='account'?window.StudentMemory?.lessonClient():SB;
        if(!client?.rpc) return;
        const {data,error}=await client.rpc('mathh_lesson',{p:{op:'enter',...entry}});
        if(!error && data && data.ticket!==ticket && !stageRetired) sessionEndedHere(code);
      }catch{}finally{checking=false;}
    };
    setInterval(checkMembership,4000);
    window.addEventListener('online',checkMembership);
  }
  onEvent('lesson_closed', () => { if (personal) sessionEndedHere(code); });
  onEvent('session_end', (d) => { if (d && d.code) sessionEndedHere(d.code); });

  // late: true — ссылка на уже завершённое занятие; 'kicked' — учитель
  // отключил это устройство (промпт №82)
  function showEndedScreen(late) {
    const kicked = late === 'kicked';
    // промпт №21 нового списка: по ссылке никого нет (код неверный)
    const missing = late === 'missing';
    if (IN_ANY_FRAME || document.getElementById('tsEnded')) return;
    const st = document.createElement('style');
    st.textContent = `
      #tsEnded{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;
        padding:20px;box-sizing:border-box;background:rgba(20,22,26,.42);
        backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);font-family:var(--font-ui,system-ui,-apple-system,sans-serif);}
      #tsEnded .ts-ended-card{max-width:380px;width:100%;box-sizing:border-box;text-align:center;padding:28px 24px 20px;
        border-radius:20px;background:var(--glass-strong,#fff);border:1px solid var(--glass-border,rgba(0,0,0,.1));
        box-shadow:var(--shadow,0 12px 40px rgba(0,0,0,.25));color:var(--pencil,#1f2126);
        backdrop-filter:blur(24px) saturate(170%);-webkit-backdrop-filter:blur(24px) saturate(170%);}
      #tsEnded .ts-ended-icon{font-size:34px;line-height:1;margin-bottom:10px;}
      #tsEnded h2{margin:0 0 6px;font-size:21px;font-weight:700;}
      #tsEnded p{margin:0 0 18px;font-size:15px;color:var(--muted-2,#6b7280);line-height:1.45;}
      #tsEnded .ts-ended-home{display:block;width:100%;padding:11px 14px;border-radius:12px;border:none;cursor:pointer;
        background:var(--ink,#2f6fed);color:#fff;font:inherit;font-size:15px;font-weight:600;}
    `;
    document.head.appendChild(st);
    const el = document.createElement('div');
    el.id = 'tsEnded';
    el.innerHTML = `<div class="ts-ended-card" role="dialog" aria-live="polite">
      <div class="ts-ended-icon">${missing ? '🔍' : '👋'}</div>
      <h2>${missing ? 'Сессия не найдена' : kicked ? 'Учитель отключил это устройство' : late ? 'Это занятие уже завершено' : 'Занятие завершено'}</h2>
      <p>${missing ? 'Код неверный или занятие уже закончилось. Попросите у учителя новую ссылку.' : kicked ? 'Если это ошибка — попросите у учителя ссылку ещё раз.' : 'Спасибо за урок, до свидания!'}</p>
      <button class="ts-ended-home" id="tsEndedHome">На главную</button>
    </div>`;
    // «Остаться на этой странице» убрано (просьба Даниила): занятие
    // закончилось или устройство отключили — ученику дальше только на главную
    document.body.appendChild(el);
    el.querySelector('#tsEndedHome').addEventListener('click', () => { location.href = new URL('index.html', location.href).toString(); });
  }

  async function joinByCode(rawCode) {
    const c = cleanJoinCode(rawCode);
    if (!c) return { ok: false, reason: 'empty' };
    storeLastJoinCode(c);
    // код набрали сами — это и есть согласие: страница, на которую уведёт
    // подключение (у неё в адресе ?s=), второй раз не спросит
    ssSet(INVITE_OK_KEY, c);
    isLeaderFlag = false; // подключаемся к чужому коду — дальше синхронизируемся к нему
    const res = await activate(c, { createIfMissing: false, requestSyncFromLeader: true });
    if (res.ok) {
      storeRole('follower');
      // Промпт №75: своей сессии в этой вкладке больше нет — соседи должны
      // увидеть её «закрытой», а из заголовка уходит её имя
      tabsPost({ t: 'bye' });
      applyTitle();
    }
    else { isLeaderFlag = true; ssDel(INVITE_OK_KEY); } // код не найден — остаёмся при своей сессии
    // Промпт №11 нового списка: код ввели в обычном окне — дальше смотрим экран учителя
    // на сцене. Если activate() уже уводит на страницу группы, сцену
    // откроет та страница: у неё в адресе будет ?s=
    if (res.ok && !res.redirecting && canEnterStage()) enterStage(c);
    return res;
  }
  // ── лёгкие «эфемерные» события: не сохраняются, не входят в getState —
  // только для живой трансляции того, что происходит прямо сейчас (например,
  // текущая, ещё не законченная линия на доске) ──
  function broadcastEvent(name, data) {
    if (!channel) return;
    // Промпт №37: без склеек и отложек — событие уходит сразу, как есть
    queueSend({ type: 'broadcast', event: 'ev', payload: { uid: CLIENT_ID, name, data } });
  }
  function onEvent(name, cb) {
    if (!eventListeners.has(name)) eventListeners.set(name, new Set());
    eventListeners.get(name).add(cb);
  }
  function getCode() { return code; }
  function getShareUrl() {
    const u = new URL(location.href);
    u.search = '';
    u.searchParams.set('s', code);
    // На досках в адресе висит #board=<номер> открытой доски учителя. Ученику
    // он ни к чему (доска приходит каналом, а не по номеру), а ссылка с ним
    // выдаёт номер личной доски и выглядит так, будто открывает конкретную
    if (trainerSlug === 'boards') u.hash = '';
    return u.toString();
  }

  /* ═══ Промпт №30: переход между тренажёрами внутри сессии ═══
     Учитель вызывает это вместо обычной навигации (там, где иначе стоял бы
     <a href> или location.href) — так все присоединившиеся ученики
     переходят синхронно вслед за ним, включая переход на главную (index.html,
     слаг 'index'). Присоединившийся вызвать это не может — соответствующие
     кнопки/ссылки должны быть обёрнуты в guardStudentAction('navigate', ...),
     который для него всегда запрещён (см. studentRestricted). */
  async function navigateTo(urlOrSlug) {
    if (isLeaderFlag === false) return; // подстраховка — переход всегда только у главного
    const isBareSlug = /^[a-z0-9_]+$/i.test(urlOrSlug) && !urlOrSlug.includes('.');
    const bareUrl = isBareSlug ? new URL(urlOrSlug + '.html', location.href).toString() : new URL(urlOrSlug, location.href).toString();
    // ВАЖНО: сам «главный» переходит БЕЗ ?s= в адресе — свой код он и так
    // получит на новой странице через общий (глобальный) localStorage, а
    // код в URL означает «я не создатель, а присоединившийся» (см. init()) —
    // если приклеить его и себе, «главный» на новой странице сам себе
    // покажется учеником. Код в ?s= добавляется только в рассылку — её
    // получают ТОЛЬКО присоединившиеся (см. onEvent('navigate', ...) ниже),
    // и именно им он и нужен, чтобы попасть в ту же сессию.
    const followerUrl = (() => {
      const u = new URL(bareUrl);
      if (code) u.searchParams.set('s', code);
      return u.toString();
    })();
    broadcastEvent('navigate', { url: followerUrl });
    // короткая пауза перед уходом со страницы — иначе бывает, что вкладка
    // начинает закрываться/перегружаться раньше, чем сокет успел отправить
    // последний пакет с этим событием, и присоединившиеся его не увидят
    await new Promise(r => setTimeout(r, 150));
    location.href = bareUrl;
  }
  // присоединившийся сам к себе это событие не шлёт (его собственные события
  // отфильтровываются по uid ещё в subscribeChannel), поэтому здесь не нужно
  // отдельно проверять isLeaderFlag у ОТПРАВИТЕЛЯ — только у получателя: если
  // «главный» вдруг тоже получит такое событие (не должен, но на всякий
  // случай) — он сам управляет своей навигацией и никуда «телепортироваться» не должен
  onEvent('navigate', (data) => {
    if (isLeaderFlag) return;
    if (!data || !data.url) return;
    // Промпт №11 нового списка: на сцене страницу меняет сама сцена — она
    // грузит новую во второй, скрытый кадр и показывает, когда та уже
    // нарисовала то же, что у учителя. Сами бы ушли — ученик видел бы
    // пустой кадр и промежуточный экран (список номеров) до задания
    if (IN_STAGE) { toStageHost({ type: 'nav', url: data.url }); return; }
    try { location.href = data.url; } catch (e) {}
  });

  /* ═══ Промпт №11 нового списка: «общий экран» — ученик видит страницу учителя целиком ═══
     Раньше каждый участник верстал страницу под СВОЁ окно: на телефоне
     ученика блоки уже и переносятся иначе, а записи на доске привязаны к
     координатам документа — и то, что учитель обвёл, у ученика оказывалось
     рядом, а не на месте.
     Теперь присоединившийся открывает страницу не напрямую, а внутри
     stage.html: там она лежит в кадре ровно такого размера, как окно
     учителя, и кадр целиком масштабируется под экран ученика. Внутри кадра
     вёрстка, медиазапросы и координаты доски те же, что у учителя, поэтому
     всё совпадает пропорционально без пересчёта координат — уменьшает
     картинку браузер. Страница учителя при этом не меняется вообще.
     Кадр сцены узнаём по имени окна: window.name переживает переходы внутри
     кадра (учитель ушёл на другой тренажёр — кадр перешёл следом и остался
     сценой), а метку в адресе пришлось бы протаскивать через каждый переход. */
  const STAGE_FRAME_NAME = 'tsStageFrame';
  let IN_ANY_FRAME = false;
  try { IN_ANY_FRAME = window.top !== window.self; } catch (e) { IN_ANY_FRAME = true; }
  const IN_STAGE = IN_ANY_FRAME && window.name === STAGE_FRAME_NAME;
  /* Промпт №82: «Обычный режим» (своя вёрстка у ученика) убран. Он работал
     неверно: записи доски и всё, что привязано к месту на экране, у ученика
     в своей вёрстке оказывалось не там, где у учителя. Ученик теперь всегда
     смотрит экран учителя на сцене. Прежний выбор «off» (ключ tsStage:pref)
     больше не читается — кто когда-то нажал кнопку, сам вернётся на сцену.
     Страница без сцены у ученика осталась только для тестов и разбора
     ошибок: tsStage:direct = 1, кнопки для этого нет.
     Ключи нарочно НЕ «trainerSession:…»: readStoredCode() в браузере без
     общего кода берёт первый такой ключ за старый код сессии (поймано
     тестом №54) */
  const STAGE_DIRECT_KEY = 'tsStage:direct';
  function stagePrefOn() { try { return localStorage.getItem(STAGE_DIRECT_KEY) !== '1'; } catch (e) { return true; } }
  try { localStorage.removeItem('tsStage:pref'); } catch (e) {}
  // карточки «+» и живые задания на доске — тоже кадры, но им сцена не нужна
  function canEnterStage() { return !IN_ANY_FRAME && stagePrefOn(); }
  // адрес этой страницы без кода: код сцена добавит сама
  function stageTarget() {
    const u = new URL(location.href);
    u.searchParams.delete('s');
    return (u.pathname.split('/').pop() || 'index.html') + u.search + u.hash;
  }
  function enterStage(c) {
    const u = new URL('stage.html', location.href);
    u.searchParams.set('s', c);
    u.searchParams.set('to', stageTarget());
    location.replace(u.toString());
  }
  // Размер сцены — окно учителя. Ширина без полосы прокрутки (clientWidth):
  // в кадре ученика полосы нет (прячем ниже), и ширина вёрстки совпадает
  // точно, даже если у одного Mac с тонкой полосой, а у другого Windows
  function stageSize() {
    const de = document.documentElement;
    return { w: Math.round((de && de.clientWidth) || window.innerWidth), h: Math.round(window.innerHeight) };
  }
  function toStageHost(msg) {
    if (!IN_STAGE) return;
    try { window.parent.postMessage(Object.assign({ source: 'ts-stage' }, msg), location.origin); } catch (e) {}
  }
  function stageFromLeader(sz) {
    if (isLeaderFlag || !sz || !(sz.w > 0) || !(sz.h > 0)) return;
    toStageHost({ type: 'size', w: sz.w, h: sz.h });
  }
  // где учитель сейчас пишет (координаты окна кадра) — увеличенная сцена
  // держит это место в поле зрения. Штрих шлёт точки по 30 мс, сцене
  // столько не нужно: хватает нескольких раз в секунду
  let stageFocusAt = 0;
  function stageFocus(x, y) {
    if (!IN_STAGE || isLeaderFlag) return;
    const now = Date.now();
    if (now - stageFocusAt < 120) return;
    stageFocusAt = now;
    toStageHost({ type: 'focus', x: Math.round(x), y: Math.round(y) });
  }
  if (IN_STAGE) {
    // полосу прокрутки в кадре прячем: ширина вёрстки = ширина кадра = окно
    // учителя. Прокручивает кадр всё равно учитель (board_view), не ученик
    try {
      const st = document.createElement('style');
      st.textContent = 'html{scrollbar-width:none}html::-webkit-scrollbar{display:none}';
      document.head.appendChild(st);
    } catch (e) {}
    // адрес — чтобы перезагрузка сцены вернула ученика туда же
    toStageHost({ type: 'url', href: location.href, title: document.title });
  }
  // учитель поменял окно (растянул, открыл панель, сменил масштаб браузера)
  // — сцена у учеников меняет размер следом. Кроме resize следим и за самим
  // <html>: полоса прокрутки (Windows, «всегда показывать» на Mac) появляется
  // на длинной странице и съедает ширину без всякого resize
  let stageResizeTimer = null, lastStageKey = '';
  function checkStageSize() {
    if (!isLeaderFlag || !code) return;
    clearTimeout(stageResizeTimer);
    stageResizeTimer = setTimeout(() => {
      if (!isLeaderFlag || !code) return;   // за 150 мс мог стать учеником чужой сессии
      const sz = stageSize(), key = sz.w + 'x' + sz.h;
      if (key === lastStageKey) return;
      lastStageKey = key;
      broadcastEvent('stage_size', sz);
      scheduleSave();   // и в базу: подключившийся позже сразу получит верный размер
    }, 150);
  }
  window.addEventListener('resize', checkStageSize);
  try { if (window.ResizeObserver) new ResizeObserver(checkStageSize).observe(document.documentElement); } catch (e) {}
  onEvent('stage_size', stageFromLeader);

  /* ── ученик оказался не на той странице, где учитель ──
     Обычно ученика переводит событие 'navigate'. Но его можно пропустить
     (связь моргнула в момент перехода), а подключение, прошедшее через
     «живую пробу» канала без строки в базе, вообще не знает, где группа.
     Живой снимок учителя с чужой страницы — верный признак: подождав
     немного (вдруг 'navigate' уже в пути), идём туда же */
  // Запоздавший снимок со страницы, которую учитель уже покинул, тоже
  // «чужой» — поэтому идём, только если и последний снимок учителя всё ещё
  // оттуда: сам учитель на новой странице отвечает на запрос синхронизации
  // быстрее, чем истекает пауза
  let followTimer = null, followTarget = '', lastLeaderTrainer = '';
  // sessionStorage: «сюда меня только что привёл живой учитель» — страница|время
  const FOLLOW_KEY = 'tsFollow:page';
  function followLeaderPage(state) {
    if (isLeaderFlag || !code || !state || !state.__stage || !state.__trainer) return;
    if (followTarget === state.__trainer) return;
    clearTimeout(followTimer);
    const target = state.__trainer;
    followTimer = setTimeout(() => {
      if (isLeaderFlag || !code || followTarget === target || lastLeaderTrainer !== target) return;
      followTarget = target;
      // новая страница не должна верить строке в базе больше, чем живому
      // учителю (см. FOLLOW_KEY у activate)
      ssSet(FOLLOW_KEY, target + '|' + Date.now());
      const url = urlForTrainer(target, code);
      if (IN_STAGE) toStageHost({ type: 'nav', url: url });
      else { try { location.href = url; } catch (e) {} }
    }, 1200);
  }

  /* ── кадр сцены готов: показывает то же, что у учителя ──
     Сцена держит новую страницу скрытой, пока та не догонит учителя. Снимок
     из базы может быть старым (учитель пришёл стрелкой и только что открыл
     прототип — в базе ещё список номеров), поэтому ждём живой снимок
     учителя, пришедший уже после подключения. Нет его за 1,8 с (учитель
     молчит или вышел) — показываем то, что есть */
  let stageActivatedAt = 0, stageReadySent = false;
  // страница может попросить придержать «готово», пока не догрузит своё
  // (доска учителя приходит частями уже после подключения — board-stage.js)
  let readyHolds = 0, readyWanted = false;
  function holdStageReady() { readyHolds++; }
  function releaseStageReady() {
    if (readyHolds > 0) readyHolds--;
    if (!readyHolds && readyWanted) { readyWanted = false; stageReadyNow(); }
  }
  function stageReadyNow() {
    if (!IN_STAGE || stageReadySent) return;
    if (readyHolds) { readyWanted = true; return; }
    stageReadySent = true;
    // небольшая пауза — чтобы пришедшее успело лечь на экран. Не через
    // requestAnimationFrame: кадр, пока ждёт, прозрачен, и браузер вправе
    // придерживать ему отрисовку
    setTimeout(() => toStageHost({ type: 'ready' }), 150);
  }
  function stageActivated() {
    if (!IN_STAGE) return;
    stageActivatedAt = Date.now();
    setTimeout(stageReadyNow, 1800);
  }
  function stageLiveStateArrived() {
    if (IN_STAGE && stageActivatedAt && !stageReadySent) stageReadyNow();
  }

  /* ═══ Промпт №11 нового списка: кто на связи ═══
     Каждый участник раз в 5 секунд шлёт короткий сигнал «я здесь» (кто он:
     учитель/ученик, на сцене ли). Отсюда:
     - учитель видит, сколько учеников сейчас на связи;
     - ученик видит, что учитель пропал (закрыл вкладку, у него упал интернет),
       а не гадает, почему ничего не происходит;
     - молчаливую смерть собственной связи: собеседники сигналили, и вдруг
       тишина дольше трёх сигналов — переспрашиваем, а не ответили — сами
       переподключаемся, не дожидаясь, пока библиотека заметит обрыв.
     Уходя со страницы, участник прощается («bye») — иначе при каждом
     переходе учитель видел бы «на связи» лишнего ученика ещё 15 секунд. */
  const HB_EVERY_MS = 5000, PEER_TTL_MS = 16000;
  const peers = new Map();           // uid -> { at, leader, stage }
  let lastPeerAt = 0, leaderSeenAt = 0;
  let silentStep = 0, silentAt = 0;  // 1 — переспросили, 2 — переподключились
  /* Промпт №82: учитель видит устройства учеников («Устройство 1 ·
     телефон») и может отключить любое — например, забытую вкладку, которая
     висит «на связи» и сбивает счёт. Номер устройства держится, пока
     открыта эта страница учителя. Отключённого не считаем, пока он сам не
     зайдёт заново (его сигнал с просьбой ответить — признак нового входа):
     иначе запоздавшие сигналы его уходящей страницы вернули бы его в список */
  const deviceNo = new Map();        // uid -> номер устройства
  let deviceSeq = 0;
  const kickedUids = new Set();
  function touchPeer(uid, info) {
    if (!uid || uid === CLIENT_ID) return;
    if (kickedUids.has(uid)) {
      if (!(info && info.ask)) return;
      kickedUids.delete(uid);
    }
    const now = Date.now();
    const p = peers.get(uid) || { uid: uid, at: 0, leader: false, stage: false, dv: '' };
    p.at = now;
    if (info) { p.leader = !!info.leader; p.stage = !!info.stage; if (info.dv) p.dv = info.dv; }
    if (!p.leader && !deviceNo.has(uid)) deviceNo.set(uid, ++deviceSeq);
    peers.set(uid, p);
    lastPeerAt = now;
    if (p.leader) leaderSeenAt = now;
    silentStep = 0;
  }
  function forgetPeer(uid) {
    peers.delete(uid);
    if (!peers.size) lastPeerAt = 0;
  }
  function livePeers() {
    const now = Date.now(), out = [];
    peers.forEach((p) => { if (now - p.at < PEER_TTL_MS) out.push(p); });
    return out;
  }
  function studentsOnline() { return livePeers().filter(p => !p.leader).length; }
  function stageViewers() { return livePeers().some(p => !p.leader && p.stage); }
  // учитель молчит дольше трёх сигналов (считая от подключения, если его
  // ещё не слышали) — для ученика это «учитель не на связи»
  function teacherSilent() {
    if (isLeaderFlag || !code || connState !== CONN.ONLINE) return false;
    const since = leaderSeenAt || stageActivatedAt || joinedAt;
    return !!since && Date.now() - since > PEER_TTL_MS;
  }
  let joinedAt = 0;
  function sendHeartbeat(ask) {
    if (!code || !channel) return;
    if (!joinedAt) joinedAt = Date.now();
    const data = { leader: !!isLeaderFlag, stage: IN_STAGE };
    if (!isLeaderFlag) data.dv = DEVICE_KIND;
    // учитель говорит, на какой он странице, — см. «ученик не там, где учитель»
    // у обработчика сигналов: на досках снимков почти нет, и сигнал — единственное,
    // что регулярно приносит ученику страницу учителя
    else data.pg = trainerSlug;
    if (ask) data.ask = 1;
    broadcastEvent('hb', data);
  }
  // что за устройство у ученика — только для подписи в списке учителя
  const DEVICE_KIND = (() => {
    try {
      const ua = navigator.userAgent || '';
      if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) || (/Android/.test(ua) && !/Mobile/.test(ua))) return 'планшет';
      if (/Mobi|iPhone|Android/.test(ua)) return 'телефон';
      return 'компьютер';
    } catch (e) { return ''; }
  })();
  // Подпись устройства не участвует в выдаче прав и не попадает в снимок урока.
  const studentNameKey = 'tsStage:studentName';
  function cleanStudentName(value) {
    return typeof value === 'string' ? value.slice(0, 40).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ')
      .replace(/\s+/g, ' ').trim() : '';
  }
  function storedStudentName() {
    try { return cleanStudentName(localStorage.getItem(studentNameKey)); } catch { return ''; }
  }
  let studentName = storedStudentName(), nameSentAt = 0;
  function showStudentName() {
    if (!code || isLeaderFlag || stageRetired || connState !== CONN.ONLINE) return;
    nameSentAt = Date.now();
    broadcastEvent('student_label', { name: studentName });
  }
  onEvent('hb', data => {
    // Повтор нужен при переходе учителя на другую страницу или потере первого сообщения.
    if (data?.leader && (studentName || nameSentAt) && (data.ask || Date.now() - nameSentAt > 15000)) showStudentName();
  });
  if (IN_STAGE) window.addEventListener('message', e => {
    if (e.origin !== location.origin || e.source !== parent || e.data?.source !== 'ts-stage-host' ||
        e.data.type !== 'student-name') return;
    studentName = cleanStudentName(e.data.name);
    showStudentName();
  });
  onEvent('student_label', (data, uid) => {
    const peer = peers.get(uid);
    if (!isLeaderFlag || !peer || peer.leader || typeof data?.name !== 'string') return;
    const name = cleanStudentName(data.name);
    if (peer.name === name) return;
    peer.name = name;
    notifyUi();
  });
  function studentDevices() {
    return livePeers().filter(p => !p.leader)
      .map(p => ({ uid: p.uid, no: deviceNo.get(p.uid) || 0, dv: p.dv || '', name: p.name || '' }))
      .sort((a, b) => a.no - b.no);
  }
  function kickDevice(uid) {
    if (!isLeaderFlag || !code || !uid) return;
    const admitted=[...links.values()].find(link=>link.uid===uid);
    if(admitted){ window.GroupLesson?.disconnect(admitted.member.id); return; }
    broadcastEvent('kick', { uid: uid });
    // второй раз — одно сообщение может потеряться
    setTimeout(() => broadcastEvent('kick', { uid: uid }), 500);
    kickedUids.add(uid);
    forgetPeer(uid);
    lastConnSig = '';
    reportConn();
  }
  // ученик: учитель отключил это устройство
  onEvent('kick', (d) => { if (d && d.uid === CLIENT_ID && !isLeaderFlag) leaveSession('kicked'); });

  /* «Обновить» у устройства ученика в панели учителя. Зачем: у ученика бывает,
     что страница «застряла» — доска учителя не догрузилась, кадр сцены
     остался на старом экране, — а сам ученик (часто ребёнок) не знает, что
     нажать, или сидит с планшета, где перезагрузка неочевидна. Учитель
     перезагружает ему страницу сам, не прерывая занятия: код и роль живут во
     вкладке ученика, поэтому после перезагрузки он сразу снова в той же
     сессии и на той же странице, что учитель.
     Сообщение уходит дважды (одно может потеряться), а перезагрузиться нужно
     один раз — поэтому у просьбы свой номер, и выполненный номер помнится
     во вкладке: повтор, пришедший уже на свежую страницу, её не перезагрузит */
  const RELOAD_DONE_KEY = 'tsReload:done';
  function reloadStudent(uid) {
    if (!isLeaderFlag || !code) return;
    const rid = generateCode(8);
    const data = { uid: uid || '*', rid: rid };
    broadcastEvent('reload_page', data);
    setTimeout(() => broadcastEvent('reload_page', data), 500);
  }
  // перезагрузить страницу ученика целиком. На сцене — саму сцену, а не только
  // кадр: «застрять» может и сцена (ждёт кадр, который так и не сказал
  // «готово»), а сцена при загрузке заново заводит кадр с той страницей, где
  // сейчас учитель
  function reloadOwnPage(rid) {
    // на сцене номер просьбы проверяет сама сцена: просьба доходит и до
    // кадра, который сцена уже убирает (старая страница после перехода), —
    // запомни номер он, кадр на экране счёл бы просьбу выполненной
    if (IN_STAGE) { toStageHost({ type: 'reload', rid: rid || '' }); return; }
    if (rid) {
      if (ssGet(RELOAD_DONE_KEY) === rid) return;
      ssSet(RELOAD_DONE_KEY, rid);
    }
    try { location.reload(); } catch (e) {}
  }
  onEvent('reload_page', (d) => {
    if (!d || isLeaderFlag || !d.rid) return;
    if (d.uid !== '*' && d.uid !== CLIENT_ID) return;
    reloadOwnPage(d.rid);
  });

  /* Промпт №82: ученик сам выходит из сессии («Выйти из сессии» в панели) —
     или его отключил учитель. Код и роль стираются из браузера: следующий
     заход на сайт — обычная страница, а не сцена этого занятия */
  function leaveSession(kind) {
    if (isLeaderFlag || !code) return;
    const c = code, ch = channel;
    try { if (ch) ch.send({ type: 'broadcast', event: 'ev', payload: { uid: CLIENT_ID, name: 'bye', data: {} } }); } catch (e) {}
    forgetSessionCode(c);
    if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
    clearTimeout(saveTimer);
    channel = null;
    code = null;
    // канал снимаем чуть позже — чтобы прощание успело уйти
    setTimeout(() => { try { if (ch) SB.removeChannel(ch); } catch (e) {} }, 300);
    notifyUi();
    if (IN_STAGE) { toStageHost({ type: kind === 'kicked' ? 'kicked' : 'left' }); return; }
    if (kind === 'kicked') { showEndedScreen('kicked'); return; }
    location.href = new URL('index.html', location.href).toString();
  }
  /* Экран не гаснет, пока идёт занятие (wake-lock.js). На сцене ученика
     этим занимается сама сцена (stage.html), здесь — окно верхнего уровня:
     учитель, у которого на связи ученики (ведёт урок с планшета или
     ноутбука и подолгу только говорит), и ученик без сцены. Модуль
     подгружается, только когда понадобился */
  let wakeWanted = false;
  function syncWakeLock() {
    if (IN_ANY_FRAME) return;
    const want = !!code && (isLeaderFlag ? studentsOnline() > 0 : true);
    if (want === wakeWanted) return;
    wakeWanted = want;
    const go = () => { try { if (window.MathhWakeLock) window.MathhWakeLock[wakeWanted ? 'hold' : 'release'](); } catch (e) {} };
    if (window.MathhWakeLock || !want) { go(); return; }
    if (document.querySelector('script[data-wake-lock]')) return;
    const sc = document.createElement('script');
    sc.src = new URL('wake-lock.js', location.href).toString();
    sc.dataset.wakeLock = '1';
    sc.onload = go;
    (document.head || document.documentElement).appendChild(sc);
  }
  setInterval(() => {
    sendHeartbeat(false);
    syncWakeLock();
    // молчаливая смерть связи (см. выше)
    if (!code || connState !== CONN.ONLINE || !lastPeerAt) return;
    const now = Date.now();
    if (silentStep === 0 && now - lastPeerAt > PEER_TTL_MS) {
      silentStep = 1; silentAt = now;
      requestSyncFromPeers();
    } else if (silentStep === 1 && now - silentAt > 4000) {
      // никто не ответил: либо все ушли, либо мертва наша связь. Одно
      // переподключение ничего не стоит; дальше ждём, пока кто-то появится
      // Состояние «переподключаемся» ставим честно: связь, скорее всего,
      // была мёртвой, и после подписки нужно запросить пропущенное (это
      // делает ветка «wasBroken» в subscribeChannel)
      silentStep = 2;
      setConnState(CONN.RECONNECTING);
      reconnectNow();
    }
  }, HB_EVERY_MS);
  // Кадр сцены, который сцена заменила новым, не прощается: при смене
  // страницы сцена держит старый кадр, пока новый не готов, а номер
  // участника у них общий (он в sessionStorage вкладки) — прощание старого
  // кадра «выписало» бы уже подключившийся новый. Перед заменой сцена
  // говорит кадру «retire». Промпт №82: остальные кадры сцены прощаются —
  // раньше закрытая вкладка ученика ещё 16 с числилась у учителя на связи
  let stageRetired = false;
  if (IN_STAGE) window.addEventListener('message', (e) => {
    const d = e.data;
    if (!(e.origin === location.origin && e.source === window.parent && d && d.source === 'ts-stage-host')) return;
    if (d.type === 'retire') stageRetired = true;
    // кнопка-дверь на панели сцены: ученик выходит из занятия сам — тем же
    // путём, что «Выйти из сессии» в панели (прощание, код и роль забыты,
    // сцена уходит на главную)
    if (d.type === 'leave') leaveSession('left');
  });
  window.addEventListener('pagehide', () => {
    if (code && channel && !(IN_STAGE && stageRetired)) { try { channel.send({ type: 'broadcast', event: 'ev', payload: { uid: CLIENT_ID, name: 'bye', data: {} } }); } catch (e) {} }
  });
  function onSocketHeartbeat(status) {
    if (!code) return;
    if (status === 'timeout' || status === 'disconnected' || status === 'error') {
      if (connState === CONN.ONLINE) setConnState(CONN.RECONNECTING);
      // библиотека переподключит сокет сама; если канал после этого не
      // вернётся, его поднимет наш keepalive (channelLooksAlive)
    }
  }
  // панель и сцена — раз в секунду: «учитель не на связи» наступает не по
  // событию, а по отсутствию событий
  let lastConnSig = '';
  function reportConn() {
    // номера устройств — в подпись: отключили одно, подключилось другое, а
    // счёт тот же — список у учителя всё равно должен обновиться
    const sig = connState + '|' + (teacherSilent() ? 'silent' : 'ok') + '|' + studentsOnline()
      + '|' + (isLeaderFlag ? studentDevices().map(d => d.no).join(',') : '');
    if (sig === lastConnSig) return;
    lastConnSig = sig;
    notifyUi();
    toStageHost({ type: 'conn', state: connState, teacher: teacherSilent() ? 'silent' : 'ok' });
  }
  setInterval(reportConn, 1000);

  /* ═══ Промпт №11 нового списка: курсор учителя на сцене ═══
     Учитель водит мышью (или пером по планшету) — у учеников на сцене видно
     стрелку ровно там же: «вот сюда смотри», даже когда он ничего не пишет.
     Координаты — окна страницы, у ученика на сцене они те же. Шлём не чаще
     раз в 50 мс и только если кто-то смотрит на сцене: ученикам в обычном
     режиме (своя вёрстка) чужие координаты бессмысленны */
  const CURSOR_MS = 50;
  let curLast = 0, curTimer = null, curPending = null, curShown = false;
  /* «Курсор-инструмент»: ученик видел у учителя всегда одну красную стрелку,
     а учитель у себя — ручку, «руку», крестик, кольцо ластика. По стрелке
     ученику не понять, пишет учитель сейчас или двигает доску. Поэтому вместе
     с координатами уходит и вид курсора (l): CSS-курсор элемента под
     указателем — ровно то, что рисует браузер у учителя, без знания, какой
     инструмент на какой странице, — плюс то, что страница рисует сама поверх
     курсора (кольцо ластика на доске, __tsCursorExtra).
     Вид у ручки — картинка с цветом чернил, килобайта два: в каждое
     сообщение раз в 50 мс его не кладём, только когда поменялся и раз в
     LOOK_RESEND_MS — для ученика, подключившегося посреди урока */
  const LOOK_RESEND_MS = 2000;
  let curTarget = null, curLastMsg = null, lookKey = '', lookSentAt = 0;
  function cursorLook() {
    let c = 'auto';
    const t = curTarget;
    try {
      // элемент мог быть в кадре своей страницы (карточки «+») — стиль
      // спрашиваем у его окна
      if (t && t.nodeType === 1 && t.isConnected) c = t.ownerDocument.defaultView.getComputedStyle(t).cursor || 'auto';
    } catch (e) {}
    const look = { c: c };
    if (typeof window.__tsCursorExtra === 'function') {
      try { const ex = window.__tsCursorExtra(t); if (ex) Object.assign(look, ex); } catch (e) {}
    }
    return look;
  }
  function flushCursor() {
    curTimer = null;
    if (!curPending) return;
    curLast = Date.now();
    if (!curPending.h) {
      const look = cursorLook(), key = JSON.stringify(look);
      if (key !== lookKey || curLast - lookSentAt > LOOK_RESEND_MS) {
        curPending.l = look; lookKey = key; lookSentAt = curLast;
      }
      curLastMsg = { x: curPending.x, y: curPending.y, d: curPending.d };
    }
    broadcastEvent('cursor', curPending);
    curShown = !curPending.h;
    curPending = null;
  }
  // Инструмент сменили клавишей или поменяли цвет ручки, а мышь стоит —
  // движений нет, и ученик так и видел бы прежний вид. Сверяем сами
  setInterval(() => {
    if (!curShown || !curLastMsg || curPending || !isLeaderFlag || !code || !channel || !stageViewers()) return;
    if (JSON.stringify(cursorLook()) !== lookKey) queueCursor(Object.assign({}, curLastMsg), true);
  }, 250);
  function queueCursor(c, now) {
    if (!isLeaderFlag || !code || !channel || !stageViewers()) return;
    curPending = c;
    if (now) { clearTimeout(curTimer); flushCursor(); return; }
    if (curTimer) return;
    curTimer = setTimeout(flushCursor, Math.max(0, CURSOR_MS - (Date.now() - curLast)));
  }
  function cursorFromEvent(e, dx, dy, now) {
    const x = e.clientX + dx, y = e.clientY + dy;
    // страница может попросить не показывать курсор в части окна, которой у
    // ученика нет (панель тренажёров на доске, см. board-stage.js)
    if (typeof window.__tsCursorMask === 'function') {
      let masked = false;
      try { masked = !!window.__tsCursorMask(x, y); } catch (err) {}
      if (masked) { hideCursor(); return; }
    }
    curTarget = e.target;
    queueCursor({ x: Math.round(x), y: Math.round(y), d: e.buttons ? 1 : 0 }, now);
  }
  function hideCursor() { if (curShown) queueCursor({ h: 1 }, true); }
  function hookCursor(win, offset) {
    const o = offset || (() => [0, 0]);
    win.addEventListener('pointermove', (e) => { const [dx, dy] = o(); cursorFromEvent(e, dx, dy, false); }, { capture: true, passive: true });
    win.addEventListener('pointerdown', (e) => { const [dx, dy] = o(); cursorFromEvent(e, dx, dy, true); }, { capture: true, passive: true });
    win.addEventListener('pointerup', (e) => { const [dx, dy] = o(); cursorFromEvent(e, dx, dy, true); }, { capture: true, passive: true });
  }
  if (!IN_ANY_FRAME) {
    hookCursor(window);
    window.addEventListener('mouseout', (e) => { if (!e.relatedTarget) hideCursor(); });
    window.addEventListener('blur', () => setTimeout(() => { if (!document.hasFocus()) hideCursor(); }, 0));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') hideCursor(); });
    // Над карточками «+» и калькулятором в столбик мышь уходит в кадры своей
    // страницы, и родитель её движений не видит — курсор у ученика замирал бы
    // на краю карточки. Кадры своего сайта подслушиваем тоже, со сдвигом
    setInterval(() => {
      if (!isLeaderFlag || !code) return;
      document.querySelectorAll('iframe').forEach((f) => {
        let w = null;
        try { w = f.contentWindow; if (!w || !w.document || w.__tsCursorHooked) return; } catch (e) { return; }
        w.__tsCursorHooked = true;
        hookCursor(w, () => { const r = f.getBoundingClientRect(); return [r.left + (f.clientLeft || 0), r.top + (f.clientTop || 0)]; });
      });
    }, 1500);
  }
  onEvent('cursor', (c) => {
    if (!IN_STAGE || isLeaderFlag) return;
    // страница может стоять не так, как у учителя (кадр слайда у ученика,
    // board-stage.js): она сама переводит точку; null — точке здесь нет места
    let msg = c;
    if (!c.h && typeof window.__tsCursorMap === 'function') {
      let m;
      try { m = window.__tsCursorMap(c.x, c.y); } catch (err) {}
      if (m === null) msg = { h: 1 };
      else if (m) {
        msg = Object.assign({}, c, { x: Math.round(m.x), y: Math.round(m.y) });
        // кольцо ластика — в масштабе этой страницы, а не окна учителя
        if (c.l && c.l.r && m.k) msg.l = Object.assign({}, c.l, { r: c.l.r * m.k });
      }
    }
    toStageHost(Object.assign({ type: 'cursor' }, msg));
  });

  /* ── прокрутка страниц без доски (главная, список номеров) ──
     На тренажёрах прокрутку повторяет доска (board_view). На главной доски
     нет, а учитель листает список тренажёров — ученик на сцене листает
     следом */
  let scrollTimer = null;
  window.addEventListener('scroll', () => {
    if (window.__boardBroadcastView || !isLeaderFlag || !code || scrollTimer || !stageViewers()) return;
    scrollTimer = setTimeout(() => {
      scrollTimer = null;
      broadcastEvent('stage_scroll', { x: Math.round(window.scrollX), y: Math.round(window.scrollY) });
    }, 80);
  }, { passive: true });
  onEvent('stage_scroll', (d) => {
    if (!IN_STAGE || isLeaderFlag || !d || window.__boardBroadcastView) return;
    try { window.scrollTo(d.x || 0, d.y || 0); } catch (e) {}
  });

  /* ═══ Промпт №11 нового списка: всё, что учитель открыл, — открыто и у ученика ═══
     Калькуляторы «Сложить/Вычесть/…», их история, история примеров,
     колонка «+», доска, «свернуть подсказки», клавиатура, «свой пример»,
     тема. Это состояние интерфейса, а не задания: тренажёры его в снимок не
     кладут, и у ученика на сцене всё это оставалось закрытым. Учитель
     описывает, что у него открыто (по общим для всех тренажёров кнопкам), а
     ученик на сцене нажимает те же кнопки у себя, пока не совпадёт. Чего на
     странице нет — просто пропускается. Только на сцене: ученику в обычном
     режиме своё открывать и закрывать никто не мешает */
  let mirrorApplying = false;
  function byId(id) { return document.getElementById(id); }
  function shown(el) { return !!el && el.style.display === 'block'; }
  function uiSnapshot() {
    const de = document.documentElement;
    const calcBtn = document.querySelector('.calc-tool-btn[data-op].active');
    const rail = byId('addRail'), kp = byId('keypadFloat');
    return {
      theme: de.getAttribute('data-theme') || 'light',
      board: de.getAttribute('data-board') === 'on',
      focus: de.getAttribute('data-focus') === 'on',
      calc: calcBtn ? calcBtn.dataset.op : '',
      calcHist: shown(byId('calcHistoryPanel')),
      exHist: shown(byId('exampleHistoryPanel')),
      rail: !!(rail && rail.classList.contains('open')),
      custom: shown(byId('customSheet')),
      kp: kp ? kp.style.display === 'block' : null,
    };
  }
  let uiWant = null, lastUiSent = '';
  const uiActedAt = {};
  function uiFromLeader(ui) {
    if (ui && ui.theme && !isLeaderFlag) leaderTheme = ui.theme;
    if (!IN_STAGE || isLeaderFlag || !ui) return;
    uiWant = ui;
    uiReconcile();
  }
  function uiReconcile() {
    if (!uiWant) return;
    const want = uiWant, have = uiSnapshot(), now = Date.now();
    // одна и та же кнопка — не чаще раза в 1,2 с: открытие бывает не
    // мгновенным (калькулятор грузит свой кадр), и без паузы мы бы
    // нажимали «открыть-закрыть» по кругу
    const act = (key, fn) => {
      if (now - (uiActedAt[key] || 0) < 1200) return;
      uiActedAt[key] = now;
      mirrorApplying = true;
      try { fn(); } catch (e) {} finally { mirrorApplying = false; }
    };
    const click = (el) => { if (el) el.click(); };
    if (want.theme && want.theme !== have.theme) applyRemoteTheme(want.theme);
    if (want.board !== have.board) act('board', () => click(byId('boardVisibilityToggle')));
    if (want.focus !== have.focus) act('focus', () => click(byId('focusToggle')));
    if (want.calc !== have.calc) act('calc', () => click(want.calc
      ? document.querySelector('.calc-tool-btn[data-op="' + want.calc + '"]') : byId('calcPanelClose')));
    if (want.calcHist !== have.calcHist) act('calcHist', () => click(byId(want.calcHist ? 'calcHistoryBtn' : 'calcHistoryClose')));
    if (want.exHist !== have.exHist) act('exHist', () => click(byId(want.exHist ? 'exampleHistoryToggle' : 'exampleHistoryClose')));
    if (want.rail !== have.rail) act('rail', () => click(byId('addRailToggle')));
    if (want.custom !== have.custom) act('custom', () => click(byId('customToggle')));
    if (want.kp != null && have.kp != null && want.kp !== have.kp) act('kp', () => click(byId(want.kp ? 'kpToggle' : 'kpClose')));
  }
  onEvent('ui', uiFromLeader);
  setInterval(() => {
    if (isLeaderFlag) {
      if (!code || !channel) return;
      let sig;
      try { sig = JSON.stringify(uiSnapshot()); } catch (e) { return; }
      if (sig === lastUiSent) return;
      lastUiSent = sig;
      broadcastEvent('ui', JSON.parse(sig));
    } else if (IN_STAGE) {
      uiReconcile();   // страница ученика могла закрыть что-то сама (новое задание)
    }
    followerThemeTick();
  }, 300);

  /* ═══ Промпт №82: всё, что набрано в полях, и ход решения по шагам ═══
     Поля ответа синхронизировались только там, где тренажёр сам
     регистрировал их (registerField) — примерно в половине тренажёров. В
     остальных (ОГЭ №7, №10 и др.) ученик не видел, что набирает учитель, и
     наоборот, а в полях шагов решения — нигде. Теперь любое текстовое поле
     страницы повторяется у собеседника само: по пути в разметке от
     ближайшего элемента с id (у собеседника та же страница и тот же экран).
     Значение ставится вместе с событием input — от него у виджетов шагов
     оживает кнопка «ОК» и переходит фокус, как при наборе руками.
     Нажатия повторяются не все, а только в областях, которые страница сама
     объявила (mirrorActions): шаги решения, «Решить по шагам», ответ
     внизу. Всё остальное — новое задание, выбор ответа, «+» — уже идёт
     общим снимком, и повтор нажатия сделал бы действие дважды. Enter в поле
     такой области повторяется как Enter: многие поля отправляют ответ по
     нему, минуя кнопку */
  let mirrorReplay = false;            // сейчас повторяем пришедшее — назад не шлём
  let mirrorRoots = [];                // [{ sel, perm }]
  let mirrorSig = null;                // подпись задания: чужое задание — не повторяем
  let suppressClickMirror = false;     // нажатие изнутри обработчика Enter — уже ушло как Enter
  const MIRROR_SKIP_IDS = new Set(['cpR', 'cpG', 'cpB']);   // поля выбора цвета пера
  const INPUT_TYPES = new Set(['', 'text', 'number', 'search', 'tel', 'url', 'email']);
  function mirrorActions(list, opts) {
    mirrorRoots = (list || []).map(x => typeof x === 'string' ? { sel: x } : x).filter(x => x && x.sel);
    mirrorSig = opts && typeof opts.sig === 'function' ? opts.sig : null;
  }
  function currentSig() {
    if (!mirrorSig) return '';
    try { return String(mirrorSig() || ''); } catch (e) { return ''; }
  }
  function domPath(el) {
    const parts = [];
    let n = el;
    while (n && n.nodeType === 1 && n !== document.body && n !== document.documentElement) {
      if (n.id && document.getElementById(n.id) === n) { parts.unshift('#' + n.id); return parts.join('>'); }
      const p = n.parentElement;
      if (!p) break;
      parts.unshift(String(Array.prototype.indexOf.call(p.children, n)));
      n = p;
    }
    parts.unshift('B');
    return parts.join('>');
  }
  function resolvePath(path) {
    if (typeof path !== 'string' || !path) return null;
    const parts = path.split('>');
    const head = parts.shift();
    let n = head === 'B' ? document.body : head.charAt(0) === '#' ? document.getElementById(head.slice(1)) : null;
    for (const i of parts) { if (!n) return null; n = n.children[+i]; }
    return n || null;
  }
  function isRegisteredField(el) {
    for (const e of fields.values()) if (e.el === el) return true;
    return false;
  }
  function mirrorableInput(el) {
    if (!el || !el.tagName) return false;
    if (el.tagName === 'INPUT') { if (!INPUT_TYPES.has(String(el.type || '').toLowerCase())) return false; }
    else if (el.tagName !== 'TEXTAREA') return false;
    if (MIRROR_SKIP_IDS.has(el.id)) return false;
    if (el.closest && el.closest('.ts-share-pop, #tsEnded, [data-ts-nomirror], #smBar')) return false;
    return !isRegisteredField(el);
  }
  function mirrorRootOf(el) {
    if (!el || !el.closest) return null;
    for (const r of mirrorRoots) { if (el.closest(r.sel)) return r; }
    return null;
  }
  function canMirror() { return !!code && !!channel && !applyingRemote && !mirrorReplay && !mirrorApplying; }
  function replay(fn) {
    mirrorReplay = true; mirrorApplying = true;   // ограничения ученика на повтор не действуют
    try { fn(); } catch (e) {} finally { mirrorReplay = false; mirrorApplying = false; }
  }

  document.addEventListener('input', (e) => {
    const el = e.target;
    if (!canMirror() || !mirrorableInput(el)) return;
    if (personal && !window.__boardViewer) { privateDraft(domPath(el),el); return; }
    // Ученический ответ проходит через проверку текущей карточки у учителя.
    if (window.__boardViewer && el.id.startsWith('bd-answer:')) return;
    el.__tsLocalAt = Date.now();
    broadcastEvent('gin', { k: domPath(el), v: el.value, t: trainerSlug, g: currentSig() });
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !canMirror()) return;
    const el = e.target;
    if (!mirrorableInput(el) || !mirrorRootOf(el)) return;
    broadcastEvent('gkey', { k: domPath(el), v: el.value, t: trainerSlug, g: currentSig() });
    // обработчик страницы может сам нажать «ОК» — то нажатие у собеседника
    // сделает его же Enter, второй раз слать не надо
    suppressClickMirror = true;
    setTimeout(() => { suppressClickMirror = false; }, 0);
  }, true);
  document.addEventListener('click', (e) => {
    if (!mirrorRoots.length || suppressClickMirror || !canMirror()) return;
    const r = mirrorRootOf(e.target);
    if (!r) return;
    // ученику нельзя то, что запретил учитель, — тогда и у учителя не повторяем
    if (!isLeaderFlag && r.perm && studentRestricted(r.perm)) return;
    const target = e.target.closest('button, a, label, [role="button"], input[type="button"], input[type="submit"], input[type="checkbox"], input[type="radio"]') || e.target;
    broadcastEvent('gclick', { k: domPath(target), t: trainerSlug, g: currentSig() });
  }, true);

  // пришло раньше, чем у нас появилось само поле (шаг ещё рисуется) —
  // подождём немного, но не дольше 3 с: позже это уже другое поле
  const pendingInputs = new Map();     // путь -> { v, at }
  function mirrorFits(d) {
    if (!d || d.t !== trainerSlug) return false;
    const mine = currentSig();
    return !d.g || !mine || d.g === mine;
  }
  function setMirroredInput(k, v) {
    if (personal && ownFields.has(k) && resolvePath(k)) { receiveField(k,resolvePath(k),v); return; }
    // Старая вкладка или сохранённый снимок адресовали карточку по месту в слое.
    // У зрителя на этом месте может быть другое задание.
    if (typeof k === 'string' && k.startsWith('#bdTaskLayer>')) return;
    if (window.BoardSessionAnswers?.ownsMirrorKey(k)) { pendingInputs.delete(k); return; }
    const el = resolvePath(k);
    if (!el || !mirrorableInput(el)) { pendingInputs.set(k, { v: v, at: Date.now() }); return; }
    // сам сейчас печатает — не перебиваем, но и не теряем: поставим, когда
    // пауза пройдёт (иначе последняя правка собеседника пропала бы навсегда)
    if (Date.now() - (el.__tsLocalAt || 0) < LOCAL_EDIT_GRACE_MS) { pendingInputs.set(k, { v: v, at: Date.now() }); return; }
    pendingInputs.delete(k);
    if (el.value === v) return;
    replay(() => {
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  setInterval(() => {
    if (!pendingInputs.size) return;
    const now = Date.now();
    pendingInputs.forEach((p, k) => {
      if (now - p.at > 3000) { pendingInputs.delete(k); return; }
      if (resolvePath(k)) setMirroredInput(k, p.v);
    });
  }, 150);
  onEvent('gin', (d) => { if (mirrorFits(d)) setMirroredInput(d.k, String(d.v == null ? '' : d.v)); });
  onEvent('gkey', (d) => {
    if (!mirrorFits(d) || window.BoardSessionAnswers?.ownsMirrorKey(d.k)) return;
    const el = resolvePath(d.k);
    if (!el) return;
    replay(() => {
      if (typeof d.v === 'string' && el.value !== d.v) { el.value = d.v; el.dispatchEvent(new Event('input', { bubbles: true })); }
      const ev = new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true });
      try { Object.defineProperty(ev, 'keyCode', { get: () => 13 }); Object.defineProperty(ev, 'which', { get: () => 13 }); } catch (e) {}
      el.dispatchEvent(ev);
    });
  });
  onEvent('gclick', (d) => {
    if (!mirrorFits(d)) return;
    const run = () => {
      const el = resolvePath(d.k);
      if (!el) return false;
      replay(() => el.click());
      return true;
    };
    // кнопка следующего шага может появиться чуть позже, чем пришло нажатие
    if (!run()) setTimeout(run, 400);
  });
  // в полный снимок (подключился или переподключился собеседник) — что
  // сейчас набрано в полях, иначе он увидел бы их пустыми до первой правки
  function inputsSnapshot() {
    const out = {};
    let n = 0;
    try {
      document.querySelectorAll('input, textarea').forEach((el) => {
        if (n >= 60 || !el.value || el.value.length > 300 || !mirrorableInput(el)) return;
        if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return;
        out[domPath(el)] = el.value;
        n++;
      });
    } catch (e) {}
    return n ? out : null;
  }

  /* ═══ Правка «оформление как у учителя» ═══
     Ученик в сессии менял себе светлую/тёмную тему кнопкой 🌙, у учителя
     ничего не менялось — и они начинали видеть разное: то, что учитель пишет
     тёмными чернилами на светлом листе, у ученика на тёмном листе выглядит
     иначе (цвета «по теме» пересчитываются), и они перестают понимать друг
     друга по цвету. Поэтому у ученика в сессии кнопки темы нет вовсе (и на
     сцене, и в обычном режиме — тему ему всё равно переписывает каждый
     снимок учителя), а тема держится учительская: если её что-то сменило
     (системная тема, старая вкладка), через доли секунды она возвращается.
     Кадр сцены — всегда ученик, ему класс ставим сразу при загрузке, чтобы
     кнопка не мелькнула до первого тика */
  (function () {
    try {
      const st = document.createElement('style');
      st.textContent = 'html.ts-follower #themeToggle{display:none!important;}';
      (document.head || document.documentElement).appendChild(st);
      if (IN_STAGE) document.documentElement.classList.add('ts-follower');
    } catch (e) {}
  })();
  function followerThemeTick() {
    const follower = IN_STAGE || (!isLeaderFlag && !!code);
    try { document.documentElement.classList.toggle('ts-follower', follower); } catch (e) {}
    if (!follower || !leaderTheme) return;
    let have = 'light';
    try { have = document.documentElement.getAttribute('data-theme') || 'light'; } catch (e) {}
    if (have !== leaderTheme) applyRemoteTheme(leaderTheme);
  }

  /* ═══ Промпт №75: список сессий и связь между вкладками ═══
     Список сессий этого компьютера лежит в localStorage (общий для вкладок):
     имя, номер, на какой странице сессия была в последний момент и когда.
     Вкладка обновляет свою строку при каждом переходе, раз в 10 с и уходя,
     поэтому закрытую по ошибке сессию можно открыть там же, где остановились:
     состояние тренажёра подтянется из базы (как при обычной перезагрузке),
     доска — из своего хранилища по #board= в адресе.
     Какие сессии открыты прямо сейчас, вкладки узнают друг у друга через
     BroadcastChannel: «кто здесь?» → «я, код такой-то». Отвечают только
     вкладки, где идёт своя сессия (учитель), и только верхнее окно. */
  // Ключ НЕ «trainerSession:…»: readStoredCode() принял бы его за старый код
  const REG_KEY = 'tsSessions:v1';
  const REG_MAX = 30;
  const REG_TTL_MS = 30 * 24 * 3600 * 1000;
  // номер «Сессия N» — наименьший свободный среди сессий последних 12 часов:
  // каждый учебный день счёт идёт снова с 1, а не растёт до «Сессии 47»
  const REG_NUM_WINDOW_MS = 12 * 3600 * 1000;
  // подборка своя у каждой сессии — ключ тот же, что в basket-core.js
  const BASKET_KEY = 'ogeBasket:v1';
  function basketKey(c) { return BASKET_KEY + ':' + c; }
  function moveBasket(from, to) {
    try {
      const v = localStorage.getItem(basketKey(from));
      if (v === null) return;
      if (localStorage.getItem(basketKey(to)) === null) localStorage.setItem(basketKey(to), v);
      localStorage.removeItem(basketKey(from));
    } catch (e) {}
  }
  function dropBasket(c) { try { localStorage.removeItem(basketKey(c)); } catch (e) {} }

  function regRead() {
    try {
      const v = JSON.parse(localStorage.getItem(REG_KEY) || '[]');
      return Array.isArray(v) ? v.filter(e => e && typeof e.code === 'string') : [];
    } catch (e) { return []; }
  }
  function regWrite(list) {
    const now = Date.now();
    const keep = list.filter(e => now - (e.updatedAt || 0) < REG_TTL_MS)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .slice(0, REG_MAX);
    // у выпавших из списка сессий подборка больше никому не видна — убираем,
    // чтобы не копить её в localStorage (у него потолок около 5 МБ на сайт)
    const kept = new Set(keep.map(e => e.code));
    list.forEach(e => { if (!kept.has(e.code) && e.code !== code) dropBasket(e.code); });
    try { localStorage.setItem(REG_KEY, JSON.stringify(keep)); } catch (e) {}
  }
  function regGet(c) { return regRead().find(e => e.code === c) || null; }
  function regNextNumber(list) {
    const now = Date.now(), used = new Set();
    list.forEach(e => { if (e.n && now - (e.updatedAt || 0) < REG_NUM_WINDOW_MS) used.add(e.n); });
    openTabCodes().forEach(c => { const e = list.find(x => x.code === c); if (e && e.n) used.add(e.n); });
    let k = 1;
    while (used.has(k)) k++;
    return k;
  }
  function regTouch(c, patch) {
    if (!c) return null;
    const list = regRead(), now = Date.now();
    let e = list.find(x => x.code === c);
    if (!e) { e = { code: c, n: regNextNumber(list), createdAt: now }; list.push(e); }
    Object.assign(e, patch || {}, { updatedAt: now });
    regWrite(list);
    return e;
  }
  function regRename(c, name) {
    const v = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    regTouch(c, { name: v || null });
    tabsPost({ t: 'renamed', code: c });
    applyTitle();
  }
  function regRemove(c) {
    regWrite(regRead().filter(e => e.code !== c));
    if (c !== code) dropBasket(c);
  }
  function regRecode(from, to) {
    const list = regRead(), e = list.find(x => x.code === from);
    if (!e) return;
    e.code = to; e.updatedAt = Date.now();
    regWrite(list);
  }
  function sessionLabel(e) { return (e && e.name) || ('Сессия ' + ((e && e.n) || 1)); }

  // адрес, куда вернуть переоткрытую сессию: без кода (?s= — признак
  // ученика) и без наших меток новой вкладки
  function currentUrl() {
    try {
      const u = new URL(location.href);
      ['s', 'tsnew', 'tsresume'].forEach(k => u.searchParams.delete(k));
      return u.toString();
    } catch (e) { return location.href; }
  }

  const PAGE_ID = generateCode(10);
  function tabGroup() { return ssGet(TAB_GROUP_KEY) || ''; }
  let tabsBC = null;
  try { if (window.BroadcastChannel) tabsBC = new BroadcastChannel('ts-tabs'); } catch (e) { tabsBC = null; }
  function tabsPost(m) {
    if (!tabsBC) return;
    try { tabsBC.postMessage(Object.assign({ from: PAGE_ID }, m)); } catch (e) {}
  }
  // своя сессия идёт в этой вкладке — только такие отвечают «я здесь»
  function amTabHolder() { return !!code && isLeaderFlag && !IN_ANY_FRAME; }
  const TAB_TTL_MS = 45000;
  const knownTabs = new Map();      // номер страницы -> { code, group, at }
  const pongWaiters = new Set();
  function noteTab(from, c, group) {
    const prev = knownTabs.get(from);
    knownTabs.set(from, { code: c, group: group || '', at: Date.now() });
    if (!prev || prev.code !== c) tabsChanged();
  }
  function openTabCodes() {
    const now = Date.now(), out = new Set();
    knownTabs.forEach((t, id) => { if (now - t.at < TAB_TTL_MS) out.add(t.code); else knownTabs.delete(id); });
    return out;
  }
  function openTabInfo(c) {
    const now = Date.now();
    let found = null;
    knownTabs.forEach((t) => { if (t.code === c && now - t.at < TAB_TTL_MS) found = t; });
    return found;
  }
  function tabsChanged() { applyTitle(); renderSessionsSoon(); }
  if (tabsBC) tabsBC.onmessage = (ev) => {
    const m = ev.data;
    if (!m || !m.from || m.from === PAGE_ID) return;
    if (m.t === 'ping' || m.t === 'hello') {
      if (m.code) noteTab(m.from, m.code, m.group);
      if (amTabHolder()) tabsPost({ t: 'pong', to: m.from, code: code, group: tabGroup() });
    } else if (m.t === 'pong') {
      if (m.code) noteTab(m.from, m.code, m.group);
      if (m.to === PAGE_ID) pongWaiters.forEach(fn => { try { fn(m); } catch (e) {} });
    } else if (m.t === 'bye') {
      if (knownTabs.delete(m.from)) tabsChanged();
    } else if (m.t === 'renamed') {
      tabsChanged();
    } else if (m.t === 'flash') {
      if (amTabHolder() && m.code === code) flashTitle();
    }
  };
  // спросить вкладки «кто здесь?» и собрать ответы за ms миллисекунд.
  // Ответ приходит за единицы миллисекунд — окно берём с запасом на фоновые
  function askTabs(ms) {
    return new Promise((resolve) => {
      if (!tabsBC) { resolve([]); return; }
      const got = [];
      const fn = (m) => got.push(m);
      pongWaiters.add(fn);
      tabsPost({ t: 'ping', code: amTabHolder() ? code : null, group: tabGroup() });
      setTimeout(() => { pongWaiters.delete(fn); resolve(got); }, ms);
    });
  }
  async function heldByOtherTab(c) {
    const got = await askTabs(150);
    return got.some(m => m.code === c);
  }
  // прошлая страница ЭТОЙ вкладки ушла только что — это переход по сайту или
  // перезагрузка, а не дубль. Метку ставит pagehide, читаем один раз при загрузке
  const CAME_FROM_SAME_TAB = (() => {
    const t = +ssGet(TAB_LEFT_KEY) || 0;
    ssDel(TAB_LEFT_KEY);
    return t > 0 && Date.now() - t < 15000;
  })();
  function cameFromSameTab() { return CAME_FROM_SAME_TAB; }
  // дубль вкладки: браузер скопировал ему номер участника и «семью» — номер
  // нужен свой (иначе собеседники примут его сообщения за свои), а в семью
  // открывшей вкладки дубль не входит (у него нет opener)
  function freshTabIdentity() {
    ssDel('tsClientId');
    CLIENT_ID = myClientId();
    if (!window.opener) ssSet(TAB_GROUP_KEY, generateCode(10));
  }

  function onLeaderActivated(c) {
    if (IN_ANY_FRAME) return;
    // имя окна — по нему другая вкладка переключается сюда (window.open('', имя)).
    // window.name переживает переходы по страницам сайта внутри вкладки
    try { window.name = 'tsSess:' + c; } catch (e) {}
    regTouch(c, { url: currentUrl(), title: baseTitle() });
    tabsPost({ t: 'hello', code: c, group: tabGroup() });
    applyTitle();
    renderSessionsSoon();
  }
  // строку списка держим свежей: страница (в т.ч. #board= на досках), заголовок,
  // были ли ученики. Пишем, только если что-то поменялось, или раз в минуту —
  // по времени последней записи считается «закрыта N минут назад»
  function regUpkeep(force) {
    if (!amTabHolder()) return;
    const e = regGet(code);
    const patch = { url: currentUrl(), title: baseTitle() };
    if (studentsOnline() > 0) patch.students = true;
    const changed = !e || e.url !== patch.url || e.title !== patch.title || (patch.students && !e.students);
    if (force || changed || Date.now() - (e.updatedAt || 0) > 60000) regTouch(code, patch);
  }
  setInterval(() => {
    regUpkeep(false);
    if (amTabHolder()) tabsPost({ t: 'ping', code: code, group: tabGroup() });
  }, 10000);
  window.addEventListener('hashchange', () => regUpkeep(false));
  window.addEventListener('popstate', () => regUpkeep(false));
  window.addEventListener('pagehide', () => {
    ssSet(TAB_LEFT_KEY, String(Date.now()));
    if (!amTabHolder()) return;
    regUpkeep(true);
    tabsPost({ t: 'bye' });
  });
  // другая вкладка переименовала сессию или открыла/закрыла свою
  window.addEventListener('storage', (e) => { if (e.key === REG_KEY) tabsChanged(); });

  /* ── заголовок вкладки: «Ваня · ОГЭ №8» ──
     Имя показываем, когда открыто больше одной сессии (или сессию
     переименовали) — иначе у учителя с одним учеником в каждой вкладке
     висело бы лишнее «Сессия 1 ·». Страница может менять свой заголовок
     сама (номер задания) — следим за этим и держим приставку */
  let titleBaseVal = null, titleApplied = null, titleObserved = null, flashTimer = null;
  function baseTitle() {
    if (titleBaseVal === null || document.title !== titleApplied) titleBaseVal = document.title;
    return titleBaseVal;
  }
  function titlePrefix() {
    if (!amTabHolder()) return '';
    const e = regGet(code);
    if (!e) return '';
    const others = Array.from(openTabCodes()).filter(c => c !== code).length;
    return (others || e.name) ? sessionLabel(e) + ' · ' : '';
  }
  function watchTitle() {
    const el = document.querySelector('head > title');
    if (!el || el === titleObserved || !window.MutationObserver) return;
    titleObserved = el;
    try { new MutationObserver(() => applyTitle()).observe(el, { childList: true, characterData: true, subtree: true }); } catch (e) {}
  }
  function applyTitle() {
    if (IN_ANY_FRAME) return;
    const base = baseTitle();
    if (flashTimer) return;
    const want = titlePrefix() + base;
    if (document.title !== want) document.title = want;
    titleApplied = document.title; // браузер мог нормализовать пробелы — берём как есть
    watchTitle();
  }
  // «вот эта вкладка»: заголовок мигает, пока на неё не переключатся
  // (или ~15 с). Сама вкладка вывести себя на передний план не может —
  // браузер не даёт сайтам перехватывать фокус
  function flashTitle() {
    if (IN_ANY_FRAME) return;
    stopFlash();
    const base = baseTitle();
    const label = '● ' + sessionLabel(regGet(code)) + ' — сюда';
    let on = false, ticks = 0;
    flashTimer = setInterval(() => {
      ticks++;
      if ((document.visibilityState === 'visible' && document.hasFocus()) || ticks > 25) { stopFlash(); return; }
      on = !on;
      document.title = on ? label : titlePrefix() + base;
      titleApplied = document.title;
    }, 600);
  }
  function stopFlash() {
    if (!flashTimer) return;
    clearInterval(flashTimer);
    flashTimer = null;
    titleApplied = document.title; // мигание — не смена заголовка страницей
    applyTitle();
  }

  // переход к сессии из списка: открытая — переключиться на её вкладку,
  // закрытая — открыть там, где остановились
  function goToSession(c) {
    const e = regGet(c);
    if (!e || c === code) return;
    const info = openTabInfo(c);
    if (info) {
      // Браузер переключает на вкладку по имени окна, только если она из
      // той же «семьи» (открыта нашими кнопками из этой или из общей
      // предшественницы) и только по нажатию человека — поэтому без await
      // до window.open. Чужую вкладку он не найдёт и вместо неё откроет
      // пустую — такую сразу закрываем и просим ту вкладку помигать
      if (info.group && info.group === tabGroup()) {
        let w = null;
        try { w = window.open('', 'tsSess:' + c); } catch (err) { w = null; }
        let ours = false;
        try { ours = !!w && w.location.origin === location.origin && w.location.href !== 'about:blank'; } catch (err) { ours = false; }
        if (ours) {
          try { w.focus(); } catch (err) {}
          window.__tsSwitchResult = 'focused';
          return;
        }
        if (w) { try { w.close(); } catch (err) {} }
      }
      tabsPost({ t: 'flash', code: c });
      window.__tsSwitchResult = 'flash';
      sessionsMsg('«' + sessionLabel(e) + '» открыта в другой вкладке — её заголовок мигает.');
      return;
    }
    let u;
    try { u = new URL(e.url || 'index.html', location.href); } catch (err) { u = new URL('index.html', location.href); }
    if (u.origin !== location.origin) u = new URL('index.html', location.href);
    u.searchParams.delete('s');
    u.searchParams.set('tsresume', c);
    const w = window.open(u.toString(), 'tsSess:' + c);
    window.__tsSwitchResult = w ? 'reopened' : 'blocked';
    if (!w) sessionsMsg('Браузер не дал открыть вкладку — разрешите всплывающие окна для этого сайта.');
  }
  function openNewSessionTab() {
    const c = generateCode();
    // номер даём здесь, а не в новой вкладке: так «Сессия N» не совпадёт с
    // соседней, даже если две вкладки откроют быстро одну за другой
    regTouch(c, { explicit: true, url: new URL('index.html', location.href).toString(), title: '' });
    const u = new URL('index.html', location.href);
    u.searchParams.set('tsnew', c);
    const w = window.open(u.toString(), 'tsSess:' + c);
    if (!w) {
      regRemove(c);
      sessionsMsg('Браузер не дал открыть вкладку — разрешите всплывающие окна для этого сайта.');
    }
    return w ? c : null;
  }
  // вкладке, открытой кнопкой «Новая сессия», сразу показываем код и ссылку
  let wantPanelOpen = false;
  function maybeOpenPanel() {
    if (!wantPanelOpen || !uiEls) return;
    wantPanelOpen = false;
    uiEls.setPanelOpen(true, false);
    renderPanel();
    refreshPresence();
  }

  // ── сессии в панели ──
  function agoText(ts) {
    const m = Math.round((Date.now() - (ts || 0)) / 60000);
    if (m < 1) return 'только что';
    if (m < 60) return m + ' мин назад';
    const h = Math.round(m / 60);
    if (h < 24) return h + ' ч назад';
    const d = Math.round(h / 24);
    return d === 1 ? 'вчера' : d + ' дн назад';
  }
  function sessionsMsg(text) {
    if (!uiEls || !uiEls.sessMsg) return;
    uiEls.sessMsg.textContent = text || '';
    uiEls.sessMsg.style.display = text ? '' : 'none';
  }
  // полный опрос: кто не ответил — тот закрыт. Без этого вкладка, закрытая
  // без прощания (браузер не всегда успевает его отправить), ещё 45 с
  // числилась бы открытой, и «Открыть» было бы не нажать
  function refreshPresence() {
    const started = Date.now();
    askTabs(250).then(() => {
      knownTabs.forEach((t, id) => { if (t.at < started) knownTabs.delete(id); });
      renderSessionsSoon();
      applyTitle();
    });
  }
  let sessRenderTimer = null;
  function renderSessionsSoon() {
    if (sessRenderTimer) return;
    sessRenderTimer = setTimeout(() => { sessRenderTimer = null; renderSessions(); }, 30);
  }
  function renderSessions() {
    if (!uiEls || !uiEls.sessSection) return;
    const show = amTabHolder();
    uiEls.sessSection.style.display = show ? '' : 'none';
    uiEls.sessSep.style.display = show ? '' : 'none';
    if (!show) return;
    // идёт переименование — не перерисовываем, иначе поле пропадёт из-под пальцев
    if (uiEls.sessList.querySelector('input')) return;
    const open = openTabCodes();
    open.add(code);
    const list = regRead();
    if (!list.some(e => e.code === code)) list.push(regTouch(code, { url: currentUrl(), title: baseTitle() }));
    const isOpen = (e) => open.has(e.code);
    // открытые — в постоянном порядке (по номеру), чтобы «Ваня, Петя, Коля»
    // не прыгали; закрытые — свежие сверху. Случайные вкладки без учеников,
    // без имени и не через кнопку, закрывшись, в списке не нужны
    const openRows = list.filter(isOpen).sort((a, b) => (a.n || 0) - (b.n || 0) || (a.createdAt || 0) - (b.createdAt || 0));
    const closedRows = list.filter(e => !isOpen(e) && (e.students || e.name || e.explicit))
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 6);
    const box = uiEls.sessList;
    box.textContent = '';
    openRows.concat(closedRows).forEach((e) => {
      const here = e.code === code, on = isOpen(e);
      const row = document.createElement('div');
      row.className = 'ts-sess-row' + (here ? ' here' : '');
      row.dataset.code = e.code;
      const dot = document.createElement('span');
      dot.className = 'ts-sess-dot' + (on ? ' on' : '');
      const main = document.createElement('div');
      main.className = 'ts-sess-main';
      const name = document.createElement('button');
      name.type = 'button';
      name.className = 'ts-sess-name';
      name.textContent = sessionLabel(e);
      name.title = 'Нажмите, чтобы переименовать';
      name.addEventListener('click', (ev) => { ev.stopPropagation(); startRename(row, e); });
      const sub = document.createElement('div');
      sub.className = 'ts-sess-sub';
      const where = (e.title || '').trim();
      sub.textContent = (here ? 'эта вкладка' : on ? 'открыта' : 'закрыта · ' + agoText(e.updatedAt)) + (where ? ' · ' + where : '');
      sub.title = sub.textContent;
      main.appendChild(name); main.appendChild(sub);
      row.appendChild(dot); row.appendChild(main);
      if (!here) {
        const go = document.createElement('button');
        go.type = 'button';
        go.className = 'ts-sess-go';
        go.textContent = on ? 'Перейти' : 'Открыть';
        go.title = on ? 'Переключиться на вкладку этой сессии' : 'Открыть сессию там, где остановились';
        go.addEventListener('click', (ev) => { ev.stopPropagation(); goToSession(e.code); });
        row.appendChild(go);
      }
      if (!on) {
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'ts-sess-del';
        del.textContent = '×';
        del.title = 'Убрать из списка';
        del.addEventListener('click', (ev) => { ev.stopPropagation(); regRemove(e.code); renderSessions(); });
        row.appendChild(del);
      }
      box.appendChild(row);
    });
  }
  function startRename(row, e) {
    const btn = row.querySelector('.ts-sess-name');
    if (!btn) return;
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'ts-sess-input';
    input.maxLength = 40;
    input.value = sessionLabel(e);
    input.placeholder = 'Сессия ' + (e.n || 1);
    btn.replaceWith(input);
    input.focus();
    input.select();
    let done = false;
    const finish = (save) => {
      if (done) return;
      done = true;
      // по умолчанию имя «Сессия N» не сохраняем как своё: оставили как
      // было — значит, не переименовывали
      if (save) {
        const v = input.value.trim();
        regRename(e.code, v && v !== 'Сессия ' + (e.n || 1) ? v : '');
      }
      input.remove();
      renderSessions();
    };
    input.addEventListener('keydown', (ev) => {
      ev.stopPropagation(); // горячие клавиши доски и тренажёра здесь не нужны
      if (ev.key === 'Enter') { ev.preventDefault(); finish(true); }
      else if (ev.key === 'Escape') { ev.preventDefault(); finish(false); }
    });
    input.addEventListener('blur', () => finish(true));
    input.addEventListener('click', (ev) => ev.stopPropagation());
  }

  // Копирование в буфер. navigator.clipboard есть не везде: старый Safari,
  // страница в кадре без разрешения clipboard-write, открытая не по https.
  // Тогда — прежним способом, через выделенное скрытое поле: он работает,
  // пока мы внутри нажатия на кнопку
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext !== false) { await navigator.clipboard.writeText(text); return true; }
    } catch (e) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none;';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch (e) { return false; }
  }

  // ── стандартная плавающая кнопка + панель (одинаковая на всех тренажёрах) ──
  let uiEls = null;
  function notifyUi() { if (uiEls) renderPanel(); }
  function renderPanel() {
    if (!uiEls) return;
    uiEls.codeEl.textContent = code || '—';
    // у ученика это код занятия, к которому он подключён, — не «его» код
    if (uiEls.codeTitleEl) uiEls.codeTitleEl.textContent = isLeaderFlag ? 'Ваш код — отправьте его ученику' : 'Код этого занятия';
    uiEls.linkEl.value = code ? getShareUrl() : '';
    const groupButton=document.querySelector('[data-group-lesson]');
    if(groupButton) groupButton.hidden=!isLeaderFlag || !window.StudentMemory?.reportOwner?.();
    uiEls.roleEl.textContent = isLeaderFlag
      ? 'Вы — главный (Учитель): к вашему заданию подключаются присоединившиеся.'
      : 'Вы подключены к чужой сессии — задания синхронизируются с главным.';

    // Промпт №31: реальное состояние связи. Раньше при обрыве панель
    // выглядела совершенно обычно — код на месте, и понять, что ничего уже
    // не синхронизируется, было невозможно до тех пор, пока не заметишь,
    // что собеседник не видит написанного.
    // Первое подключение тренажёра ещё не означает, что связь с учеником потеряна.
    const connecting = window.MathhAppearance?.section === 'trainers' &&
      connState === CONN.RECONNECTING && !everSubscribed && !reconnectAttempt && navigator.onLine;
    if (uiEls.connEl) {
      const label = connState === CONN.ONLINE ? 'На связи'
        : connecting ? 'Подключаемся…'
        : connState === CONN.RECONNECTING ? 'Связь потеряна — восстанавливаю…'
        : 'Нет связи — пробую переподключиться';
      uiEls.connEl.textContent = label;
      uiEls.connEl.className = 'ts-conn ts-conn-' + connState;
    }
    // Промпт №11 нового списка: кто на связи
    if (uiEls.peersEl) {
      let txt = '';
      if (code && connState === CONN.ONLINE) {
        if (isLeaderFlag) {
          const n = studentsOnline();
          txt = n ? 'Учеников на связи: ' + n : 'Учеников пока нет — отправьте ссылку';
        } else {
          txt = teacherSilent() ? '⚠ Учитель не на связи — ждём, пока он вернётся' : 'Учитель на связи';
        }
      }
      uiEls.peersEl.textContent = txt;
      uiEls.peersEl.style.display = txt ? '' : 'none';
    }
    // Промпт №82: устройства учеников и «Отключить» у каждого
    if (uiEls.devList) {
      const devs = isLeaderFlag && code && connState === CONN.ONLINE ? studentDevices() : [];
      const box = uiEls.devList;
      const sig = devs.map(d => d.uid + d.dv).join('|');
      if (box.dataset.sig !== sig) {
        box.dataset.sig = sig;
        box.textContent = '';
        devs.forEach((d) => {
          const row = document.createElement('div');
          row.className = 'ts-dev-row';
          row.dataset.device = d.uid;
          const label = document.createElement('span');
          label.className = 'ts-dev-name';
          const kick = document.createElement('button');
          kick.type = 'button';
          kick.className = 'ts-dev-kick';
          kick.textContent = 'Отключить';
          kick.title = 'Отключить это устройство от занятия. Вернуться можно по ссылке';
          kick.addEventListener('click', (ev) => { ev.stopPropagation(); kickDevice(d.uid); });
          // «Обновить» — перезагрузить страницу у этого ученика (см. reloadStudent)
          const rel = document.createElement('button');
          rel.type = 'button';
          rel.className = 'ts-dev-reload';
          rel.textContent = 'Обновить';
          rel.title = 'Перезагрузить страницу у этого ученика — если у него что-то не загрузилось. Из занятия он не выйдет';
          rel.addEventListener('click', (ev) => {
            ev.stopPropagation();
            reloadStudent(d.uid);
            // подтверждение прямо на кнопке: ученик мог и не исчезнуть из списка,
            // и без отклика непонятно, ушла ли команда
            rel.textContent = 'Обновляем…';
            rel.disabled = true;
            setTimeout(() => { rel.textContent = 'Обновить'; rel.disabled = false; }, 3000);
          });
          const btns = document.createElement('span');
          btns.className = 'ts-dev-btns';
          btns.appendChild(rel); btns.appendChild(kick);
          row.appendChild(label); row.appendChild(btns);
          box.appendChild(row);
        });
      }
      // Переименование не пересоздаёт кнопки, пока учитель работает со списком.
      devs.forEach((d, index) => {
        const label = box.children[index]?.querySelector('.ts-dev-name');
        if (!label) return;
        const caption = (d.name ? d.name + ' · №' : 'Устройство ') + d.no + (d.dv ? ' · ' + d.dv : '');
        if (label.textContent !== caption) label.textContent = caption;
        label.title = caption;
      });
      box.style.display = devs.length ? '' : 'none';
    }
    if (uiEls.btn) {
      const n = isLeaderFlag && code ? studentsOnline() : 0;
      uiEls.btn.classList.toggle('ts-has-peers', n > 0 && connState === CONN.ONLINE);
      if (uiEls.badge) uiEls.badge.textContent = String(n);
      uiEls.btn.classList.toggle('ts-teacher-silent', teacherSilent());
      uiEls.btn.classList.toggle('ts-offline', connState !== CONN.ONLINE && !connecting);
      uiEls.btn.title = connState === CONN.ONLINE || connecting
        ? 'Совместный доступ' : 'Совместный доступ — связь восстанавливается';
    }
    // Промпт №30: если поле подключения сейчас пустое (например, панель
    // только что открыли, или подключение отвалилось после перезагрузки) —
    // подставляем туда последний использованный код, чтобы «подключиться
    // заново» было одним кликом, а не набором кода по памяти
    // Но не код той сессии, в которой мы и так сейчас: поле подключения
    // теперь первое в панели, и учитель видел бы в нём собственный код (его
    // браузер помнит, как сам когда-то подключался учеником), а ученик —
    // код занятия, где он уже сидит
    try {
      const last = readLastJoinCode();
      if (!uiEls.joinInput.value && last && last !== code) uiEls.joinInput.value = last;
      else if (code && cleanJoinCode(uiEls.joinInput.value) === code && document.activeElement !== uiEls.joinInput) uiEls.joinInput.value = '';
    } catch (e) {}

    // права ученика редактирует только «главный» — присоединившийся видит
    // только сам факт (через применённые ограничения в интерфейсе тренажёра),
    // а не эту панель управления
    const showPerm = isLeaderFlag;
    // завершить может только учитель своей сессии; пока открыто
    // подтверждение, саму кнопку не показываем
    if (uiEls.endBtn) {
      const canEnd = isLeaderFlag && !!code && !IN_ANY_FRAME;
      if (!canEnd) uiEls.endConfirm.style.display = 'none';
      uiEls.endBtn.style.display = canEnd && uiEls.endConfirm.style.display === 'none' ? '' : 'none';
    }
    uiEls.permSep.style.display = showPerm ? '' : 'none';
    uiEls.permSection.style.display = showPerm ? '' : 'none';
    if (showPerm) {
      const perms = getPermissions();
      uiEls.permList.querySelectorAll('input[data-perm]').forEach(input => {
        input.checked = perms[input.dataset.perm] !== false;
      });
    }

    uiEls.autosaveToggle.checked = getAutosaveHistory();

    // Промпт №82: вместо прежнего «Обычного режима» у ученика — выход из
    // сессии (только в окне платформы или на сцене, не в кадрах карточек)
    uiEls.leaveBtn.style.display = !isLeaderFlag && !!code && (IN_STAGE || !IN_ANY_FRAME) ? '' : 'none';

    const count = historyUI && historyUI.getCount ? historyUI.getCount() : 0;
    uiEls.historyCountEl.textContent = count > 0 ? `История: ${count} ` + pluralSnapshots(count) : 'История: пока пусто';
    uiEls.historyDownloadBtn.disabled = count === 0;
    renderSessions();
  }
  function pluralSnapshots(n) {
    const n10 = n % 10, n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return 'снимок';
    if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return 'снимка';
    return 'снимков';
  }
  function mountShareButton() {
    if (uiEls) return;
    const style = document.createElement('style');
    style.textContent = `
      .ts-share-btn{position:fixed;top:16px;right:64px;width:40px;height:40px;border-radius:14px;
        border:1px solid var(--glass-border);background:var(--glass-strong);
        backdrop-filter:blur(20px) saturate(180%);-webkit-backdrop-filter:blur(20px) saturate(180%);
        color:var(--ink);font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center;
        box-shadow:inset 0 1px 0 var(--glass-inset), var(--shadow);z-index:200;transition:transform .15s;}
      .ts-share-btn:active{transform:scale(.92)}
      /* Промпт №31: обрыв связи виден прямо на кнопке — не нужно открывать
         панель, чтобы заметить, что синхронизация встала */
      .ts-share-btn.ts-offline{border-color:#e0a03a;color:#e0a03a;}
      /* Промпт №11 нового списка: сколько учеников на связи — прямо на кнопке */
      .ts-peers-badge{position:absolute;bottom:-5px;right:-5px;min-width:16px;height:16px;padding:0 4px;
        border-radius:8px;background:#2e9e5b;color:#fff;font-size:10.5px;font-weight:700;line-height:16px;
        text-align:center;box-shadow:0 0 0 2px var(--glass-strong);display:none;box-sizing:border-box;}
      .ts-share-btn.ts-has-peers .ts-peers-badge{display:block;}
      .ts-share-btn.ts-teacher-silent{border-color:#d9534f;color:#d9534f;}
      .ts-share-btn.ts-offline::after{content:'';position:absolute;top:-2px;right:-2px;
        width:10px;height:10px;border-radius:50%;background:#e0a03a;
        box-shadow:0 0 0 2px var(--glass-strong);animation:tsPulse 1.2s ease-in-out infinite;}
      @keyframes tsPulse{0%,100%{opacity:1}50%{opacity:.35}}
      .ts-conn{font-family:var(--font-ui,inherit);font-size:12px;font-weight:600;
        padding:6px 10px;border-radius:10px;margin-bottom:8px;display:flex;align-items:center;gap:6px;}
      .ts-conn::before{content:'';width:8px;height:8px;border-radius:50%;background:currentColor;flex:0 0 auto;}
      .ts-conn-online{color:#2e9e5b;background:rgba(46,158,91,.10);}
      .ts-conn-reconnecting{color:#e0a03a;background:rgba(224,160,58,.12);}
      .ts-conn-offline{color:#d9534f;background:rgba(217,83,79,.12);}
      .ts-share-pop{position:fixed;top:60px;right:16px;z-index:400;background:var(--glass-strong);
        backdrop-filter:blur(20px) saturate(160%);-webkit-backdrop-filter:blur(20px) saturate(160%);
        border:1px solid var(--glass-border);border-radius:16px;box-shadow:var(--shadow);
        padding:6px 3px;width:290px;display:none;flex-direction:column;
        max-width:calc(100vw - 28px);max-height:calc(100vh - 76px);overflow:hidden;box-sizing:border-box;}
      .ts-share-pop:where(.lg-share-flyout){max-width:calc(100% - var(--lg-menu-w,48px) - 36px);}
      @media(max-width:620px){
        /* Как у настроек, на телефоне текст шапки не должен проступать сквозь панель. */
        .ts-share-pop{background:linear-gradient(var(--glass-strong),var(--glass-strong)) var(--bg);}
      }
      /* Прокрутка внутри рамки: даже системная полоса не перекрывает её углы. */
      .ts-share-scroll{min-height:0;overflow:auto;overscroll-behavior:contain;padding:10px 12px;
        display:flex;flex-direction:column;gap:10px;--ts-thumb:color-mix(in srgb,var(--muted-2,#777) 48%,transparent);
        scrollbar-width:thin;scrollbar-color:var(--ts-thumb) transparent;}
      .ts-share-scroll > *{flex-shrink:0;}
      .ts-share-scroll:focus-visible{outline:2px solid var(--ink);outline-offset:-3px;border-radius:12px;}
      @supports selector(::-webkit-scrollbar){
        .ts-share-scroll{scrollbar-color:auto;scrollbar-width:auto;}
        .ts-share-scroll::-webkit-scrollbar{width:4px;height:4px;background:transparent;}
        .ts-share-scroll::-webkit-scrollbar-track{background:transparent;}
        .ts-share-scroll::-webkit-scrollbar-thumb{background:var(--ts-thumb);border-radius:8px;}
      }
      @media(forced-colors:active){.ts-share-scroll{scrollbar-width:thin;scrollbar-color:auto;}}
      .ts-share-pop.lg-genie-out{display:flex;pointer-events:none;}
      /* Промпт №75: список сессий этого компьютера */
      .ts-sess-head{display:flex;align-items:center;justify-content:space-between;gap:8px;}
      .ts-sess-new{font-size:12px;font-weight:600;padding:6px 10px;border-radius:9px;border:none;
        background:var(--ink);color:#fff;cursor:pointer;white-space:nowrap;}
      .ts-sess-new:hover{background:var(--ink-active);}
      .ts-sess-list{display:flex;flex-direction:column;gap:4px;margin-top:6px;}
      .ts-sess-row{display:flex;align-items:center;gap:7px;padding:5px 6px;border-radius:9px;min-height:34px;}
      .ts-sess-row.here{background:var(--glass);box-shadow:inset 0 0 0 1px var(--glass-border);}
      .ts-sess-dot{width:8px;height:8px;border-radius:50%;flex:0 0 auto;background:rgba(128,128,128,.45);}
      .ts-sess-dot.on{background:#2e9e5b;}
      .ts-sess-main{flex:1;min-width:0;display:flex;flex-direction:column;}
      .ts-sess-name{font:inherit;font-size:12.5px;font-weight:600;color:var(--pencil);background:none;border:none;
        padding:0;text-align:left;cursor:text;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%;}
      .ts-sess-name:hover{text-decoration:underline dotted;}
      .ts-sess-input{font:inherit;font-size:12.5px;font-weight:600;color:var(--pencil);padding:2px 5px;margin:-3px 0;
        border-radius:6px;border:1px solid var(--ink);background:var(--glass);outline:none;width:100%;box-sizing:border-box;}
      .ts-sess-sub{font-size:11px;color:var(--muted-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
      .ts-sess-go{font-size:11.5px;font-weight:600;padding:5px 8px;border-radius:8px;border:1px solid var(--glass-border);
        background:var(--glass-strong);color:var(--pencil);cursor:pointer;white-space:nowrap;flex:0 0 auto;}
      .ts-sess-go:hover{border-color:var(--ink);}
      .ts-sess-del{font-size:15px;line-height:1;padding:2px 4px;border:none;background:none;color:var(--muted-2);
        cursor:pointer;flex:0 0 auto;}
      .ts-sess-del:hover{color:var(--teacher);}
      .ts-share-pop.open{display:flex;}
      .ts-share-title{font-size:13px;font-weight:700;color:var(--pencil);}
      /* главный блок панели — подключиться по коду: крупно, с подложкой цвета
         кнопок, чтобы глаз падал сюда первым */
      .ts-join-box{display:flex;flex-direction:column;gap:8px;margin:0;padding:12px;border-radius:14px;
        background:rgba(47,111,237,.08);border:1.5px solid rgba(47,111,237,.4);
        background:color-mix(in srgb, var(--ink,#2f6fed) 9%, transparent);
        border:1.5px solid color-mix(in srgb, var(--ink,#2f6fed) 45%, transparent);}
      .ts-join-title{font-size:16px;font-weight:700;color:var(--pencil);}
      .ts-join-sub{font-size:12.5px;line-height:1.35;color:var(--muted-2);margin-top:-4px;}
      .ts-join-box input{font:inherit;font-size:20px;font-weight:700;letter-spacing:.08em;text-align:center;
        text-transform:uppercase;padding:10px;border-radius:11px;border:1.5px solid var(--glass-border);
        background:var(--glass-strong,#fff);color:var(--pencil);outline:none;min-width:0;width:100%;box-sizing:border-box;}
      .ts-join-box #tsJoinName{font:inherit;font-size:16px;text-transform:none;text-align:left;letter-spacing:normal;padding:8px 10px;}
      .ts-join-box input::placeholder{text-transform:none;letter-spacing:.02em;font-weight:600;color:var(--muted-2);opacity:.7;}
      .ts-join-box input:focus{border-color:var(--ink,#2f6fed);box-shadow:0 0 0 3px color-mix(in srgb, var(--ink,#2f6fed) 22%, transparent);}
      .ts-join-box button{font:inherit;font-size:15px;font-weight:700;padding:11px;border-radius:11px;border:none;
        background:var(--ink,#2f6fed);color:#fff;cursor:pointer;}
      .ts-join-box button:hover{background:var(--ink-active,#2559c9);}
      .ts-join-box .ts-share-msg:empty{display:none;}
      .ts-share-hint{font-size:12px;line-height:1.45;color:var(--muted-2);}
      .ts-share-code{font-size:20px;font-weight:700;letter-spacing:.06em;color:var(--pencil);text-align:center;
        padding:8px;border-radius:10px;background:var(--glass);border:1px solid var(--glass-border);}
      .ts-share-row{display:flex;gap:6px;}
      .ts-share-row input{flex:1;font-size:12.5px;padding:8px 9px;border-radius:9px;border:1px solid var(--glass-border);
        background:var(--glass);color:var(--pencil);outline:none;min-width:0;}
      .ts-share-row button{font-size:12px;font-weight:600;padding:8px 10px;border-radius:9px;border:none;
        background:var(--ink);color:#fff;cursor:pointer;white-space:nowrap;}
      .ts-share-row button:hover{background:var(--ink-active);}
      /* Промпт №21 нового списка: «Скопировать код» рядом со «Скопировать
         ссылку». Ссылка — во всю ширину над кнопками: двум кнопкам рядом с
         полем в панели шириной 290 px места не хватило бы */
      .ts-copy-wrap{position:relative;display:flex;flex-direction:column;gap:6px;}
      .ts-share-link{width:100%;box-sizing:border-box;font-size:12px;padding:7px 9px;border-radius:9px;
        border:1px solid var(--glass-border);background:var(--glass);color:var(--muted-2);outline:none;}
      /* ширина по надписи, а не поровну: «Скопировать ссылку» длиннее, и при
         равных половинах она обрезалась. Не влезло (крупный системный
         шрифт) — надпись переносится, а не режется */
      .ts-copy-row button{flex:1 1 auto;min-width:0;padding:8px 5px;white-space:normal;line-height:1.2;}
      .ts-share-code{cursor:copy;}
      .ts-copy-toast{position:absolute;left:50%;top:3px;transform:translate(-50%,4px);pointer-events:none;
        padding:5px 12px;border-radius:999px;background:#2e9e5b;color:#fff;font-size:12px;font-weight:700;
        box-shadow:0 4px 14px rgba(0,0,0,.18);opacity:0;transition:opacity .15s,transform .15s;white-space:nowrap;}
      .ts-copy-toast.on{opacity:1;transform:translate(-50%,0);}
      .ts-copy-toast.err{background:var(--teacher,#d9534f);}
      .ts-share-sep{border-top:1px solid var(--glass-border);margin:2px 0;}
      .ts-share-reset{font-size:12px;background:none;border:none;color:var(--teacher);cursor:pointer;
        text-decoration:underline;padding:0;align-self:flex-start;}
      .ts-share-msg{font-size:11.5px;color:var(--muted-2);min-height:14px;}
      .ts-share-end{font-size:12.5px;font-weight:600;padding:8px 10px;border-radius:10px;cursor:pointer;
        background:none;border:1px solid var(--teacher,#d9534f);color:var(--teacher,#d9534f);}
      .ts-share-end:hover{background:rgba(217,83,79,.08);}
      /* Промпт №82: устройства учеников в панели учителя */
      .ts-dev-list{display:flex;flex-direction:column;gap:4px;margin-top:-4px;}
      .ts-dev-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 6px;
        border-radius:9px;background:var(--glass);border:1px solid var(--glass-border);}
      .ts-dev-name{font-size:12px;color:var(--pencil);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
      .ts-dev-kick{font-size:11.5px;font-weight:600;padding:4px 8px;border-radius:8px;cursor:pointer;flex:0 0 auto;
        background:none;border:1px solid var(--teacher,#d9534f);color:var(--teacher,#d9534f);}
      .ts-dev-kick:hover{background:rgba(217,83,79,.08);}
      .ts-dev-btns{display:flex;gap:6px;flex:0 0 auto;}
      .ts-dev-reload{font-size:11.5px;font-weight:600;padding:4px 8px;border-radius:8px;cursor:pointer;flex:0 0 auto;
        background:none;border:1px solid var(--ink,#2f6fed);color:var(--ink,#2f6fed);}
      .ts-dev-reload:hover{background:rgba(47,111,237,.08);}
      .ts-dev-reload:disabled{opacity:.6;cursor:default;}
      .ts-end-confirm{display:flex;flex-direction:column;gap:8px;padding:10px;border-radius:12px;
        background:rgba(217,83,79,.07);border:1px solid rgba(217,83,79,.35);}
      .ts-share-row button.ts-end-yes{background:var(--teacher,#d9534f);flex:1;}
      .ts-share-row button.ts-end-yes:hover{background:var(--teacher,#d9534f);filter:brightness(.92);}
      .ts-share-row button.ts-end-no{background:none;border:1px solid var(--glass-border);color:var(--pencil);flex:1;}
      .ts-share-row button.ts-end-no:hover{background:var(--glass);}
      .ts-share-msg.err{color:var(--teacher);}
      .ts-section-title{font-size:12px;font-weight:700;color:var(--pencil);}
      .ts-perm-list{display:flex;flex-direction:column;gap:8px;}
      .ts-perm-row{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12.5px;color:var(--pencil);}
      .ts-perm-row span{line-height:1.3;}
      .ts-switch{position:relative;display:inline-block;width:36px;height:21px;flex:0 0 auto;}
      .ts-switch input{opacity:0;width:0;height:0;position:absolute;}
      .ts-switch .slider{position:absolute;inset:0;background:var(--glass-border);transition:background .15s;border-radius:20px;cursor:pointer;}
      .ts-switch .slider:before{position:absolute;content:"";height:17px;width:17px;left:2px;top:2px;background:#fff;transition:transform .15s;border-radius:50%;box-shadow:0 1px 2px rgba(0,0,0,.3);}
      .ts-switch input:checked + .slider{background:var(--ink);}
      .ts-switch input:checked + .slider:before{transform:translateX(15px);}
      .ts-history-row button{font-size:12px;font-weight:600;padding:6px 10px;border-radius:9px;border:none;
        background:var(--ink);color:#fff;cursor:pointer;white-space:nowrap;}
      .ts-history-row button:disabled{opacity:.45;cursor:default;}
      .ts-history-row button:not(:disabled):hover{background:var(--ink-active);}
    `;
    document.head.appendChild(style);

    const btn = document.createElement('button');
    btn.className = 'ts-share-btn';
    btn.title = 'Совместный доступ';
    btn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><circle cx="8" cy="8" r="3" stroke="currentColor" stroke-width="1.6"/><circle cx="17" cy="6" r="2.4" stroke="currentColor" stroke-width="1.6"/><circle cx="17" cy="18" r="2.4" stroke="currentColor" stroke-width="1.6"/><path d="M10.6 9.4L15 6.9M10.6 12.6L15 17.1M3 19c0-2.8 2.2-5 5-5s5 2.2 5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
    const badge = document.createElement('span');
    badge.className = 'ts-peers-badge';
    btn.appendChild(badge);
    document.body.appendChild(btn);

    const pop = document.createElement('div');
    pop.className = 'ts-share-pop';
    const scroll = document.createElement('div');
    scroll.className = 'ts-share-scroll';
    scroll.tabIndex = 0;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-labelledby', 'tsShareTitle');
    scroll.innerHTML = `
      <div class="ts-share-title" id="tsShareTitle">Совместный доступ</div>
      <!-- Главное в панели — подключиться по коду: её открывает и ученик, и
           раньше первым он видел крупный СВОЙ код и думал, что этот код надо
           куда-то вписать. Теперь сверху поле для кода от учителя, а свой
           код и подсказки — ниже, под правами ученика -->
      <form class="ts-join-box" id="tsJoinForm" autocomplete="off">
        <div class="ts-join-title">Подключиться к занятию</div>
        <div class="ts-join-sub">Введите код, который прислал учитель</div>
        <input id="tsJoinInput" type="text" placeholder="Код" aria-label="Код сессии" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go">
        <input id="tsJoinName" type="text" maxlength="40" placeholder="Ваше имя (необязательно)" aria-label="Ваше имя на занятии" autocomplete="off" enterkeyhint="go">
        <button type="submit" id="tsJoin">Подключиться</button>
        <div class="ts-share-msg" id="tsMsg"></div>
      </form>
      <button class="ts-share-end" id="tsLeave" style="display:none" title="Отключиться от занятия. Вернуться можно по ссылке учителя">Выйти из сессии</button>
      <div class="ts-conn ts-conn-reconnecting" id="tsConn">На связи</div>
      <div class="ts-share-hint" id="tsPeers" style="margin-top:-4px"></div>
      <div class="ts-dev-list" id="tsDevList" style="display:none"></div>
      <div class="ts-share-sep" id="tsSessSep" style="display:none"></div>
      <div id="tsSessSection" style="display:none">
        <div class="ts-sess-head">
          <span class="ts-section-title">Сессии</span>
          <button class="ts-sess-new" id="tsNewSess" title="Отдельная сессия со своим кодом — в новой вкладке">＋ Новая сессия</button>
        </div>
        <div class="ts-sess-list" id="tsSessList"></div>
        <div class="ts-share-hint" id="tsSessMsg" style="display:none;margin-top:6px"></div>
      </div>
      <div class="ts-share-sep" id="tsPermSep" style="display:none"></div>
      <div id="tsPermSection" style="display:none">
        <div class="ts-section-title">Права ученика</div>
        <div class="ts-perm-list" id="tsPermList"></div>
      </div>
      <div class="ts-share-sep"></div>
      <button type="button" class="ts-share-reset" data-group-lesson hidden>Постоянная ссылка и ученики</button>
      <div class="ts-section-title" id="tsCodeTitle">Ваш код — отправьте его ученику</div>
      <div class="ts-share-code" id="tsCode" title="Нажмите, чтобы скопировать код">—</div>
      <div class="ts-copy-wrap">
        <input id="tsLink" class="ts-share-link" type="text" readonly aria-label="Ссылка на сессию">
        <div class="ts-share-row ts-copy-row">
          <button id="tsCopyCode" title="Только код — чтобы продиктовать или вписать в поле «Подключиться»">Скопировать код</button>
          <button id="tsCopy" title="Ссылка, по которой ученик подключится сразу">Скопировать ссылку</button>
        </div>
        <div class="ts-copy-toast" id="tsCopyToast" role="status" aria-live="polite">Скопировано</div>
      </div>
      <div class="ts-share-msg" id="tsCodeMsg"></div>
      <button class="ts-share-reset" id="tsReset" title="Ученики по старой ссылке отключатся; имя сессии и подборка останутся">Сменить код этой сессии</button>
      <button class="ts-share-end" id="tsEnd" style="display:none">Завершить сессию</button>
      <div class="ts-end-confirm" id="tsEndConfirm" style="display:none">
        <div class="ts-share-hint">Завершить занятие? Ученики увидят «Занятие завершено», ссылка перестанет работать, а сессия уйдёт из списка.</div>
        <div class="ts-share-row">
          <button id="tsEndYes" class="ts-end-yes">Завершить</button>
          <button id="tsEndNo" class="ts-end-no">Отмена</button>
        </div>
      </div>
      <div class="ts-share-sep"></div>
      <div class="ts-perm-row">
        <span>Сохранять обновлённые задания в историю</span>
        <label class="ts-switch"><input type="checkbox" id="tsAutosaveToggle"><span class="slider"></span></label>
      </div>
      <div class="ts-perm-row ts-history-row">
        <span id="tsHistoryCount">История: 0 снимков</span>
        <button id="tsHistoryDownload" disabled>Скачать PDF</button>
      </div>
      <div class="ts-share-sep"></div>
      <div class="ts-share-hint" id="tsRole" style="font-weight:600;"></div>
      <div class="ts-share-hint">${trainerSlug === 'boards'
        ? 'Поделитесь кодом или ссылкой — ученик увидит доску, которую вы откроете, и всё, что вы на ней пишете, в реальном времени. Перейдёте к тренажёрам — ученик перейдёт следом.'
        : 'Поделитесь кодом или ссылкой — тот, кто откроет её, увидит те же задания и ввод, что и вы, в реальном времени.'}</div>
    `;
    pop.appendChild(scroll);
    document.body.appendChild(pop);
    pop.id = 'tsSharePanel';
    btn.setAttribute('aria-controls', pop.id);
    btn.setAttribute('aria-expanded', 'false');
    const movePanel = window.MathhFlyout(pop, btn);
    function setPanelOpen(open, animate) {
      if (pop.classList.contains('open') === open) return;
      pop.classList.toggle('lg-genie-out', !open);
      pop.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', String(open));
      pop.inert = !open;
      movePanel(open, animate, () => { pop.classList.remove('lg-genie-out'); });
    }

    uiEls = {
      btn, pop, badge, setPanelOpen,
      codeEl: pop.querySelector('#tsCode'),
      linkEl: pop.querySelector('#tsLink'),
      msgEl: pop.querySelector('#tsMsg'),
      codeMsgEl: pop.querySelector('#tsCodeMsg'),
      codeTitleEl: pop.querySelector('#tsCodeTitle'),
      joinInput: pop.querySelector('#tsJoinInput'),
      roleEl: pop.querySelector('#tsRole'),
      connEl: pop.querySelector('#tsConn'),
      permSep: pop.querySelector('#tsPermSep'),
      permSection: pop.querySelector('#tsPermSection'),
      permList: pop.querySelector('#tsPermList'),
      autosaveToggle: pop.querySelector('#tsAutosaveToggle'),
      historyCountEl: pop.querySelector('#tsHistoryCount'),
      historyDownloadBtn: pop.querySelector('#tsHistoryDownload'),
      leaveBtn: pop.querySelector('#tsLeave'),
      devList: pop.querySelector('#tsDevList'),
      peersEl: pop.querySelector('#tsPeers'),
      endBtn: pop.querySelector('#tsEnd'),
      endConfirm: pop.querySelector('#tsEndConfirm'),
      sessSection: pop.querySelector('#tsSessSection'),
      sessSep: pop.querySelector('#tsSessSep'),
      sessList: pop.querySelector('#tsSessList'),
      sessMsg: pop.querySelector('#tsSessMsg'),
    };
    pop.querySelector('#tsNewSess').addEventListener('click', (e) => {
      e.stopPropagation();
      sessionsMsg('');
      openNewSessionTab();
      renderSessions();
    });

    // Промпт №25: «Переключать задание/тип» здесь больше не показываем —
    // выход из текущего типа заданий (и переключение на другой) теперь
    // ВСЕГДА только у учителя, без исключений (см. studentRestricted() в
    // тренажёре) — переключатель для этого действия был бы просто нерабочим
    const PERMISSION_LABELS = [
      ['refreshOne', 'Обновлять один пример'],
      ['refreshAll', 'Обновлять все задания разом'],
      ['showSolution', 'Открывать решение и ответ'],
      ['deleteTask', 'Удалять пример'],
      ['board', 'Доступ к доске'],
    ];
    PERMISSION_LABELS.forEach(([key, label]) => {
      const row = document.createElement('div');
      row.className = 'ts-perm-row';
      row.innerHTML = `<span>${label}</span><label class="ts-switch"><input type="checkbox" data-perm="${key}"><span class="slider"></span></label>`;
      const input = row.querySelector('input');
      input.addEventListener('change', () => setPermission(key, input.checked));
      uiEls.permList.appendChild(row);
    });

    uiEls.autosaveToggle.addEventListener('change', () => {
      setAutosaveHistory(uiEls.autosaveToggle.checked);
    });
    uiEls.historyDownloadBtn.addEventListener('click', () => {
      if (historyUI && historyUI.onDownload) historyUI.onDownload();
    });
    onPermissionsChange(() => renderPanel());
    onAutosaveHistoryChange(() => renderPanel());

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      setPanelOpen(!pop.classList.contains('open'), e.detail !== 0);
      if (pop.classList.contains('open')) {
        // Промпт №31: не показываем прошлую ошибку подключения при новом
        // открытии панели — иначе «Сессия не найдена» висит и после того,
        // как подключение давно прошло успешно
        if (uiEls && uiEls.msgEl && uiEls.msgEl.classList.contains('err')) {
          uiEls.msgEl.textContent = '';
          uiEls.msgEl.classList.remove('err');
        }
        sessionsMsg('');
        renderPanel();
        refreshPresence(); // какие сессии открыты — спрашиваем вкладки заново
      }
    });
    // пока панель открыта, список «открыта/закрыта» держим живым: соседнюю
    // вкладку могли закрыть или открыть прямо сейчас
    setInterval(() => { if (pop.classList.contains('open')) refreshPresence(); }, 2000);
    document.addEventListener('click', (e) => {
      const path = e.composedPath ? e.composedPath() : [];
      if (!path.includes(pop) && !path.includes(btn)) setPanelOpen(false, e.detail !== 0);
    });
    document.addEventListener('keydown', (event) => {
      // При переименовании свой Escape отменяет ввод и оставляет список открытым.
      if (event.key !== 'Escape' || !pop.classList.contains('open') || event.target.matches?.('.ts-sess-input')) return;
      event.preventDefault();
      event.stopPropagation();
      setPanelOpen(false, false);
      btn.focus({ preventScroll: true });
    }, true);
    // Промпт №21 нового списка: две кнопки — код отдельно и ссылка, обе с
    // коротким «Скопировано». Код нужен, когда его диктуют или ученик уже на
    // сайте и вводит его в «Подключиться»
    const toast = pop.querySelector('#tsCopyToast');
    let toastT = null;
    function showCopied(ok) {
      toast.textContent = ok ? 'Скопировано' : 'Не получилось — скопируйте вручную';
      toast.classList.toggle('err', !ok);
      toast.classList.add('on');
      clearTimeout(toastT);
      toastT = setTimeout(() => toast.classList.remove('on'), ok ? 1400 : 2600);
    }
    async function copyAndTell(text, selectEl) {
      if (!text) return;
      const ok = await copyText(text);
      showCopied(ok);
      if (!ok && selectEl) { try { selectEl.focus(); selectEl.select(); } catch (e) {} }
      if (uiEls.msgEl.classList.contains('err')) { uiEls.msgEl.textContent = ''; uiEls.msgEl.classList.remove('err'); }
    }
    pop.querySelector('#tsCopy').addEventListener('click', () => copyAndTell(uiEls.linkEl.value, uiEls.linkEl));
    pop.querySelector('#tsCopyCode').addEventListener('click', () => copyAndTell(code || '', null));
    uiEls.codeEl.addEventListener('click', () => copyAndTell(code || '', null));
    // Промпт №82: ученик сам выходит из занятия
    uiEls.leaveBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      leaveSession('left');
    });
    pop.querySelector('#tsReset').addEventListener('click', async () => {
      await resetSession();
      uiEls.codeMsgEl.textContent = 'Код сменился — отправьте ученику новую ссылку.'; uiEls.codeMsgEl.classList.remove('err');
    });
    // форма, а не просто кнопка: Enter в поле (и «Перейти» на клавиатуре
    // телефона) подключает так же, как нажатие
    const joinName = pop.querySelector('#tsJoinName');
    joinName.value = storedStudentName();
    pop.querySelector('#tsJoinForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const val = uiEls.joinInput.value;
      if (!String(val || '').trim()) {
        uiEls.msgEl.textContent = 'Впишите код от учителя.'; uiEls.msgEl.classList.add('err');
        uiEls.joinInput.focus();
        return;
      }
      uiEls.msgEl.textContent = 'Подключаемся…'; uiEls.msgEl.classList.remove('err');
      studentName = cleanStudentName(joinName.value);
      try { localStorage.setItem(studentNameKey, studentName); } catch {}
      const res = await joinByCode(val);
      if (res.ok) { uiEls.joinInput.value = ''; uiEls.msgEl.textContent = 'Подключено.'; uiEls.msgEl.classList.remove('err'); }
      else {
        uiEls.msgEl.textContent = res.reason === 'ended' ? 'Эта сессия уже завершена.' : 'Сессия с таким кодом не найдена.';
        uiEls.msgEl.classList.add('err');
      }
    });
    // Промпт №79: «Завершить сессию» — с подтверждением прямо в панели
    // (не системным окном: оно останавливает страницу и на планшете выглядит
    // чужим)
    const endBtn = pop.querySelector('#tsEnd'), endConfirm = pop.querySelector('#tsEndConfirm');
    endBtn.addEventListener('click', () => { endConfirm.style.display = ''; endBtn.style.display = 'none'; });
    pop.querySelector('#tsEndNo').addEventListener('click', () => { endConfirm.style.display = 'none'; renderPanel(); });
    pop.querySelector('#tsEndYes').addEventListener('click', async () => {
      endConfirm.style.display = 'none';
      uiEls.codeMsgEl.textContent = 'Завершаем занятие…'; uiEls.codeMsgEl.classList.remove('err');
      const ok = await endSession();
      uiEls.codeMsgEl.textContent = ok ? 'Сессия завершена. Для следующего занятия — новый код выше.' : 'Не удалось завершить — попробуйте ещё раз.';
      uiEls.codeMsgEl.classList.toggle('err', !ok);
      renderPanel();
    });
    renderPanel();
    maybeOpenPanel();
  }

  window.TrainerSession = {
    lessonLinks, guardLesson, taskTag, personal, sendPersonal, answerNotice, lessonState:()=>getStateCb() || {},
    init, push, registerField, unregisterField, unregisterFieldsWithPrefix,
    getCode, getShareUrl, resetSession, joinByCode, mountShareButton, endSession,
    broadcastEvent, onEvent, isLeader, navigateTo,
    guardStudentAction, studentRestricted, flashRestrictedHint,
    getConnState,
    getPermissions, setPermission, onPermissionsChange,
    getAutosaveHistory, setAutosaveHistory, onAutosaveHistoryChange,
    registerHistoryUI, notifyHistoryChanged,
    isStageFrame: () => IN_STAGE, stageFocus,
    // страница просит сцену отдать ей окно ученика, а не окно учителя (кадр
    // слайда в презентации, board-stage.js); снимается вместе с документом
    stageOwnWindow: (on) => toStageHost({ type: 'own', on: !!on }),
    clientId: () => CLIENT_ID,
    // есть ли кому показывать (board-stage.js шлёт доску, только если есть)
    hasViewers: () => studentsOnline() > 0,
    // Промпт №16: идёт ли занятие «в совместном доступе». Не только «ученик
    // на связи прямо сейчас»: ученик, у которого на минуту пропал интернет,
    // занятие не прерывает — поэтому смотрим и на отметку «были ученики» в
    // строке этой сессии. Ученик (и кадр сцены) — всегда в совместном.
    // По этому признаку конспект (lesson-notes.js) решает, чистить ли записи
    // вокруг задания сам или оставить прежнюю механику урока
    isShared: () => !isLeaderFlag || IN_STAGE || studentsOnline() > 0 || !!((regGet(code) || {}).students),
    holdStageReady, releaseStageReady,
    // сколько байт ещё не ушло в сеть из сокета этой страницы. board-stage.js
    // по нему держит темп, отдавая доску частями: см. там pumpBulk
    socketBacklog,
    // Промпт №82: повтор нажатий в областях шагов, устройства, выход
    mirrorActions, kickDevice, leaveSession, studentDevices,
    // «Обновить» ученика: учитель перезагружает страницу ученика; ученик — свою (доска не догрузилась)
    reloadStudent, reloadOwnPage,
    // Промпт №75: несколько сессий в одном браузере
    openNewSessionTab, goToSession,
    getSessionName: () => (amTabHolder() ? sessionLabel(regGet(code)) : ''),
    renameSession: (name) => { if (amTabHolder()) regRename(code, name); },
  };
})();
