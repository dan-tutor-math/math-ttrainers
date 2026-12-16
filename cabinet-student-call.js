/* Одна ссылка ученика для панели сессии и открытых карточек кабинета. */
(() => {
  'use strict';
  const noticeKey = 'cabinet:student-call-change';
  const camera = '<rect x="2" y="5" width="13" height="14" rx="3"/><path d="m15 10 6-4v12l-6-4"/>';
  const pencil = '<path d="m14 5 5 5M4 20l5-1L20 8a2 2 0 0 0-5-5L4 14z"/>';
  const plus = '<path d="M12 5v14M5 12h14"/>';
  const icon = path => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>';
  let owner = null, calls = null, pending = null, failed = false, editor = null;

  function webUrl(value){
    const text = String(value || '').trim();
    if (!text || /[\s\\]/.test(text)) return '';
    const explicit = /^https?:\/\//i.test(text);
    if (!explicit && !/^[\p{L}\d-]+(?:\.[\p{L}\d-]+)+(?::\d+)?(?:[/?#]|$)/u.test(text)) return '';
    try {
      const url = new URL(explicit ? text : 'https://' + text);
      return url.hostname && !url.username && !url.password ? url.href : '';
    } catch { return ''; }
  }
  function paintAll(){
    document.querySelectorAll('cab-student-call').forEach(button => button.paint());
  }
  function load(){
    if (!owner || pending) return pending;
    const request = CabinetCloud.getSettings(owner).then(settings => {
      if (request !== pending) return;
      calls = settings?.studentCallLinks || {};
      failed = false;
    }, () => {
      if (request === pending) failed = true;
    }).finally(() => {
      if (request === pending) { pending = null; paintAll(); }
    });
    pending = request;
    return pending;
  }
  function prepareSession(sessionOwner){
    if (!owner || (sessionOwner && sessionOwner !== owner) || calls || failed) return null;
    return load();
  }
  function setOwner(id){
    if (owner === (id || null)) return;
    owner = id || null;
    calls = pending = null;
    failed = false;
    editor?.close();
    paintAll();
  }

  class CallButton extends HTMLElement {
    connectedCallback(){ this.paint(); }
    paint(){
      this.replaceChildren();
      const session = this.hasAttribute('data-session');
      if (!owner || (session && this.dataset.owner && this.dataset.owner !== owner)) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn quiet small call-main';
      if (failed || !calls){
        if (session && !failed) { load(); return; }
        button.textContent = failed ? 'Загрузить ссылку ещё раз' : 'Загружаем ссылку…';
        if (session) {
          button.className = 'sm-call';
          button.title = button.textContent;
          button.textContent = 'Повторить загрузку звонка';
        }
        button.disabled = !failed;
        button.onclick = load;
        this.append(button);
        if (!failed) load();
        return;
      }
      const url = webUrl(calls[this.dataset.sid]);
      if (url){
        const link = document.createElement('a');
        link.className = session ? 'sm-call' : 'btn quiet small call-main';
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.innerHTML = icon(camera) + (session || this.hasAttribute('data-day-call') ? 'Позвонить' : 'Открыть звонок');
        if (session) link.title = 'Открыть звонок в новой вкладке';
        this.append(link);
        if (session) return;
        button.className = 'btn quiet small call-edit';
        button.title = 'Изменить ссылку на звонок';
        button.setAttribute('aria-label', button.title);
        button.innerHTML = icon(pencil);
      } else {
        if (session) return;
        button.innerHTML = icon(plus) + 'Добавить ссылку на звонок';
      }
      button.onclick = () => openEditor(this);
      this.append(button);
    }
  }

  function openEditor(control){
    if (editor || !owner || !calls) return;
    const account = owner, id = control.dataset.sid, original = calls[id] || '';
    const parent = control.closest('[role="dialog"]') || control.parentElement;
    const dialog = editor = document.createElement('dialog');
    dialog.className = 'panel cab-password-dialog cab-call-dialog';
    dialog.setAttribute('aria-labelledby', 'cabCallTitle');
    dialog.innerHTML = '<form novalidate><div><h2 id="cabCallTitle">Ссылка на звонок</h2><div class="hint" data-name></div></div>' +
      '<div><label class="label" for="cabCallUrl">Адрес встречи</label><input id="cabCallUrl" class="field" type="url" inputmode="url" ' +
      'autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="https://…" aria-describedby="cabCallMessage"></div>' +
      '<div class="form-msg" id="cabCallMessage" role="status"></div><div class="row-btns">' +
      (original ? '<button type="button" class="btn quiet small call-remove">Убрать ссылку</button>' : '') +
      '<button type="button" class="btn quiet small" data-cancel>Отмена</button>' +
      '<button type="submit" class="btn small">Сохранить</button></div></form>';
    const form = dialog.querySelector('form'), input = form.querySelector('input'), msg = form.querySelector('[role="status"]');
    dialog.querySelector('[data-name]').textContent = control.dataset.name;
    input.value = original;
    let busy = false;
    form.onsubmit = e => {
      e.preventDefault();
      const url = webUrl(input.value);
      if (!url){
        msg.textContent = 'Вставьте веб-адрес встречи, например https://meet.example.org/urok.';
        input.setAttribute('aria-invalid', 'true');
        input.focus();
        return;
      }
      commit(url);
    };
    input.oninput = () => { input.removeAttribute('aria-invalid'); msg.textContent = ''; };
    form.querySelector('[data-cancel]').onclick = () => dialog.close();
    const remove = form.querySelector('.call-remove');
    if (remove) remove.onclick = () => commit('');
    dialog.oncancel = e => { if (busy) e.preventDefault(); };
    dialog.onclose = () => {
      dialog.remove();
      editor = null;
      const current = parent?.querySelector('cab-student-call[data-sid="' + CSS.escape(id) + '"]');
      current?.querySelector('a,button')?.focus({ preventScroll:true });
    };
    document.body.append(dialog);
    dialog.showModal();
    input.focus();
    async function commit(url){
      if (busy || owner !== account) return;
      if (url === original) { dialog.close(); return; }
      busy = true;
      for (const field of form.elements) field.disabled = true;
      msg.textContent = 'Сохраняем…';
      try {
        const settings = await CabinetCloud.saveStudentCall(account, id, url, original);
        if (owner !== account) return;
        pending = null;
        failed = false;
        calls = settings.studentCallLinks;
        paintAll();
        // Между вкладками передаём только уведомление. Сам адрес читается у преподавателя.
        try { localStorage.setItem(noticeKey, JSON.stringify([account, Date.now(), id])); } catch {}
        dialog.close();
      } catch (e) {
        msg.textContent = e.message || 'Не удалось сохранить ссылку. Попробуйте ещё раз.';
        load();
      } finally {
        busy = false;
        for (const field of form.elements) field.disabled = false;
      }
    }
  }
  window.addEventListener('storage', e => {
    if (e.key !== noticeKey || !owner) return;
    try { if (JSON.parse(e.newValue)?.[0] === owner) { calls = pending = null; failed = false; paintAll(); } } catch {}
  });
  customElements.define('cab-student-call', CallButton);
  window.CabinetStudentCall = { setOwner, prepareSession };
})();
