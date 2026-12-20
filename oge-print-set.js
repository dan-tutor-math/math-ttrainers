/* Подборка для печати в этом браузере. Отдельный ключ на пример: две вкладки могут
   одновременно добавить разные задания без перезаписи всей подборки. */
(() => {
  'use strict';
  const tid = location.pathname.split('/').pop().replace(/\.html$/, '');
  const requested=new URLSearchParams(location.search).get('exam');
  const baseExam=tid==='ege_base'||(tid==='oge-print'&&requested==='egeb');
  const profExam=tid==='ege_prof'||(tid==='oge-print'&&requested==='ege');
  const egeExam=baseExam||profExam;
  const prefix = baseExam?'mathh:egeb-print:v1:':profExam?'mathh:ege-print:v1:':'mathh:oge-print:v1:';
  const collection = 'oge-print.html'+(baseExam?'?exam=egeb':profExam?'?exam=ege':'');
  const examLabel=baseExam?'ЕГЭ база':profExam?'ЕГЭ профиль':'ОГЭ';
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
    let slot = document.getElementById('ogePrintSlot'), group=null;
    const basket = document.getElementById('basketAddBtn');
    // На страницах с родным списком печатная подборка располагается рядом с обычной.
    if (basket && (slot || window.TrainerList)) {
      if (!slot) { slot = document.createElement('div'); slot.id = 'ogePrintSlot'; }
      group = document.createElement('div');
      group.className = 'oge-basket-actions';
      basket.before(group);
      group.append(basket,slot);
    }
    // Профиль переключает номера внутри одной страницы. Для второй части
    // возвращаем обычную кнопку и убираем печатную подборку первой части.
    function syncPlacement(){
      if(!profExam || !group)return;
      if(window.__trainerList?.enabled){
        if(!group.isConnected){basket.before(group);group.prepend(basket);}
      }else if(group.isConnected){group.before(basket);group.remove();}
    }
    window.addEventListener('mathh-native-list-view',syncPlacement);
    let reset;
    const refresh = () => {
      try {
        const n = keys().length;
        link.textContent = 'Подборка (' + n + ')';
        link.hidden = !n;
        if (slot) {
          link.dataset.count = n;
          link.title = 'Открыть подборку для печати (' + n + ')';
          link.setAttribute('aria-label', link.title);
        }
      }
      catch { link.hidden = true; }
    };
    add.onclick = () => {
      try {
        const state = window.tsGetState?.(), t = state?.curTask;
        const ege=egeExam?window.__egePrintTask?.():null;
        if (egeExam?!ege:(!t || state.picker)) { status.textContent = 'Откройте задание'; return; }
        const n = egeExam?ege.n:numberOf(state);
        if (!n) { status.textContent = 'Не удалось определить номер задания'; return; }
        // Пошаговые ответы и состояние доски для печати не нужны. Геометрию берём из
        // показанного условия: восстановленная старая задача может получить рисунок при открытии.
        const task = {};
        for (const k of ['prompt','numline','options','correctIndex','statements','correctValue','answer','unit','explain','fipi'])
          if (t?.[k] != null) task[k] = t[k];
        const shown = document.getElementById('questionPromptText');
        if (tid === 'oge15_18' && shown?.querySelector('svg.geom-figure, img.fipi-fig') &&
            !/class="(?:geom-figure|fipi-fig)"/.test(task.prompt)) task.prompt = shown.innerHTML;
        const item = egeExam?{tid,n,task:ege.task,fields:ege.fields,fipi:ege.fipi,pid:ege.pid}:{tid,n,task};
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
    row.append(add,link,status);
    if (slot) {
      add.title = add.textContent;
      add.setAttribute('aria-label', add.textContent);
      add.innerHTML = '<svg class="trainer-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 8V3h10v5M7 17H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-3M7 14h10v7H7zM17 11h2"/></svg>';
      slot.append(row);
    } else panel.before(row);
    const css = document.createElement('style');
    css.textContent = '.oge-print-tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0}.oge-print-tools a{text-decoration:none}.oge-print-tools [hidden]{display:none}.oge-print-tools [role=status]{font-size:13px;color:var(--muted-3)}';
    document.head.append(css); refresh();syncPlacement();
    onCollectionChange(refresh);
  }

  function mountCollection() {
    const list = document.getElementById('printList'), go = document.getElementById('openPrint');
    const note = document.getElementById('printNote');
    let serial = 0, printable = [];
    if(egeExam){
      document.title='Подборка для печати · '+examLabel;
      document.querySelector('.scope').textContent=baseExam?'Базовый ЕГЭ по математике · №1–21':'Профильный ЕГЭ по математике · №1–12';
      const back=document.querySelector('.back');back.href='index.html?subject=math&exam='+(baseExam?'ege_base':'ege_prof');back.textContent='← К заданиям '+examLabel;
    }
    const files=new Map();
    const cardSlug=item=>baseExam?'ege_base_n'+item.n:'ege_prof';
    async function examCard(item){
      if(!item.fipi)return null;
      const slug=cardSlug(item);
      if(!files.has(slug))files.set(slug,fetch('cards/'+slug+'.json').then(r=>r.ok?r.json():null).catch(()=>null));
      const data=await files.get(slug);
      return data?.cards?.find(c=>c.id==='fipi:'+item.fipi&&c.n===item.n)||null;
    }
    async function show() {
      const turn = ++serial; go.disabled = true; printable = [];
      const batch = await Promise.all(entries().map(async ({key,item}) => {
        if (!item?.task) return {key};
        const block = {id:key, tid:item.tid, href:item.tid + '.html'+(egeExam?'?n='+item.n:''), type:'card', generatedCard:1, examNumber:item.n,
          exact:{curTask:item.task}, task:egeExam?{kind:'fields',fields:item.fields}:taskFromCurTask(item.task), name:examLabel+' №' + item.n};
        const stored=egeExam?await examCard(item):null;
        if(stored){block.slug=cardSlug(item);block.card=stored.id;delete block.generatedCard;}
        return {key, item, block, card:stored||GeneratedCard.fromBlock(block)};
      }));
      await CardRender.ready(batch.map(e => e.card).filter(Boolean), {root:''});
      if (turn !== serial) return;
      const content = document.createDocumentFragment();
      for (const {key,item,card} of batch) {
        const row = document.createElement('li'), header = document.createElement('div'), title = document.createElement('strong');
        header.className = 'task-heading'; title.textContent = item ? examLabel+' №' + item.n : 'Задание';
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
      const work = {title:'Математика · тренировочный вариант '+examLabel, answerSheet:'short', variants:[{num:1, blocks:printable.map(e => e.block)}]};
      WorkPrint.ask(() => work, {preferPdf:true});
    };
    onCollectionChange(refresh);
    refresh();
  }
  if (tid === 'oge-print') mountCollection();
  else if (document.getElementById('ogePrintHome')) mountHome();
  else mountTrainer();
})();
