/* ==========================================================
   trainer-capture.js — снятие задания тренажёра «для доски».

   Общий код встроенной панели тренажёров на доске (boards-core.js) и
   отдельной вкладки-панели (boards-panel.html, промпт «сопряжение панели»).
   Вкладка-панель нужна, чтобы тяжёлый рендер заданий не нагружал вкладку
   доски на слабом ноутбуке и чтобы задания можно было подбирать на втором
   устройстве. Снимок обязан получаться одинаковым в обоих местах: доска
   кладёт его по ширине карточки (css.w) и стопкой, и задание из вкладки,
   снятое «по-своему», выглядело бы на доске чужим. Поэтому цикл снятия
   один, здесь, а не копия в каждой панели.

   Сама карта узлов, снимок html2canvas, ответ и «такое же задание» уже
   общие с конструктором работ — они в trainer-tasks.js (промпт №15
   «работы»). Здесь — то, что до выноса жило только в boards-core.js:
   - captureTaskWithSolution — снимок задания вместе с разбором;
   - ttSnapTrainerTasks — снять все задания, открытые в кадре (пакет «+1..+10»);
   - ttSnapTheory — снять теорию ОГЭ №1–5 отдельной картинкой;
   - ttWidthLike / ttCwForCard — какой ширины карточку снимать (продолжение
     стопки на доске) и какая для этого нужна ширина узла;
   - ttMountTrainerBank — навигация банка (TRAINERS_PANEL_GROUPS);
   - ttHookTrainerFrameDoc — что панель подкладывает в кадр тренажёра.

   Подключается обычным <script> ПОСЛЕ trainer-tasks.js и ДО boards-core.js.
   Как и в trainer-tasks.js, здесь нельзя заводить имя, которое уже
   объявлено в boards-core.js через const/let: свои имена — с приставкой tt.
   Ничего из состояния доски (B, стопка, камера) этот файл не знает —
   всё нужное приходит параметрами (widthFor, onShot), иначе вкладка-панель
   без доски не смогла бы им пользоваться.
   ========================================================== */

/* Ширина нового задания стопки — ширина КАРТОЧКИ (css.w) последнего
   задания того же тренажёра (того же номера). Раньше переносилась ширина
   узла и только на узел того же вида — и в пакете ОГЭ №8 карточка «+»
   (другой узел) ложилась на доску своей «телефонной» шириной; то же после
   смены типа, если последней на доске была карточка «+». Переносить надо
   именно карточку: основное задание — само карточка (#questionPanel), а
   вокруг узла карточки «+» снимок дорисовывает поля, и одна ширина узла
   давала разные карточки. На другой тренажёр не переносим: ширину условия
   ЕГЭ на столбик переносить бессмысленно.
   refTid/refW — тренажёр и ширина карточки последнего задания стопки (во
   вкладке-панели их присылает доска). → ширина карточки или null */
function ttWidthLike(refTid, refW, gen){
  return (refW && gen && gen.tid && refTid && refTid === gen.tid) ? refW : null;
}
// ширина карточки cardW → ширина узла для снимка (opts.width у
// captureTrainerNode): за вычетом полей, которые дорисуются вокруг узла.
// Столбики — нет: их ширина зависит от числа цифр
function ttCwForCard(el, cardW){
  if (!cardW || !el || el.hasAttribute('data-bd-answer')) return null;
  let pad = 0;
  try { pad = trainerCardStyle(el, trainerPageBg(el.ownerDocument)).pad || 0; } catch (e) {}
  const cw = Math.round(cardW - 2 * pad);
  return cw > 0 ? cw : null;
}

