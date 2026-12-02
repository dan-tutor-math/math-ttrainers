// Один PNG хранит исходный вид задания. При смене листа меняем цвета текста
// и элементов тренажёра по его палитре. Сканы ФИПИ остаются в исходных цветах.
const BoardTaskPaper = (() => {
  const cache = new WeakMap();
  const hex = rgb => rgb.map(n => Math.round(n).toString(16).padStart(2, '0')).join('');
  const channels = value => [0,2,4].map(i => parseInt(value.slice(i,i+2),16));
  function color(value){
    const c = parseCssColor(value) || parseCssColor(cssColorToRgba(value));
    return hex([c.r,c.g,c.b]);
  }
  function paperColors(obj, mode, accent, vars){
    const css = obj.css, original = color(css.bg);
    const colors = css.colors;
    const sourceDark = isDarkColor(css.bg);
    const sameMode = (colors?.mode || (sourceDark ? 'dark' : 'light')) === mode;
    const sameAccent = !colors || colors.accent === accent;
    const source = new Map();
    if (colors && Array.isArray(colors.pairs)){
      for (const pair of colors.pairs.slice(0, 320)){
        if (Array.isArray(pair) && pair.length === 2 && pair.every(v => typeof v === 'string' && /^[a-f0-9]{6}$/i.test(v))) {
          source.set(pair[0], sameMode ? pair[0] : pair[1]);
        }
      }
    }
    const card = color(flattenColor(cssColorToRgba(vars('--glass')), cssColorToRgba(vars('--bg'))));
    if (!source.size){
      // В снимках до палитр есть исходный фон и координаты кнопок. Для
      // незнакомых сканов прежнего формата решение о перекраске принимает доска.
      source.set(original, sameMode ? original : card);
      const pairs = sourceDark ?
        [['f2f3f5','1d1d1f'],['d4dce1','48484a'],['cdd7dc','8e8e93'],['ff6961','ff3b30'],['ffb6b1','ff3b30']] :
        [['1d1d1f','f2f3f5'],['48484a','d4dce1'],['8e8e93','cdd7dc'],['ff3b30','ff6961']];
      for (const [a,b] of pairs) source.set(a,sameMode ? a : b);
      if (!sameMode) source.set(sourceDark ? 'b6dce3' : '004c99', color(vars('--ink')));
    } else if (!sameAccent){
      // Цвет бумаги меняется с акцентом даже при том же светлом/тёмном режиме.
      source.set(original, card);
      const primary = colors.ink;
      if (primary && source.has(primary)) source.set(primary, color(vars('--mathh-accent-text') || vars('--ink')));
    }
    return {source, original,
      option:color(flattenColor(cssColorToRgba(vars('--card')), cssColorToRgba(vars('--bg')))), sameMode, sameAccent};
  }

  // Сглаженные края букв — смесь двух красок. Восстанавливаем долю смеси
  // в исходной палитре и применяем её между соответствующими новыми цветами.
  function converter(pairs){
    const tones = [...pairs].map(([a,b]) => [channels(a), channels(b)]);
    const mapped = new Map();
    function convert(r,g,b){
      const key = (r << 16) | (g << 8) | b;
      if (mapped.has(key)) return mapped.get(key);
      let nearest = tones[0], distance = Infinity;
      for (const tone of tones){
        const [x,y,z] = tone[0], d = (r-x)**2 + (g-y)**2 + (b-z)**2;
        if (d < distance){ nearest = tone; distance = d; }
      }
      const [a,out] = nearest;
      let best = distance, result = out;
      if (distance > 0) for (const [end,to] of tones){
        const dx=end[0]-a[0], dy=end[1]-a[1], dz=end[2]-a[2];
        const len = dx*dx + dy*dy + dz*dz;
        if (!len) continue;
        const t = Math.max(0, Math.min(1, ((r-a[0])*dx+(g-a[1])*dy+(b-a[2])*dz)/len));
        const error = (r-a[0]-t*dx)**2 + (g-a[1]-t*dy)**2 + (b-a[2]-t*dz)**2 + len*.000015;
        if (error < best){
          best = error;
          result = out.map((v,i) => Math.round(v + t*(to[i]-v)));
        }
      }
      const value = (result[0]<<16) | (result[1]<<8) | result[2];
      if (mapped.size < 8192) mapped.set(key,value);
      return value;
    }
    return convert;
  }
  // В старых кнопках нет заливки. Внутренность скругления получает свой
  // цвет бумаги, но те же пиксели букв и отметки ответа.
  function optionMask(options, width, height, scale){
    const layer = document.createElement('canvas');
    layer.width = width;
    layer.height = height;
    const brush = layer.getContext('2d');
    for (const opt of options || []){
      const x = opt.x * width, y = opt.y * height;
      const w = opt.w * width, h = opt.h * height;
      brush.beginPath();
      brush.roundRect(x, y, w, h, Math.min(w/2, h/2, 14*scale));
      brush.fill();
    }
    return brush.getImageData(0, 0, width, height).data;
  }

  function readLegacyColors(obj, canvas, data, palette, vars){
    const option = obj.task.hot.opts?.[0];
    if (option){
      // Разные версии захвата оставляли либо заливку кнопки, либо голую бумагу.
      const x = Math.floor((option.x + option.w*.82)*canvas.width);
      const y = Math.floor((option.y + option.h*.5)*canvas.height);
      const i = 4*(y*canvas.width+x);
      if (i>=0 && i+3<data.length){
        const fill=hex([data[i],data[i+1],data[i+2]]);
        if (fill !== palette.original) palette.source.set(fill,palette.option);
      }
    }
    if (!palette.sameMode && obj.gen?.html?.includes('<b>')){
      // В старом снимке цвет выделенного числа мог прийти даже с другой
      // доски. Берём его из текста условия до первого рисунка или ответа.
      const end = Math.max(0, Math.min(canvas.height, (obj.css.paperRects[0]?.[1] ?? obj.css.h) * canvas.height / obj.css.h,
        (option?.y ?? 1)*canvas.height));
      const counts = new Map();
      for (let y = 0; y < end; y += 3){
        for (let x = 0; x < canvas.width; x += 3){
          const i=4*(y*canvas.width+x), r=data[i], g=data[i+1], b=data[i+2];
          if (data[i+3]!==255 || Math.max(r,g,b)-Math.min(r,g,b)<48) continue;
          const key = (r << 16) | (g << 8) | b;
          counts.set(key,(counts.get(key)||0)+1);
        }
      }
      let count = 4, dominant;
      for (const [key,n] of counts) if (n>count){ count=n; dominant=key; }
      if (dominant !== undefined) {
        const key = dominant.toString(16).padStart(6,'0');
        if (!palette.source.has(key)) palette.source.set(key,color(vars('--mathh-accent-text') || vars('--ink')));
      }
    }
  }

  function themed(im,obj,mode,accent,vars){
    const css = obj.css;
    const native = css.colors?.mode === mode && css.colors.accent === accent;
    if (native) { cache.delete(im); return im; }
    const key = mode + '/' + accent;
    const oldChoices = !css.colors && obj.task?.kind === 'choice' && css.paperVersion === 2;
    if (!oldChoices && !css.colors) return null;
    const prev = cache.get(im);
    if (prev?.css === css && prev.key === key) return prev.image;
    const palette = paperColors(obj,mode,accent,vars);
    const canvas = document.createElement('canvas');
    canvas.width = im.naturalWidth; canvas.height = im.naturalHeight;
    const c = canvas.getContext('2d', {willReadFrequently:true});
    c.drawImage(im,0,0);
    const sx = canvas.width/css.w, sy = canvas.height/css.h;
    const rects = css.paperRects || [];
    // В формате 2 CSS-прямая была записана как иллюстрация вместе со своим
    // фоном. Отличаем её от настоящего скана только при однозначной разметке.
    let preserve = rects;
    if (oldChoices && rects.length === 1 && obj.gen?.html?.includes('numline-wrap')){
      const tpl = document.createElement('template'); tpl.innerHTML = obj.gen.html;
      if (!tpl.content.querySelector('img,svg,canvas,object,video,iframe,[role="img"]')) preserve = [];
    }
    for (const [left,top,right,bottom] of preserve){
      const x = Math.floor(left*sx), y = Math.floor(top*sy);
      c.clearRect(x, y, Math.ceil(right*sx)-x, Math.ceil(bottom*sy)-y);
    }
    const mask = oldChoices ? optionMask(obj.task.hot.opts, canvas.width, canvas.height, sx) : null;
    const pixels = c.getImageData(0,0,canvas.width,canvas.height), data=pixels.data;
    if (oldChoices) readLegacyColors(obj, canvas, data, palette, vars);
    const map = converter(palette.source);
    const optionMap = mask && converter(new Map(palette.source).set(palette.original,palette.option));
    for (let i = 0; i < data.length; i += 4){
      if (!data[i+3]) continue;
      const inOption = mask && mask[i+3] >= 128;
      if (!inOption && palette.sameMode && palette.sameAccent && !css.colors) continue;
      const v = (inOption ? optionMap : map)(data[i],data[i+1],data[i+2]);
      data[i] = v >> 16;
      data[i+1] = (v >> 8) & 255;
      data[i+2] = v & 255;
    }
    c.putImageData(pixels,0,0);
    for (const [l,t,r,b] of preserve){
      const x=Math.floor(l*sx), y=Math.floor(t*sy), w=Math.ceil(r*sx)-x, h=Math.ceil(b*sy)-y;
      if (w>0 && h>0) c.drawImage(im,x,y,w,h,x,y,w,h);
    }
    cache.set(im,{css,key,image:canvas,preserve});
    return canvas;
  }
  function draw(ctx, original, surface, obj, x, y, w, h){
    ctx.drawImage(surface || original, x,y,w,h);
    if (!surface || surface === original) return;
    const saved = cache.get(original);
    if (!saved?.preserve.length) return;
    // Масштабируем скан из исходного PNG ровно один раз, тем же способом,
    // что и до смены темы. У промежуточного canvas браузер иначе сглаживает края.
    ctx.save();
    ctx.beginPath();
    for (const [l,t,r,b] of saved.preserve)
      ctx.rect(x+l*w/obj.css.w, y+t*h/obj.css.h, (r-l)*w/obj.css.w, (b-t)*h/obj.css.h);
    ctx.clip(); ctx.drawImage(original,x,y,w,h); ctx.restore();
  }
  return {themed, draw};
})();
