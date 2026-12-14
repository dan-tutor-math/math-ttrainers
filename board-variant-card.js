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
      if (/^rus_(oge13|ege27)$/.test(b.slug)) source.story={...source};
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
    const assets = [...common.querySelectorAll('img, table')];
    const family = card.proto.split('fipi_')[0];
    const needed = assets.filter(asset => {
      // Эти задачи используют собственную таблицу или схему из вопроса.
      if ((family === 'flat' || family.startsWith('plot_')) && card.n === 5) return false;
      if (family === 'bath') return [1,3,4].includes(card.n) && asset.matches('table');
      if (family === 'tariff') return asset.matches('img') || [2,3,5].includes(card.n);
      return true;
    });
    const data = document.createElement('div');
    // У графика две шкалы. В компактном виде сохраняем, какая линия
    // относится к каждой шкале, а в вопросе про лимит — значение пакета.
    if (family === 'tariff'){
      const paragraphs = [...common.querySelectorAll('p')];
      const legend = paragraphs[0];
      if (legend && !legend.querySelector('img')) data.append(legend);
      if (card.n === 3){
        const limit = paragraphs.find(p=>/пакет интернета/i.test(p.textContent));
        if (limit) data.append(limit);
      }
    }
    // Если таблица содержит рисунок, сохраняем его вместе с таблицей.
    needed.filter(el => !el.matches('table img')).forEach(el => data.append(el));
    if (num) question.prepend(num);
    if (data.childNodes.length) question.append(data);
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

  async function shot(source, task, num, width, minHeight, readyCard, answerText){
    let card = readyCard;
    if (!card && source?.slug) card = await bankCard(source);
    if (!card && source?.curTask) card = GeneratedCard.fromBlock({tid:source.tid,exact:{curTask:source.curTask},task});
    if (!card && !source?.markup) throw Error('Не удалось найти исходное условие задания');
    let body;
    if (card){
      await CardRender.ready([card],{root:''});
      body = CardRender.render(card,{base:'cards/',print:true,num});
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
    el.style.cssText='box-sizing:border-box;padding:16px 18px;background:#fff;color:#17253a;border:1px solid #d3dceb;border-radius:12px;font:17px/1.4 Onest,system-ui;--card-ink:#17253a;--card-size:17px;';
    if (source?.story) el.style.paddingTop = '47px';
    el.style.width=width+'px'; el.append(body); stage.append(el); document.body.append(stage);
    try {
      await Promise.all(Array.from(body.querySelectorAll('img'),im=>im.decode()));
      if (document.fonts) await document.fonts.ready;
      const solution = answerText != null && card.solution
        ? CardRender.render(card,{base:'cards/',solution:true,print:true}).querySelector('.cr-sol') : null;
      const render=()=>captureTrainerNode(el,task,{width,scale:2,printPaper:true,solRow:answerText != null});
      let result=await render();
      // При увеличении высоты оставляем место под решение. Размер букв
      // остаётся прежним, а кнопка проверки переезжает вместе с полем.
      if (minHeight>result.css.h+1){
        body.style.minHeight=Math.ceil(body.getBoundingClientRect().height+minHeight-result.css.h)+'px';
        result=await render();
      }
      if (task && !result.hot) throw Error('Не удалось разместить поля ответа');
      if (result.solHot){
        const html = solution ? solution.innerHTML + (/ответ\s*:/i.test(solution.textContent) ? '' : answerMarkup(answerText)) : '';
        const image = await solutionImage(el,result.css.w,answerText,html);
        result.sol = {...image,v:1,hot:result.solHot,open:false};
      }
      return result;
    } finally { stage.remove(); }
  }
  window.BoardVariantCard={findOld,bankCard,recipe,shot,snapshot,story,answerMarkup,solutionImage};
})();