// снимок задания; sol — разбор «Тренировки» (trainerSolutionHTML): тогда
// разбор снимается отдельной картинкой, а на карточке внизу — ряд с кнопкой.
// Разбор не снялся — задание всё равно ложится, просто без кнопки
// scale — пикселей на CSS-пиксель (ttCaptureScale); не задан — по своему экрану
async function captureTaskWithSolution(el, info, cw, sol, scale, boardSource){
  const opts = { width: cw, scale, boardSource, boardTemplate:!!boardSource };
  if (!sol) return captureTrainerNode(el, info, opts);
  const shot = await captureTrainerNode(el, info, Object.assign({}, opts, { solRow: true }));
  try {
    // разбор — шириной во всю карточку задания: под ней он и раскрывается
    const solImg = await captureSolutionImage(el, sol, shot.css.w, scale);
    if (shot.solHot) shot.sol = { v: 1, src: solImg.src, css: solImg.css, card: solImg.card, hot: shot.solHot, open: false };
    return shot;
  } catch (e) {
    console.warn('[доска] не удалось снять разбор задания', e);
    // ряд с кнопкой без разбора был бы мёртвым — снимаем задание без него
    return captureTrainerNode(el, info, opts);
  }
}

function ttMatchesBankAnswer(info, answer){
  if (!info) return true;
  if (info.kind !== answer?.kind) return false;
  if (info.kind === 'fields') return info.fields.length === answer.fields.length;
  // При перестановке вариантов в тренажёре оставляем его исходное условие.
  return info.n === answer.n && JSON.stringify(info.correct) === JSON.stringify(answer.correct);
}

/* Снять все задания, открытые сейчас в кадре тренажёра tid.
   opts.widthFor(gen) → ширина карточки (или null); зовётся ПЕРЕД каждым снимком, а не
   один раз на пакет: первое задание пакета само начинает стопку на доске, и
   второе должно взять уже её ширину.
   opts.onShot(item) — что делать со снимком (вставить на доску, отправить
   на доску по сопряжению); ждём его до следующего снимка — на доске каждое
   задание появляется на глазах, не дожидаясь остальных из пакета.
   item = { dataUrl, task, gen, shot, cw } — ровно то, что берёт insertTaskImage.
   opts.scale — плотность снимка (вкладка-панель берёт её у доски).
   → { added, none, error } */
