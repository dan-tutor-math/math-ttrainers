/* Подборка для печати в этом браузере. Отдельный ключ на пример: две вкладки могут
   одновременно добавить разные задания без перезаписи всей подборки. */
(() => {
  'use strict';
  const prefix = 'mathh:oge-print:v1:';
  const tid = location.pathname.split('/').pop().replace(/\.html$/, '');
  const collection = 'oge-print.html';
  function keys() {
    return Object.keys(localStorage).filter(k => k.startsWith(prefix));
  }
  function entries() {
    return keys().sort().map(k => {
      try { return {key:k, item:JSON.parse(localStorage.getItem(k))}; } catch { return {key:k, item:null}; }
    });
  }
  const button = (label, cls) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = label;
    return b;
  };
  function numberOf(state) {
    if (tid !== 'oge15_18') return Number(tid.slice(3));
    const mode = state.curTask.genKind || state.curMode || '';
    const kind = window.GEOM_KINDS?.list.find(k => k.id === mode);
    if (kind) return kind.n;
    const numbered = /^(?:demo|random)(1[5-8])$/.exec(mode);
    if (numbered) return Number(numbered[1]);
    if (mode === 'grid' || mode.startsWith('fipi18_')) return 18;
    return null;
  }

  function onCollectionChange(refresh) {
    window.addEventListener('storage', event => {
      if (event.key === null || event.key.startsWith(prefix)) refresh();
    });
    window.addEventListener('pageshow', refresh);
  }

  const plural = new Intl.PluralRules('ru');
  function quantity(count) {
    const word = {one:'задание', few:'задания', many:'заданий'}[plural.select(count)] || 'заданий';
    return count + ' ' + word;
  }

  function mountHome() {
    const count = document.getElementById('ogePrintCount');
    const refresh = () => {
      try { const n = keys().length; count.textContent = n ? quantity(n) : ''; }
      catch { count.textContent = ''; }
    };
    refresh(); onCollectionChange(refresh);
  }

  function mountTrainer() {
    const panel = document.getElementById('questionPanel');
    if (!panel) return;
    const row = document.createElement('div'); row.className = 'oge-print-tools';
    const add = button('В подборку для печати', 'type-nav-btn'); add.id = 'ogePrintAdd';
    const link = document.createElement('a'); link.href = collection; link.target = '_blank'; link.rel = 'noopener';
    link.className = 'type-nav-btn'; link.id = 'ogePrintOpen';
    const status = document.createElement('span'); status.setAttribute('role','status');
    let reset;
    const refresh = () => {
      try { const n = keys().length; link.textContent = 'Подборка (' + n + ')'; link.hidden = !n; }
      catch { link.hidden = true; }
    };
    add.onclick = () => {
      try {
        const state = window.tsGetState?.(), t = state?.curTask;
        if (!t || state.picker) { status.textContent = 'Откройте задание'; return; }
        const n = numberOf(state);
        if (!n) { status.textContent = 'Не удалось определить номер задания'; return; }
        // Пошаговые ответы и состояние доски для печати не нужны. Геометрию берём из
        // показанного условия: восстановленная старая задача может получить рисунок при открытии.
        const task = {};
        for (const k of ['prompt','numline','options','correctIndex','statements','correctValue','answer','unit','explain','fipi'])
          if (t[k] != null) task[k] = t[k];
        const shown = document.getElementById('questionPromptText');
        if (tid === 'oge15_18' && shown?.querySelector('svg.geom-figure, img.fipi-fig') &&
            !/class="(?:geom-figure|fipi-fig)"/.test(task.prompt)) task.prompt = shown.innerHTML;
        const item = {tid, n, task};
        const data = JSON.stringify(item);
        if (entries().some(e => JSON.stringify(e.item) === data)) status.textContent = 'Уже в подборке';
        else {
          localStorage.setItem(prefix + Date.now() + ':' + (crypto.randomUUID?.() || crypto.getRandomValues(new Uint32Array(2)).join('-')), data);
          status.textContent = 'Добавлено';
        }
        refresh();
      } catch { status.textContent = 'Не удалось сохранить задание в этом браузере'; }
      clearTimeout(reset); reset = setTimeout(() => {status.textContent = '';}, 3500);
    };
    row.append(add,link,status); panel.before(row);
    const css = document.createElement('style');
    css.textContent = '.oge-print-tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0}.oge-print-tools a{text-decoration:none}.oge-print-tools [hidden]{display:none}.oge-print-tools [role=status]{font-size:13px;color:var(--muted-3)}';
    document.head.append(css); refresh();
    onCollectionChange(refresh);
  }

  function mountCollection() {
    const list = document.getElementById('printList'), go = document.getElementById('openPrint');
    const note = document.getElementById('printNote');
    let serial = 0, printable = [];
    async function show() {
      const turn = ++serial; go.disabled = true; printable = [];
      const batch = entries().map(({key,item}) => {
        if (!item?.task) return {key};
        const block = {id:key, tid:item.tid, href:item.tid + '.html', type:'card', generatedCard:1, examNumber:item.n,
          exact:{curTask:item.task}, task:taskFromCurTask(item.task), name:'ОГЭ №' + item.n};
        return {key, item, block, card:GeneratedCard.fromBlock(block)};
      });
      await CardRender.ready(batch.map(e => e.card).filter(Boolean), {root:''});
      if (turn !== serial) return;
      const content = document.createDocumentFragment();
      for (const {key,item,card} of batch) {
        const row = document.createElement('li'), header = document.createElement('div'), title = document.createElement('strong');
        header.className = 'task-heading'; title.textContent = item ? 'ОГЭ №' + item.n : 'Задание';
        const remove = button('Убрать', 'btn quiet small'); remove.setAttribute('aria-label','Убрать ' + title.textContent);
        remove.onclick = () => { localStorage.removeItem(key); refresh(); };
        header.append(title,remove); row.append(header);
        if (card) row.append(CardRender.render(card, {base:'cards/'}));
        else row.append('Не удалось восстановить сохранённое условие.');
        content.appendChild(row);
      }
      list.replaceChildren(content);
      printable = batch.filter(e => e.card);
      const summary = document.getElementById('printSummary');
      summary.hidden = !batch.length;
      summary.textContent = quantity(batch.length) + ' · Сохранено в этом браузере';
      note.textContent = !batch.length ? 'Откройте задание в тренажёре и нажмите «В подборку для печати».' :
        printable.length !== batch.length ? 'Уберите недоступное задание, чтобы напечатать подборку целиком.' : '';
      go.disabled = !printable.length || printable.length !== batch.length;
    }
    function refresh() {
      show().catch(() => { note.textContent = 'Не удалось открыть подборку. Обновите страницу, чтобы повторить.'; });
    }
    go.onclick = () => {
      const work = {title:'Математика · тренировочный вариант ОГЭ', answerSheet:'short', variants:[{num:1, blocks:printable.map(e => e.block)}]};
      WorkPrint.ask(() => work, {preferPdf:true});
    };
    onCollectionChange(refresh);
    refresh();
  }
  if (tid === 'oge-print') mountCollection();
  else if (document.getElementById('ogePrintHome')) mountHome();
  else mountTrainer();
})();
