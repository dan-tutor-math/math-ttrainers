// Это выбор устройства. В профиле оформления хранятся собственные фоны разделов.
(() => {
  const key = 'mathh:experimental-landscape';
  const root = document.documentElement;
  const passive = root.hasAttribute('data-home-landscape-passive');
  const cabinet = root.hasAttribute('data-experimental-cabinet');
  const cabinetPage = !!document.getElementById('expView');
  if (cabinetPage && !cabinet && !window.MathhDemo?.active) return;
  let item;
  // Оттенки неба и земли взяты у верхнего и нижнего краёв дневного и вечернего кадров.
  const palettes = {
    math: {name:'Полярная', scene:'winter', sky:['#36505b','#10293c'], ground:['#9dabb8','#3f5a71'], ink:'#103849', selected:'24 76 90'},
    inf: {name:'Лагуна', scene:'lagoon', sky:['#5a7c98','#5c6369'], ground:['#02394a','#021e27'], ink:'#0d3741', selected:'17 76 83'},
    phys: {name:'Терракота', scene:'canyon', sky:['#4a6e93','#4f4746'], ground:['#5d5946','#22201c'], ink:'#462a1e', selected:'109 54 28'},
    rus: {name:'Багряная', scene:'autumn', sky:['#6b7f90','#535b69'], ground:['#52211a','#2c1614'], ink:'#492333', selected:'111 42 65'},
    soc: {name:'Луговая', scene:'river', sky:['#6183a3','#666154'], ground:['#5c7c21','#2e3117'], ink:'#17382c', selected:'35 76 53'},
    eng: {name:'Сумерки', scene:'heather', sky:['#41678f','#4f4666'], ground:['#61473d','#2d1924'], ink:'#342741', selected:'78 54 103'}
  };
  window.MathhLandscapePalette = palettes;

  function hue(hex) {
    const [r,g,b] = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16) / 255);
    const high = Math.max(r,g,b);
    const delta = high - Math.min(r,g,b);
    if (delta < .08) return null;
    const sector = high === r ? (g-b)/delta : high === g ? (b-r)/delta+2 : (r-g)/delta+4;
    return (sector*60+360)%360;
  }

  const barColor = document.querySelector('meta[name="theme-color"]');
  const defaultBarColor = barColor.content;
  const standalone = matchMedia('(display-mode: standalone)');
  let palette = palettes.math;
  function syncBarColor() {
    const sky = root.style.getPropertyValue('--home-sky');
    const useSky = (standalone.matches || navigator.standalone) && root.hasAttribute('data-home-landscape') && sky;
    barColor.content = useSky ? sky : defaultBarColor;
  }
  standalone.addEventListener('change', syncBarColor);
  let backdrop;
  let notice;
  let pendingPhoto;
  const photoGlassAvailable = root.hasAttribute('data-home-photo-glass') && CSS.supports('clip-path', 'path("M0 0H1V1Z")');
  const photoGlass = [
    { id: 'homeToolsScene', surfaces: '.lg-side > .lg-glass, .home-demo-link > .lg-glass, .lg-menu-glass, #homeAccountBtn, .lg-tip, .lg-label' },
    { id: 'homeCatalogScene', surfaces: '.subj-bar, .nav-tabs, .nav-subtabs, .topic, .feedback, footer' },
    { id: 'homeSettingsScene', surfaces: '#trainerFieldSettings', overlay: true },
    { id: 'homeHintScene', surfaces: '.lg-ftip.is-on', overlay: true }
  ];
  let photoGlassFrame = 0;

  function glassOutline(surface, canvas) {
    const box = surface.getBoundingClientRect();
    const style = getComputedStyle(surface);
    if (!box.width || !box.height || style.visibility !== 'visible' || Number(style.opacity) === 0) return '';
    if (surface.style.clipPath.startsWith('polygon(')) {
      // Окно в «Максимуме» открывается по контуру анимации, а не прямоугольником.
      const points = surface.style.clipPath.slice(8, -1).split(',').map(point => {
        const [x, y] = point.trim().split(/\s+/).map(parseFloat);
        return [box.left - canvas.left + x * box.width / surface.offsetWidth,
          box.top - canvas.top + y * box.height / surface.offsetHeight].join(' ');
      });
      return 'M' + points.join(' L') + ' Z';
    }
    const curtain = surface.closest('.catalog-window.is-opening, .catalog-exit')?.getBoundingClientRect();
    const top = Math.max(box.top, curtain?.top ?? box.top);
    const bottom = Math.min(box.bottom, curtain?.bottom ?? box.bottom);
    if (bottom <= top || bottom <= canvas.top || top >= canvas.bottom) return '';
    const x = box.left - canvas.left;
    const y = top - canvas.top;
    const right = x + box.width;
    const end = bottom - canvas.top;
    const radius = Math.min(parseFloat(style.borderTopLeftRadius) || 0, box.width / 2, (end - y) / 2);
    // Контуры в одном пути складываются, поэтому стык двух плашек не вырезает фон.
    return `M${x + radius} ${y} H${right - radius} A${radius} ${radius} 0 0 1 ${right} ${y + radius}
      V${end - radius} A${radius} ${radius} 0 0 1 ${right - radius} ${end}
      H${x + radius} A${radius} ${radius} 0 0 1 ${x} ${end - radius}
      V${y + radius} A${radius} ${radius} 0 0 1 ${x + radius} ${y} Z`.replace(/\s+/g, ' ');
  }

  function queuePhotoGlass() {
    if (photoGlassFrame || !photoGlassAvailable ||
        !root.hasAttribute('data-home-landscape') || !backdrop?.firstElementChild) return;
    photoGlassFrame = requestAnimationFrame(() => {
      photoGlassFrame = 0;
      if (!root.hasAttribute('data-home-landscape')) return;
      const clips = photoGlass.map(({id, surfaces, overlay}) => {
        const layer = document.getElementById(id);
        const canvas = layer.getBoundingClientRect();
        const targets = document.querySelectorAll(surfaces);
        const path = Array.from(targets, el => glassOutline(el, canvas)).join(' ').trim();
        const opacity = overlay && targets[0] ? getComputedStyle(targets[0]).opacity : '';
        return {layer, clip: path ? `path("${path}")` : 'inset(100%)', opacity};
      });
      clips.forEach(({layer, clip, opacity}) => {
        if (layer.style.clipPath !== clip) layer.style.clipPath = clip;
        if (layer.style.opacity !== opacity) layer.style.opacity = opacity;
      });
      // При движении панели маска следует за её реальными границами до последнего кадра.
      if (document.getAnimations().some(animation => animation.playState === 'running' &&
          animation.effect?.getTiming().iterations !== Infinity &&
          animation.effect?.target?.closest?.('.wrap, .lg-menu, .lg-side, .home-topbar, .lg-ftip'))) queuePhotoGlass();
    });
  }

  function clearSceneNotice() {
    pendingPhoto = null;
    notice.hidden = true;
  }

  async function loadScene() {
    if (!backdrop) return;
    if (!root.hasAttribute('data-home-landscape')) {
      clearSceneNotice();
      return;
    }
    const night = root.dataset.theme === 'dark';
    const file = 'landscape-' + palette.scene + (night ? '' : '-day') + '.webp';
    if (backdrop.firstElementChild?.getAttribute('src') === file) {
      queuePhotoGlass();
      clearSceneNotice();
      return;
    }
    if (pendingPhoto?.getAttribute('src') === file) return;

    const photo = new Image();
    photo.alt = '';
    pendingPhoto = photo;
    notice.classList.add('is-loading');
    notice.querySelector('button').hidden = true;
    notice.querySelector('[role=status]').textContent = 'Загружается пейзаж';
    notice.hidden = false;
    photo.src = file;
    try {
      await photo.decode();
    } catch {
      if (pendingPhoto !== photo) return;
      pendingPhoto = null;
      notice.classList.remove('is-loading');
      notice.querySelector('[role=status]').textContent = 'Пейзаж не загрузился';
      notice.querySelector('button').hidden = false;
      return;
    }
    // Пользователь мог выбрать другой пейзаж или выключить режим, пока шла загрузка.
    if (pendingPhoto !== photo) return;
    backdrop.replaceChildren(photo);
    backdrop.toggleAttribute('data-night', night);
    if (photoGlassAvailable) {
      for (const {id} of photoGlass) {
        const layer = document.getElementById(id);
        layer.replaceChildren(photo.cloneNode());
        layer.toggleAttribute('data-night', night);
      }
      queuePhotoGlass();
    }
    // Системный цвет меняется вместе с готовой фотографией, в том числе после повтора.
    root.style.setProperty('--home-sky', palette.sky[night ? 1 : 0]);
    root.style.setProperty('--home-ground', palette.ground[night ? 1 : 0]);
    syncBarColor();
    clearSceneNotice();
  }

  function syncPalette() {
    const accent = window.MathhAccent?.get();
    let id = accent?.id;
    if (id === 'custom') {
      const target = hue(accent.color);
      let closest = Infinity;
      id = 'math';
      if (target !== null) for (const [option, color] of Object.entries(MathhAccent.colors)) {
        const diff = Math.abs(hue(color)-target);
        const distance = Math.min(diff,360-diff);
        if (distance < closest) { id = option; closest = distance; }
      }
    }
    palette = palettes[id || (passive ? root.dataset.subject : 'math')] || palettes.math;
    root.style.setProperty('--landscape-ink', palette.ink);
    root.style.setProperty('--landscape-selection', palette.selected);
    loadScene();
  }
  syncPalette();
  window.addEventListener('mathh-accent-change', syncPalette);

  const homeGlassKey = key + ':transparency';
  const glassKey = cabinet ? 'mathh:experimental-cabinet:transparency' : homeGlassKey;
  const glassModeKey = cabinet ? 'mathh:experimental-cabinet:dark-glass' : key + ':light-glass';
  const glassModeDefault = cabinet ? 'tinted' : 'clear';
  let glassMode = glassModeDefault;
  let glassModeControl;
  const glassDefault = cabinet ? 47 : 75;
  const glassMax = 85;
  const blurKey = key + ':blur';
  const blurDefault = cabinet ? 0 : 3;
  const blurMax = 12;
  const reducedGlass = matchMedia('(prefers-reduced-transparency: reduce)');
  let glass = glassDefault;
  let glassControl;
  let blur = blurDefault;
  let blurControl;

  function showRange(control, value, unit) {
    const input = control.querySelector('input');
    input.value = String(value);
    input.setAttribute('aria-valuetext', value + unit);
    control.querySelector('output').value = value + unit;
  }

  function applyGlassMode() {
    if (cabinetPage && !cabinet) return;
    const dark = root.dataset.theme === 'dark';
    const supported = cabinet || passive
      ? CSS.supports('backdrop-filter','blur(1px)') || CSS.supports('-webkit-backdrop-filter','blur(1px)')
      : photoGlassAvailable;
    const available = !reducedGlass.matches && supported;
    // У кабинета и главной свои настройки оттенка для разных тем.
    const colorless = cabinet ? !dark || glassMode === 'clear' : !dark && glassMode === 'clear';
    root.toggleAttribute(cabinet ? 'data-colorless-glass' : 'data-home-colorless-glass', available && colorless);
    if (glassModeControl) {
      const activeTheme = cabinet ? dark : !dark;
      glassModeControl.inert = !activeTheme;
      glassModeControl.disabled = !activeTheme || !available;
      glassModeControl.querySelector('input[value="' + glassMode + '"]').checked = true;
    }
  }

  function restoreGlassMode() {
    if (cabinetPage && !cabinet) return;
    try {
      const saved = localStorage.getItem(glassModeKey);
      glassMode = saved === 'clear' || saved === 'tinted' ? saved : glassModeDefault;
    } catch { glassMode = glassModeDefault; }
    applyGlassMode();
  }

  function setGlass(value) {
    glass = Number.isFinite(value) ? Math.min(glassMax, Math.max(0, Math.round(value))) : glassDefault;
    root.style.setProperty('--home-glass-transparency', String(glass / 100));
    if (cabinet) root.toggleAttribute('data-clear-glass', glass >= 75 && !reducedGlass.matches);
    if (!glassControl) return;
    glassControl.querySelector('input').disabled = reducedGlass.matches;
    showRange(glassControl, reducedGlass.matches ? 0 : glass, '%');
    glassControl.querySelector('small').hidden = !reducedGlass.matches;
  }

  function setBlur(value) {
    blur = Number.isFinite(value) ? Math.min(blurMax, Math.max(0, Math.round(value))) : blurDefault;
    root.style.setProperty('--home-scene-blur', blur + 'px');
    if (blurControl) showRange(blurControl, blur, ' px');
  }

  function restoreBlur() {
    try {
      const saved = localStorage.getItem(blurKey);
      setBlur(saved?.trim() ? Number(saved) : blurDefault);
    } catch { setBlur(blurDefault); }
  }

  function restoreGlass() {
    try {
      let saved = localStorage.getItem(glassKey);
      // Один раз переносим прежний вид кабинета, после этого у каждого раздела свой ползунок.
      if (cabinet && saved === null) {
        saved = localStorage.getItem(homeGlassKey) || String(glassDefault);
        localStorage.setItem(glassKey, saved);
      }
      setGlass(saved?.trim() ? Number(saved) : glassDefault);
    } catch { setGlass(glassDefault); }
  }

  function createRange(id, label, max, setValue, storageKey) {
    const control = document.createElement('div');
    control.className = 'home-landscape-control';
    control.innerHTML = '<label for="' + id + '">' + label + '</label>' +
      '<output for="' + id + '" aria-hidden="true"></output>' +
      '<input id="' + id + '" type="range" min="0" max="' + max + '" step="1">';
    const input = control.querySelector('input');
    input.addEventListener('input', () => setValue(input.valueAsNumber));
    input.addEventListener('change', () => {
      try { localStorage.setItem(storageKey, input.value); } catch {}
    });
    return control;
  }

  function mountLandscapeControls() {
    const themeRow = document.querySelector(cabinet ? '#cabAppearance .field-settings-theme' : '#trainerFieldSettings .field-settings-theme');
    if (!themeRow || glassControl) return;
    glassControl = createRange('homeGlassSlider', 'Прозрачность стекла', glassMax, setGlass, glassKey);
    glassControl.classList.add('home-glass-control');
    glassControl.insertAdjacentHTML('beforeend', '<small hidden>В системе включено уменьшение прозрачности.</small>');
    blurControl = createRange('homeSceneBlur', 'Размытие фона', blurMax, setBlur, blurKey);
    themeRow.after(glassControl, blurControl);
    glassModeControl = document.createElement('fieldset');
    if (cabinet) {
      glassModeControl.className = 'ex-glass-choice';
      glassModeControl.innerHTML = '<legend>Стекло в тёмной теме</legend>' +
        '<label><input type="radio" name="exGlassMode" value="tinted"><span>Тонированное</span></label>' +
        '<label><input type="radio" name="exGlassMode" value="clear"><span>Бесцветное</span></label>';
      // Общая строка с ползунком позволяет свернуть выбор стекла без пустого промежутка в сетке.
      const settings = document.createElement('div');
      const reveal = document.createElement('div');
      reveal.className = 'ex-glass-reveal';
      const clip = document.createElement('div');
      clip.append(glassModeControl);
      reveal.append(clip);
      glassControl.before(settings);
      settings.append(reveal, glassControl);
    } else {
      glassModeControl.className = 'home-light-glass-choice';
      glassModeControl.innerHTML = '<legend>Оттенок стекла</legend><div class="field-icon-group">' +
        '<label class="field-icon-option"><input type="radio" name="homeGlassMode" value="tinted"><span class="field-icon-face">Тонированное</span></label>' +
        '<label class="field-icon-option"><input type="radio" name="homeGlassMode" value="clear"><span class="field-icon-face">Прозрачное</span></label></div>';
      glassControl.before(glassModeControl);
    }
    glassModeControl.addEventListener('change', event => {
      glassMode = event.target.value;
      applyGlassMode();
      try { localStorage.setItem(glassModeKey, glassMode); } catch {}
    });
    applyGlassMode();
    setGlass(glass);
    setBlur(blur);
  }

  restoreGlass();
  restoreBlur();
  restoreGlassMode();
  reducedGlass.addEventListener('change', () => { setGlass(glass); applyGlassMode(); });
  new MutationObserver(() => { loadScene(); applyGlassMode(); }).observe(root, {attributes:true, attributeFilter:['data-theme']});
  // Настройки создаются общим меню, в том числе после отложенной загрузки его модулей.
  document.addEventListener('click', event => {
    if (event.target.closest?.('#menuFieldSettings, .ex-scene-toggle, [data-look]')) mountLandscapeControls();
  }, true);

  function apply(enabled) {
    if (!enabled) window.MathhLandscapePanel?.stop();
    root.toggleAttribute('data-home-landscape', enabled);
    syncBarColor();
    loadScene();
    window.dispatchEvent(new Event('mathh-home-landscape-change'));
    if (item) {
      item.el.setAttribute('aria-pressed', String(enabled));
      item.setActive(enabled);
    }
  }

  function toggleMode() {
    const enabled = !root.hasAttribute('data-home-landscape');
    apply(enabled);
    try {
      if (enabled) localStorage.setItem(key, 'on');
      else localStorage.removeItem(key);
    } catch {}
  }

  function restore() {
    try { apply(cabinet || localStorage.getItem(key) === 'on'); } catch {}
  }

  // Восстанавливаем до появления фона, в том числе при возврате из истории.
  restore();
  window.addEventListener('pageshow', event => {
    if (event.persisted) { restore(); restoreGlass(); restoreBlur(); restoreGlassMode(); }
  });
  window.addEventListener('storage', event => {
    if (!event.key || event.key === key) restore();
    if (!event.key || event.key === glassKey) restoreGlass();
    if (!event.key || event.key === blurKey) restoreBlur();
    if (!event.key || event.key === glassModeKey) restoreGlassMode();
  });

  // Снимаем реальные текущие размеры, включая прерванный на полпути переход.
  let stopMorph;
  function capturePanel(bar) {
    if (!root.hasAttribute('data-home-landscape')) return null;
    const box = bar.getBoundingClientRect();
    const style = getComputedStyle(bar);
    const parts = Array.from(bar.querySelectorAll('button'), button => {
      const label = button.querySelector('span');
      return {button, box: button.getBoundingClientRect(), label, text: label.getBoundingClientRect()};
    });
    return {
      box, parts, centered: bar.closest('main').classList.contains('catalog-centered'),
      moving: !!stopMorph, radius: Math.min(parseFloat(style.borderTopLeftRadius), box.height / 2),
      indicator: bar.querySelector('.catalog-indicator.is-visible')?.getBoundingClientRect()
    };
  }

  function morphPanel(bar, before, shift, timing, alignIndicator) {
    if (!before) return;
    const after = capturePanel(bar);
    if (!after || (!before.moving && before.centered === after.centered)) return;
    const row = bar.parentElement;
    const rowBox = row.getBoundingClientRect();
    const border = bar.clientLeft;
    const frames = [];
    // Удерживаем последний кадр, пока не сняли временную раскладку.
    const panelTiming = {...timing, fill:'forwards'};
    row.style.setProperty('--subject-row-height', rowBox.height + 'px');
    row.style.setProperty('--subject-panel-left', after.box.left - rowBox.left + 'px');
    row.classList.add('is-morphing');

    function panelFrame(state, dy) {
      return {
        width: state.box.width + 'px', height: state.box.height + 'px',
        borderRadius: state.radius + 'px',
        transform: 'translate(' + (state.box.left - after.box.left) + 'px,' + dy + 'px)'
      };
    }
    function localFrame(rect, parent) {
      return {
        transform: 'translate(' + (rect.left - parent.left - border) + 'px,' +
          (rect.top - parent.top - border) + 'px)',
        width: rect.width + 'px', height: rect.height + 'px'
      };
    }
    const surface = bar.animate([
      panelFrame(before, before.box.top - rowBox.top - shift),
      panelFrame(after, after.box.top - rowBox.top)
    ], panelTiming);
    frames.push(surface);
    after.parts.forEach((next, index) => {
      const prev = before.parts[index];
      frames.push(next.button.animate([
        localFrame(prev.box, before.box), localFrame(next.box, after.box)
      ], panelTiming));
      // Масштабируем подпись целиком, чтобы браузер не округлял ширину букв на каждом кадре.
      frames.push(next.label.animate([
        {transform: 'scale(' + prev.text.width / next.text.width + ',' + prev.text.height / next.text.height + ')'},
        {transform: 'none'}
      ], panelTiming));
    });
    const selected = after.parts.find(part => part.button.classList.contains('active'));
    if (before.indicator && selected) {
      frames.push(bar.firstElementChild.animate([
        localFrame(before.indicator, before.box), localFrame(selected.box, after.box)
      ], panelTiming));
    }
    let settleFrame;
    const finish = () => {
      if (stopMorph !== finish) return;
      stopMorph = null;
      cancelAnimationFrame(settleFrame);
      row.classList.remove('is-morphing');
      row.style.removeProperty('--subject-row-height');
      row.style.removeProperty('--subject-panel-left');
      frames.forEach(animation => animation.cancel());
      bar.firstElementChild.classList.remove('is-moving');
      alignIndicator();
    };
    stopMorph = finish;
    // В конце кривой размеры уже совпадают с раскладкой. Возвращаем её до
    // последнего кадра эффекта: WebKit иногда на этом кадре показывает начальную геометрию.
    function settle(time) {
      if (surface.startTime !== null && surface.playState === 'running' &&
          time - surface.startTime >= timing.duration - 24) {
        finish();
      } else {
        settleFrame = requestAnimationFrame(settle);
      }
    }
    settleFrame = requestAnimationFrame(settle);
    surface.finished.then(finish, () => {});
  }
  window.MathhLandscapePanel = { capture: capturePanel, animate: morphPanel, stop: () => stopMorph?.() };
  window.addEventListener('resize', window.MathhLandscapePanel.stop);

  document.addEventListener('DOMContentLoaded', () => {
    mountLandscapeControls();
    backdrop = document.getElementById('homeSceneBackdrop');
    notice = document.getElementById('homeSceneNotice');
    notice.querySelector('button').addEventListener('click', loadScene);
    if (photoGlassAvailable) {
      // Изменения масок пропускаем, иначе каждая запись породит ещё один кадр.
      new MutationObserver(records => {
        if (records.some(record => !record.target.closest?.('.home-glass-scene'))) queuePhotoGlass();
      }).observe(root, {attributes:true, childList:true, subtree:true, attributeFilter:['class', 'style', 'hidden', 'data-theme', 'data-home-landscape']});
      window.addEventListener('resize', queuePhotoGlass);
      window.addEventListener('scroll', queuePhotoGlass, {passive:true});
      for (const event of ['pointerover', 'pointerout', 'focusin', 'focusout']) {
        document.addEventListener(event, e => {
          if (e.target.closest?.('.lg-side, .lg-menu')) queuePhotoGlass();
        });
      }
      document.fonts.ready.then(queuePhotoGlass);
    }
    if (passive) {
      new MutationObserver(syncPalette).observe(root, {attributes:true, attributeFilter:['data-subject']});
      apply(root.hasAttribute('data-home-landscape'));
      return;
    }
    if (cabinetPage) {
      apply(cabinet || root.hasAttribute('data-home-landscape'));
      return;
    }
    const menu = MathhMenu.mount();
    item = menu.add({
      id: 'homeLandscapeToggle',
      icon: 'effects',
      label: 'Экспериментальный режим отображения',
      before: document.getElementById('resetProgressBtn').closest('.lg-item'),
      keepOpen: true,
      onClick: toggleMode
    });
    // Надпись внутри кнопки тоже принимает нажатие, особенно это важно на телефоне.
    item.el.append(item.row.querySelector('.lg-label'));
    apply(root.hasAttribute('data-home-landscape'));
  }, {once: true});
})();