async function ttSnapTrainerTasks(win, tid, href, opts){
  if (win?.__trainerList?.active && Object.hasOwn(opts,'listId')) return ttSnapList(win,tid,href,opts);
  const doc = win && win.document;
  if (!doc) return { added: 0, none: true };
  if ((tid === 'rus13' || tid === 'ruse27') && window.BoardVariantCard){
    const id=win.__examNav?.pid?.();
    if (!id) return {added:0, none:true};
    const source={slug:tid === 'rus13' ? 'rus_oge13' : 'rus_ege27',id:'fipi:'+id};
    try {
      const card=await BoardVariantCard.bankCard(source);
      if (!card) throw Error('Исходное задание не найдено');
      const exact={...source,story:{...source}};
      const shot=await BoardVariantCard.shot(exact,null,card.n,440,0,card);
      if (win.__examNav?.pid?.() !== id) throw Error('Открытое задание изменилось');
      await opts.onShot({dataUrl:shot.dataUrl,task:null,gen:null,shot,cw:440,source:exact});
      return {added:1,none:false};
    } catch (error) { return {added:0,none:false,error}; }
  }
  // теорию к заданию (ОГЭ №1–5) кладёт своя кнопка «Добавить теорию на
  // доску» рядом с «Показать теорию» (ttSnapTheory) — сюда она больше не
  // едет довеском к каждому заданию
  const all = collectTrainerCaptureNodes(doc, tid);
  all.forEach(n => { if (n.el.id === 'theoryContent' && n.restore) n.restore(); });
  const nodes = all.filter(n => n.el.id !== 'theoryContent');
  if (!nodes.length) return { added: 0, none: true };
  let added = 0, error = null;
  try {
    for (const { el, restore } of nodes){
      try {
        // ответ читаем до снимка — пока на странице то же задание, что снимаем
        const gen = trainerGenInfo(win, tid, href, el);
        const width = opts.widthFor?.(gen);
        const link = ttLinkedSet(win, tid);
        let source = link?.examGroup ? {...link.current, story:link.examGroup.material} : null;
        if (link?.story && el.id === 'questionPanel'){
          const material = {slug:'oge1_5',id:'fipi:'+link.id};
          source = {...material,story:material};
        }
        const bank = window.BoardVariantCard;
        const ogeStory = bank?.isOgeStory?.(source);
        const info = trainerTaskInfo(win, tid, el);
        const tkey = ogeStory ? 'fipi:oge:' + link.id : trainerTaskKey(win, tid, gen);
        const fipi = /^fipi:[a-z]+:([a-z0-9]+)$/i.exec(tkey || '');
        const solution = trainerSolutionHTML(win, tid, el);
        let shot, cw;
        if (ogeStory){
          cw = width || 440;
          shot = await bank.ogeStoryShot(source, cw, win.__trainerState?.get()?.curSubMode === 'practice');
        } else if (fipi && bank){
          // Сохраняем схему ответа тренажёра. Если архивная карточка ещё не
          // собрана или её формат отличается, снимаем видимое условие.
          const exact = source || await bank.findOld(tkey).catch(() => null);
          const card = exact && await bank.bankCard(exact).catch(() => null);
          if (card && ttMatchesBankAnswer(info, card.answer) && (!solution || card.solution)){
            cw = width || 440;
            shot = await bank.shot(exact, info, card.n, cw, 0, card,
              solution ? (card.answer?.value ?? info?.fields?.map(field => field.value).join(', ') ?? '') : undefined)
              .catch(() => null);
            if (shot) source = exact;
          }
        }
        if (!shot){
          cw = ttCwForCard(el, width);
          const caption = fipi && 'Источник: открытый банк заданий ФИПИ, задание ' + fipi[1];
          shot = await captureTaskWithSolution(el, info, cw, solution, opts.scale, caption);
        }
        if (tkey) shot.tkey = tkey;
        const task = shot.task || (info && shot.hot ? {...info,v:1,hot:shot.hot} : null);
        if (!source && tid === 'oge1_5' && window.BoardVariantCard){
          const theory=win.document.getElementById('theoryContent');
          const markup=theory && BoardVariantCard.snapshot(theory,true);
          if (markup) source={story:{markup}};
        }
        await opts.onShot({ dataUrl: shot.dataUrl, task, gen, shot, cw, source });
        added++;
      } finally {
        if (restore) restore();
      }
    }
  } catch (err){
    console.error('[trainers panel] capture failed', err);
    error = err;
  }
  return { added, none: false, error };
}

// теория ОГЭ №1–5 — отдельной картинкой, без task/gen. Свёрнутую теорию на
// время снимка раскрываем: html2canvas нужна настоящая вёрстка (так же
// делал collectTrainerCaptureNodes с unhide). → shot или null (теории нет)
async function ttSnapTheory(doc, scale){
  const el = doc && doc.getElementById('theoryContent');
  if (!el || !el.textContent.trim()) return null;
  const prev = el.style.display;
  if (getComputedStyle(el).display === 'none') el.style.display = 'block';
  try {
    return await captureTrainerNode(el, null, { scale });
  } finally {
    el.style.display = prev;
  }
}

