/* Загружаем на устройство только публичную оболочку «Работ» и выбранные номера ФИПИ. */
(() => {
  'use strict';
  if (!('serviceWorker' in navigator) || !('caches' in window)) return;
  const box = document.getElementById('bdOfflineBox');
  const button = document.getElementById('bdOffline');
  const note = document.getElementById('bdOfflineNote');
  const root = new URL('./', location.href);
  const prefix = 'mathh-works-fipi:' + root.pathname;
  const marker = new URL('works-fipi-offline-selection', root);
  const localUrl = path => new URL(path, root).href;
  let selection = [], saved = [], busy = false;

  async function readSelection() {
    const meta = await caches.open(prefix);
    const response = await meta.match(marker);
    return response ? response.json() : null;
  }

  function update() {
    box.hidden = !selection.length;
    button.disabled = busy;
    if (!busy) note.textContent = saved.length ? 'На устройстве · №' + saved.join(', ') : '';
  }

  function selectionChanged(rows) {
    selection = [...new Set(rows.filter(r => r.slug === 'ege_base' && r.n >= 1 && r.n <= 21).map(r => r.n))]
      .sort((a, b) => a - b);
    update();
  }

  async function pool(items, put) {
    let next = 0;
    let failure;
    await Promise.all(Array.from({ length: Math.min(items.length, 8) }, async () => {
      while (!failure && next < items.length) {
        try { await put(items[next++]); }
        catch (error) { failure = error; }
      }
    }));
    if (failure) throw failure;
  }

  async function download(numbers) {
    const old = await readSelection();
    const name = prefix + ':' + crypto.randomUUID();
    const cache = await caches.open(name);
    async function put(url) {
      const response = await fetch(url, { cache: 'reload' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      await cache.put(url, response);
    }
    try {
      await navigator.serviceWorker.register(localUrl('works-fipi-sw.js'), { scope: root.href });
      await navigator.serviceWorker.ready;
      const assets = [...document.querySelectorAll('script[src], link[rel="stylesheet"], link[rel="preload"]')]
        .map(el => el.src || el.href).filter(href => new URL(href).origin === root.origin);
      const styles = ['onest.css', 'katex-0.18.5.css'].map(localUrl);
      const files = numbers.map(n => localUrl('cards/ege_base_n' + n + '.json'));
      await pool([...new Set([...assets, ...styles, ...files, ...[
        'works.html', 'catalog-index.json', 'cards/index.json', 'katex-0.18.5.js'
      ].map(localUrl)])], put);
      const catalog = await (await cache.match(localUrl('catalog-index.json'))).json();
      const figures = new Set(), fonts = new Set();
      for (const [i, url] of files.entries()) {
        const n = numbers[i], file = await (await cache.match(url)).json();
        const expected = new Map((catalog['ege_base|' + n]?.protos || []).flatMap(p =>
          p.fipi.flatMap((id, pos) => id ? [[p.id + '|' + pos, 'fipi:' + id]] : [])));
        if (!expected.size || file.partial || file.cards?.length !== expected.size)
          throw new Error('Нет полного банка ' + file.slug);
        for (const card of file.cards) {
          const key = card.proto + '|' + card.pos;
          if (card.n !== n || expected.get(key) !== card.id) throw new Error('Каталог обновился во время загрузки');
          expected.delete(key);
          for (const fig of card.figs) figures.add(localUrl('cards/' + fig.file));
        }
      }
      for (const url of styles) {
        const css = await (await cache.match(url)).text();
        for (const [, font] of css.matchAll(/url\(["']?([^'"()]+\.woff2)["']?\)/g)) {
          fonts.add(new URL(font, url).href);
        }
      }
      const remaining = [...figures, ...fonts];
      let done = 0;
      await pool(remaining, async url => {
        await put(url);
        note.textContent = 'Загрузка рисунков и шрифтов · ' + (++done) + ' из ' + remaining.length;
      });
      // Переключаем сохранённую версию только после загрузки всех рисунков.
      const meta = await caches.open(prefix);
      await meta.put(marker, new Response(JSON.stringify({ name, numbers })));
    } catch (error) {
      await caches.delete(name);
      throw error;
    }
    if (old?.name) await caches.delete(old.name);
  }

  button.addEventListener('click', async () => {
    if (busy || !selection.length) return;
    busy = true;
    update();
    note.textContent = 'Загрузка карточек…';
    const numbers = [...selection];
    let failure;
    try {
      if (navigator.locks) await navigator.locks.request(prefix, () => download(numbers));
      else await download(numbers);
      saved = numbers;
    } catch (error) {
      failure = error;
      console.warn('[работы] не удалось скачать номера ФИПИ', error);
    } finally {
      busy = false;
      update();
      if (failure) note.textContent = 'Загрузка не завершилась. Попробуйте ещё раз при подключении к интернету.';
    }
  });
  window.WorksFipiOffline = { selectionChanged };
  selectionChanged(window.VariantSet.all());
  readSelection().then(state => { saved = state?.numbers || []; update(); }).catch(() => {});
})();
