/* Сборка без открытия редактора работ. В кадре тренажёра выбирается экземпляр,
   на доску и в ключ идёт одна и та же карточка. Записи в доску здесь нет. */
(() => {
  'use strict';
  const scripts = new Map();
  function load(name, file) {
    if (window[name]) return;
    if (!scripts.has(name)) scripts.set(name, new Promise((resolve, reject) => {
      const tag = document.createElement('script');
      const fail = () => { scripts.delete(name); reject(Error('Не загрузился каталог экзаменов.')); };
      tag.onload = () => window[name] ? resolve() : fail();
      tag.onerror = fail;
      tag.src = file;
      document.head.append(tag);
    }));
    return scripts.get(name);
  }
  async function json(path) {
    const response = await fetch(path);
    if (!response.ok) throw Error('Не удалось загрузить ' + path);
    return response.json();
  }
  const pick = rows => rows[Math.floor(Math.random() * rows.length)];
  const fieldsAnswer = task => task.fields.map(f => f.value || 'нет корней').join('; ');
  function answer(task) {
    if (!task) return 'Доказательство';
    if (task.kind === 'fields') return fieldsAnswer(task);
    if (task.kind === 'choice') return String(task.correct + 1);
    return task.correct.map(i => i + 1).join('');
  }

  // Ключ показывается как текст. Разметка решения и скрытые подписи рисунков
  // из банка не попадают в карточку ученика.
  function plain(html, card) {
    const template = document.createElement('template');
    template.innerHTML = String(html || '').replace(/\[\[tex:(\d+)\]\]/g, (_, i) => '$' + card.formulas[i] + '$')
      .replace(/\[\[fig:[\w.-]+\]\]/g, '');
    const root = template.content;
    for (const el of root.querySelectorAll('.katex')) el.replaceWith('$' + el.querySelector('annotation')?.textContent + '$');
    for (const el of root.querySelectorAll('.c-frac')) {
      const [a, b] = el.children;
      if (a && b) el.replaceWith('$\\frac{' + a.textContent + '}{' + b.textContent + '}$');
    }
    for (const el of root.querySelectorAll('sup')) el.replaceWith('^(' + el.textContent + ')');
    for (const el of root.querySelectorAll('div,br,p')) el.after('\n');
    return root.textContent.replace(/\n+/g, '\n').trim();
  }
  function valid(task) {
    return !!task && (task.kind !== 'fields' || task.fields.every(f => taCheckField(f, f.value || 'нет корней') === true));
  }
  function slots(exam) {
    const list = ExamSpec.exams[exam].list;
    const rows = [];
    for (const spec of list) {
      // В ExamSpec сгруппированы страницы №1–5 и №15–18. Баллы второй
      // части не являются числом заданий.
      const [, first, last] = /^№(\d+)(?:[–-](\d+))?$/.exec(spec.label) || [];
      if (+first !== rows.length + 1) throw Error('Изменилась нумерация экзамена.');
      for (let n = +first; n <= +(last || first); ++n) rows.push({ ...spec, n });
    }
    return rows;
  }

  // Тот же источник, что у кнопки «Отдельными заданиями». Не перемешиваем
  // вопросы из разных документов, даже если у них совпадают тема и прототип.
  function story(cards) {
    const byId = new Map(cards.map(c => [c.id, c]));
    for (const row of OgeStories.drawOrder()) {
      if (!row.complete) continue;
      const group = row.ids.map(id => byId.get('fipi:' + id));
      if (group.every((c, i) => c?.n === i + 1 && valid(c.answer)) &&
          group[0].figs?.length && group[0].table?.length) return group;
    }
    throw Error('Не найден единый сюжет с рисунком и таблицей.');
  }
  function bank(card, first) {
    const source = BoardVariantCard.recipe({ slug: card.slug, card: card.id });
    if (first) source.story = { slug: first.slug, id: first.id };
    return { card, source, task: ttCheckHookInfo(card.answer), fipi: card.id.slice(5) };
  }

  async function trainer(href) {
    const frame = await genFrameFor(href, 720, 'astra-variant');
    // html2canvas иначе заново открывает невидимые тренажёры при каждом снимке.
    frame.setAttribute('data-html2canvas-ignore', 'true');
    frame.inert = true;
    frame.setAttribute('data-ts-nomirror','');
    // Во время съёмки невидимый тренажёр не должен анимировать высоту листа.
    const doc = frame.contentWindow.document;
    if (!doc.getElementById('astraNaturalSize')) {
      const css = doc.createElement('style');
      css.id = 'astraNaturalSize';
      css.textContent = '.panel,.sheet{height:auto!important;transition:none!important}';
      doc.head.append(css);
    }
    return frame.contentWindow;
  }

  // GeneratedCard переносит SVG, но не соседние метки со стилями страницы.
  // Включаем подписи концов промежутка в саму прямую по её координатам.
  function numberLines(html) {
    if (!html.includes('oge13-line') && !html.includes('fipi-formula')) return html;
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    for (const formula of tpl.content.querySelectorAll('.fipi-formula')) formula.before(document.createElement('br'));
    for (const line of tpl.content.querySelectorAll('.oge13-line')) {
      const svg = line.querySelector('svg'), box = svg.viewBox.baseVal;
      const w = box.width, h = box.height;
      const add = (name, attrs, value) => {
        const node = document.createElementNS(svg.namespaceURI, name);
        for (const [k,v] of Object.entries(attrs)) node.setAttribute(k, v);
        if (value) node.textContent = value;
        svg.append(node);
      };
      const label = (x, y, value, size = 15) => add('text', { x, y, 'text-anchor': 'middle',
        'font-size': size, fill: '#111', stroke: 'none' }, value);
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + (h + 36));
      for (const tick of line.querySelectorAll('.oge13-line-label')) {
        const x = parseFloat(tick.style.getPropertyValue('--label-x')) * w / 100;
        const text = tick.querySelector('annotation').textContent;
        const frac = /^(-?)\\frac\{(\d+)\}\{(\d+)\}$/.exec(text);
        if (frac) {
          if (frac[1]) label(x - 15, h + 18, '−');
          label(x, h + 10, frac[2], 13);
          add('line', { x1:x-7, x2:x+7, y1:h+14, y2:h+14, stroke:'#111' });
          label(x, h + 28, frac[3], 13);
        } else label(x, h + 15, text.replace('{,}', ',').replace('-', '−'));
      }
      label(w * .94, h + 15, 'x');
      line.replaceWith(svg);
    }
    return tpl.innerHTML;
  }

  // Для этих страниц карточки строятся из сохранённого состояния тренажёра.
  // В каталоге openAt не отмечает задачу решённой и не пишет прогресс.
  async function generated(slug) {
    const win = await trainer(slug + '.html');
    const nav = win.__trainerCatalog;
    const units = await nav.list();
    const bank = units.filter(u => u.fipi.length);
    for (let i = 0; i < 12; ++i) {
      const unit = pick(bank.length ? bank : units.filter(u => u.hasGen));
      if (!unit) break;
      const pos = unit.fipi.length ? Math.floor(Math.random() * unit.fipi.length) : 0;
      const result = await nav.openAt(unit.id, pos);
      const state = win.tsGetState(), cur = state.curTask;
      const fipi = unit.fipi[pos] || null;
      if (!result?.ok || state.curMode !== unit.id || cur?.unchecked ||
          (cur?.fipi || null) !== fipi || result.fipi !== fipi) continue;
      const task = taskFromCurTask(cur);
      if (!valid(task)) continue;
      const { correctIndex, correctValue } = cur;
      const prompt = numberLines(cur.prompt), options = cur.options?.map(numberLines);
      const source = { tid: slug, curTask: { prompt, options, correctIndex, correctValue, fipi, genKind: unit.id } };
      const card = GeneratedCard.fromBlock({ tid: slug, task, exact: { curTask: { ...source.curTask, explain: cur.explain } } });
      if (!card || !card.solution) continue;
      return { card, source, task, fipi, proto: unit.id };
    }
    throw Error('Нет подходящего экземпляра в ' + slug);
  }

  // Встроенные SVG без ширины и высоты html2canvas иногда рисует пустыми.
  // В рецепт кладём тот же чертёж с заданным разрешением и без внешних ссылок.
  async function diagram(svg) {
    const box = svg.viewBox.baseVal;
    const canvas = document.createElement('canvas');
    canvas.width = 880;
    canvas.height = Math.round(canvas.width * box.height / box.width);
    svg.setAttribute('width', canvas.width);
    svg.setAttribute('height', canvas.height);
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    await img.decode();
    canvas.getContext('2d').drawImage(img, 0, 0);
    img.src = canvas.toDataURL('image/png');
    img.alt = svg.getAttribute('aria-label') || 'Чертёж к заданию';
    svg.replaceWith(img);
  }

  // В статическом индексе геометрии были только демонстрационные задания.
  // Читаем список после загрузки банка номера и сохраняем именно его чертёж.
  async function geometry(n) {
    const win = await trainer('oge_part2.html?n=' + n);
    const groups = await win.__trainerCatalog.list(n);
    const ids = groups.flatMap(g => g.tasks);
    const available = ids.map(id => win.findProto(n, id)).filter(p =>
      p?.steps?.length && p.criteria?.length && (p.proof || valid({ kind: 'fields', fields: p.fields })));
    const fromBank = available.filter(p => p.fipi);
    const p = pick(fromBank.length ? fromBank : available);
    if (!p || (win.OGE_PART2_FIPI.files[n] && !p.fipi)) throw Error('Не загрузилась геометрия №' + n);
    const holder = document.createElement('div');
    holder.innerHTML = '<div>' + win.rich(p.text) + '</div>' + (p.fig ? win.rich('[[fig:' + p.fig + ']]') : '');
    if (p.fig && !holder.querySelector('svg')) throw Error('Не найден чертёж №' + n);
    for (const svg of holder.querySelectorAll('.ege-fig svg')) await diagram(svg);
    const markup = BoardVariantCard.snapshot(holder, true);
    if (!markup) throw Error('Не сохранилось условие №' + n);
    const task = p.proof ? null : { kind: 'fields', fields: ttTaskFields(p.fields) };
    const criteria = p.criteria.map(([score, text]) => score + ' б. ' + plain(text)).join('\n');
    return { source: { markup, fipi:p.fipi, tid:'oge_part2' }, proto: p.id, task, fipi: p.fipi, criteria,
      solution: p.steps.map(step => plain(step)).join('\n'), origin: p.src };
  }

  // Как в WorkBoardVariant и insertBoardVariant, сохраняем исходный снимок,
  // область ответа и рецепт для изменения ширины без повторной генерации.
  async function picture(spec, prepared, batch) {
    const { card, task, source, fipi, proto } = prepared;
    const number = spec.n;
    if (task ? !valid(task) : !prepared.criteria) throw Error('Нет проверяемого ключа №' + number);
    const key = answer(task);
    const solution = prepared.solution || plain(card.solution, card);
    const criteria = prepared.criteria || plain(card.answer?.criteria, card);
    if (spec.answer === 'long' && (!solution || !criteria)) throw Error('Неполный разбор №' + number);
    const width = card?.table?.length || spec.slug === 'oge_part2' ? 640 : 440;
    const tkey = TaskKey.fromTask(spec.slug, { fipi, genKind: proto });
    if (!tkey) throw Error('Нет привязки задания №' + number);
    const object = await taskObject({source,task,number,width,card,tkey,batch});
    const {natW,natH} = object;
    object.w = Math.min(object.w, sheetWpx() - 48, (sheetHpx() - 48) * natW / natH);
    object.h = object.w * natH / natW;
    const origin = fipi ? 'ФИПИ · ' + fipi : (prepared.origin || 'Генератор Mathh') + ' · ' + proto;
    return { number, label: '№' + number, object, source: origin, answer: key, solution, criteria };
  }

  async function build(exams, progress = () => {}) {
    if (!Array.isArray(exams) || !exams.length || exams.length !== new Set(exams).size ||
        exams.some(x => x !== 'oge' && x !== 'base')) throw Error('Выберите ОГЭ или ЕГЭ по базовой математике.');
    await load('ExamSpec', 'exam-spec.js');
    const parts = (await json('cards/index.json')).pages;
    const sections = [];
    for (const exam of exams) {
      const code = exam === 'base' ? 'ege_base' : exam;
      const title = ExamSpec.exams[code].title + ' · Математика';
      const tasks = slots(code), batch = crypto.randomUUID(), items = [];
      const files = new Map();
      let five;
      for (const spec of tasks) {
        const { slug, n } = spec;
        progress(title + ' · задание ' + n + ' из ' + tasks.length);
        let prepared;
        if (['oge11', 'oge12', 'oge13'].includes(slug)) {
          prepared = await generated(slug);
        } else if (slug === 'oge_part2' && n >= 23) {
          prepared = await geometry(n);
        } else {
          const file = parts[slug]?.find(p => p.n.includes(n))?.slug || slug;
          if (!files.has(file)) files.set(file, (await json('cards/' + file + '.json')).cards);
          const rows = files.get(file);
          if (slug === 'oge1_5') {
            if (!five) five = story(rows);
            prepared = bank(five[n - 1], five[0]);
          } else {
            const card = pick(rows.filter(c => c.n === n && c.exam === code && c.slug === file &&
              c.id.startsWith('fipi:') && c.solution && valid(c.answer)));
            if (!card) throw Error('Нет задания №' + n + ' с проверенным ответом.');
            prepared = bank(card);
          }
        }
        const item = await picture(spec, prepared, batch);
        if (items.some(row => row.object.tkey === item.object.tkey)) throw Error('Повтор задания №' + n);
        items.push(item);
      }
      sections.push({ exam, title, items });
    }
    return sections;
  }
  // Условия, поля и рецепт для изменения ширины одинаковы у полного
  // варианта и у подборки. Размер листа нужен только при размещении.
  async function taskObject({source,task,number,width,card,tkey,batch}) {
    const shot = await BoardVariantCard.shot(source, task, number, width, 0, card);
    const data = boardLinkPayload({ img: shot.dataUrl, css: shot.css, card: shot.card, tkey,
      task: task && { ...task, hot: { ...shot.hot, fields: shot.hot.fields || [], opts: shot.hot.opts || [] } } });
    if (!data || (task && !hotIsUsable(data.task, data.task.hot))) throw Error('Не получен снимок №' + number);
    const im = new Image();
    im.src = data.img;
    await im.decode();
    const natW = im.naturalWidth, natH = im.naturalHeight;
    const w = shot.css.w;
    const object = { id: uid(), type: 'image', src: data.img, natW, natH, w, h: w * natH / natW,
      locked: false, addedAt: Date.now(), variantBatch: batch, variantGroup: batch,
      variantNumber: number, variantBlock: crypto.randomUUID(), variantSource: source, css: shot.css, tkey };
    if (data.task) object.task = data.task;
    if (data.shot.card) object.card = data.shot.card;
    return object;
  }
  window.AstraVariants = { build, taskObject };
})();