// Навигация остаётся снаружи iframe, поэтому предмет и экзамен доступны и внутри задания.
function ttMountTrainerBank(root, list, search, actions){
  const subjects = ttPanelSubjects();
  const select = root.querySelector('.bank-subject');
  const sidebar = root.querySelector('.bank-subjects');
  const exams = root.querySelector('.bank-exams');
  const remembered = new Map();
  const groups = TRAINERS_PANEL_GROUPS;
  let subject = ttPanelSubject();
  let section = lastSection(subject);

  function lastSection(id){
    const choices = groups.filter(group => group.subject === id);
    let last = remembered.get(id);
    if (!last){
      try { last = localStorage.getItem('ttPanel:section:' + id); } catch (e) {}
    }
    return choices.find(group => group.title === last) || choices[0];
  }

  function remember(group){
    subject = group.subject;
    section = group;
    remembered.set(subject, group.title);
    ttSetPanelSubject(subject);
    try { localStorage.setItem('ttPanel:section:' + subject, group.title); } catch (e) {}
  }

  function control(label, key, value){
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.dataset[key] = value;
    return button;
  }
  for (const item of subjects){
    select.add(new Option(item.title, item.id));
    if (sidebar) sidebar.append(control(item.title, 'subj', item.id));
  }
  function drawNav(){
    select.value = subject;
    const current = subjects.find(item => item.id === subject);
    if (current) root.style.setProperty('--bank-subject-color', current.color);
    for (const button of sidebar?.querySelectorAll('button[data-subj]') || []){
      button.setAttribute('aria-pressed', String(button.dataset.subj === subject));
    }
    const choices = groups.filter(group => group.subject === subject);
    exams.replaceChildren(...choices.map(group => {
      if (choices.length === 1){
        const label = document.createElement('span');
        label.textContent = group.title;
        return label;
      }
      const button = control(group.title, 'section', group.title);
      button.setAttribute('aria-pressed', String(group === section));
      return button;
    }));
  }

  // Устная часть английского имеет свою нумерацию. Сохраняем её подпись,
  // а совмещённые позиции оставляем диапазонами, как в каталоге.
  function rowParts(name){
    const match = /^(.*?)№\s*(\d+(?:[–—-]\d+)?)\.\s*(.+)$/.exec(name);
    if (!match) return {number: '', title: name};
    const prefix = match[1].replace(/[,\s]+$/, '');
    return {number: match[2], title: (prefix ? prefix + '. ' : '') + match[3]};
  }
  function matches(words, number, text){
    const [first, last = first] = number.split(/[–—-]/).map(Number);
    return words.every(word => {
      if (/^№?\d+$/.test(word)){
        const n = Number(word.replace('№', ''));
        return number && n >= first && n <= last;
      }
      return text.includes(word);
    });
  }
  function drawList(){
    const words = search.value.toLowerCase().trim().replace(/№\s+/g,'№').split(/\s+/).filter(Boolean);
    const results = document.createDocumentFragment();
    for (const group of groups){
      if (!words.length && group !== section) continue;
      const subjectInfo = subjects.find(item => item.id === group.subject);
      const path = subjectInfo.title + ' · ' + group.title;
      const block = document.createElement('div');
      for (const item of group.items){
        const {number, title} = rowParts(item.name);
        if (!matches(words, number, (path + ' ' + item.name).toLowerCase())) continue;
        const row = control('', 'id', item.id);
        row.className = 'bd-trainers-item';
        if (number){
          const num = document.createElement('span');
          num.className = 'bd-trainers-item-num';
          num.textContent = '№' + number;
          row.append(num, ' ');
        }
        const label = document.createElement('span');
        label.className = 'bd-trainers-item-name';
        label.textContent = title;
        row.append(label);
        block.append(row);
      }
      if (!block.childElementCount) continue;
      if (words.length){
        const heading = document.createElement('div');
        heading.className = 'bd-trainers-group-title';
        heading.textContent = path;
        block.prepend(heading);
      }
      block.style.setProperty('--bank-subject-color', subjectInfo.color);
      results.append(block);
    }
    if (!results.childElementCount){
      const empty = document.createElement('p');
      empty.className = 'bd-trainers-empty';
      empty.textContent = 'Ничего не нашлось. Попробуйте другой номер или тему.';
      results.append(empty);
    }
    list.replaceChildren(results);
    list.scrollTop = 0;
  }
  function navigate(group){
    if (!group || actions.busy()){ select.value = subject; return; }
    remember(group);
    search.value = '';
    actions.toList();
    drawNav();
    drawList();
  }
  select.addEventListener('change', () => navigate(lastSection(select.value)));
  sidebar?.addEventListener('click', event => {
    const button = event.target.closest('button[data-subj]');
    if (button) navigate(lastSection(button.dataset.subj));
  });
  exams.addEventListener('click', event => {
    const button = event.target.closest('button[data-section]');
    if (!button) return;
    navigate(groups.find(group => group.subject === subject && group.title === button.dataset.section));
    exams.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
  });
  search.addEventListener('input', drawList);
  list.addEventListener('click', event => {
    const row = event.target.closest('button[data-id]');
    if (!row || actions.busy()) return;
    const item = TT_CATALOG.trainers[row.dataset.id];
    actions.open(row.dataset.id, item.href, item.name);
  });
  drawNav();
  drawList();
  return {
    showItem(id){
      const group = groups.find(entry => entry.items.some(item => item.id === id));
      if (!group || group === section) return;
      remember(group);
      drawNav();
      if (!search.value.trim()) drawList();
    }
  };
}

