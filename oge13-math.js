/* Живые формулы, промежутки и рисунки для заданий открытого банка ОГЭ №13. */
(() => {
  'use strict';

  function escapeText(text) {
    return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  }

  function toTex(value) {
    const source = Array.isArray(value)
      ? value.map(part => typeof part === 'number' ? String(part).replace('.', ',') : part).join('')
      : value;
    return source.replaceAll('&lt;', '<').replaceAll('&gt;', '>')
      .replaceAll('−', '-').replaceAll('²', '^{2}')
      .replaceAll('≤', '\\le ').replaceAll('≥', '\\ge ')
      .replaceAll('·', '\\cdot ')
      .replace(/(\d),(?=\d)/g, '$1{,}')
      .replace(/(\d+)\/(\d+)/g, '\\frac{$1}{$2}');
  }

  function tex(expression) {
    return katex.renderToString(expression, { throwOnError: false, output: 'htmlAndMathml' });
  }

  function formula(value) { return tex(toTex(value)); }

  function system(lines) {
    return tex('\\begin{cases}' + lines.map(toTex).join('\\\\') + '\\end{cases}');
  }

  function endpoint(value, negative) {
    return value == null ? (negative ? '-' : '+') + '\\infty' : toTex(value);
  }

  function set(ranges, empty = 'нет решений') {
    if (!ranges.length) return escapeText(empty);
    const parts = ranges.map(([left, right, closedLeft, closedRight]) => tex(
      '\\left' + (closedLeft ? '[' : '(') + endpoint(left, true) + ';\\,' +
      endpoint(right, false) + '\\right' + (closedRight ? ']' : ')')
    ));
    return `<span class="oge13-set">${parts.join(tex('\\cup'))}</span>`;
  }

  function describeLine(ranges) {
    return ranges.map(([left, right, closedLeft, closedRight]) =>
      (closedLeft ? '[' : '(') + (left ?? '−∞') + '; ' + (right ?? '+∞') + (closedRight ? ']' : ')')
    ).join(' ∪ ');
  }

  function line(ranges) {
    const points = new Map();
    for (const [left, right, closedLeft, closedRight] of ranges) {
      if (left != null) points.set(left, !!closedLeft);
      if (right != null) points.set(right, !!closedRight);
    }
    const ends = [...points].map(([value, closed]) => ({ value, closed }));
    const positions = ends.length === 1 ? [120] : [76, 169];
    ends.forEach((point, i) => { point.x = positions[i]; });
    const xl = 9, xr = 240, y = 18, radius = 4;
    let axis = '', edge = xl;
    // Под открытой точкой ось прерывается. Прозрачная середина берёт фон темы и кнопки.
    for (const p of ends.filter(point => !point.closed)) {
      axis += `M${edge} ${y}H${p.x - radius}`;
      edge = p.x + radius;
    }
    axis += `M${edge} ${y}H${xr}`;
    const highlights = ranges.map(([left, right]) => {
      const first = ends.find(point => point.value === left);
      const last = ends.find(point => point.value === right);
      const a = first ? first.x + (first.closed ? 0 : radius) : xl;
      const b = last ? last.x - (last.closed ? 0 : radius) : xr - 7;
      let strokes = `M${a} ${y}H${b}`;
      for (let x = a + 2; x + 5 < b; x += 5) strokes += `M${x} ${y - 1}l5 -7`;
      return strokes;
    }).join('');
    const dots = ends.map(p =>
      `<circle cx="${p.x}" cy="${y}" r="${radius}" fill="${p.closed ? 'currentColor' : 'none'}"/>`
    ).join('');
    const labels = ends.map(p =>
      `<span class="oge13-line-label" style="--label-x:${p.x / 2.48}%">${formula(p.value)}</span>`
    ).join('');
    return `<span class="oge13-line" role="img" aria-label="На числовой прямой отмечено: ${escapeText(describeLine(ranges))}">
      <svg viewBox="0 0 248 28" aria-hidden="true" fill="none" stroke="currentColor">
        <path d="${axis}" stroke-width="1.25"/><path d="M233 14l7 4-7 4" stroke-width="1.25"/>
        <path d="${highlights}" stroke-width="1.35"/><g stroke-width="1.5">${dots}</g>
      </svg><span class="oge13-line-labels" aria-hidden="true">${labels}<i>x</i></span>
    </span>`;
  }

  function value(part) {
    if (typeof part === 'string') return escapeText(part);
    if (part.expr) return formula(part.expr);
    if (part.line) return line(part.line);
    if (part.ranges) return set(part.ranges);
    const [left, right, result] = part.setEquation;
    return [set(left, '∅'), tex('\\cap'), set(right, '∅'), tex('='), set(result, '∅')].join(' ');
  }

  function steps(list) {
    return list.map(row => `<div class="fipi-step">${row.map(value).join('')}</div>`).join('');
  }

  window.Oge13Math = { formula, system, value, steps };
})();
