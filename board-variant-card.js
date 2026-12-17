// На доске остаётся обычное изображение с живым ответом. Исходное условие
// нужно только при изменении рамки: числа и порядок вариантов не генерируем заново.
(() => {
  'use strict';
  const files = new Map();
  function json(path){
    if (!files.has(path)) files.set(path, fetch(path).then(r => {
      if (r.status === 404) return null;
      if (!r.ok) throw Error('Не удалось загрузить ' + path);
      return r.json();
    }).catch(e => { files.delete(path); throw e; }));
    return files.get(path);
  }
  async function findOld(key){
    const m = /^fipi:([a-z]+):([A-Za-z0-9]+)$/.exec(key || '');
    if (!m) return null;
    const id = m[2], catalog = await json('catalog-index.json');
    const parts = (await json('cards/index.json'))?.pages || {};
    for (const [name,group] of Object.entries(catalog || {})){
      const [slug,n] = name.split('|');
      if (TaskKey.examOf(slug) !== m[1] || !group.protos?.some(p => p.fipi?.includes(id))) continue;
      for (const part of parts[slug]?.filter(p => !n || p.n?.includes(Number(n))) || [{slug}]){
        const source = {slug:part.slug,id:'fipi:'+id};
        if (await bankCard(source)) return source;
      }
    }
    return null;
  }
  async function bankCard(source){
    if (!/^[a-z0-9_]+$/.test(source.slug)) return null;
    const data = await json('cards/' + source.slug + '.json');
    if (data) return data.cards.find(c => c.id === source.id);
    // Раньше в сохранённой работе могло быть общее имя ещё не разбитого банка.
    const parts = (await json('cards/index.json'))?.pages?.[source.slug] || [];
    for (const part of parts){
      const file = await json('cards/' + part.slug + '.json');
      const card = file?.cards.find(c => c.id === source.id);
      if (card) return card;
    }
    return null;
  }

  // Снимок старого тренажёра может содержать стили, кнопки и обработчики.
  // Переносим только элементы условия, а рисунки показываем в режиме изображения.
  const tags = new Set('div p span strong b em i u sup sub table tbody thead tr th td ul ol li br figure figcaption'.split(' '));
  function fragment(parentNode, visible){
    const root = document.createElement('div');
    function copy(parent,node){
      if (node.nodeType === Node.TEXT_NODE){ parent.append(node.data); return; }
      if (node.nodeType !== Node.ELEMENT_NODE || node.matches('script,style,iframe,object,input,select,textarea,.explain,.answer-msg,.added-explain,#feedback,#solRow,.sol-row,[hidden]')) return;
      if (visible && node.ownerDocument.defaultView.getComputedStyle(node).display==='none') return;
      if (node.tagName==='BUTTON' && !node.matches('.mcq-btn,.choice-btn,.opt-btn,.option-btn,.opt,.pick-opt,[data-opt],[data-bd-opt]')) return;
      if (node.matches('svg,img')){
        const src = node.localName === 'svg' ? 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(node)) : node.getAttribute('src');
        if (!src) return;
        let url;
        try { url=new URL(src,node.baseURI === 'about:blank' ? document.baseURI : node.baseURI); }
        catch { return; }
        if (!(url.origin === location.origin && /^https?:$/.test(url.protocol)) && !/^data:image\/(png|jpeg|webp|gif|svg\+xml)[;,]/i.test(src)) return;
        const img = document.createElement('img');
        img.src = url.href; img.alt = node.getAttribute('alt') || ''; img.style.maxWidth = '100%';
        parent.append(img); return;
      }
      if (node.classList.contains('katex')){
        const tex = node.querySelector('annotation[encoding="application/x-tex"]')?.textContent;
        if (tex){ const span=document.createElement('span'); span.dataset.formula=tex; parent.append(span); return; }
      }
      const el = document.createElement(tags.has(node.localName) ? node.localName : node.tagName==='BUTTON' ? 'p' : 'span');
      if (node.hasAttribute('data-formula')) el.dataset.formula = node.getAttribute('data-formula');
      for (const attr of ['rowspan','colspan']) if (node.hasAttribute(attr)) el.setAttribute(attr,String(Math.min(100,Math.max(1,Number(node.getAttribute(attr))||1))));
      if (el.tagName === 'TABLE') el.className='cr-table';
      const names = {frac:'c-frac',vf:'c-frac',vfrac:'c-frac',num:'c-num',den:'c-den','expr-display':'c-eq'};
      for (const cls of node.classList) if (names[cls] || /^c-(eq|frac|num|den|op|line)$/.test(cls)) el.classList.add(names[cls] || cls);
      node.childNodes.forEach(n=>copy(el,n)); parent.append(el);
    }
    parentNode.childNodes.forEach(n=>copy(root,n));
    return root;
  }
  function snapshot(el, includeHidden){
    const root=fragment(el,!includeHidden);
    if (!(root.textContent.trim() || root.querySelector('img,[data-formula]'))) return null;
    const markup=root.innerHTML;
    return markup.length<=GEN_HTML_MAX ? markup : null;
  }
  function recipe(b){
    if (b.card && b.slug) {
      const source={slug:b.slug,id:b.card};
      if (/^rus_(oge13|ege27)$/.test(b.slug) ||
          (b.slug === 'oge1_5' && window.OgeStories?.forTask(b.card.replace(/^fipi:/,'')))) source.story={...source};
      return source;
    }
    if (b.exact?.curTask && GeneratedCard.fromBlock(b)) return {tid:b.tid,curTask:b.exact.curTask};
    return b.variantMarkup ? {markup:b.variantMarkup} : null;
  }
  function splitStory(body, card){
    const text = body.querySelector('.cr-text');
    if (card?.slug === 'eng_oge_n12'){
      const entries=[...(text?.children || [])].filter(el => /^[A-F]$/.test(el.querySelector('b')?.textContent.trim() || ''));
      if (entries.length !== 6) return null;
      const common=document.createElement('div');
      entries[0].before(common); entries.forEach(el=>common.append(el));
      return {text, common, language:true};
    }
    if (/^rus_(?:oge_n|ege_n|oge13$|ege27$)/.test(card?.slug || '')){
      const [heading, common] = text?.children || [];
      if (!heading || !common || !/Прочитайте текст/.test(heading.textContent)) return null;
      return {text, common, heading, language:true};
    }
    if (/^soc_oge_n/.test(card?.slug || '')){
      const outer=text?.firstElementChild?.firstElementChild;
      const [heading, common]=outer?.children || [];
      if (!heading || !common || !/Текст к заданиям/.test(heading.textContent)) return null;
      return {text, common, heading, language:true};
    }
    if (/^soc_ege_long_n/.test(card?.slug || '')){
      const outer=text?.firstElementChild?.firstElementChild;
      const common=outer?.firstElementChild;
      if (!common || !/Текст к заданиям 17–20/.test(outer.textContent.slice(0,40))) return null;
      return {text, common, language:true};
    }
    // У пятёрок ФИПИ первый div — общая часть, следующие — вопрос.
    const [common, question] = text?.children || [];
    if (!common?.matches('div') || !question?.matches('div')) return null;
    return {text, common, question};
  }
  function compactStory(body, card){
    const parts = splitStory(body, card);
    if (!parts) return;
    if (parts.language){ parts.common.remove(); if (parts.heading) parts.heading.remove(); return; }
    const {common, question} = parts;
    const num = common.querySelector('.cr-num');
    if (num) question.prepend(num);
    // Общий план и вводный текст доступны через «Показать теорию».
    // Таблицы самого вопроса целиком должны попасть в снимок карточки.
    question.querySelectorAll('table').forEach(table => {
      const wide = table.rows[0]?.cells.length > 4;
      table.style.width = '100%';
      table.style.fontSize = wide ? '12px' : '14px';
      table.style.lineHeight = '1.3';
      if (wide) table.querySelectorAll('th,td').forEach(cell => {
        cell.style.padding = '4px 3px';
        // Одна цена или сокращение должны читаться целиком даже при переносе заголовков.
        if (/^(?:\d{1,3}( \d{3})+|[а-яё]{2,6}\.)$/i.test(cell.textContent.trim())) cell.style.whiteSpace = 'nowrap';
      });
    });
    common.remove();
  }
  async function story(source){
    if (source?.markup){
      const template=document.createElement('template'); template.innerHTML=source.markup;
      const content=fragment(template.content,false), formulas=[];
      content.querySelectorAll('[data-formula]').forEach(node=>node.replaceWith('[[tex:'+(formulas.push(node.dataset.formula)-1)+']]'));
      const card={text:content.innerHTML,formulas,figs:[],math:formulas.length?'tex':'html'};
      await CardRender.ready([card],{root:''});
      return CardRender.render(card,{base:'cards/',print:true});
    }
    const card = await bankCard(source);
    if (!card) throw Error('Общее условие не найдено');
    await CardRender.ready([card],{root:''});
    const body = CardRender.render(card,{base:'cards/',print:true});
    const parts = splitStory(body, card);
    if (!parts) throw Error('Общее условие не найдено');
    const {text, common} = parts;
    text.replaceChildren(common);
    body.replaceChildren(text);
    return body;
  }
  function answerMarkup(answerText, explanation){
    const body = document.createElement('div');
    if (explanation){
      const template = document.createElement('template');
      template.innerHTML = explanation;
      body.append(fragment(template.content,false));
    }
    const answer = document.createElement('div');
    answer.textContent = 'Ответ: ' + answerText;
    body.append(answer);
    return body.innerHTML;
  }

  async function solutionImage(el, width, answerText, html){
    const answer = answerMarkup(answerText);
    if (html){
      try { return await captureSolutionImage(el,{cls:'cr',html},width,2); }
      catch (e) { console.warn('[работы] не удалось снять разбор, показываем ответ', e); }
    }
    return captureSolutionImage(el,{cls:'cr',html:answer},width,2);
  }

  let ogeCardStyle;
  function loadBoardCardStyle(){
    if (!ogeCardStyle) ogeCardStyle = new Promise((resolve, reject) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'oge1_5-card.css';
      link.onload = () => resolve(link.sheet);
      link.onerror = () => {
        link.remove();
        ogeCardStyle = null;
        reject(Error('Не удалось загрузить оформление задания ОГЭ № 1–5'));
      };
      document.head.append(link);
    });
    return ogeCardStyle;
  }
  function bankLayout(stage, el, body, width, task, source, fipi){
    stage.className = 'oge-card-layout oge-card-capture';
    stage.style.setProperty('--oge-card-relative-font', width * 0.03 + 'px');
    el.className = source?.story ? 'panel has-story' : 'panel';
    body.classList.remove('cr-print');
    body.classList.add('prompt');
    body.querySelectorAll('table').forEach(table => table.classList.add('data-table'));
    const number = body.querySelector('.cr-num');
    if (number){
      let start = number.parentElement;
      let first;
      while (true){
        first = [...start.childNodes].find(node => node !== number && node.textContent.trim());
        if (!first?.matches?.('div,p')) break;
        start = first;
      }
      start.insertBefore(number, first || null);
      number.after('\u00a0');
    }
    const note = body.querySelector('.cr-src');
    if (task?.kind === 'fields'){
      task.fields.forEach((field, index) => {
        const row = document.createElement('div');
        row.className = 'input-answer-row';
        const input = document.createElement('input');
        input.className = 'answer-input';
        input.setAttribute('data-board-answer','');
        input.placeholder = '?';
        if (task.fields.length > 1){
          const label = document.createElement('span');
          label.className = 'answer-unit';
          label.textContent = taPlainLabel(field.label) || 'Ответ ' + (index + 1);
          row.append(label);
        }
        row.append(input);
        const unit = document.createElement('span');
        unit.className = 'answer-unit';
        unit.textContent = field.unit || '';
        row.append(unit);
        if (index === task.fields.length-1) row.append(bankCheckButton());
        el.append(row);
      });
    } else if (task?.kind === 'choice' || task?.kind === 'multi'){
      const opts = body.querySelectorAll('.cr-opt');
      if (opts.length === task.n) opts.forEach(option => option.setAttribute('data-bd-opt',''));
      if (task.kind === 'multi') el.append(bankCheckButton());
    }
    if (note){
      note.className = 'source-note';
      note.textContent = note.textContent.replace('Источник: Открытый', 'Источник: открытый');
      el.append(note);
    } else if (fipi || source?.curTask || /^gen:/.test(body.dataset.card || '')){
      const caption = document.createElement('div');
      caption.className = 'source-note';
      caption.textContent = fipi ? 'Источник: открытый банк заданий ФИПИ, задание ' + fipi : 'Источник: генератор Mathh';
      el.append(caption);
    }
  }
  function bankCheckButton(){
    const button = document.createElement('button');
    button.className = 'check-btn';
    button.type = 'button';
    button.textContent = 'Проверить';
    button.setAttribute('data-bd-check','');
    return button;
  }

  async function shot(source, task, num, width, minHeight, readyCard, answerText){
    let card = readyCard;
    if (!card && source?.slug) card = await bankCard(source);
    if (!card && source?.curTask) card = GeneratedCard.fromBlock({tid:source.tid,exact:{curTask:source.curTask},task});
    if (!card && !source?.markup) throw Error('Не удалось найти исходное условие задания');
    const fipi = card?.id?.startsWith('fipi:') ? card.id.slice(5) : source?.fipi || source?.curTask?.fipi;
    const useTrainerLayout = !!task || !!fipi;
    let body;
    if (card){
      await CardRender.ready([card],{root:''});
      body = CardRender.render(card,{base:'cards/',print:true,num,source:useTrainerLayout});
      if (source?.story) compactStory(body, card);
    } else {
      const template=document.createElement('template');
      template.innerHTML=source.markup;
      const content = fragment(template.content,false), formulas=[];
      content.querySelectorAll('[data-formula]').forEach(node=>node.replaceWith('[[tex:'+(formulas.push(node.dataset.formula)-1)+']]'));
      card={text:content.innerHTML,formulas,figs:[],math:formulas.length?'tex':'html'};
      await CardRender.ready([card],{root:''});
      body=CardRender.render(card,{base:'cards/',print:true,num});
    }
    const stage=document.createElement('div'),el=document.createElement('div');
    stage.style.cssText='position:absolute;left:-10000px;top:0;pointer-events:none';
    el.style.boxSizing = 'border-box';
    el.style.width = width + 'px';
    el.append(body);
    if (useTrainerLayout){
      await loadBoardCardStyle();
      bankLayout(stage, el, body, width, task, source, fipi);
    } else {
      el.style.cssText+=';padding:16px 18px;background:#fff;color:#17253a;border:1px solid #d3dceb;border-radius:12px;font:17px/1.4 Onest,system-ui;--card-ink:#17253a;--card-size:17px;';
      if (source?.story) el.style.paddingTop = '47px';
    }
    stage.append(el); document.body.append(stage);
    try {
      await Promise.all(Array.from(body.querySelectorAll('img'),im=>im.decode()));
      if (document.fonts) await document.fonts.ready;
      if (source?.story && card.slug === 'oge1_5'){
        // В обычной ширине сохраняем слова и числа целиком. В узком снимке
        // разрешаем переносы внутри ячейки, чтобы не обрезать крайние данные.
        body.querySelectorAll('table').forEach(table => {
          if (table.offsetWidth > body.clientWidth) table.style.overflowWrap = 'anywhere';
        });
      }
      const solution = answerText != null && card.solution
        ? CardRender.render(card,{base:'cards/',solution:true,print:true}).querySelector('.cr-sol') : null;
      const render=()=>captureTrainerNode(el,task,{width,scale:2,printPaper:true,boardTemplate:useTrainerLayout,solRow:answerText != null});
      let result=await render();
      // При увеличении высоты оставляем место под решение. Размер букв
      // остаётся прежним, а кнопка проверки переезжает вместе с полем.
      if (minHeight>result.css.h+1){
        body.style.minHeight=Math.ceil(body.getBoundingClientRect().height+minHeight-result.css.h)+'px';
        result=await render();
      }
      if (task && !result.hot) throw Error('Не удалось разместить поля ответа');
      if (useTrainerLayout && result.hot){
        result.hot.style.trainerFace = boardTemplateFace(el.querySelector('.answer-input'),el.querySelector('.check-btn'));
      }
      if (result.solHot){
        const html = solution ? solution.innerHTML + (/ответ\s*:/i.test(solution.textContent) ? '' : answerMarkup(answerText)) : '';
        const image = await solutionImage(el,result.css.w,answerText,html);
        result.sol = {...image,v:1,hot:result.solHot,open:false};
      }
      return result;
    } finally { stage.remove(); }
  }
  function isOgeStory(source){
    return source?.slug === 'oge1_5' && !!source.story &&
      !!window.OgeStories?.forTask(source.id?.replace(/^fipi:/,''))?.complete;
  }
  async function ogeStoryShot(source, width, practice, existing = null, minHeight = 0){
    const card = await bankCard(source);
    if (!card?.answer) throw Error('Не найдено задание ' + source.id);
    // Снимок точного вопроса один и тот же для одиночной вставки, комплекта
    // и изменения ширины. У старой карточки сохраняем идентификаторы полей.
    const task = existing || card.answer;
    const picture = await shot(source, task, card.n, width || 440, minHeight, card,
      practice ? card.answer.value : undefined);
    return {...picture,task:{v:1,...task,hot:picture.hot}};
  }
  window.BoardVariantCard={findOld,bankCard,recipe,shot,snapshot,story,answerMarkup,solutionImage,isOgeStory,ogeStoryShot,loadBoardCardStyle};
})();
