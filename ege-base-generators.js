/* Собственные задания Mathh для базового ЕГЭ.
   Номер версии в id фиксирует алгоритм и порядок обращения к генератору
   случайных чисел: сохранённые задания должны воспроизводиться точно. */
(function () {
  'use strict';
  const MAX_SEED = 0xffffffff;
  const GROUP_ID = /^[a-z_]+--[a-f0-9]{10}$/;
  const builders = new Map();
  const generators = {};

  // Math.sin и Math.cos в разных JS-движках дают небольшие расхождения
  // в младших разрядах. Координаты рисунка храним с точностью до 10 знаков
  // после запятой, чтобы восстановление ID давало ту же разметку.
  const coordinate = (n) => Number(n.toFixed(10));
  function stableSvg(text) {
    return text.replace(/<svg\b[\s\S]*?<\/svg>/g, (svg) =>
      svg.replace(/-?(?:\d+\.\d+(?:e[+-]?\d+)?|\d+e[+-]\d+)/gi, (value) => String(coordinate(Number(value)))),
    );
  }

  function register(n, group, build) {
    if (!Number.isInteger(n) || n < 1 || n > 21 || !GROUP_ID.test(group)) {
      throw Error('Некорректный подтип генератора');
    }
    if (!builders.has(n)) {
      builders.set(n, new Map());
      generators[n] = createGenerator(n);
    }
    if (builders.get(n).has(group)) throw Error('Повторная регистрация подтипа ' + group);
    builders.get(n).set(group, build);
  }

  function createGenerator(n) {
    const groups = builders.get(n);
    const validId = new RegExp('^' + n + '\\.gen-v1\\.([a-z_]+--[a-f0-9]{10})\\.(0|[1-9]\\d{0,9})$');
    function byId(id) {
      const match = typeof id === 'string' && validId.exec(id);
      if (!match || Number(match[2]) > MAX_SEED || !groups.has(match[1])) return null;
      const group = match[1];
      let state = Number(match[2]);
      // Та же LCG, что в генераторах профиля. Ни время, ни Math.random
      // внутри построения задания не участвуют.
      const random = (min, max) => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return min + Math.floor((state / (MAX_SEED + 1)) * (max - min + 1));
      };
      const task = groups.get(group)(random);
      task.text = stableSvg(task.text);
      return { id, group, generated: true, genKind: `${n}.${group}`, ...task };
    }
    return {
      kind(p) {
        return p && groups.has(p.group) ? p.group : null;
      },
      byId,
      next(group, exclude = new Set()) {
        if (!groups.has(group)) return null;
        let seed = Math.floor(Math.random() * (MAX_SEED + 1));
        let candidate;
        for (let i = 0; i < 1024; i++) {
          candidate = byId(`${n}.gen-v1.${group}.${seed}`);
          if (!exclude.has(candidate.text) && !exclude.has(candidate.id)) return candidate;
          seed = (seed + 2654435769) >>> 0;
        }
        // Поведение кнопки остаётся таким же, как у профильного генератора,
        // если конечное множество условий уже полностью использовано.
        return candidate;
      },
    };
  }

  window.EGE_BASE_GENERATORS = { generators, register, coordinate };
})();
