// В работе и в подборке для печати открывается именно сохранённый экземпляр задания.
(() => {
  'use strict';
  const supports = tid => /^(oge[6-9]|oge1[0-4]|oge15_18|oge19)$/.test(tid);
  const htmlTags = new Set('b strong i em u div span p br sup sub figure figcaption table thead tbody tr th td ol ul li'.split(' '));
  const classes = new Map(Object.entries({
    'expr-display': 'c-eq', frac: 'c-frac', vfrac: 'c-frac', vf: 'c-frac', num: 'c-num', den: 'c-den',
    op: 'c-op', 'sol-line': 'c-line', 'demo-graphs': 'c-graphs', 'demo-formulas': 'c-formulas',
    'match-opt': 'c-match', 'demo-subhead': 'c-subhead', 'data-table': 'cr-table',
    'ineq-system': 'c-system', 'sys-lines': 'c-system-lines', 'sys-brace': 'c-brace', rad: 'c-radicand',
  }));
  const svgTags = new Set('svg line path text circle ellipse rect polygon polyline g'.split(' '));
  const geometry = new Set(('viewBox width height x1 x2 y1 y2 x y d cx cy r rx ry points preserveAspectRatio ' +
    'opacity stroke-width stroke-linecap stroke-linejoin stroke-dasharray text-anchor font-size font-weight font-style').split(' '));
  const inks = new Map([['none', 'none'], ['var(--paper)', '#fff'], ['var(--grid)', '#999'],
    ['var(--hl-14)', '#e1e1e1'], ['var(--muted-3)', '#333'], ['white', '#fff']]);
  const svgEl = (name, attrs) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [k,v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  };
  function drawing(source) {
    const svg = svgEl(source.localName, {});
    for (const attr of source.attributes) {
      if (geometry.has(attr.name)) svg.setAttribute(attr.name, attr.value);
      if (attr.name === 'stroke' || attr.name === 'fill') {
        const value = attr.value;
        svg.setAttribute(attr.name, inks.get(value) || (/^#[0-9a-f]{3,8}$/i.test(value) ? value : '#111'));
      }
    }
    if (source.localName === 'text') {
      svg.textContent = source.textContent;
      // В дереве вероятностей надчёркивание означает противоположное событие.
      // У составного B̄ черта в некоторых PDF-шрифтах сливается с верхом буквы.
      const complement = /^([A-Z])[\u0304\u0305]$/.exec(source.textContent.normalize('NFD'));
      if (!complement) return svg;
      svg.textContent = complement[1];
      const size = Number(svg.getAttribute('font-size')), width = .68 * size;
      const x = Number(svg.getAttribute('x')), y = Number(svg.getAttribute('y')) - .84 * size;
      const anchor = svg.getAttribute('text-anchor');
      const left = x - (anchor === 'middle' ? width / 2 : anchor === 'end' ? width : 0);
      const group = svgEl('g', {'aria-label':source.textContent});
      group.append(svg, svgEl('line', {x1:left, x2:left + width, y1:y, y2:y,
        stroke:svg.getAttribute('fill') || '#111', 'stroke-width':.85}));
      return group;
    }
    for (const child of source.children) {
      if (child.localName === 'title' || child.localName === 'desc') continue;
      if (!svgTags.has(child.localName)) throw new Error('Неизвестная фигура');
      svg.appendChild(drawing(child));
    }
    return svg;
  }

  // В №7 прямая на экране нарисована HTML и CSS. Проценты, буквы и числа берём
  // из той же разметки, чтобы точка не сдвигалась при смене ширины бумаги.
  function numberLine(source) {
    const svg = svgEl('svg', {viewBox:'0 0 410 57',width:410,height:57, 'aria-label':'Числовая прямая'});
    svg.append(svgEl('path',{d:'M16 28H392m-7 -4 8 4 -8 4',fill:'none',stroke:'#222','stroke-width':1.5}));
    for (const mark of source.querySelectorAll('.nl-tick, .nl-point')) {
      const pct = mark.style.left;
      if (!/^-?\d+(?:\.\d+)?%$/.test(pct)) throw new Error('Нет координаты на прямой');
      const x = 20 + parseFloat(pct) * 3.62, tick = mark.classList.contains('nl-tick');
      svg.append(tick ? svgEl('line',{x1:x,x2:x,y1:24,y2:32,stroke:'#222'}) :
        svgEl('circle',{cx:x,cy:28,r:3.4,fill:'#111'}));
      const caption = mark.querySelector(tick ? '.nl-ticklabel' : '.nl-plabel');
      if (!caption) continue;
      const label = svgEl('text',{x,y:tick ? 47 : 18,'text-anchor':'middle','font-size':13,fill:'#111'});
      label.textContent = caption.textContent;
      svg.append(label);
    }
    return svg;
  }

  function figure(svg, alt, content) {
    const vb = (svg.getAttribute('viewBox') || '').trim().split(/[ ,]+/).map(Number);
    const w = Number(svg.getAttribute('width')) || vb[2], h = Number(svg.getAttribute('height')) || vb[3];
    if (!(w > 0 && h > 0)) throw new Error('Не указан размер рисунка');
    const n = content.figs.push({svg, w, h, alt, placed: true}) - 1;
    return document.createTextNode('[[fig:' + n + ']]');
  }

  // Сохранённые ранее геометрические задачи содержат только видимую разметку корня KaTeX.
  function legacyRoot(node) {
    const body = node.querySelector('.sqrt .svg-align > .mord')?.cloneNode(true);
    if (!body || body.querySelector('.sqrt')) return '';
    // У старого KaTeX соседями дробной черты идут знаменатель снизу и числитель сверху.
    for (const frac of body.querySelectorAll('.mfrac')) {
      const line = frac.querySelector('.frac-line')?.parentElement;
      const den = line?.previousElementSibling?.textContent, num = line?.nextElementSibling?.textContent;
      if (!/^\d+$/.test(num) || !/^\d+$/.test(den)) return '';
      frac.replaceWith(num + '/' + den);
    }
    for (const power of body.querySelectorAll('.msupsub')) {
      if (power.textContent !== '2') return '';
      power.replaceWith('^2');
    }
    const rad = body.textContent.replace(/−/g, '-').replace(/\u200b/g, '');
    return /^[a-z\d.,+()^ /-]+$/i.test(rad) ? '\\sqrt{' + rad.replace(/(\d+)\/(\d+)/g, '\\frac{$1}{$2}').replace(/,/g, '{,}') + '}' : '';
  }

  function markup(html, content) {
    const src = document.createElement('template');
    src.innerHTML = html;
    function copy(node) {
      if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.data);
      if (node.nodeType === Node.COMMENT) return document.createTextNode('');
      if (node.classList.contains('katex')) {
        const ann = node.querySelector('annotation[encoding="application/x-tex"]');
        const tex = ann?.textContent || legacyRoot(node);
        if (!tex) throw new Error('Не удалось прочитать формулу');
        return document.createTextNode('[[tex:' + (content.formulas.push(tex) - 1) + ']]');
      }
      if (node.classList.contains('numline-wrap')) return figure(numberLine(node), 'Числовая прямая', content);
      if (node.localName === 'svg') return figure(drawing(node), node.getAttribute('aria-label') || 'Рисунок к заданию', content);
      if (node.localName === 'img') {
        const url = node.getAttribute('src') || '';
        if (!/^oge(?:15_18|10|13|7)-fipi\/[a-z0-9_.-]+\.(?:png|gif|svg|jpe?g)$/i.test(url)) throw new Error('Неизвестный рисунок');
        const img = document.createElement('img');
        img.setAttribute('src',url); img.alt = node.getAttribute('alt') || 'Рисунок к заданию';
        img.className = node.classList.contains('fipi-inline') ? 'c-inline-img' : 'c-task-img';
        return img;
      }
      if (!htmlTags.has(node.localName)) throw new Error('Неизвестная разметка задания');
      const el = document.createElement(node.localName);
      for (const cls of node.classList) if (classes.has(cls)) el.classList.add(classes.get(cls));
      if (node.style.textDecoration.includes('overline')) el.classList.add('c-overline');
      for (const a of ['colspan','rowspan']) if (/^[1-9]\d?$/.test(node.getAttribute(a))) el.setAttribute(a,node.getAttribute(a));
      for (const child of node.childNodes) el.appendChild(copy(child));
      if (el.classList.contains('c-frac') && el.children.length === 2) {
        el.children[0].className = 'c-num'; el.children[1].className = 'c-den';
      }
      return el;
    }
    const out = document.createElement('div');
    for (const node of src.content.childNodes) out.appendChild(copy(node));
    return out.innerHTML;
  }

  function fromBlock(b) {
    if (!supports(b.tid)) return null;
    const t = b.exact?.curTask, answer = b.task;
    if (!t || !answer) return null;
    const statements = t.statements;
    const prompt = t.prompt || (statements?.length ? 'Какие из приведённых утверждений верны? Отметьте все верные варианты.' : '');
    if (!prompt) return null;
    let options = t.options || [], value;
    if (answer.kind === 'fields') {
      const num = t.correctValue ?? t.answer;
      if (answer.fields?.length !== 1 || !Number.isFinite(num) || answer.fields[0]?.value == null ||
          Number(String(answer.fields[0].value).replace(',', '.').replace('−', '-')) !== num) return null;
      value = answer.fields[0].value;
    } else if (answer.kind === 'choice') {
      if (!Array.isArray(options) || options.length !== answer.n || t.correctIndex !== answer.correct ||
          !Number.isInteger(t.correctIndex) || t.correctIndex < 0 || t.correctIndex >= options.length) return null;
      value = answer.correct + 1;
    } else if (answer.kind === 'multi' && Array.isArray(statements)) {
      const correct = statements.flatMap((s,i) => s.isTrue ? [i] : []);
      if (answer.n !== statements.length || JSON.stringify(answer.correct) !== JSON.stringify(correct)) return null;
      options = statements.map(s => s.text);
      value = correct.map(i => i + 1).join('');
    } else return null;
    try {
      const content = {figs:[], formulas:[]};
      const text = markup(prompt + (t.numline || ''), content);
      const opts = options.map(o => markup(o, content));
      const solution = markup(t.explain || (statements || []).flatMap((s,i) => s.explain ? [(i+1) + ') ' + s.explain] : []).join('<br>'), content);
      return {id:b.id || b.tid, math:content.formulas.length ? 'tex' : 'html', ...content, text, opts, solution,
        answer:{...answer, value:String(value)}};
    } catch (e) { return null; }
  }
  window.GeneratedCard = { supports, fromBlock };
})();
