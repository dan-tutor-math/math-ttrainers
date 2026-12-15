/* Ученик передаёт ввод, учитель применяет его на открытой доске и проверяет
   штатным способом. Сцена ученика работает с временной копией карточек. */
(() => {
  'use strict';
  const ts = window.TrainerSession;
  if (!ts?.clientId || !window.bdAnswerStageContext) return;
  const viewer = !!window.__boardViewer;
  const root = document.documentElement;
  const event = 'bd_session_answer';
  const pending = new Map(), applied = new Map(), requests = new Map();
  let shown, ready = '', waiting = '', askedAt = 0;
  let serial = Date.now() * 1000, handling = false, teacherRoom = '';

  const online = () => ts.getConnState() === 'online' && !!ts.getCode();
  const keyOf = (room) => JSON.stringify([room.code, room.bid, room.sync, room.host]);
  function room() {
    if (!online()) return null;
    const stage = window.bdAnswerStageContext();
    if (!stage) return null;
    if (viewer) return shown?.code === ts.getCode() && shown.sync === stage.sync ? shown : null;
    return ts.isLeader() && taskMayAnswer() ? { ...stage, code: ts.getCode(), host: ts.clientId() } : null;
  }
  const readyRoom = () => {
    const current = room();
    return current && keyOf(current) === ready ? current : null;
  };
  const answerLease = current => viewer && current && window.BoardSessionNotes?.answerLease(current);
  const canAnswer = () => !!answerLease(readyRoom());
  const canPublish = () => !viewer && ts.hasViewers() && !!room();
  const send = (current, payload) => ts.broadcastEvent(event, {
    ...payload, bid: current.bid, sync: current.sync
  });
  const mirrorKey = (key) => typeof key === 'string' && key.startsWith('#bd-answer:');
  const liveTask = (id) => {
    const obj = taskObjById(id);
    return obj?.task?.hot ? obj : null;
  };
  const attempt = (obj) => obj.task.st?.tries || 0;
  const validText = (value) => typeof value === 'string' && value.length <= 2048;
  const validChoice = (t, pick) => Number.isInteger(pick) && pick >= 0 && pick < t.hot.opts.length;

  function refreshControls() {
    const enabled = canAnswer();
    if (root.classList.contains('bd-session-answering') === enabled) return;
    if (!enabled) {
      if (allowsControl(document.activeElement)) document.activeElement.blur();
      window.BoardAnswerPad?.hide();
    }
    root.classList.toggle('bd-session-answering', enabled);
    taskEls.forEach((rec, id) => {
      const obj = liveTask(id);
      if (obj) syncTaskViewerControls(rec, obj);
    });
  }
  const allowsControl = (target) => target?.closest?.('#bdAnsPad, #bdTaskLayer :is(.bd-task-in,.bd-task-btn,.bd-task-opt)');

  // Черновик участника остаётся на его копии доски. Итог проверяет также
  // учитель по своей карточке, не меняя общий объект и счётчик попыток.
  function personalResult(d){
    const obj=liveTask(d.board), t=obj?.task;
    if(!t || d.task!==(obj.tkey || '') || d.bid!==room()?.bid || d.sync!==room()?.sync) return;
    let ok;
    if(d.action==='check' && t.kind==='fields' && t.fields.every(f=>validText(d.vals?.[f.id]))){
      const marks=t.fields.map(f=>taCheckField(f,d.vals[f.id]));
      if(marks.includes(null)) return {obj,empty:true};
      ok=marks.every(Boolean);
    } else if(d.action==='check' && t.kind==='multi' && Array.isArray(d.picks) && d.picks.length){
      ok=t.correct.length===new Set(d.picks).size && t.correct.every(i=>d.picks.includes(i));
    } else if(d.action==='pick' && t.kind==='choice' && validChoice(t,d.pick)) ok=d.pick===t.correct;
    else if(d.action==='edit' || d.action==='select') return {obj};
    else return;
    return {obj,event:ok?'ok':'bad'};
  }
  function sendAction(obj, action, data, draft) {
    const current = readyRoom();
    const lease = answerLease(current);
    if (!lease || !obj || obj.task.st?.res === 'ok') return;
    if(ts.personal){
      const value=data.vals ? Object.values(data.vals).join(' · ') : data.picks ? data.picks.map(i=>i+1).join(', ') : data.pick!=null ? String(data.pick+1) : data.value;
      const d={lease,board:obj.id,bid:current.bid,sync:current.sync,task:obj.tkey||'',action,...data,value};
      const result=personalResult(d);
      if(result?.empty || action==='check' && !result) return taskFlash(obj.id,'Проверьте заполнение ответа');
      if(result?.event) taskFlash(obj.id,result.event==='ok'?'Верно':'Попробуйте ещё раз');
      ts.sendPersonal(d);
      return;
    }
    const seq = ++serial;
    if (draft !== undefined) {
      const card = pending.get(obj.id) || new Map();
      card.set(draft, { data, seq });
      pending.set(obj.id, card);
    }
    send(current, { action, lease, id: obj.id, task: obj.tkey || '', seq, tries: attempt(obj), ...data });
  }

  function sendState(current, payload, reply = {}) {
    const { id, vals, picks, st } = payload;
    send(current, { action: 'state', id, vals, picks, st, seq: ++serial, ...reply });
  }
  function accept(current, data, from) {
    if (!ts.studentDevices().some(device => device.uid === from)) return;
    if (data.action === 'hello') {
      send(current, { action: 'ready', to: from });
      // Поздний вход и перезагрузка получают черновики с открытой доски.
      for (const [id, draft] of taskDrafts) {
        if (liveTask(id) && (Object.keys(draft.vals).length || draft.picks?.length)) {
          sendState(current, taskLivePayload(id), { to: from });
        }
      }
      return;
    }
    // Просмотр доступен всем, ввод — только до отзыва конкретной выдачи.
    if (!window.BoardSessionNotes?.acceptsAnswer(from, data.lease)) return;
    if (teacherRoom !== keyOf(current)) { teacherRoom = keyOf(current); requests.clear(); }
    const obj = typeof data.id === 'string' && liveTask(data.id);
    if (!obj || (obj.tkey || '') !== data.task || !Number.isSafeInteger(data.seq)) return;
    const request = JSON.stringify([from, obj.id]);
    if (data.seq <= (requests.get(request) || 0)) return;
    const t = obj.task;
    let update, message;
    if (t.st?.res !== 'ok' && data.tries === attempt(obj)) {
      if (data.action === 'edit' && t.kind === 'fields' && validText(data.value) &&
          t.fields.some(f => f.id === data.field)) {
        update = { vals: { ...taskDraft(obj.id).vals, [data.field]: data.value } };
      } else if (data.action === 'check' && t.kind === 'fields' &&
          data.vals && typeof data.vals === 'object' && !Array.isArray(data.vals) &&
          t.fields.every(f => Object.hasOwn(data.vals, f.id) && validText(data.vals[f.id]))) {
        update = { vals: Object.fromEntries(t.fields.map(f => [f.id, data.vals[f.id]])) };
      } else if ((data.action === 'select' || data.action === 'check') && t.kind === 'multi' &&
          Array.isArray(data.picks) && data.picks.length <= t.hot.opts.length &&
          data.picks.every(pick => validChoice(t, pick))) {
        update = { picks: [...new Set(data.picks)] };
      } else if (data.action === 'pick' && t.kind === 'choice' && validChoice(t, data.pick)) {
        update = {};
      } else {
        return;
      }
    }
    requests.set(request, data.seq);
    if (update) {
      handling = true;
      try {
        // Штатная проверка читает введённые значения даже когда карточка вне экрана.
        Object.assign(taskDraft(obj.id), update);
        const rec = taskEls.get(obj.id);
        if (rec) applyTaskState(rec, obj, true);
        if (data.action === 'check') message = taskCheck(obj.id);
        if (data.action === 'pick') taskPick(obj.id, data.pick);
      } finally {
        handling = false;
      }
    }
    sendState(current, taskLivePayload(obj.id), { by: from, ack: data.seq, message });
  }

  function receive(current, data, from) {
    if (from !== current.host || (data.to && data.to !== ts.clientId())) return;
    if (data.action === 'ready') {
      ready = keyOf(current);
      refreshControls();
      return;
    }
    if (data.action !== 'state' || !readyRoom() || !liveTask(data.id) ||
        !Number.isSafeInteger(data.seq) || data.seq <= (applied.get(data.id) || 0)) return;
    applied.set(data.id, data.seq);
    if(ts.personal && data.st?.res!=='ok'){
      const draft=taskDrafts.get(data.id);
      if(draft && (Object.keys(draft.vals||{}).length || draft.picks?.length)){
        const shown=Object.values(data.vals||{}).join(' · ') || data.picks?.map(i=>i+1).join(', ');
        if(shown) ts.answerNotice(shown);
        return;
      }
    }
    const card = pending.get(data.id);
    const vals = { ...data.vals };
    let picks = data.picks;
    if (card) {
      // Подтверждение ранней буквы не должно стирать более новый ввод.
      for (const [field, draft] of card) {
        if (data.st?.res === 'ok' || (data.by === ts.clientId() && draft.seq <= data.ack)) card.delete(field);
        else if (field === null) picks = draft.data.picks;
        else vals[field] = draft.data.value;
      }
      if (!card.size) pending.delete(data.id);
    }
    window.boardsApplyTaskLive({ id: data.id, vals, picks, st: data.st });
    if (data.by === ts.clientId() && data.message) taskFlash(data.id, data.message);
  }

  if (viewer) {
    ts.onEvent('bd_meta', (meta, host) => {
      if (!meta || !host) return;
      const next = { bid: meta.bid, sync: meta.sync, host, code: ts.getCode() };
      if (shown && (shown.bid !== next.bid || shown.code !== next.code || shown.host !== host)) {
        taskDrafts.clear();
        taskEls.forEach(rec => { rec.sig = null; });
        scheduleRedraw();
      }
      shown = next;
    });
    setInterval(() => {
      const current = room();
      const key = current ? keyOf(current) : '';
      if (key !== waiting) {
        waiting = key;
        ready = ts.personal && current ? key : '';
        pending.clear();
        applied.clear();
        askedAt = 0;
      }
      if (current && !ready && Date.now() - askedAt > 1200) {
        askedAt = Date.now();
        send(current, { action: 'hello' });
      }
      refreshControls();
    }, 200);
  }
  ts.onEvent(event, (data, from) => {
    const current = room();
    if (!current || !data || !from || current.sync !== data.sync || current.bid !== data.bid) return;
    if (viewer) receive(current, data, from);
    else accept(current, data, from);
  });

  window.BoardSessionAnswers = {
    canAnswer, canPublish, personalResult,
    allowsTarget: target => canAnswer() && !!allowsControl(target),
    ownsMirrorKey: key => mirrorKey(key) && (viewer ? !!readyRoom() : ts.isLeader()),
    refreshControls,
    // Отозванная выдача уже не получит подтверждений. Её черновик
    // не должен перекрывать следующий ввод учителя.
    endTools: () => pending.clear(),
    publish: payload => {
      const current = !handling && canPublish() && room();
      if (current && liveTask(payload.id)) sendState(current, payload);
    },
    edit: (id, field, value) => {
      if (validText(value)) sendAction(liveTask(id), 'edit', { field, value }, field);
      else taskFlash(id, 'Ответ слишком длинный');
    },
    select: (obj, picks) => sendAction(obj, 'select', { picks: picks.slice() }, null),
    pick: (obj, pick) => sendAction(obj, 'pick', { pick }),
    submit: obj => {
      if (obj.task.kind === 'fields') {
        const vals = taskAnswerValues(obj);
        if (Object.values(vals).every(validText)) sendAction(obj, 'check', { vals });
        else taskFlash(obj.id, 'Ответ слишком длинный');
      } else if (obj.task.kind === 'multi') {
        sendAction(obj, 'check', { picks: taskDrafts.get(obj.id)?.picks || obj.task.st?.picks || [] });
      }
    }
  };
})();