// главная сайта в кадре — значит, из тренажёра вышли
function ttFrameIsHome(loc){
  if (!loc || !loc.href || loc.href === 'about:blank') return false;
  const file = (loc.pathname || '').split('/').pop();
  return file === '' || file === 'index.html';
}

/* Что панель подкладывает в документ кадра после каждой его загрузки.
   Файлы тренажёров при этом не меняются — всё живёт только в кадре панели.
   opts.onHome() — из тренажёра ушли на главную (стрелка «Ко всем
   тренажёрам», любая ссылка на index.html): панель показывает свой список,
   а не обычную главную внутри кадра.
   opts.onTheory(btn) — нажата «Добавить теорию на доску» (ОГЭ №1–5). */
function ttHookTrainerFrameDoc(doc, opts){
  if (!doc || !doc.head) return;
  if(opts.list) ttBindTaskList(doc,opts.list);
  if (!doc.__bdHomeHook && opts.onHome){
    doc.__bdHomeHook = true;
    // перехватываем ещё до обработчика страницы (фаза перехвата на
    // документе): иначе в кадре на мгновение мелькнула бы обычная главная
    doc.addEventListener('click', (e) => {
      const a = e.target && e.target.closest && e.target.closest('a[href], #homeBtn');
      if (!a) return;
      let home = a.id === 'homeBtn';
      if (!home && a.href){
        try { home = ttFrameIsHome(new URL(a.href, doc.baseURI)); } catch (err) {}
      }
      if (!home) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      opts.onHome();
    }, true);
  }
  // Браузеры iPhone сами укрупняют мелкий текст в узких блоках (text
  // autosizing), а кадр тренажёра на телефоне уже экрана и вписан масштабом.
  // На экране это незаметно, а снимок html2canvas собирается из двух
  // размеров: строки расставлены по укрупнённому тексту, буквы нарисованы по
  // размеру из стилей — буквы «поехали», строка «Источник…» обрезалась
  // справа. Запрещаем укрупнение — вёрстка и снимок совпадают с экраном
  if (!doc.getElementById('bdNoTextInflate')){
    const st = doc.createElement('style');
    st.id = 'bdNoTextInflate';
    st.textContent = 'html{-webkit-text-size-adjust:100% !important;text-size-adjust:100% !important;}';
    doc.head.appendChild(st);
  }
  // ОГЭ №1–5: у теории своя кнопка рядом с «Показать теорию» — раньше она
  // уезжала довеском к каждому заданию набора. Появляется и прячется вместе
  // с блоком теории: его тренажёр показывает только у заданий, где она есть
  const toggle = opts.onTheory && doc.getElementById('theoryToggleBtn');
  if (toggle && !doc.getElementById('bdTheoryAddBtn')){
    const b = doc.createElement('button');
    b.type = 'button'; b.id = 'bdTheoryAddBtn';
    b.className = toggle.className;
    b.textContent = '📥 Добавить теорию на доску';
    b.addEventListener('click', () => opts.onTheory(b));
    toggle.insertAdjacentElement('afterend', b);
  }
}

