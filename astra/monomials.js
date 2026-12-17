// Карточка и её отдельные задания берутся из одной сохранённой серии.
// Модель выбирает состав, а конкретные множители задаёт генератор.
(() => {
  'use strict';
  const levels = ['Одна переменная', 'Знаки и степени', 'Дроби и несколько множителей'];
  const source = 'Генератор Mathh · Умножение одночленов';
  const random = (a, b) => a + Math.floor(Math.random() * (b-a+1));
  const pick = array => array[random(0, array.length-1)];
  const gcd = (a, b) => b ? gcd(b, a%b) : a;

  function factorsFor(level) {
    const [x,y] = pick(['xy', 'ab', 'mn']);
    if (level === 1) {
      return [1,random(1,3)].map(exponent => ({n:random(2,9), d:1, powers:{[x]:exponent}}));
    }
    const sign = pick([[-1,1], [1,-1], [-1,-1]]);
    const pair = sign.map((s, i) => {
      const d = level === 3 ? random(2,8) : 1;
      let n = random(2,8);
      while (gcd(n,d) !== 1) n--;
      const powers = i === 0 ? {[x]:random(2,4), [y]:random(1,3)} :
        {[x]:random(1,3), [y]:random(1,3)};
      return {n:s*n,d,powers};
    });
    if (level === 3) pair.push({n:random(2,6), d:1, powers:{[pick([x,y])]:random(1,3)}});
    return pair;
  }

  function condition(factors) {
    return factors.map(({n,d,powers}, i) => {
      const coefficient = n + (d === 1 ? '' : '/'+d);
      const letters = Object.entries(powers).map(([v,p]) => v+(p === 1 ? '' : '^'+p)).join('');
      const part = coefficient+letters;
      return i && n < 0 ? '('+part+')' : part;
    }).join(' · ');
  }
  function countOf(counts) {
    if (!Array.isArray(counts) || counts.length !== 3 ||
        !counts.every(n => Number.isInteger(n) && n >= 0)) throw Error('Укажите число заданий для каждого из трёх уровней.');
    const total = counts.reduce((a,b) => a+b, 0);
    if (!total || total > 30) throw Error('В одной карточке помещается от 1 до 30 примеров.');
    return total;
  }
  async function create({title = 'Умножение одночленов', counts}) {
    countOf(counts);
    if (typeof title !== 'string' || !title.trim() || title.length > 50) throw Error('Дайте карточке короткое название.');
    const rows = [], seen = new Set();
    counts.forEach((count, i) => {
      for (let attempts=0; count>0; attempts++) {
        if (attempts > 500) throw Error('Не удалось подобрать разные примеры.');
        const factors = factorsFor(i+1);
        const prompt = condition(factors);
        const answer = MathhMonomial.canonical(prompt);
        if (!answer || seen.has(answer) || (i === 2 && !answer.includes('/'))) continue;
        seen.add(answer);
        rows.push({number:rows.length+1,level:i+1,factors,prompt,answer});
        count--;
      }
    });
    return {title:title.trim(), counts:[...counts], rows};
  }
  function verify({counts,rows}) {
    const total = countOf(counts);
    const order = counts.flatMap((n,i) => Array(n).fill(i+1));
    if (total !== rows.length || rows.some((r,i) => r.number !== i+1 ||
        r.level !== order[i] || r.prompt !== condition(r.factors) || !r.answer ||
        r.answer !== MathhMonomial.canonical(r.prompt))) {
      throw Error('Условие и ключ не совпадают. Откройте исходную карточку.');
    }
  }

  function node(tag, text, css) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (css) el.style.cssText = css;
    return el;
  }
  function preview(set) {
    verify(set);
    const panel = node('section', '', 'min-width:0;font:14px/1.45 var(--font-ui);color:var(--pencil);');
    panel.setAttribute('data-ts-nomirror','');
    panel.append(node('strong',set.title), node('p','Выполните умножение и приведите одночлен к стандартному виду.'));
    for (const [field,heading] of [['prompt','Задания'], ['answer','Учительский ключ']]) {
      const block = node('div', '', 'min-width:0;max-width:100%;margin-top:14px;');
      block.append(node('strong', heading));
      let level = 0;
      for (const r of set.rows) {
        if (r.level !== level) {
          level = r.level;
          block.append(node('p',level+' · '+levels[level-1],
            'font-weight:600;color:var(--mathh-accent-text,var(--ink));margin:10px 0 5px;'));
        }
        const line = node('div','','display:flex;align-items:center;gap:8px;overflow-x:auto;padding:5px 0;');
        line.append(node('span',r.number+'.','min-width:2ch;text-align:right;font-variant-numeric:tabular-nums;'));
        const formula = node('span','','white-space:nowrap;flex:none;');
        const tex = r[field].replace(/(\d+)\/(\d+)/g,'\\frac{$1}{$2}').replace(/ · /g,'\\cdot ').replace(/\^(\d+)/g,'^{$1}');
        katex.render(tex,formula,{output:'htmlAndMathml',throwOnError:true,trust:false});
        line.append(formula);
        block.append(line);
      }
      panel.append(block);
    }
    return panel;
  }

  // Высокое разрешение без внешних изображений и зависимостей при открытии
  // доски. Для каждой строки сначала мерим те же глифы, которыми её рисуем.
  const ink = '#004c99', pencil = '#1d1d1f';
  async function fonts() {
    await Promise.all(['italic 22px KaTeX_Math','22px KaTeX_Main','600 16px Onest','700 24px Onest']
      .map(style => document.fonts.load(style,'Umn 12xy Одночлены')));
    await document.fonts.ready;
  }
  function sheet(w,h) {
    const canvas = document.createElement('canvas');
    const k = Math.min(3, 4096/h);
    canvas.width = Math.ceil(w*k); canvas.height = Math.ceil(h*k);
    const ctx = canvas.getContext('2d');
    ctx.scale(canvas.width/w,canvas.height/h);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0,0,w,h);
    return ctx;
  }
  function caption(c,text,x,y,size,color=ink,width=440) {
    c.fillStyle = color;
    c.font = '600 '+size+'px Onest, sans-serif';
    c.fillText(text,x,y,width);
  }
  function expression(c,row,x,base,size,maxWidth) {
    c.save();
    c.translate(x,base);
    c.fillStyle = pencil;
    function write(paint) {
      let left = 0;
      function glyph(text,dy=0,scale=1,italic=false) {
        c.font = (italic ? 'italic ' : '') + (scale*size)+'px '+(italic ? 'KaTeX_Math' : 'KaTeX_Main')+', serif';
        if (paint) c.fillText(text,left,dy*size);
        left += c.measureText(text).width;
      }
      row.factors.forEach(({n,d,powers},i) => {
        if (i) { left+=.23*size; glyph('·'); left+=.23*size; }
        const brackets = i && n<0;
        if (brackets) glyph('(');
        if (n<0) glyph('−');
        if (d===1) glyph(String(Math.abs(n)));
        else {
          c.font = (.74*size)+'px KaTeX_Main, serif';
          const a = String(Math.abs(n)), b = String(d);
          const width = Math.max(c.measureText(a).width,c.measureText(b).width) + .18*size;
          if (paint) {
            c.textAlign = 'center';
            c.fillText(a,left+width/2,-.44*size);
            c.fillRect(left,-.28*size,width,.052*size);
            c.fillText(b,left+width/2,.42*size);
            c.textAlign = 'left';
          }
          left += width+.09*size;
        }
        for (const [letter, exponent] of Object.entries(powers)) {
          glyph(letter,0,1,true);
          left+=.04*size;
          if (exponent > 1) glyph(String(exponent),-.39,.68);
        }
        if (brackets) glyph(')');
      });
      return left;
    }
    const scale = Math.min(1, maxWidth/write(false));
    c.scale(scale,scale);
    write(true);
    c.restore();
  }
  function picture(ctx,w,h) {
    const canvas = ctx.canvas;
    return {id:uid(),type:'image',src:canvas.toDataURL('image/png'),w,h,natW:canvas.width,natH:canvas.height,
      card:{r:14/w},locked:true,addedAt:Date.now()};
  }
  async function image(set) {
    verify(set);
    await fonts();
    const w=486, h=90+30*set.counts.filter(Boolean).length+56*set.rows.length;
    const c=sheet(w,h);
    caption(c,set.title,23,36,23);
    caption(c,'Приведите каждый одночлен к стандартному виду.',23,61,15,pencil);
    let y=74, level=0;
    for (const r of set.rows) {
      if (level!==r.level) {
        level=r.level;
        caption(c,'Уровень '+level+'   ·   '+levels[level-1],23,y+23,16);
        y+=30;
      }
      caption(c,r.number+'.',23,y+34,16,pencil);
      expression(c,r,61,y+34,24,w-83);
      c.fillStyle='#e7eaf0'; c.fillRect(23,y+55,w-46,.85);
      y+=56;
    }
    return [{title:set.title,items:[{object:picture(c,w,h),label:set.title,source}]}];
  }
  function controls(w,h){
    const box=(x,y,width,height)=>({x:x/w,y:y/h,w:width/w,h:height/h});
    const inline=w>=310;
    return {w,h,fields:[box(20,78,130,46)],opts:[],
      check:inline?box(170,80,124,42):box(20,132,124,42),
      style:{inRadius:14,btnRadius:14,font:'Onest, system-ui, sans-serif',trainerFace:boardTemplateFace()}};
  }
  function cardHeight(w){ return w>=310 ? 161 : 213; }
  function drawSource(ctx,w,h){ caption(ctx,'Источник: '+source,20,h-15,12.5,'#48484a',w-40); }
  async function reflow(o,w){
    // Исходное условие доступно и после закрытия чата. При повторном
    // растягивании дроби и степени рисуем заново, без потери резкости.
    const factors=o.task.fields[0].value.split(' · ').map(part=>{
      const match=/^(-?\d+)(?:\/(\d+))?((?:[a-z](?:\^\d+)?)+)$/.exec(part.replace(/^\((.*)\)$/,'$1'));
      if(!match)throw Error('Не удалось восстановить исходное условие.');
      return {n:+match[1],d:+(match[2]||1),powers:Object.fromEntries(
        [...match[3].matchAll(/([a-z])(?:\^(\d+))?/g)].map(([,v,n])=>[v,+(n||1)]))};
    });
    const im=getImg(o.src);
    await Promise.all([fonts(),im.decode()]);
    const h=cardHeight(w),c=sheet(w,h);
    // В заголовке старых карточек номер и уровень есть только на снимке.
    const labelWidth=Math.min(o.css.w,w,200);
    c.drawImage(im,0,0,im.naturalWidth*labelWidth/o.css.w,im.naturalHeight*29/o.css.h,
      0,0,labelWidth,29);
    expression(c,{factors},20,58,21,w-40);
    drawSource(c,w,h);
    return {dataUrl:c.canvas.toDataURL('image/png'),card:{r:22/w},
      css:{...o.css,w,h,boardTemplate:true},hot:controls(w,h)};
  }
  function itemFor(row) {
    const w=310,h=cardHeight(w),c=sheet(w,h);
    const label='№'+row.number+' · Уровень '+row.level;
    caption(c,label,20,22,14);
    expression(c,row,20,58,21,w-40);
    drawSource(c,w,h);
    const object=picture(c,w,h);
    object.card={r:22/w};
    object.css={w,h,boardTemplate:true,bg:'rgb(255,255,255)',paperRects:[],paperVersion:2,
      colors:{mode:'light',accent:'',ink:'004c99',pairs:[['ffffff','222328'],['004c99','b6dce3'],['1d1d1f','f2f3f5']]}};
    object.task={kind:'fields',fields:[{id:'ans',type:'monomial',value:row.prompt}],hot:controls(w,h)};
    return {object,label,source,number:row.number,level:row.level,prompt:row.prompt,answer:row.answer,
      solution:row.prompt+' = '+row.answer};
  }
  async function interactive(set) {
    verify(set);
    await fonts();
    return levels.map((title,i) => ({
      title:'Уровень '+(i+1)+' · '+title,
      items:set.rows.filter(row => row.level===i+1).map(itemFor)
    })).filter(group => group.items.length);
  }

  window.AstraMonomials = {create,preview,image,interactive,reflow};
})();
