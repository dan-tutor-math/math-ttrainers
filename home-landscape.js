// Это выбор устройства. В профиле оформления хранятся собственные фоны разделов.
(() => {
  const key = 'mathh:experimental-landscape';
  const root = document.documentElement;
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
    palette = palettes[id] || palettes.math;
    root.style.setProperty('--landscape-ink', palette.ink);
    root.style.setProperty('--landscape-selection', palette.selected);
    loadScene();
  }
  syncPalette();
  window.addEventListener('mathh-accent-change', syncPalette);

  const homeGlassKey = key + ':transparency';
  const glassKey = cabinet ? 'mathh:experimental-cabinet:transparency' : homeGlassKey;
  const darkGlassKey = 'mathh:experimental-cabinet:dark-glass';
  let darkGlass = 'tinted';
  let darkGlassControl;
  const glassDefault = 47;
  const glassMax = 85;
  const blurKey = key + ':blur';
  const blurMax = 12;
  const reducedGlass = matchMedia('(prefers-reduced-transparency: reduce)');
  let glass = glassDefault;
  let glassControl;
  let blur = 0;
  let blurControl;

  function showRange(control, value, unit) {
    const input = control.querySelector('input');
    input.value = String(value);
    input.setAttribute('aria-valuetext', value + unit);
    control.querySelector('output').value = value + unit;
  }

  function applyGlassMode() {
    if (!cabinet) return;
    const dark = root.dataset.theme === 'dark';
    const available = !reducedGlass.matches && (CSS.supports('backdrop-filter','blur(1px)') || CSS.supports('-webkit-backdrop-filter','blur(1px)'));
    root.toggleAttribute('data-colorless-glass', available && (!dark || darkGlass === 'clear'));
    if (darkGlassControl) {
      darkGlassControl.inert = !dark;
      darkGlassControl.disabled = !dark || !available;
      darkGlassControl.querySelector('input[value="' + darkGlass + '"]').checked = true;
    }
  }

  function restoreGlassMode() {
    if (!cabinet) return;
    try { darkGlass = localStorage.getItem(darkGlassKey) === 'clear' ? 'clear' : 'tinted'; }
    catch { darkGlass = 'tinted'; }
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
    blur = Number.isFinite(value) ? Math.min(blurMax, Math.max(0, Math.round(value))) : 0;
    root.style.setProperty('--home-scene-blur', blur + 'px');
    if (blurControl) showRange(blurControl, blur, ' px');
  }

  function restoreBlur() {
    try { setBlur(Number(localStorage.getItem(blurKey))); } catch { setBlur(0); }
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
    if (cabinet) {
      darkGlassControl = document.createElement('fieldset');
      darkGlassControl.className = 'ex-glass-choice';
      darkGlassControl.innerHTML = '<legend>Стекло в тёмной теме</legend>' +
        '<label><input type="radio" name="exGlassMode" value="tinted"><span>Тонированное</span></label>' +
        '<label><input type="radio" name="exGlassMode" value="clear"><span>Бесцветное</span></label>';
      darkGlassControl.addEventListener('change', event => {
        darkGlass = event.target.value;
        applyGlassMode();
        try { localStorage.setItem(darkGlassKey, darkGlass); } catch {}
      });
      // Общая строка с ползунком позволяет свернуть выбор стекла без пустого промежутка в сетке.
      const settings = document.createElement('div');
      const reveal = document.createElement('div');
      reveal.className = 'ex-glass-reveal';
      const clip = document.createElement('div');
      clip.append(darkGlassControl);
      reveal.append(clip);
      glassControl.before(settings);
      settings.append(reveal, glassControl);
      applyGlassMode();
    }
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
    if (!event.key || event.key === darkGlassKey) restoreGlassMode();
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
    ], timing);
    frames.push(surface);
    after.parts.forEach((next, index) => {
      const prev = before.parts[index];
      frames.push(next.button.animate([
        localFrame(prev.box, before.box), localFrame(next.box, after.box)
      ], timing));
      // Масштабируем подпись целиком, чтобы браузер не округлял ширину букв на каждом кадре.
      frames.push(next.label.animate([
        {transform: 'scale(' + prev.text.width / next.text.width + ',' + prev.text.height / next.text.height + ')'},
        {transform: 'none'}
      ], timing));
    });
    const selected = after.parts.find(part => part.button.classList.contains('active'));
    if (before.indicator && selected) {
      frames.push(bar.firstElementChild.animate([
        localFrame(before.indicator, before.box), localFrame(selected.box, after.box)
      ], timing));
    }
    const finish = () => {
      if (stopMorph !== finish) return;
      stopMorph = null;
      row.classList.remove('is-morphing');
      row.style.removeProperty('--subject-row-height');
      row.style.removeProperty('--subject-panel-left');
      frames.forEach(animation => animation.cancel());
      bar.firstElementChild.classList.remove('is-moving');
      alignIndicator();
    };
    stopMorph = finish;
    surface.onfinish = finish;
  }
  window.MathhLandscapePanel = { capture: capturePanel, animate: morphPanel, stop: () => stopMorph?.() };
  window.addEventListener('resize', window.MathhLandscapePanel.stop);

  document.addEventListener('DOMContentLoaded', () => {
    mountLandscapeControls();
    backdrop = document.getElementById('homeSceneBackdrop');
    notice = document.getElementById('homeSceneNotice');
    notice.querySelector('button').addEventListener('click', loadScene);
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