// Связь берём только по точному номеру ФИПИ открытого экземпляра.
function ttLinkedSet(win, tid){
  if (!win) return null;
  const generated = window.BoardLinkedGenerated?.info(win,tid);
  if (generated) return {id:generated.id, generated};
  const prefix = /^(ruse|rus|soce|soc|eng)(\d+)$/.exec(tid);
  if (prefix && window.BoardExamGroups){
    const subject = prefix[1].startsWith('rus') ? 'rus' : prefix[1] === 'eng' ? 'eng' : 'soc';
    const exam = ['ruse','soce'].includes(prefix[1]) ? 'ege' : 'oge';
    const id = win.__trainerCatalog?.current()?.fipi || ((tid === 'rus13' || tid === 'ruse27') ? win.__examNav?.pid?.() : null);
    const examGroup = id && BoardExamGroups.resolve({exam,subject,taskId:id});
    if (examGroup) return {id,examGroup,current:examGroup.material};
  }
  if (tid !== 'oge1_5' || !window.OgeStories) return null;
  const id = win.__trainerState?.get()?.curTask?.fipi;
  const story = id && OgeStories.forTask(id);
  return story ? {id, story} : null;
}
function ttLinkedButton(button, win, tid){
  const link = ttLinkedSet(win,tid);
  button.hidden = !link;
  if (!link) return;
  if (link.generated){ button.disabled=false; button.textContent='Добавить все 5 заданий'; button.title=''; return; }
  if (link.examGroup){
    button.hidden = !link.examGroup.complete;
    button.disabled = false;
    const count=link.examGroup.members.length;
    button.textContent = 'Добавить все ' + count + (count === 1 ? ' задание' : count < 5 ? ' задания' : ' заданий');
    button.title = ''; return;
  }
  const missing = link.story.ids.map((id,i)=>id ? null : i+1).filter(Boolean);
  button.disabled = !!missing.length;
  button.textContent = missing.length ? 'Нет задания №' + missing.join(', №') : 'Добавить все 5 заданий';
  button.title = '';
}
async function ttLinkedItems(win, tid, href){
  const link = ttLinkedSet(win,tid);
  if (link?.generated) return BoardLinkedGenerated.items(win,tid,href);
  if (link?.examGroup) {
    if (!link.examGroup.complete) throw Error('Нет полного комплекта');
    const before = JSON.stringify(win.__trainerCatalog?.current() || win.__examNav?.pid?.());
    let current;
    const res = await ttSnapTrainerTasks(win,tid,href,{onShot:async it => { if (!current) current=it; }});
    if (res.error || !current) throw Error('Не удалось подготовить открытое задание');
    const items=[];
    for (const member of link.examGroup.members){
      const source={...member,story:link.examGroup.material};
      const card=await BoardVariantCard.bankCard(source);
      if (!card || !card.answer) throw Error('Не найдено задание ' + member.id);
      const task=card.answer.kind === 'long' ? null : card.answer;
      if (member.id === link.current.id){
        if (task && !current.task) throw Error('Не удалось подготовить ответ задания №'+card.n);
        items.push({img:current.dataUrl,css:current.shot.css,card:current.shot.card,task:current.task,gen:current.gen,sol:current.shot.sol,tkey:current.shot.tkey,number:card.n,source});
      } else {
        const shot=await BoardVariantCard.shot(source,task,card.n,440,0,card);
        items.push({img:shot.dataUrl,css:shot.css,card:shot.card,task:task ? {...task,hot:shot.hot} : null,number:card.n,source,tkey:window.TaskKey?.fromTask(href,{id:member.id.slice(5)}) || null});
      }
    }
    if (win.frameElement && !win.frameElement.isConnected || JSON.stringify(win.__trainerCatalog?.current() || win.__examNav?.pid?.()) !== before) throw Error('Открытое задание изменилось');
    return items;
  }
  if (!link || !link.story.complete) throw Error('Нет полного комплекта');
  const originalState = JSON.stringify(win.__trainerState?.get());
  const practice = win.__trainerState?.get()?.curSubMode === 'practice';
  const material={slug:'oge1_5',id:'fipi:'+link.id};
  const items=[];
  for (const [i,id] of link.story.ids.entries()){
    const source={slug:'oge1_5',id:'fipi:'+id,story:material};
    const shot=await BoardVariantCard.ogeStoryShot(source, 440, practice);
    items.push({img:shot.dataUrl,css:shot.css,card:shot.card,task:shot.task,sol:shot.sol,number:i+1,source,tkey:'fipi:oge:'+id});
  }
  if (win.frameElement && !win.frameElement.isConnected || ttLinkedSet(win,tid)?.id !== link.id || JSON.stringify(win.__trainerState?.get()) !== originalState) throw Error('Открытое задание изменилось');
  return items;
}

