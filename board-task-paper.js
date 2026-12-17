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
    } else if (css.boardTemplate || !sameAccent){
      // Снимки из разных тренажёров получают один цвет бумаги доски.
      source.set(original, card);
      const primary = colors.ink;
      if (!sameAccent && primary && source.has(primary)) source.set(primary, color(vars('--mathh-accent-text') || vars('--ink')));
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

  function recolor(data, palette, mask, keepOriginal){
    const map = converter(palette.source);
    const optionMap = mask && converter(new Map(palette.source).set(palette.original,palette.option));
    for (let i = 0; i < data.length; i += 4){
      if (!data[i+3]) continue;
      const inOption = mask && mask[i+3] >= 128;
      if (!inOption && keepOriginal) continue;
      const v = (inOption ? optionMap : map)(data[i],data[i+1],data[i+2]);
      data[i] = v >> 16;
      data[i+1] = (v >> 8) & 255;
      data[i+2] = v & 255;
    }
  }

  function restoreScans(c, original, rects, sx, sy){
    for (const [l,t,r,b] of rects){
      const x=Math.floor(l*sx), y=Math.floor(t*sy), w=Math.ceil(r*sx)-x, h=Math.ceil(b*sy)-y;
      if (w>0 && h>0) c.drawImage(original,x,y,w,h,x,y,w,h);
    }
  }

  // Тот же алгоритм загружается в Worker. DOM нужен только для выбора
  // палитры, а чтение, перекраска и запись пикселей остаются в Worker.
  if (typeof document === 'undefined'){
    self.onmessage = ({data: {bitmap, palette, rects, width, height}}) => {
      try {
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const c = canvas.getContext('2d', {willReadFrequently:true});
        c.drawImage(bitmap, 0, 0);
        const sx = canvas.width / width, sy = canvas.height / height;
        for (const [l,t,r,b] of rects){
          const x = Math.floor(l*sx), y = Math.floor(t*sy);
          c.clearRect(x, y, Math.ceil(r*sx)-x, Math.ceil(b*sy)-y);
        }
        const pixels = c.getImageData(0, 0, canvas.width, canvas.height);
        recolor(pixels.data, palette, null, false);
        c.putImageData(pixels, 0, 0);
        restoreScans(c, bitmap, rects, sx, sy);
        const image = canvas.transferToImageBitmap();
        self.postMessage(image, [image]);
      } catch (_) { self.postMessage(null); }
      finally { bitmap.close(); }
    };
    return;
  }

  const workerUrl = document.currentScript?.src;
  let worker = null, workerFailed = false, running = null, pumpTimer = null, workerTimer = null;
  const waiting = [], pending = new WeakMap();
  function canPrepare(){
    return !workerFailed && !!workerUrl && typeof Worker === 'function' &&
      typeof createImageBitmap === 'function' && typeof OffscreenCanvas !== 'undefined' &&
      typeof OffscreenCanvas.prototype.transferToImageBitmap === 'function';
  }
  function forget(job){
    if (pending.get(job.css) === job) pending.delete(job.css);
  }
  function pumpSoon(){
    if (running || pumpTimer !== null || !waiting.length) return;
    pumpTimer = setTimeout(pump, 0);
  }
  function finishJob(image, job = running){
    if (!job || job !== running){ image?.close(); return; }
    running = null;
    clearTimeout(workerTimer); workerTimer = null;
    const publish = () => {
      const current = pending.get(job.css) === job && job.valid();
      forget(job);
      if (!current){ image?.close(); return false; }
      const prev = cache.get(job.css);
      if (prev?.im === job.im && prev.key === job.key && prev.image){
        image?.close(); return false;
      }
      if (!image && prev?.im === job.im && prev.key === job.key) return false;
      prev?.image?.close?.();
      cache.set(job.css, { im:job.im, key:job.key, image, preserve:job.css.paperRects || [] });
      return !!image;
    };
    if (image && job.painted) job.ready(job.obj, publish, () => { forget(job); image.close(); });
    else if (workerFailed && job.painted && job.valid()){
      forget(job);
      job.ready(job.obj, job.valid, () => {});
    } else publish();
    pumpSoon();
  }
  function disableWorker(){
    workerFailed = true;
    worker?.terminate();
    worker = null;
    for (const job of waiting.splice(0)){
      forget(job);
      if (job.painted && job.valid()) job.ready(job.obj, job.valid, () => {});
    }
    finishJob(null);
  }
  async function pump(){
    pumpTimer = null;
    const job = waiting.shift();
    if (!job) return;
    if (pending.get(job.css) !== job || !job.valid()){ forget(job); pumpSoon(); return; }
    running = job;
    try {
      if (!worker){
        worker = new Worker(workerUrl);
        worker.onmessage = ({data}) => finishJob(data);
        worker.onerror = disableWorker;
      }
    } catch (_) {
      disableWorker();
      return;
    }
    try {
      if (!job.im.complete) await job.im.decode();
      if (running !== job || !job.valid() || pending.get(job.css) !== job){ finishJob(null, job); return; }
      const palette = paperColors(job.obj, job.mode, job.accent, job.vars);
      const {paperRects:rects = [], w:width, h:height} = job.css;
      const bitmap = await createImageBitmap(job.im);
      if (running !== job || !job.valid() || pending.get(job.css) !== job){ bitmap.close(); finishJob(null, job); return; }
      try {
        worker.postMessage({bitmap,palette,rects,width,height},[bitmap]);
        workerTimer = setTimeout(disableWorker, 5000);
      } catch (_) { bitmap.close(); finishJob(null, job); }
    } catch (_) { finishJob(null, job); }
  }
  function queuePaper(job){
    const old = pending.get(job.css);
    if (old?.im === job.im && old.key === job.key && old.valid()){
      if (job.painted){
        old.painted = true;
        const i = waiting.indexOf(old);
        if (i > 0) waiting.unshift(waiting.splice(i,1)[0]);
      }
      return;
    }
    for (let i = waiting.length - 1; i >= 0; i--){
      const item = waiting[i];
      if (item === old || !item.valid()) forget(waiting.splice(i,1)[0]);
    }
    if (waiting.length >= 12){
      if (!job.painted) return;
      forget(waiting.pop());
    }
    pending.set(job.css,job);
    if (job.painted) waiting.unshift(job);
    else waiting.push(job);
    pumpSoon();
  }

  function themed(im,obj,mode,accent,vars,makeJob,painted = true){
    const css = obj.css;
    const native = !css.boardTemplate && css.colors?.mode === mode && css.colors.accent === accent;
    if (native) return im;
    const key = mode + '/' + accent;
    const oldChoices = !css.colors && obj.task?.kind === 'choice' && css.paperVersion === 2;
    if (!oldChoices && !css.colors) return null;
    const prev = cache.get(css);
    if (prev?.im === im && prev.key === key && (prev.image || (makeJob && canPrepare()))) return prev.image;
    if (makeJob && canPrepare() && css.colors){
      queuePaper({im,obj,css,key,mode,accent,vars, ...makeJob(obj, mode, accent, painted)});
      return null;
    }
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
    recolor(data, palette, mask, palette.sameMode && palette.sameAccent && !css.colors);
    c.putImageData(pixels,0,0);
    restoreScans(c, im, preserve, sx, sy);
    prev?.image?.close?.();
    cache.set(css,{im,key,image:canvas,preserve});
    return canvas;
  }
  function draw(ctx, original, surface, obj, x, y, w, h){
    ctx.drawImage(surface || original, x,y,w,h);
    if (!surface || surface === original) return;
    const saved = cache.get(obj.css);
    if (!saved?.preserve.length) return;
    // Масштабируем скан из исходного PNG ровно один раз, тем же способом,
    // что и до смены темы. У промежуточного canvas браузер иначе сглаживает края.
    ctx.save();
    ctx.beginPath();
    for (const [l,t,r,b] of saved.preserve)
      ctx.rect(x+l*w/obj.css.w, y+t*h/obj.css.h, (r-l)*w/obj.css.w, (b-t)*h/obj.css.h);
    ctx.clip(); ctx.drawImage(original,x,y,w,h); ctx.restore();
  }
  return {themed, draw, canPrepare};
})();