// Обе панели добавляют действия к готовым строкам того же тренажёра.
// Выбор остаётся у преподавателя, независимо от навигации и общего снимка.
function ttBindTaskList(doc, controls){
  const {add,manual,refresh,send,target,notify}=controls;
  const list=doc.defaultView.__trainerList;
  if (!list || list.panel) return;
  const checked=new Set(), sent=new Set(), pending=new Set();
  const saved=[add,manual,refresh].map(b=>({b,html:b.innerHTML,display:b.style.display,label:b.getAttribute('aria-label')}));
  // Встроенная панель обычно накрывает низ кадра. Для длинного списка
  // оставляем под действия отдельную строку, как во вкладке-панели.
  const frame=doc.defaultView.frameElement;
  const footer=add.parentElement;
  const embedded=frame?.classList.contains('bd-trainers-iframe');
  const footerStyle=footer.style.cssText;
  const frameStyle=frame?.style.height;
  let showing=false;
  const footerSize=embedded && new ResizeObserver(()=>{
    if(showing) frame.style.height='calc(100% - '+Math.max(54,footer.offsetHeight)+'px)';
  });
  function restore(){
    if(!showing) return;
    showing=false;
    if(embedded){
      footerSize.disconnect();
      frame.style.height=frameStyle;
      footer.style.cssText=footerStyle;
    }
    saved.forEach(({b,html,display,label})=>{
      b.innerHTML=html; b.style.display=display; b.style.opacity='';
      b.removeAttribute('aria-disabled');
      if(label) b.setAttribute('aria-label',label); else b.removeAttribute('aria-label');
    });
  }
  doc.defaultView.addEventListener('pagehide',restore,{once:true});
  function sync(){
    if(!list.active){restore(); return;}
    if(!showing && embedded){
      Object.assign(footer.style,{bottom:'0',width:'100%',justifyContent:'center',flexWrap:'wrap',padding:'8px',boxSizing:'border-box'});
      footerSize.observe(footer);
    }
    showing=true;
    const count=checked.size;
    refresh.style.display='none';
    for (const b of [add,manual]){
      const label=b===add?'Добавить выбранные':'Вручную';
      b.textContent=(embedded && frame.clientWidth<360 && b===add?'Добавить':label)+' ('+count+')';
      b.setAttribute('aria-label',label+' ('+count+')');
      b.setAttribute('aria-disabled',String(!count));
      b.style.opacity=count?'':'0.65';
    }
    doc.querySelectorAll('#tlList .tl-card').forEach(el=>{
      const id=el.dataset.key;
      el.classList.toggle('tl-picked',checked.has(id));
      const field=el.querySelector('.tl-transfer input');
      if(!field) return;
      field.checked=checked.has(id);
      el.querySelector('.tl-add').textContent=pending.has(id)?'Отправка…':sent.has(id)?'✓ На доске':'На доску';
      el.querySelectorAll('.tl-transfer button').forEach(b=>b.disabled=pending.has(id));
    });
  }
  function btn(label,fn,cls='tl-link'){
    const b=doc.createElement('button');
    b.type='button'; b.className='tl-btn '+cls; b.textContent=label; b.onclick=fn;
    return b;
  }
  const panel={
    sync, target, notify, checked, pending, controls:add.parentElement, stopClass:manual.className,
    reset(){checked.clear();sent.clear();},
    drop(id){checked.delete(id);sent.delete(id);},
    done(id,ok){
      pending.delete(id);
      if(ok){sent.add(id);checked.delete(id);}
      if(doc.defaultView) sync();
    },
    toolbar(host){
      const row=doc.createElement('div');
      row.className='tl-line tl-select';
      const mark=items=>{items.forEach(r=>checked.add(r.id));sync();};
      row.append(btn('Выбрать страницу',()=>mark(list.visible())),
        btn('Выбрать все ('+list.rows().length+')',()=>mark(list.rows())),
        btn('Снять выбор',()=>{checked.clear();sync();}));
      host.append(row);
    },
    decorate(el,r,num){
      const actions=doc.createElement('div'), box=doc.createElement('input');
      actions.className='tl-line tl-transfer';
      box.type='checkbox'; box.setAttribute('aria-label','Выбрать задание '+num);
      box.onchange=()=>{if(box.checked) checked.add(r.id);else checked.delete(r.id);sync();};
      actions.append(box,btn('На доску',()=>send(r.id,false),'tl-add'),btn('Вручную',()=>send(r.id,true),'tl-manual'));
      el.querySelector('header').append(actions);
    }
  };
  list.panel=panel;
  list.bind(panel);
}

// Готовим чистое условие из выбранного экземпляра, даже если его страница
// уже закрыта. Нельзя брать ответ или ключ журнала у скрытого одиночного задания.
async function ttSnapList(win,tid,href,opts){
  const doc=win.document, list=win.__trainerList, panel=list.panel;
  if(list.busy || !panel) return {added:0,none:true};
  const items=list.rows().filter(r=>!panel.pending.has(r.id) &&
    (opts.listId ? r.id===opts.listId : panel.checked.has(r.id)));
  if(!items.length){panel.notify('Выберите задания');return {added:0,skipped:true};}
  if(items.length>15 && !confirm('Добавить на доску '+items.length+' заданий?')) return {added:0,skipped:true};
  const target=panel.target();
  const firstRow=list.rows()[0];
  const current=()=>win.document===doc && target===panel.target() && list.active && list.rows()[0]===firstRow;
  const stage=doc.createElement('div');
  stage.style.cssText='position:fixed;left:-20000px;top:0;pointer-events:none;width:'+doc.getElementById('tlList').offsetWidth+'px';
  doc.body.append(stage);
  let added=0,error=null,cancelled=false;
  const stop=document.createElement('button');
  stop.className=panel.stopClass;
  stop.onclick=()=>{cancelled=true;stop.disabled=true;};
  if(items.length>1) panel.controls.append(stop);
  list.setBusy(true);
  try{
    for(const row of items){
      if(cancelled || !current()) break;
      stop.textContent='Стоп · '+(added+1)+'/'+items.length;
      const {snap,el,solution,recipe,fields}=list.capture(row);
      stage.replaceChildren(el);
      const gen={v:1,tid,href,vw:Math.round(win.innerWidth),kind:'state',node:'questionPanel',snap,html:el.innerHTML,...recipe};
      const listFields=fields && ttTaskFields(fields);
      const info=fields ? (listFields?{kind:'fields',fields:listFields}:null) : taskFromCurTask(snap.curTask);
      const cw=ttCwForCard(el,opts.widthFor?.(gen));
      const sol=recipe ? solution : snap.curSubMode==='practice' && !snap.curTask.unchecked
        ? (solution || (snap.curTask.explain ? {cls:'explain',html:'<b>Решение:</b> '+snap.curTask.explain}:null)):null;
      const shot=await captureTaskWithSolution(el,info,cw,sol,opts.scale);
      if(cancelled || !current()) break;
      shot.tkey=trainerTaskKey(win,tid,gen);
      const task=info && shot.hot ? {v:1,...info,hot:shot.hot}:null;
      const result=await opts.onShot({dataUrl:shot.dataUrl,task,gen,shot,cw,listId:row.id});
      if(result===false) break;
      if(result?.receipt){
        panel.pending.add(row.id);
        result.receipt.then(ok=>panel.done(row.id,ok),()=>panel.done(row.id,false));
      }else panel.done(row.id,true);
      added++;
    }
  }catch(e){error=e; console.error('[trainer list]',e);}
  finally{
    stop.remove();stage.remove();list.setBusy(false);
    if(doc.defaultView && win.document===doc) panel.sync();
  }
  return {added,error,none:false};
}
